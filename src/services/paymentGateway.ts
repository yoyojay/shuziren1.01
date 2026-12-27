import { BundleConfig, DigitalEmployee } from '../types/armory';

export type PaymentMethodId = 'wechat' | 'alipay' | 'card' | 'sandbox';

export interface PaymentMethodMeta {
  id: PaymentMethodId;
  label: string;
  sublabel: string;
  accentHex: string;
}

export const PAYMENT_METHODS: PaymentMethodMeta[] = [
  {
    id: 'wechat',
    label: '微信支付',
    sublabel: 'Native 扫码 / JSAPI 预留接口',
    accentHex: '#10b981',
  },
  {
    id: 'alipay',
    label: '支付宝',
    sublabel: '当面付 / 网页收银台预留接口',
    accentHex: '#38bdf8',
  },
  {
    id: 'card',
    label: 'Stripe / 银行卡',
    sublabel: 'Checkout Session 预留接口',
    accentHex: '#818cf8',
  },
  {
    id: 'sandbox',
    label: '测试模拟通道',
    sublabel: '演示结算动画与小票出纸',
    accentHex: '#f59e0b',
  },
];

/**
 * Payment Gateway Configuration
 * 配置 VITE_PAYMENT_API_BASE 环境变量后，前端会自动切换为调用你的真实后端支付 API：
 *   POST {VITE_PAYMENT_API_BASE}/orders/create   -> 创建支付订单并返回 payUrl / qrCodeUrl
 *   GET  {VITE_PAYMENT_API_BASE}/orders/:id      -> 轮询支付回调状态
 */
export const PAYMENT_CONFIG = {
  API_BASE_URL: (import.meta.env.VITE_PAYMENT_API_BASE as string | undefined) || '',
  CURRENCY: 'CNY',
  CURRENCY_SYMBOL: '¥',
  UNIT_PRICE_CNY: 9.9,
  BULK_DISCOUNT_THRESHOLD: 5,
  BULK_DISCOUNT_RATE: 0.85,
};

export interface CheckoutLineItem {
  employeeId: string;
  code: string;
  name: string;
  divisionName: string;
  isFreeOpen: boolean;
  unitPrice: number;
}

export interface CheckoutPricingSummary {
  items: CheckoutLineItem[];
  freeCount: number;
  paidCount: number;
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  finalAmount: number;
}

export interface PaymentOrder {
  orderId: string;
  method: PaymentMethodId;
  amount: number;
  currency: string;
  status: 'PENDING' | 'PAID';
  qrPayload: string;
  apiMode: 'live-api' | 'sandbox-hook';
  createdAt: string;
}

export interface PaymentReceipt {
  orderId: string;
  transactionId: string;
  bundleName: string;
  runtime: string;
  orchestrationMode: string;
  method: PaymentMethodId;
  methodLabel: string;
  paidAt: string;
  pricing: CheckoutPricingSummary;
  verificationHash: string;
  apiMode: 'live-api' | 'sandbox-hook';
}

export function calculateCheckoutPricing(employees: DigitalEmployee[]): CheckoutPricingSummary {
  const items: CheckoutLineItem[] = employees.map((emp, idx) => {
    const isFreeOpen = Boolean(emp.isFreeOpen);
    return {
      employeeId: emp.id,
      code: emp.code || String(idx + 1).padStart(3, '0'),
      name: emp.name,
      divisionName: emp.divisionName || emp.zoneId,
      isFreeOpen,
      unitPrice: isFreeOpen ? 0 : PAYMENT_CONFIG.UNIT_PRICE_CNY,
    };
  });

  const freeCount = items.filter((i) => i.isFreeOpen).length;
  const paidCount = items.length - freeCount;
  const subtotal = Number(items.reduce((sum, i) => sum + i.unitPrice, 0).toFixed(2));
  const qualifiesForBulk = paidCount >= PAYMENT_CONFIG.BULK_DISCOUNT_THRESHOLD;
  const discountRate = qualifiesForBulk ? PAYMENT_CONFIG.BULK_DISCOUNT_RATE : 1;
  const finalAmount = Number((subtotal * discountRate).toFixed(2));
  const discountAmount = Number((subtotal - finalAmount).toFixed(2));

  return {
    items,
    freeCount,
    paidCount,
    subtotal,
    discountRate,
    discountAmount,
    finalAmount,
  };
}

function generateOrderNo(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `AV${y}${m}${d}-${rand}`;
}

