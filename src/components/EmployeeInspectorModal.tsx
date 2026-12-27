import React, { useState } from 'react';
import { BookOpen, Check, CheckSquare, ClipboardList, Copy, FileCode2, Minus, Plus, X } from 'lucide-react';
import { ZONE_MAP } from '../data/armoryCatalog';
import { DigitalEmployee, PickListItem } from '../types/armory';

interface EmployeeInspectorModalProps {
  employee: DigitalEmployee | null;
  isSelected: boolean;
  pickListItem?: PickListItem | null;
  bayCode?: string;
  onClose: () => void;
  onToggleSelect: (employeeId: string) => void;
  onOpenGuide: (tab?: 'usage' | 'tuning' | 'enterprise' | 'personal') => void;
}

export const EmployeeInspectorModal: React.FC<EmployeeInspectorModalProps> = ({
  employee,
  isSelected,
  pickListItem,
  bayCode,
  onClose,
  onToggleSelect,
  onOpenGuide,
}) => {
  const [showPrompt, setShowPrompt] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!employee) return null;

  const zone = ZONE_MAP[employee.zoneId];

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(employee.systemPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored safely
    }
  };

  return (
    <aside
      aria-label="数字员工能力详情"
      className="sci-hud sci-corner-frame fixed right-5 top-20 bottom-24 z-30 flex w-[min(430px,calc(100vw-40px))] flex-col overflow-hidden rounded-xl"
    >
      {/* Top header */}
      <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            {employee.code && (
              <>
                <span className="font-mono font-semibold text-amber-400">#{employee.code}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-mono font-semibold" style={{ color: zone?.accentHex || '#f59e0b' }}>
              {bayCode || zone?.code}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{employee.divisionName || zone?.name}</span>
            {employee.isFreeOpen && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400 whitespace-nowrap">免费开放全文</span>
              </>
            )}
          </div>
          <h2 className="mt-1.5 font-display text-xl font-semibold text-white">
            {employee.name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">{employee.roleTitle}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭详情面板"
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/8 hover:text-white shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {pickListItem && (
          <div className="rounded-lg border border-cyan-400/30 bg-cyan-500/8 px-4 py-3 text-xs">
            <div className="flex items-center justify-between gap-2 text-cyan-300">
              <span className="flex items-center gap-1.5 font-semibold">
                <ClipboardList className="h-3.5 w-3.5" />
                <span>领料单适配目标 · {pickListItem.roleInSquad}</span>
              </span>
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                {pickListItem.matchScore}% 适配
              </span>
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-200">{pickListItem.reason}</p>
          </div>
        )}

        <p className="text-sm leading-relaxed text-slate-300">{employee.summary}</p>

        {/* Key specifications table (clean typographic dividers, no pills) */}
        <dl className="divide-y divide-white/8 border-y border-white/8 text-xs">
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-slate-400">推荐模型</dt>
            <dd className="font-medium text-slate-100 text-right">{employee.recommendedModel}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-slate-400">提示词体积</dt>
            <dd className="font-mono tabular-nums text-slate-200">
              约 {employee.tokenEstimate.toLocaleString()} tokens
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5">
            <dt className="text-slate-400">仓库路径</dt>
            <dd className="font-mono text-slate-300 truncate max-w-[240px]" title={employee.sourcePath}>
              {employee.sourcePath}
            </dd>
          </div>
        </dl>

        {/* Core Capabilities */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400">核心岗位能力</h3>
          <ul className="mt-2.5 space-y-2 text-sm text-slate-200">
            {employee.capabilities.map((cap, idx) => (
              <li key={idx} className="flex items-baseline gap-2.5">
                <span className="font-mono text-xs text-amber-400 tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{cap}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Declared Tools (clean unboxed text with separators) */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400">所需工具与权限声明</h3>
          <p className="mt-2 font-mono text-xs leading-relaxed text-slate-300">
            {employee.tools.join('  /  ')}
          </p>
        </div>

        {/* Raw System Prompt toggle */}
        <div className="border-t border-white/10 pt-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPrompt((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              <FileCode2 className="h-3.5 w-3.5 text-amber-400" />
              <span>{showPrompt ? '收起完整指令定义' : '预览完整 SKILL / Prompt 定义'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? '已复制' : '复制'}</span>
            </button>
          </div>

          {showPrompt && (
            <pre className="mt-3 max-h-56 overflow-auto rounded-lg border border-white/10 bg-[#0b0e14] p-3.5 font-mono text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
              {employee.systemPrompt}
            </pre>
          )}
        </div>

        {/* General-capability notice & KB guide link */}
        <div className="rounded-lg border border-amber-400/25 bg-amber-500/8 px-3.5 py-3 text-xs leading-relaxed text-slate-300">
          <span className="font-medium text-amber-300">通用能力提示：</span>
          本角色为通用职能 Skill 模板，建议下载后喂入业务/个人知识库并做个性化调优。
          <button
            type="button"
            onClick={() => onOpenGuide('tuning')}
            className="mt-1.5 flex items-center gap-1 font-medium text-cyan-300 hover:text-cyan-200 transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>查看调教方法与知识库接驳指南</span>
          </button>
        </div>
      </div>

      {/* Action footer */}
      <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#0d1118] px-6 py-4">
        <span className="text-xs text-slate-400">
          {pickListItem
            ? isSelected
              ? '已完成领料单该项拿货并勾选'
              : '点击拿取后将自动勾选领料单'
            : isSelected
            ? '当前已装配至打包清单'
            : '加入后将在打包台实时汇总'}
        </span>

        <button
          type="button"
          onClick={() => onToggleSelect(employee.id)}
          className={`flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            isSelected
              ? 'border border-white/15 bg-white/8 text-slate-200 hover:bg-red-500/15 hover:border-red-400/40 hover:text-red-200'
              : pickListItem
              ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
              : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
          }`}
        >
          {isSelected ? (
            <>
              <Minus className="h-3.5 w-3.5" />
              <span>{pickListItem ? '放回货架（取消勾选）' : '移出清单'}</span>
            </>
          ) : pickListItem ? (
            <>
              <CheckSquare className="h-3.5 w-3.5" />
              <span>拿取商品并勾选</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>加入打包清单</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
