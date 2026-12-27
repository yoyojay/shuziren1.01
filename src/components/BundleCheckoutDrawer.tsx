import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Check,
  Copy,
  CreditCard,
  FileText,
  Package,
  Trash2,
  X,
} from 'lucide-react';
import { ZONE_MAP } from '../data/armoryCatalog';
import {
  buildSkuOrderSummary,
  generateBundleFiles,
} from '../services/bundlePackager';
import { calculateCheckoutPricing } from '../services/paymentGateway';
import {
  BundleConfig,
  DigitalEmployee,
  OrchestrationMode,
  RepoSourceState,
  SavedBundle,
  TargetRuntime,
} from '../types/armory';

interface BundleCheckoutDrawerProps {
  open: boolean;
  initialTab?: 'builder' | 'saved';
  selectedEmployees: DigitalEmployee[];
  allEmployees: DigitalEmployee[];
  repoSource: RepoSourceState;
  savedBundles: SavedBundle[];
  bundleConfig: BundleConfig;
  onUpdateConfig: (next: BundleConfig) => void;
  onRemoveEmployee: (employeeId: string) => void;
  onClearAll: () => void;
  onSaveBundle: () => void;
  onLoadSavedBundle: (bundle: SavedBundle) => void;
  onDeleteSavedBundle: (bundleId: string) => void;
  onStartPaymentCheckout: () => void;
  onOpenGuide: (tab?: 'usage' | 'tuning' | 'enterprise' | 'personal') => void;
  onClose: () => void;
}