function generateHash(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Step 1: Create Payment Order (Real API hook with automatic sandbox fallback)
 */
export async function createPaymentOrder(
  employees: DigitalEmployee[],
  bundleConfig: BundleConfig,
  method: PaymentMethodId,
): Promise<PaymentOrder> {
  const pricing = calculateCheckoutPricing(employees);
  const orderId = generateOrderNo();

  if (PAYMENT_CONFIG.API_BASE_URL && method !== 'sandbox') {
    const res = await fetch(`${PAYMENT_CONFIG.API_BASE_URL.replace(/\/$/, '')}/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId,
        method,
        amount: pricing.finalAmount,
        currency: PAYMENT_CONFIG.CURRENCY,
        bundleName: bundleConfig.name,
        skuCodes: pricing.items.map((i) => i.code),
      }),
    });
    if (!res.ok) {
      throw new Error(`支付下单接口返回异常 (${res.status})`);
    }
    const data = (await res.json()) as Partial<PaymentOrder>;
    return {
      orderId: data.orderId || orderId,
      method,
      amount: data.amount ?? pricing.finalAmount,
      currency: data.currency || PAYMENT_CONFIG.CURRENCY,
      status: data.status || 'PENDING',
      qrPayload: data.qrPayload || `armory://pay/${orderId}`,
      apiMode: 'live-api',
      createdAt: new Date().toLocaleString('zh-CN', { hour12: false }),
    };
  }

  return {
    orderId,
    method,
    amount: pricing.finalAmount,
    currency: PAYMENT_CONFIG.CURRENCY,
    status: 'PENDING',
    qrPayload: `armory-vault://checkout?order=${orderId}&method=${method}&amt=${pricing.finalAmount.toFixed(2)}`,
    apiMode: 'sandbox-hook',
    createdAt: new Date().toLocaleString('zh-CN', { hour12: false }),
  };
}

/**
 * Step 2: Confirm Payment & Issue Supermarket Receipt (Real API hook with sandbox fallback)
 */
export async function confirmPaymentAndIssueReceipt(
  order: PaymentOrder,
  employees: DigitalEmployee[],
  bundleConfig: BundleConfig,
): Promise<PaymentReceipt> {
  const pricing = calculateCheckoutPricing(employees);
  const methodMeta = PAYMENT_METHODS.find((m) => m.id === order.method);
  const paidAt = new Date().toLocaleString('zh-CN', { hour12: false });

  if (PAYMENT_CONFIG.API_BASE_URL && order.apiMode === 'live-api') {
    const res = await fetch(
      `${PAYMENT_CONFIG.API_BASE_URL.replace(/\/$/, '')}/orders/${encodeURIComponent(order.orderId)}`,
    );
    if (!res.ok) {
      throw new Error(`支付状态查询接口异常 (${res.status})`);
    }
    const data = (await res.json()) as { paid?: boolean; transactionId?: string };
    if (!data.paid) {
      throw new Error('支付尚未完成，请扫码确认后重试');
    }
    return {
      orderId: order.orderId,
      transactionId: data.transactionId || `TXN-${order.orderId}`,
      bundleName: bundleConfig.name || 'my-digital-employee-squad',
      runtime: bundleConfig.runtime,
      orchestrationMode: bundleConfig.orchestrationMode,
      method: order.method,
      methodLabel: methodMeta?.label || order.method,
      paidAt,
      pricing,
      verificationHash: generateHash(`${order.orderId}:${paidAt}:${pricing.finalAmount}`),
      apiMode: 'live-api',
    };
  }

  return {
    orderId: order.orderId,
    transactionId: `TXN-${Date.now().toString(36).toUpperCase()}`,
    bundleName: bundleConfig.name || 'my-digital-employee-squad',
    runtime: bundleConfig.runtime,
    orchestrationMode: bundleConfig.orchestrationMode,
    method: order.method,
    methodLabel: methodMeta?.label || order.method,
    paidAt,
    pricing,
    verificationHash: generateHash(`${order.orderId}:${paidAt}:${pricing.items.length}`),
    apiMode: 'sandbox-hook',
  };
}

export function buildReceiptPlainText(receipt: PaymentReceipt): string {
  const lines = [
    '========================================',
    '       ARMORY VAULT 数字员工超市',
    '           结算凭证 / 收银小票',
    '========================================',
    `流水单号: ${receipt.orderId}`,
    `交易编号: ${receipt.transactionId}`,
    `结算时间: ${receipt.paidAt}`,
    `支付方式: ${receipt.methodLabel}`,
    `员工包名: ${receipt.bundleName}`,
    '----------------------------------------',
    'SKU编号  数字员工名称             金额',
    '----------------------------------------',
    ...receipt.pricing.items.map((item) => {
      const priceText = item.isFreeOpen ? '¥0.00(免费)' : `¥${item.unitPrice.toFixed(2)}`;
      return `#${item.code.padEnd(6, ' ')} ${item.name.slice(0, 14).padEnd(14, ' ')} ${priceText}`;
    }),
    '----------------------------------------',
    `商品件数: ${receipt.pricing.items.length} 位 (含 ${receipt.pricing.freeCount} 位开源免费)`,
    `商品原价: ¥${receipt.pricing.subtotal.toFixed(2)}`,
    ...(receipt.pricing.discountAmount > 0
      ? [`批量优惠: -¥${receipt.pricing.discountAmount.toFixed(2)} (满5件85折)`]
      : []),
    `实付金额: ¥${receipt.pricing.finalAmount.toFixed(2)}`,
    `核验码  : ${receipt.verificationHash}`,
    '========================================',
    '感谢光临 Armory Vault 3D 数字员工超市',
  ];
  return lines.join('\n');
}
