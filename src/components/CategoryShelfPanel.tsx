import React from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Plus,
  X,
} from 'lucide-react';
import { ARMORY_DIVISIONS, ZONE_MAP } from '../data/armoryCatalog';
import { BayCameraMeta } from '../scene/builders';
import { DigitalEmployee, ZoneId } from '../types/armory';

interface CategoryShelfPanelProps {
  open: boolean;
  zoneId: ZoneId | null;
  bays: BayCameraMeta[];
  activeBayIndex: number;
  employees: DigitalEmployee[];
  selectedIds: string[];
  pickListIds: string[];
  onSelectBay: (bayIndex: number) => void;
  onInspectEmployee: (employeeId: string) => void;
  onTogglePick: (employeeId: string) => void;
  onHoverEmployee: (employeeId: string | null) => void;
  onClose: () => void;
}

export const CategoryShelfPanel: React.FC<CategoryShelfPanelProps> = ({
  open,
  zoneId,
  bays,
  activeBayIndex,
  employees,
  selectedIds,
  pickListIds,
  onSelectBay,
  onInspectEmployee,
  onTogglePick,
  onHoverEmployee,
  onClose,
}) => {
  if (!open || !zoneId || bays.length === 0) return null;

  const zone = ZONE_MAP[zoneId];
  const currentBay = bays[Math.min(activeBayIndex, bays.length - 1)] || bays[0];
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const bayEmployees = currentBay.employeeIds
    .map((id) => empMap.get(id))
    .filter((e): e is DigitalEmployee => Boolean(e));

  const zoneDivisions = ARMORY_DIVISIONS.filter((d) => d.zoneId === zoneId);

  const handleJumpDivision = (divisionId: string) => {
    const idx = bays.findIndex((b) => b.divisionIds.includes(divisionId));
    if (idx >= 0) {
      onSelectBay(idx);
    }
  };

  return (
    <aside
      aria-label="当前货架商品挑选面板"
      className="sci-hud sci-corner-frame fixed right-5 top-20 bottom-28 z-20 flex w-[min(350px,calc(100vw-40px))] flex-col overflow-hidden rounded-xl"
    >
      {/* Header */}
      <div className="border-b border-white/10 px-4 py-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span
                className="font-mono font-semibold"
                style={{ color: zone?.accentHex || '#f59e0b' }}
              >
                {currentBay.bayCode}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{zone?.name}</span>
            </div>
            <h3 className="mt-0.5 text-sm font-semibold text-white">
              当前正对货架（{bayEmployees.length} 位）
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="收起本架清单"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/8 hover:text-white shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-division quick-jump buttons inside this major category */}
        {zoneDivisions.length > 1 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {zoneDivisions.map((div) => {
              const isOnCurrentBay = currentBay.divisionIds.includes(div.id);
              return (
                <button
                  key={div.id}
                  type="button"
                  onClick={() => handleJumpDivision(div.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    isOnCurrentBay
                      ? 'bg-white/15 text-white'
                      : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                  }`}
                >
                  {div.nameZh} ({div.count})
                </button>
              );
            })}
          </div>
        )}

        {/* Bay switcher strip */}
        {bays.length > 1 && (
          <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-white/8 pt-2.5">
            <button
              type="button"
              disabled={activeBayIndex <= 0}
              onClick={() => onSelectBay(Math.max(0, activeBayIndex - 1))}
              className="flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/8 disabled:opacity-35 whitespace-nowrap"
            >
              <ChevronLeft className="h-3 w-3" />
              <span>上一架</span>
            </button>

            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {activeBayIndex + 1} / {bays.length}
            </span>

            <button
              type="button"
              disabled={activeBayIndex >= bays.length - 1}
              onClick={() => onSelectBay(Math.min(bays.length - 1, activeBayIndex + 1))}
              className="flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-300 hover:bg-white/8 disabled:opacity-35 whitespace-nowrap"
            >
              <span>下一架</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {/* 12 items standing directly on the shelf bay in front of the camera */}
      <div className="flex-1 divide-y divide-white/8 overflow-y-auto">
        {bayEmployees.map((emp) => {
          const isSelected = selectedIds.includes(emp.id);
          const isPickTarget = !isSelected && pickListIds.includes(emp.id);
          return (
            <div
              key={emp.id}
              onMouseEnter={() => onHoverEmployee(emp.id)}
              onMouseLeave={() => onHoverEmployee(null)}
              className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors ${
                isPickTarget
                  ? 'bg-cyan-500/8 hover:bg-cyan-500/14'
                  : isSelected
                  ? 'bg-amber-500/7 hover:bg-amber-500/12'
                  : 'hover:bg-white/5'
              }`}
            >
              <button
                type="button"
                onClick={() => onInspectEmployee(emp.id)}
                className="min-w-0 flex-1 text-left focus-visible:outline-none"
              >
                <div className="flex items-baseline gap-1.5 text-xs">
                  {emp.code && (
                    <span className="font-mono font-semibold text-amber-400 shrink-0">
                      #{emp.code}
                    </span>
                  )}
                  <span className="truncate font-medium text-white">{emp.name}</span>
                  {isPickTarget && (
                    <span className="text-[11px] font-medium text-cyan-300 shrink-0">
                      · 领料目标
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {emp.divisionName || zone?.name} · {emp.summary}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onTogglePick(emp.id)}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-amber-500/20 text-amber-300 hover:bg-red-500/20 hover:text-red-200'
                    : isPickTarget
                    ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                    : 'border border-white/12 bg-white/5 text-slate-200 hover:bg-amber-500 hover:border-amber-500 hover:text-slate-950'
                }`}
              >
                {isSelected ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>已拿</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3 w-3" />
                    <span>拿取</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 border-t border-white/10 bg-[#0d1118] px-4 py-2 text-[11px] text-slate-400">
        <Layers className="h-3 w-3 text-slate-500 shrink-0" />
        <span className="truncate">悬停列表高亮 3D 货架产品 · 点击名称看详情</span>
      </div>
    </aside>
  );
};
