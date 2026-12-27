import React from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Compass,
  Footprints,
  Layers,
  Package,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AISLE_ZONES } from '../data/armoryCatalog';
import { BayCameraMeta } from '../scene/builders';
import { CameraPresetId, ZoneId } from '../types/armory';

interface BottomControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activePreset: CameraPresetId;
  activeBayIndex: number;
  baysByZone: Record<ZoneId, BayCameraMeta[]>;
  zoneEmployeeCounts: Record<ZoneId, number>;
  pickListIds: string[];
  selectedIds: string[];
  shelfPanelOpen: boolean;
  onToggleShelfPanel: () => void;
  onSelectPreset: (preset: CameraPresetId, bayIndex?: number) => void;
  walkMode: boolean;
  onToggleWalkMode: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  selectedCount: number;
  hasActiveSlip: boolean;
  onOpenReception: () => void;
  onOpenPackaging: () => void;
}

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  collapsed,
  onToggleCollapse,
  activePreset,
  activeBayIndex,
  baysByZone,
  zoneEmployeeCounts,
  pickListIds,
  selectedIds,
  shelfPanelOpen,
  onToggleShelfPanel,
  onSelectPreset,
  walkMode,
  onToggleWalkMode,
  soundEnabled,
  onToggleSound,
  selectedCount,
  hasActiveSlip,
  onOpenReception,
  onOpenPackaging,
}) => {
  const isZoneActive =
    activePreset !== 'overview' &&
    activePreset !== 'packaging' &&
    activePreset !== 'reception' &&
    !walkMode;
  const activeZoneBays = isZoneActive ? baysByZone[activePreset] || [] : [];
  const unpickedSet = new Set(pickListIds.filter((id) => !selectedIds.includes(id)));

  return (
    <div
      className="fixed bottom-4 left-1/2 z-20 flex flex-col items-center transition-transform duration-200 ease-out"
      style={{
        transform: collapsed
          ? 'translate(-50%, calc(100% - 34px))'
          : 'translate(-50%, 0)',
        maxWidth: 'min(1080px, 95vw)',
      }}
    >
      {/* Individual face-on shelf bay switcher when inside any major category (A1..A6) */}
      {!collapsed && isZoneActive && activeZoneBays.length > 0 && (
        <div className="sci-hud mb-1.5 flex items-center gap-1 overflow-x-auto rounded-lg px-2.5 py-1.5 max-w-full">
          <button
            type="button"
            disabled={activeBayIndex <= 0}
            onClick={() => onSelectPreset(activePreset, Math.max(0, activeBayIndex - 1))}
            aria-label="上一个货架"
            className="rounded-md p-1 text-slate-300 hover:bg-white/8 hover:text-white disabled:opacity-30 shrink-0"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          {activeZoneBays.map((bay) => {
            const isCurrent = activeBayIndex === bay.bayIndex;
            const hasPickTarget = bay.employeeIds.some((id) => unpickedSet.has(id));
            return (
              <button
                key={bay.bayCode}
                type="button"
                onClick={() => onSelectPreset(activePreset, bay.bayIndex)}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : hasPickTarget
                    ? 'border border-cyan-400/50 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/20'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                {bay.bayCode}
              </button>
            );
          })}

          <button
            type="button"
            disabled={activeBayIndex >= activeZoneBays.length - 1}
            onClick={() =>
              onSelectPreset(activePreset, Math.min(activeZoneBays.length - 1, activeBayIndex + 1))
            }
            aria-label="下一个货架"
            className="rounded-md p-1 text-slate-300 hover:bg-white/8 hover:text-white disabled:opacity-30 shrink-0"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-4 w-px bg-white/10 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={onToggleShelfPanel}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              shelfPanelOpen
                ? 'bg-white/15 text-white'
                : 'text-slate-300 hover:bg-white/8 hover:text-white'
            }`}
          >
            <Layers className="h-3 w-3 text-amber-400" />
            <span>{shelfPanelOpen ? '收起本架清单' : '展开本架清单'}</span>
          </button>
        </div>
      )}

      {/* Collapse / Expand tab */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className="mb-1.5 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-cyan-400/30 bg-[#0b101a] px-3.5 py-1 text-xs font-medium text-cyan-200/90 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 whitespace-nowrap shrink-0"
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? '展开导览台' : '收起导览台'}</span>
      </button>

      {/* Main horizontal dock */}
      <div className="sci-hud sci-corner-frame flex w-full items-center gap-2 overflow-x-auto rounded-xl px-3 py-2">
        <button
          type="button"
          onClick={() => onSelectPreset('overview', 0)}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activePreset === 'overview' && !walkMode
              ? 'bg-amber-500 text-slate-950 font-semibold'
              : 'text-slate-300 hover:bg-white/8 hover:text-white'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>仓库全景</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectPreset('reception', 0);
            onOpenReception();
          }}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            activePreset === 'reception' && !walkMode
              ? 'bg-cyan-400/20 text-cyan-200'
              : hasActiveSlip
              ? 'text-cyan-300 hover:bg-cyan-500/10'
              : 'text-slate-300 hover:bg-white/8 hover:text-white'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5 text-cyan-400" />
          <span>匹配柜台</span>
        </button>

        <div className="h-5 w-px bg-white/10 shrink-0" aria-hidden="true" />

        {/* A1..A6 Aisle quick-jump tabs with live counts */}
        <div className="flex items-center gap-1">
          {AISLE_ZONES.map((zone) => {
            const active = activePreset === zone.id && !walkMode;
            const count = zoneEmployeeCounts[zone.id] || 0;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => onSelectPreset(zone.id, 0)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:bg-white/6 hover:text-slate-100'
                }`}
              >
                <span
                  className="inline-block h-2 w-2 rounded-xs shrink-0"
                  style={{ backgroundColor: zone.accentHex }}
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px]">{zone.code}</span>
                <span>{zone.name.replace('区', '')}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="h-5 w-px bg-white/10 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            onSelectPreset('packaging', 0);
            if (selectedCount > 0) onOpenPackaging();
          }}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            activePreset === 'packaging' && !walkMode
              ? 'bg-amber-500/20 text-amber-300'
              : 'text-slate-300 hover:bg-white/8 hover:text-white'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>打包台</span>
          <span className="font-mono tabular-nums text-amber-400">({selectedCount})</span>
        </button>

        <div className="h-5 w-px bg-white/10 shrink-0" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleWalkMode}
          title="使用 W A S D 或方向键在仓库通道内自由行走"
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
            walkMode
              ? 'bg-amber-500 text-slate-950 font-semibold'
              : 'text-slate-300 hover:bg-white/8 hover:text-white'
          }`}
        >
          <Footprints className="h-3.5 w-3.5" />
          <span>{walkMode ? '漫步中 (WASD)' : '步入通道'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? '关闭交互音效' : '开启交互音效'}
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/8 hover:text-white shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => onSelectPreset('overview', 0)}
          aria-label="重置视角"
          title="重置 3D 视角"
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/8 hover:text-white shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