export const BundleCheckoutDrawer: React.FC<BundleCheckoutDrawerProps> = ({
  open,
  initialTab = 'builder',
  selectedEmployees,
  allEmployees,
  repoSource,
  savedBundles,
  bundleConfig,
  onUpdateConfig,
  onRemoveEmployee,
  onClearAll,
  onSaveBundle,
  onLoadSavedBundle,
  onDeleteSavedBundle,
  onStartPaymentCheckout,
  onOpenGuide,
  onClose,
}) => {
  const [tab, setTab] = useState<'builder' | 'preview' | 'saved'>(initialTab);
  const [activeFilePath, setActiveFilePath] = useState<string>('AGENTS.md');
  const [copiedFile, setCopiedFile] = useState(false);
  const [copiedSku, setCopiedSku] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync tab when drawer opens explicitly to 'saved'
  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  const generatedFiles = useMemo(() => {
    if (selectedEmployees.length === 0) return [];
    return generateBundleFiles(selectedEmployees, bundleConfig, repoSource);
  }, [selectedEmployees, bundleConfig, repoSource]);

  const activeFile =
    generatedFiles.find((f) => f.path === activeFilePath) || generatedFiles[0] || null;

  const totalTokens = useMemo(
    () => selectedEmployees.reduce((sum, e) => sum + e.tokenEstimate, 0),
    [selectedEmployees],
  );

  const pricing = useMemo(
    () => calculateCheckoutPricing(selectedEmployees),
    [selectedEmployees],
  );

  if (!open) return null;

  const handleCopyCurrentFile = async () => {
    const fileToCopy = activeFile || generatedFiles.find((f) => f.path === 'AGENTS.md');
    if (!fileToCopy) return;
    try {
      await navigator.clipboard.writeText(fileToCopy.content);
      setCopiedFile(true);
      setTimeout(() => setCopiedFile(false), 1800);
    } catch {
      // Safe ignore
    }
  };

  const handleCopySkuList = async () => {
    if (selectedEmployees.length === 0) return;
    try {
      const text = buildSkuOrderSummary(selectedEmployees, bundleConfig.name || '数字员工能力包');
      await navigator.clipboard.writeText(text);
      setCopiedSku(true);
      setTimeout(() => setCopiedSku(false), 1800);
    } catch {
      // Safe ignore
    }
  };

  const handleSaveScheme = () => {
    if (selectedEmployees.length === 0) return;
    onSaveBundle();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#05080f]/70">
      <div className="flex h-full w-[min(780px,100vw)] flex-col border-l border-cyan-400/25 bg-[#0b101a] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Package className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                员工超市打包结算台
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                已选 {selectedEmployees.length} 位数字员工 · 约 {totalTokens.toLocaleString()} tokens
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭打包台"
            className="rounded-lg p-2 text-slate-400 hover:bg-white/8 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex items-center gap-1 border-b border-white/10 px-6 py-2.5 bg-[#0d1118]">
          <button
            type="button"
            onClick={() => setTab('builder')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'builder'
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            打包配置与清单 ({selectedEmployees.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('preview')}
            disabled={selectedEmployees.length === 0}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
              tab === 'preview'
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            产物文件预览 ({generatedFiles.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'saved'
                ? 'bg-white/14 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            已存打包方案 ({savedBundles.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === 'builder' && (
            <div className="space-y-6">
              {selectedEmployees.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 py-14 text-center px-6">
                  <Package className="mx-auto h-9 w-9 text-slate-500" />
                  <h3 className="mt-3 font-display text-base font-semibold text-white">
                    打包台还是空的
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                    返回 3D 仓库点击两侧货架上的数字员工舱，或打开「能力目录」一键装配场景套餐，即可在这里打包导出为完整的员工超市 ZIP 包。
                  </p>
                </div>
              ) : (
                <>
                  {/* General-capability notice & KB guide entry */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-400/25 bg-amber-500/8 px-4 py-3 text-xs">
                    <span className="text-slate-200 leading-relaxed">
                      <strong className="text-amber-300">通用能力说明：</strong>
                      打包产物含通用职能 Skill 与 <code className="text-cyan-300">USAGE-GUIDE.md</code>，落地前建议喂入自有数据并接驳知识库。
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenGuide('enterprise')}
                      className="flex items-center gap-1 font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>查看调教与接驳指南</span>
                    </button>
                  </div>

                  {/* Package Metadata Config */}
                  <section className="space-y-4">
                    <h3 className="text-xs font-semibold text-slate-400">1. 能力包基础配置</h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="text-xs text-slate-300">员工团队包名称</span>
                        <input
                          type="text"
                          value={bundleConfig.name}
                          onChange={(e) =>
                            onUpdateConfig({ ...bundleConfig, name: e.target.value })
                          }
                          placeholder="例如：my-ai-product-squad"
                          className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs text-slate-300">目标运行环境</span>
                        <select
                          value={bundleConfig.runtime}
                          onChange={(e) =>
                            onUpdateConfig({
                              ...bundleConfig,
                              runtime: e.target.value as TargetRuntime,
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="claude-cursor">Claude Code / Cursor / Windsurf</option>
                          <option value="multi-agent-framework">CrewAI / AutoGen / OpenClaw</option>
                          <option value="mcp-json">标准 MCP & JSON 注册清单</option>
                          <option value="universal-markdown">通用 Markdown System Prompts</option>
                        </select>
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-xs text-slate-300">团队职责简述（写入 README 与 AGENTS.md）</span>
                      <input
                        type="text"
                        value={bundleConfig.description}
                        onChange={(e) =>
                          onUpdateConfig({ ...bundleConfig, description: e.target.value })
                        }
                        placeholder="描述这套数字员工组合面向的业务场景与交付目标..."
                        className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    {/* Orchestration Mode */}
                    <div>
                      <span className="text-xs text-slate-300">多员工协作编排模式</span>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {(
                          [
                            ['orchestrator', '主控路由模式', '总控拆解并按需派发'],
                            ['pipeline', '流水线接力', '上游交付自动流转下游'],
                            ['parallel', '并行专家组', '多角色独立评审后汇总'],
                          ] as Array<[OrchestrationMode, string, string]>
                        ).map(([mode, label, desc]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              onUpdateConfig({ ...bundleConfig, orchestrationMode: mode })
                            }
                            className={`rounded-lg border p-3 text-left transition-colors ${
                              bundleConfig.orchestrationMode === mode
                                ? 'border-amber-400 bg-amber-500/12 text-white'
                                : 'border-white/10 bg-[#151a24] text-slate-300 hover:border-white/20'
                            }`}
                          >
                            <div className="text-xs font-semibold">{label}</div>
                            <div className="mt-0.5 text-[11px] text-slate-400">{desc}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={bundleConfig.includeInstallScript}
                        onChange={(e) =>
                          onUpdateConfig({
                            ...bundleConfig,
                            includeInstallScript: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded border-white/20 bg-[#0b0e14] accent-amber-500"
                      />
                      <span>附带一键安装脚本 (install.sh，可直接部署至目标项目目录)</span>
                    </label>
                  </section>

                  {/* Selected Employees Roster */}
                  <section className="border-t border-white/10 pt-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-slate-400">
                        2. 已装入数字员工 ({selectedEmployees.length})
                      </h3>
                      <button
                        type="button"
                        onClick={onClearAll}
                        className="text-xs text-slate-400 hover:text-red-300 transition-colors"
                      >
                        清空全部
                      </button>
                    </div>

                    <div className="mt-3 divide-y divide-white/8 border-y border-white/8">
                      {selectedEmployees.map((emp, idx) => {
                        const zone = ZONE_MAP[emp.zoneId];
                        return (
                          <div
                            key={emp.id}
                            className="flex items-center justify-between gap-4 py-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs text-slate-400">
                                <span className="font-mono tabular-nums text-amber-400 font-semibold">
                                  {emp.code ? `#${emp.code}` : String(idx + 1).padStart(2, '0')}
                                </span>
                                <span style={{ color: zone?.accentHex }}>{zone?.code}</span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{emp.divisionName || zone?.name}</span>
                                {emp.isFreeOpen && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-emerald-400 whitespace-nowrap">完整全文</span>
                                  </>
                                )}
                              </div>
                              <div className="mt-0.5 text-sm font-medium text-white">
                                {emp.name}
                                <span className="ml-2 text-xs font-normal text-slate-400">
                                  {emp.roleTitle}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveEmployee(emp.id)}
                              aria-label={`移除 ${emp.name}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/15 hover:text-red-300 transition-colors shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </>
              )}
            </div>
          )}

          {tab === 'preview' && activeFile && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[210px_1fr] h-full min-h-[420px]">
              {/* File tree */}
              <div className="space-y-1 border-r border-white/10 pr-3">
                <div className="pb-2 text-xs font-semibold text-slate-400">打包产物清单</div>
                {generatedFiles.map((f) => (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => setActiveFilePath(f.path)}
                    className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left font-mono text-xs transition-colors ${
                      activeFile.path === f.path
                        ? 'bg-amber-500/16 text-amber-300'
                        : 'text-slate-400 hover:bg-white/6 hover:text-slate-200'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{f.path}</span>
                  </button>
                ))}
              </div>

              {/* Code preview */}
              <div className="flex flex-col overflow-hidden rounded-lg border border-white/10 bg-[#0b0e14]">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                  <span className="font-mono text-xs text-slate-300">{activeFile.path}</span>
                  <button
                    type="button"
                    onClick={handleCopyCurrentFile}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                  >
                    {copiedFile ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedFile ? '已复制' : '复制文件内容'}</span>
                  </button>
                </div>
                <pre className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                  {activeFile.content}
                </pre>
              </div>
            </div>
          )}

          {tab === 'saved' && (
            <div className="space-y-3">
              {savedBundles.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 py-14 text-center">
                  <Bookmark className="mx-auto h-8 w-8 text-slate-500" />
                  <p className="mt-3 text-sm text-slate-300">暂无保存的历史打包方案</p>
                  <p className="mt-1 text-xs text-slate-500">
                    在「打包配置」页点击「存为方案」，即可随时复用你组装好的数字员工超市包。
                  </p>
                </div>
              ) : (
                savedBundles.map((bundle) => {
                  const matchedCount = bundle.employeeIds.filter((id) =>
                    allEmployees.some((e) => e.id === id),
                  ).length;
                  return (
                    <div
                      key={bundle.id}
                      className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#151a24] px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-white truncate">{bundle.name}</h4>
                        <p className="mt-0.5 text-xs text-slate-400 truncate">
                          {matchedCount} 位员工 · {bundle.runtime} · 保存于 {bundle.createdAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadSavedBundle(bundle);
                            setTab('builder');
                          }}
                          className="rounded-lg bg-amber-500/18 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/28"
                        >
                          载入到打包台
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedBundle(bundle.id)}
                          aria-label="删除方案"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Sticky Checkout Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0d1118] px-6 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedEmployees.length === 0}
              onClick={handleSaveScheme}
              className="flex items-center gap-1.5 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/8 disabled:opacity-40 whitespace-nowrap"
            >
              {savedNotice ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Bookmark className="h-3.5 w-3.5" />
              )}
              <span>{savedNotice ? '已存方案' : '存为方案'}</span>
            </button>

            <button
              type="button"
              disabled={selectedEmployees.length === 0}
              onClick={handleCopySkuList}
              className="flex items-center gap-1.5 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/8 disabled:opacity-40 whitespace-nowrap"
            >
              {copiedSku ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedSku ? '已复制编号清单' : '复制选购编号'}</span>
            </button>

            <button
              type="button"
              disabled={selectedEmployees.length === 0}
              onClick={handleCopyCurrentFile}
              className="flex items-center gap-1.5 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/8 disabled:opacity-40 whitespace-nowrap"
            >
              {copiedFile ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedFile ? '已复制 AGENTS.md' : '复制 AGENTS.md'}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={selectedEmployees.length === 0}
            onClick={onStartPaymentCheckout}
            className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-40 whitespace-nowrap"
          >
            <CreditCard className="h-4 w-4" />
            <span>
              一键结算支付并打包（¥{pricing.finalAmount.toFixed(2)}）
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
