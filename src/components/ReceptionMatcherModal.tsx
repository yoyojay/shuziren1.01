import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Compass,
  MapPin,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ZONE_MAP } from '../data/armoryCatalog';
import { generateSmartRequisition, PERSONA_PRESETS } from '../services/smartMatcher';
import { DigitalEmployee, MatchPersonaInput, RequisitionSlip } from '../types/armory';

interface ReceptionMatcherModalProps {
  open: boolean;
  employees: DigitalEmployee[];
  activeSlip: RequisitionSlip | null;
  podBayMap: Record<string, string>;
  onAcceptSlip: (slip: RequisitionSlip) => void;
  onClose: () => void;
}

export const ReceptionMatcherModal: React.FC<ReceptionMatcherModalProps> = ({
  open,
  employees,
  activeSlip,
  podBayMap,
  onAcceptSlip,
  onClose,
}) => {
  const [persona, setPersona] = useState(PERSONA_PRESETS[0].persona);
  const [need, setNeed] = useState(PERSONA_PRESETS[0].sampleNeed);
  const [teamSize, setTeamSize] = useState<MatchPersonaInput['teamSize']>('standard');
  const [preferFreeOpen, setPreferFreeOpen] = useState(false);
  const [previewSlip, setPreviewSlip] = useState<RequisitionSlip | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      setPreviewSlip(null);
    }
  }, [open]);

  if (!open) return null;

  const employeeMap = new Map(employees.map((e) => [e.id, e]));

  const handleApplyPreset = (presetId: string) => {
    const preset = PERSONA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setPersona(preset.persona);
    setNeed(preset.sampleNeed);
    setErrorMsg(null);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!persona.trim() || !need.trim()) {
      setErrorMsg('请填写你的角色人设与具体业务需求，以便精准匹配工位。');
      return;
    }
    setErrorMsg(null);
    const slip = generateSmartRequisition(
      {
        persona: persona.trim(),
        need: need.trim(),
        teamSize,
        preferFreeOpen,
      },
      employees,
    );
    setPreviewSlip(slip);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="智能匹配前台柜台"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/12 bg-[#10141c] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <ClipboardList className="h-3.5 w-3.5" />
              <span className="font-mono font-semibold">RECEPTION DESK</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">全库 {employees.length} 位数字员工实时适配</span>
            </div>
            <h2 className="mt-1.5 font-display text-xl font-semibold text-white">
              {previewSlip ? '领料建议单已生成' : '智能匹配柜台 · 填写人设与需求'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {previewSlip
                ? '核对推荐货位后领取单据，前往 3D 仓库光柱指引的货架亲自拿货并勾选完成。'
                : '登记你的身份人设与任务目标，柜台将开具适配领料单并标注 3D 仓库具体货架坐标。'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭智能匹配柜台"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/8 hover:text-white shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {!previewSlip ? (
          <form onSubmit={handleGenerate} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {activeSlip && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-cyan-400/25 bg-cyan-500/8 px-4 py-2.5 text-xs">
                <span className="text-slate-200">
                  当前已持有进行中的领料单：<strong className="text-white">{activeSlip.title}</strong>（共 {activeSlip.items.length} 项）
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0"
                >
                  继续拿货
                </button>
              </div>
            )}

            {/* Quick presets */}
            <div>
              <span className="block text-xs font-medium text-slate-400">
                快速代入常见人设模板
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {PERSONA_PRESETS.map((preset) => {
                  const selected = persona === preset.persona;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-white/10 bg-[#151b26] text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Persona input */}
            <div>
              <label htmlFor="reception-persona" className="block text-xs font-medium text-slate-300">
                你的人设 / 角色定位
              </label>
              <input
                id="reception-persona"
                type="text"
                value={persona}
                onChange={(e) => setPersona(e.target.value)}
                placeholder="例如：独立开发者、品牌增长总监、电商主理人、企业架构师..."
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            {/* Need textarea */}
            <div>
              <label htmlFor="reception-need" className="block text-xs font-medium text-slate-300">
                具体业务需求 / 想解决的问题
              </label>
              <textarea
                id="reception-need"
                rows={4}
                value={need}
                onChange={(e) => setNeed(e.target.value)}
                placeholder="例如：我要上线一个 SaaS 工具，需要前后端研发、UI 视觉打磨、小红书种草获客、上线前安全与验收测试..."
                className="mt-1.5 w-full resize-none rounded-lg border border-white/12 bg-[#0b0e14] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            {/* Team size & preference */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
                  <span>建议拿货规模</span>
                </span>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'lean', label: '精简 4人' },
                      { id: 'standard', label: '标准 6人' },
                      { id: 'full', label: '全编 10人' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTeamSize(opt.id)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                        teamSize === opt.id
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-white'
                          : 'border-white/10 bg-[#0b0e14] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-end">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/10 bg-[#0b0e14] px-3.5 py-2.5 text-xs text-slate-300 hover:border-white/20">
                  <input
                    type="checkbox"
                    checked={preferFreeOpen}
                    onChange={(e) => setPreferFreeOpen(e.target.checked)}
                    className="h-3.5 w-3.5 accent-cyan-400"
                  />
                  <span>优先匹配开源免费完整 Prompt 的数字员工</span>
                </label>
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-lg border border-red-400/35 bg-red-500/10 px-3.5 py-2 text-xs text-red-200">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-4">
              <span className="text-xs text-slate-400">
                生成单据后将在 3D 仓库货架上方点亮青色引导光柱
              </span>
              <button
                type="submit"
                className="flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <span>生成智能领料单</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              <div className="rounded-lg border border-white/10 bg-[#0b0e14] px-4 py-3 text-xs leading-relaxed text-slate-300">
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                  <span className="font-semibold text-white">{previewSlip.title}</span>
                  <span className="font-mono">单号 {previewSlip.id.slice(-6)} · {previewSlip.createdAt}</span>
                </div>
                <p className="mt-1.5 text-slate-300">{previewSlip.summary}</p>
              </div>

              <div className="divide-y divide-white/8 rounded-lg border border-white/10 bg-[#0d1119]">
                {previewSlip.items.map((item, idx) => {
                  const emp = employeeMap.get(item.employeeId);
                  if (!emp) return null;
                  const zone = ZONE_MAP[emp.zoneId];
                  const bayCode = podBayMap[emp.id] || zone?.code || 'A1';
                  return (
                    <div key={item.employeeId} className="px-4 py-3.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                          <span className="font-mono text-xs text-slate-500 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          {emp.code && (
                            <span className="font-mono text-xs font-semibold text-amber-400">
                              #{emp.code}
                            </span>
                          )}
                          <span className="text-sm font-semibold text-white">{emp.name}</span>
                          <span className="text-xs text-slate-500" aria-hidden="true">·</span>
                          <span className="text-xs text-cyan-300">{item.roleInSquad}</span>
                        </div>

                        <div className="flex items-center gap-3 text-xs shrink-0">
                          <span className="flex items-center gap-1 font-mono text-slate-300">
                            <MapPin className="h-3 w-3 text-cyan-400" />
                            <span>货位 {bayCode}</span>
                          </span>
                          <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                            {item.matchScore}%
                          </span>
                        </div>
                      </div>

                      <p className="mt-1.5 pl-6 text-xs leading-relaxed text-slate-400">
                        {item.reason}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0d1118] px-6 py-4">
              <button
                type="button"
                onClick={() => setPreviewSlip(null)}
                className="flex items-center gap-1.5 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/8 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>重新调整需求</span>
              </button>

              <button
                type="button"
                onClick={() => onAcceptSlip(previewSlip)}
                className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>领取单据 · 进入 3D 仓库亲自拿货</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
