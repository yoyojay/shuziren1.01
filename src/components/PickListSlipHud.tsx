import React, { useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  MapPin,
  Package,
  RefreshCw,
  Square,
  X,
} from 'lucide-react';
import { ZONE_MAP } from '../data/armoryCatalog';
import { DigitalEmployee, RequisitionSlip } from '../types/armory';

interface PickListSlipHudProps {
  slip: RequisitionSlip | null;
  employees: DigitalEmployee[];
  selectedIds: string[];
  podBayMap: Record<string, string>;
  onLocatePod: (employeeId: string) => void;
  onTogglePick: (employeeId: string) => void;
  onOpenReception: () => void;
  onDiscardSlip: () => void;
  onGoToPackaging: () => void;
}

export const PickListSlipHud: React.FC<PickListSlipHudProps> = ({
  slip,
  employees,
  selectedIds,
  podBayMap,
  onLocatePod,
  onTogglePick,
  onOpenReception,
  onDiscardSlip,
  onGoToPackaging,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  if (!slip) return null;

  const employeeMap = new Map(employees.map((e) => [e.id, e]));
  const totalCount = slip.items.length;
  const pickedCount = slip.items.filter((item) => selectedIds.includes(item.employeeId)).length;
  const allDone = totalCount > 0 && pickedCount === totalCount;
  const progressPct = totalCount > 0 ? Math.round((pickedCount / totalCount) * 100) : 0;

  return (
    <aside
      aria-label="智能领料单拿货清单"
      className="sci-hud sci-corner-frame fixed left-5 top-20 z-20 flex w-[min(324px,calc(100vw-40px))] flex-col overflow-hidden rounded-xl"
    >
      {/* Header */}
      <div className="border-b border-white/10 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className={`h-4 w-4 shrink-0 ${allDone ? 'text-emerald-400' : 'text-cyan-400'}`} />
            <h3 className="truncate text-xs font-semibold text-white">{slip.title}</h3>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenReception}
              title="回到柜台重新匹配"
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/8 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? '展开领料单' : '收起领料单'}
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/8 hover:text-white"
            >
              {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onDiscardSlip}
              aria-label="收起并清除领料单"
              title="清除当前领料单"
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/8 hover:text-red-300"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Progress readout & hairline bar */}
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <span className={allDone ? 'font-medium text-emerald-400' : 'text-slate-400'}>
            {allDone ? '全部货位拿货完成' : '前往 3D 仓库青色光柱货位拿货'}
          </span>
          <span className="font-mono font-semibold tabular-nums text-white">
            {pickedCount} / {totalCount}
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full transition-all duration-300 ${allDone ? 'bg-emerald-400' : 'bg-cyan-400'}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Checklist rows */}
      {!collapsed && (
        <>
          <div className="max-h-[45vh] divide-y divide-white/8 overflow-y-auto">
            {slip.items.map((item) => {
              const emp = employeeMap.get(item.employeeId);
              if (!emp) return null;
              const isPicked = selectedIds.includes(item.employeeId);
              const zone = ZONE_MAP[emp.zoneId];
              const bayCode = podBayMap[emp.id] || zone?.code || 'A1';

              return (
                <div
                  key={item.employeeId}
                  className={`flex items-start gap-2.5 px-3.5 py-2.5 transition-colors ${
                    isPicked ? 'bg-emerald-500/6' : 'hover:bg-white/4'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onTogglePick(emp.id)}
                    aria-label={isPicked ? `取消勾选 ${emp.name}` : `拿取并勾选 ${emp.name}`}
                    className="mt-0.5 shrink-0 text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-xs"
                  >
                    {isPicked ? (
                      <CheckSquare className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Square className="h-4 w-4 text-cyan-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onLocatePod(emp.id)}
                    className="flex-1 min-w-0 text-left focus-visible:outline-none"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`truncate text-xs font-medium ${
                          isPicked ? 'text-slate-400 line-through' : 'text-white'
                        }`}
                      >
                        {emp.code && (
                          <span className="mr-1.5 font-mono text-[11px] text-amber-400 no-underline inline-block">
                            #{emp.code}
                          </span>
                        )}
                        {emp.name}
                      </span>
                      <span className="flex items-center gap-0.5 font-mono text-[11px] text-cyan-300 shrink-0">
                        <MapPin className="h-2.5 w-2.5" />
                        {bayCode}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate">{item.roleInSquad}</span>
                      <span className={isPicked ? 'text-emerald-400 shrink-0' : 'text-slate-500 shrink-0'}>
                        {isPicked ? '已拿取' : '定位货架'}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="border-t border-white/10 bg-[#0d1118] px-3.5 py-2.5">
            {allDone ? (
              <button
                type="button"
                onClick={onGoToPackaging}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <Package className="h-3.5 w-3.5" />
                <span>全部拿货完成 · 前往打包台结算</span>
              </button>
            ) : (
              <p className="text-[11px] leading-snug text-slate-400">
                点击条目直达 3D 货架光柱，双击货架产品或在详情中拿取即自动勾选。
              </p>
            )}
          </div>
        </>
      )}
    </aside>
  );
};
