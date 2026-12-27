import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Lock,
  Printer,
  QrCode,
  Receipt,
  ScanLine,
  ShieldCheck,
  X,
} from 'lucide-react';
import { downloadBundleZip } from '../services/bundlePackager';
import {
  buildReceiptPlainText,
  calculateCheckoutPricing,
  confirmPaymentAndIssueReceipt,
  createPaymentOrder,
  PAYMENT_CONFIG,
  PAYMENT_METHODS,
  PaymentMethodId,
  PaymentOrder,
  PaymentReceipt,
} from '../services/paymentGateway';
import { armoryAudio } from '../services/soundEffects';
import { BundleConfig, DigitalEmployee, RepoSourceState } from '../types/armory';

interface PaymentCheckoutModalProps {
  open: boolean;
  selectedEmployees: DigitalEmployee[];
  bundleConfig: BundleConfig;
  repoSource: RepoSourceState;
  onExportSuccess: (filename: string) => void;
  onClose: () => void;
}

type CheckoutStage = 'confirm' | 'settling' | 'receipt';

/** Deterministic decorative QR matrix SVG derived from payload string (zero external deps) */
const ProceduralQrSvg: React.FC<{ payload: string; accent: string }> = ({ payload, accent }) => {
  const cells = useMemo(() => {
    const size = 19;
    let seed = 5381;
    for (let i = 0; i < payload.length; i++) {
      seed = ((seed << 5) + seed + payload.charCodeAt(i)) >>> 0;
    }
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const drawFinder = (ox: number, oy: number) => {
      for (let y = 0; y < 5; y++) {
        for (let x = 0; x < 5; x++) {
          const border = x === 0 || y === 0 || x === 4 || y === 4;
          const center = x === 2 && y === 2;
          grid[oy + y][ox + x] = border || center;
        }
      }
    };
    drawFinder(1, 1);
    drawFinder(size - 6, 1);
    drawFinder(1, size - 6);

    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const inFinder =
          (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);
        if (inFinder) continue;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        grid[y][x] = (seed & 0x7) < 4;
      }
    }
    return grid;
  }, [payload]);

  return (
    <svg
      viewBox="0 0 190 190"
      className="h-36 w-36 rounded-lg bg-white p-2 shadow-inner"
      role="img"
      aria-label="支付二维码"
    >
      {cells.map((row, y) =>
        row.map((on, x) =>
          on ? (
            <rect
              key={`${x}-${y}`}
              x={x * 10}
              y={y * 10}
              width={9}
              height={9}
              rx={1.5}
              fill={(x < 7 && y < 7) || (x >= 12 && y < 7) || (x < 7 && y >= 12) ? accent : '#0f172a'}
            />
          ) : null,
        ),
      )}
    </svg>
  );
};

/** Deterministic thermal receipt barcode SVG */
const ReceiptBarcodeSvg: React.FC<{ code: string }> = ({ code }) => {
  const bars = useMemo(() => {
    const result: Array<{ x: number; w: number }> = [];
    let cursor = 6;
    for (let i = 0; i < code.length; i++) {
      const val = code.charCodeAt(i);
      const w1 = (val % 3) + 1;
      const g1 = ((val >> 2) % 2) + 1.5;
      const w2 = ((val >> 3) % 2) + 1;
      const g2 = ((val >> 4) % 2) + 1.5;
      result.push({ x: cursor, w: w1 });
      cursor += w1 + g1;
      result.push({ x: cursor, w: w2 });
      cursor += w2 + g2;
    }
    return { items: result, totalW: Math.max(180, cursor + 6) };
  }, [code]);

  return (
    <svg
      viewBox={`0 0 ${bars.totalW} 42`}
      className="mx-auto h-10 w-full max-w-[230px]"
      role="img"
      aria-label={`小票条形码 ${code}`}
    >
      {bars.items.map((b, idx) => (
        <rect key={idx} x={b.x} y={2} width={b.w} height={38} fill="#111827" />
      ))}
    </svg>
  );
};

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  open,
  selectedEmployees,
  bundleConfig,
  repoSource,
  onExportSuccess,
  onClose,
}) => {
  const [stage, setStage] = useState<CheckoutStage>('confirm');
  const [method, setMethod] = useState<PaymentMethodId>('wechat');
  const [activeOrder, setActiveOrder] = useState<PaymentOrder | null>(null);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Settlement animation state
  const [scannedCount, setScannedCount] = useState(0);
  const [settleStep, setSettleStep] = useState<0 | 1 | 2 | 3>(0);
  const [paperEjected, setPaperEjected] = useState(false);

  // Receipt post-actions
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const pricing = useMemo(
    () => calculateCheckoutPricing(selectedEmployees),
    [selectedEmployees],
  );

  // Reset modal state on open
  useEffect(() => {
    if (!open) return;
    setStage('confirm');
    setErrorMsg(null);
    setReceipt(null);
    setScannedCount(0);
    setSettleStep(0);
    setPaperEjected(false);
    setDownloadedFile(null);
    setCopiedReceipt(false);

    // Pre-create draft order preview so QR code is ready immediately
    let cancelled = false;
    createPaymentOrder(selectedEmployees, bundleConfig, method)
      .then((order) => {
        if (!cancelled) setActiveOrder(order);
      })
      .catch(() => {
        // Handled on submit
      });
    return () => {
      cancelled = true;
    };
  }, [open, method, selectedEmployees, bundleConfig]);

  if (!open) return null;

  const activeMethodMeta = PAYMENT_METHODS.find((m) => m.id === method) || PAYMENT_METHODS[0];

  const handleStartSettlement = async () => {
    if (selectedEmployees.length === 0) return;
    setErrorMsg(null);
    setStage('settling');
    setScannedCount(0);
    setSettleStep(0);

    try {
      const order =
        activeOrder && activeOrder.method === method
          ? activeOrder
          : await createPaymentOrder(selectedEmployees, bundleConfig, method);
      setActiveOrder(order);

      // Animated POS SKU-by-SKU scanning sequence
      const total = pricing.items.length;
      const stepDelay = Math.max(95, Math.min(260, Math.floor(1350 / Math.max(1, total))));

      for (let i = 1; i <= total; i++) {
        await new Promise((r) => window.setTimeout(r, stepDelay));
        setScannedCount(i);
        armoryAudio.playScanBeep();
      }

      // Step 2: Payment gateway signature & settlement confirmation
      setSettleStep(1);
      await new Promise((r) => window.setTimeout(r, 520));
      const issuedReceipt = await confirmPaymentAndIssueReceipt(
        order,
        selectedEmployees,
        bundleConfig,
      );

      // Step 3: Bundling & triggering thermal receipt printout
      setSettleStep(2);
      await new Promise((r) => window.setTimeout(r, 480));
      setSettleStep(3);
      setReceipt(issuedReceipt);
      setStage('receipt');

      // Trigger smooth receipt paper slide-out animation + chime
      window.setTimeout(() => {
        setPaperEjected(true);
        armoryAudio.playReceiptPrint();
      }, 60);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '结算支付接口调用失败，请检查后重试');
      setStage('confirm');
    }
  };

  const handleDownloadBundle = async () => {
    if (selectedEmployees.length === 0) return;
    setDownloadingZip(true);
    try {
      const filename = await downloadBundleZip(selectedEmployees, bundleConfig, repoSource);
      setDownloadedFile(filename);
      onExportSuccess(filename);
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleCopyReceipt = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(buildReceiptPlainText(receipt));
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 1800);
    } catch {
      // Safe fallback
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="员工超市支付结算与小票打印"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/12 bg-[#10141c] shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            {stage === 'receipt' ? (
              <Receipt className="h-5 w-5 text-emerald-400" />
            ) : stage === 'settling' ? (
              <ScanLine className="h-5 w-5 text-cyan-400" />
            ) : (
              <CreditCard className="h-5 w-5 text-amber-400" />
            )}
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                {stage === 'confirm' && '员工超市收银台 · 支付结算'}
                {stage === 'settling' && '正在扫码核验与结算打包...'}
                {stage === 'receipt' && '结算完成 · 员工超市热敏小票已出纸'}
              </h2>
              <p className="text-xs text-slate-400">
                {stage === 'confirm' &&
                  `已预留支付 API 对接层（${PAYMENT_CONFIG.API_BASE_URL ? '已接入自定义网关' : '当前为可切换模拟通道'}）`}
                {stage === 'settling' && 'POS 收银激光核验 SKU 编号、校验支付状态并封装 ZIP 产物'}
                {stage === 'receipt' && '凭证已生成，可直接下载数字员工超市压缩包或留存小票'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={stage === 'settling'}
            onClick={onClose}
            aria-label="关闭支付结算窗口"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/8 hover:text-white disabled:opacity-35"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* STAGE 1: ORDER SUMMARY & PAYMENT METHOD */}
        {stage === 'confirm' && (
          <>
            <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto px-6 py-5 md:grid-cols-[1.1fr_1fr]">
              {/* Left: Itemized Cart & Pricing */}
              <div className="flex flex-col">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">
                    待结算商品清单 ({pricing.items.length} 位)
                  </span>
                  <span className="font-mono">{activeOrder?.orderId || 'GENERATING...'}</span>
                </div>

                <div className="mt-2.5 max-h-60 flex-1 divide-y divide-white/8 overflow-y-auto rounded-lg border border-white/10 bg-[#0b0e14] px-3.5">
                  {pricing.items.map((item) => (
                    <div
                      key={item.employeeId}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="mr-1.5 font-mono font-semibold text-amber-400">
                          #{item.code}
                        </span>
                        <span className="font-medium text-white">{item.name}</span>
                        <span className="ml-1.5 text-slate-500">· {item.divisionName}</span>
                      </div>
                      <span
                        className={`font-mono tabular-nums shrink-0 ${
                          item.isFreeOpen ? 'text-emerald-400' : 'text-slate-200'
                        }`}
                      >
                        {item.isFreeOpen ? '¥0.00 免费' : `¥${item.unitPrice.toFixed(2)}`}
                      </span>
                    </div>
                  ))}
                </div>

                <dl className="mt-4 space-y-1.5 border-t border-white/10 pt-3.5 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <dt>
                      商品小计（开源免费 {pricing.freeCount} 位 · 标准 {pricing.paidCount} 位）
                    </dt>
                    <dd className="font-mono tabular-nums text-slate-200">
                      ¥{pricing.subtotal.toFixed(2)}
                    </dd>
                  </div>
                  {pricing.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <dt>超市批量组合优惠（满 5 位标准员工 85 折）</dt>
                      <dd className="font-mono tabular-nums">
                        -¥{pricing.discountAmount.toFixed(2)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between border-t border-white/10 pt-2.5">
                    <dt className="text-sm font-semibold text-white">应付总额</dt>
                    <dd className="font-display text-2xl font-bold tabular-nums text-amber-400">
                      ¥{pricing.finalAmount.toFixed(2)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Right: Payment Gateway Selector + QR / API Integration Slot */}
              <div className="flex flex-col space-y-4">
                <div>
                  <span className="text-xs font-semibold text-slate-300">选择支付渠道</span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {PAYMENT_METHODS.map((pm) => {
                      const active = method === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setMethod(pm.id)}
                          className={`rounded-lg border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-amber-400 bg-amber-500/12 text-white'
                              : 'border-white/10 bg-[#151b26] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            <span
                              className="inline-block h-2 w-2 rounded-xs shrink-0"
                              style={{ backgroundColor: pm.accentHex }}
                              aria-hidden="true"
                            />
                            <span>{pm.label}</span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-400">
                            {pm.sublabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Payment QR / Gateway Preview Box */}
                <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-white/10 bg-[#0b0e14] p-4 text-center">
                  {method === 'wechat' || method === 'alipay' ? (
                    <>
                      <ProceduralQrSvg
                        payload={activeOrder?.qrPayload || `armory:${method}`}
                        accent={activeMethodMeta.accentHex}
                      />
                      <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-white">
                        <QrCode className="h-3.5 w-3.5 text-amber-400" />
                        <span>{activeMethodMeta.label}收银二维码</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        接入后端支付 API 后自动替换为真实拉起码 · 当前点击下方按钮即可体验完整结算
                      </p>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-10 w-10 text-amber-400" />
                      <div className="mt-2.5 text-xs font-semibold text-white">
                        {activeMethodMeta.label}已就绪
                      </div>
                      <p className="mt-1 max-w-[230px] text-[11px] leading-relaxed text-slate-400">
                        {method === 'card'
                          ? '已预留 Stripe / 银行卡 Checkout Session 接口，配置 VITE_PAYMENT_API_BASE 即生效。'
                          : '点击下方按钮直接模拟支付成功，进入扫码结算动画并打印超市小票。'}
                      </p>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                  <span className="truncate">
                    接口预留文件：src/services/paymentGateway.ts
                  </span>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="mx-6 mb-3 rounded-lg border border-red-400/35 bg-red-500/10 px-4 py-2 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#0d1118] px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/12 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/8 hover:text-white"
              >
                返回修改清单
              </button>

              <button
                type="button"
                onClick={handleStartSettlement}
                className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
              >
                <CreditCard className="h-4 w-4" />
                <span>
                  {pricing.finalAmount > 0
                    ? `模拟支付 ¥${pricing.finalAmount.toFixed(2)} 并开始结算`
                    : '免费核验并开始结算打包'}
                </span>
              </button>
            </div>
          </>
        )}

        {/* STAGE 2: SUPERMARKET POS SCANNER & SETTLEMENT ANIMATION */}
        {stage === 'settling' && (
          <div className="flex-1 overflow-y-auto px-6 py-7 space-y-6">
            {/* POS Scanner Visual Chamber */}
            <div className="relative overflow-hidden rounded-xl border border-cyan-400/30 bg-[#090d14] p-5">
              {/* Sweeping laser beam */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_18px_#22d3ee] animate-laser-sweep"
                aria-hidden="true"
              />

              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-cyan-300">
                  POS LASER CHECKOUT SCANNER
                </span>
                <span className="font-mono tabular-nums text-white">
                  已扫码 {scannedCount} / {pricing.items.length}
                </span>
              </div>

              {/* Scanning progress bar */}
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-cyan-400 transition-all duration-150"
                  style={{
                    width: `${Math.round(
                      (scannedCount / Math.max(1, pricing.items.length)) * 100,
                    )}%`,
                  }}
                />
              </div>

              {/* Live scanned items feed */}
              <div className="mt-4 max-h-48 divide-y divide-white/8 overflow-y-auto font-mono text-xs">
                {pricing.items.map((item, idx) => {
                  const done = idx < scannedCount;
                  const active = idx === scannedCount;
                  return (
                    <div
                      key={item.employeeId}
                      className={`flex items-center justify-between py-2 transition-opacity duration-150 ${
                        done ? 'opacity-100 text-slate-200' : active ? 'opacity-100 text-cyan-300' : 'opacity-35 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span>#{item.code}</span>
                        <span className="font-sans truncate">{item.name}</span>
                      </div>
                      <span className="shrink-0">
                        {done ? '✓ 已核验' : active ? '扫描中...' : '等待'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3-Step Settlement Pipeline Readout */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              {[
                {
                  idx: 0,
                  title: '01. 商品扫码核验',
                  desc: scannedCount >= pricing.items.length ? '全部 SKU 校验通过' : '激光逐项扫码入单',
                },
                {
                  idx: 1,
                  title: '02. 支付通道验签',
                  desc: settleStep >= 2 ? '支付网关已入账确认' : settleStep === 1 ? '正在校验支付凭证...' : '等待扫码完成',
                },
                {
                  idx: 2,
                  title: '03. 封装出纸打印小票',
                  desc: settleStep >= 3 ? '热敏小票已打印' : settleStep === 2 ? '正在生成凭证与压缩包...' : '待命',
                },
              ].map((s) => {
                const completed = settleStep > s.idx || (s.idx === 0 && scannedCount >= pricing.items.length);
                const current = settleStep === s.idx;
                return (
                  <div
                    key={s.idx}
                    className={`rounded-lg border p-3.5 transition-colors ${
                      completed
                        ? 'border-emerald-400/40 bg-emerald-500/8'
                        : current
                        ? 'border-cyan-400/45 bg-cyan-500/8'
                        : 'border-white/10 bg-[#0d1118]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold text-white">
                      <span>{s.title}</span>
                      {completed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{s.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STAGE 3: THERMAL RECEIPT PRINTOUT ANIMATION + ZIP DOWNLOAD */}
        {stage === 'receipt' && receipt && (
          <>
            <div className="flex-1 overflow-y-auto bg-[#0b0e15] px-6 py-6">
              <div className="mx-auto max-w-[390px]">
                {/* Metallic thermal printer output slot */}
                <div className="relative z-10 mx-auto h-5 w-full rounded-t-lg border border-white/15 bg-gradient-to-b from-[#273042] to-[#141923] px-4 shadow-md">
                  <div className="mx-auto mt-2.5 h-1.5 w-[92%] rounded-full bg-black shadow-inner" />
                </div>

                {/* Paper clipping mask so receipt genuinely emerges from inside the printer slot */}
                <div className="overflow-hidden px-2.5 pb-4">
                  <div
                    className="relative bg-[#faf7f0] text-slate-900 shadow-2xl transition-all duration-700 ease-out"
                    style={{
                      transform: paperEjected ? 'translateY(0)' : 'translateY(-92%)',
                      opacity: paperEjected ? 1 : 0.25,
                    }}
                  >
                    <div className="px-5 pt-5 pb-4 font-mono text-[11px] leading-relaxed">
                      {/* Supermarket Header */}
                      <div className="text-center">
                        <div className="font-display text-base font-bold tracking-wider text-slate-950">
                          ARMORY VAULT
                        </div>
                        <div className="text-[11px] font-medium text-slate-600">
                          3D 数字员工超市 · 结算凭证小票
                        </div>
                      </div>

                      <div className="my-3 border-t border-dashed border-slate-400" />

                      {/* Order Metadata */}
                      <div className="space-y-0.5 text-[11px] text-slate-700">
                        <div className="flex justify-between gap-2">
                          <span>流水单号:</span>
                          <span className="font-semibold text-slate-950">{receipt.orderId}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>交易编号:</span>
                          <span className="truncate">{receipt.transactionId}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>结算时间:</span>
                          <span>{receipt.paidAt}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>支付方式:</span>
                          <span>{receipt.methodLabel}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>员工包名:</span>
                          <span className="truncate font-semibold text-slate-950">
                            {receipt.bundleName}
                          </span>
                        </div>
                      </div>

                      <div className="my-3 border-t border-dashed border-slate-400" />

                      {/* Itemized SKUs */}
                      <div className="mb-1.5 flex justify-between text-[10px] font-bold text-slate-500">
                        <span>SKU / 数字员工</span>
                        <span>单价</span>
                      </div>
                      <div className="space-y-1">
                        {receipt.pricing.items.map((item) => (
                          <div key={item.employeeId} className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-slate-900">
                              #{item.code} {item.name}
                            </span>
                            <span className="tabular-nums shrink-0 text-slate-800">
                              {item.isFreeOpen ? '¥0.00' : `¥${item.unitPrice.toFixed(2)}`}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="my-3 border-t border-dashed border-slate-400" />

                      {/* Totals */}
                      <div className="space-y-1 text-slate-700">
                        <div className="flex justify-between">
                          <span>合计件数:</span>
                          <span className="tabular-nums">{receipt.pricing.items.length} 位</span>
                        </div>
                        <div className="flex justify-between">
                          <span>原价小计:</span>
                          <span className="tabular-nums">¥{receipt.pricing.subtotal.toFixed(2)}</span>
                        </div>
                        {receipt.pricing.discountAmount > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>批量组合优惠:</span>
                            <span className="tabular-nums">
                              -¥{receipt.pricing.discountAmount.toFixed(2)}
                            </span>
                          </div>
                        )}
                        <div className="flex items-baseline justify-between pt-1.5 text-sm font-bold text-slate-950">
                          <span>实付金额 (PAID):</span>
                          <span className="tabular-nums">
                            ¥{receipt.pricing.finalAmount.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="my-3 border-t border-dashed border-slate-400" />

                      {/* Barcode + Verification Stamp */}
                      <ReceiptBarcodeSvg code={receipt.orderId} />
                      <div className="mt-1.5 text-center text-[10px] tracking-widest text-slate-500">
                        VERIFY · {receipt.verificationHash} · THANK YOU
                      </div>
                    </div>

                    {/* Authentic serrated zig-zag thermal paper tear edge */}
                    <svg
                      viewBox="0 0 360 12"
                      preserveAspectRatio="none"
                      className="block h-3 w-full text-[#faf7f0]"
                      aria-hidden="true"
                    >
                      <path
                        d={Array.from({ length: 24 }, (_, i) => {
                          const x1 = i * 15;
                          const x2 = x1 + 7.5;
                          const x3 = x1 + 15;
                          return i === 0 ? `M0,0 L${x2},11 L${x3},0` : `L${x2},11 L${x3},0`;
                        }).join(' ') + ' L360,0 L0,0 Z'}
                        fill="currentColor"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Post-Receipt Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0d1118] px-6 py-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyReceipt}
                  className="flex items-center gap-1.5 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/8 whitespace-nowrap"
                >
                  {copiedReceipt ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedReceipt ? '已复制小票' : '复制小票文本'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/8 whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>打印小票</span>
                </button>
              </div>

              <button
                type="button"
                disabled={downloadingZip}
                onClick={handleDownloadBundle}
                className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap"
              >
                {downloadedFile ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>再次下载员工包 (.zip)</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>{downloadingZip ? '正在封装压缩包...' : '立即下载员工超市包 (.zip)'}</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
