import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react';

interface VaultEntranceOverlayProps {
  totalEmployees: number;
  onEnter: () => void;
  onOpenGuide: () => void;
}

export const VaultEntranceOverlay: React.FC<VaultEntranceOverlayProps> = ({
  totalEmployees,
  onEnter,
  onOpenGuide,
}) => {
  const [phase, setPhase] = useState<'closed' | 'unlocking' | 'opening' | 'done'>('closed');

  const triggerOpenDoors = () => {
    if (phase !== 'closed') return;
    setPhase('unlocking');
    onEnter();

    window.setTimeout(() => {
      setPhase('opening');
    }, 260);

    window.setTimeout(() => {
      setPhase('done');
    }, 1350);
  };

  useEffect(() => {
    if (phase !== 'closed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        triggerOpenDoors();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (phase === 'done') return null;

  const isOpening = phase === 'opening';
  const isUnlocking = phase === 'unlocking';

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden select-none transition-opacity duration-500 ${
        isOpening ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      aria-label="进入 Armory Vault 数字员工空间仓库"
    >
      {/* Left Armored Vault Blast Door */}
      <div
        className="absolute inset-y-0 left-0 w-1/2 border-r border-cyan-400/45 bg-[#0a0f18] transition-transform duration-[1080ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        style={{
          transform: isOpening ? 'translateX(-104%)' : 'translateX(0%)',
        }}
      >
        <div className="sci-grid-backdrop absolute inset-0 opacity-60" />
        {/* Structural titanium bevel ribs */}
        <div className="absolute inset-y-10 left-8 right-10 rounded-xl border border-white/8 bg-gradient-to-br from-[#121a2a]/80 via-[#0b101a]/70 to-[#080c14]/90" />
        <div className="absolute left-12 top-1/2 h-px w-1/3 -translate-y-1/2 bg-gradient-to-r from-cyan-400/35 to-transparent" />
        {/* Vertical lock edge luminous strip */}
        <div
          className={`absolute inset-y-0 right-0 w-1.5 transition-colors duration-200 ${
            isUnlocking || isOpening
              ? 'bg-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.95)]'
              : 'bg-cyan-500/40'
          }`}
        />
        {/* Subtle industrial hazard trim along top & bottom door rails */}
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-transparent via-cyan-400/40 to-amber-400/60" />
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-transparent via-cyan-400/35 to-amber-400/50" />
      </div>

      {/* Right Armored Vault Blast Door */}
      <div
        className="absolute inset-y-0 right-0 w-1/2 border-l border-cyan-400/45 bg-[#0a0f18] transition-transform duration-[1080ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
        style={{
          transform: isOpening ? 'translateX(104%)' : 'translateX(0%)',
        }}
      >
        <div className="sci-grid-backdrop absolute inset-0 opacity-60" />
        <div className="absolute inset-y-10 left-10 right-8 rounded-xl border border-white/8 bg-gradient-to-bl from-[#121a2a]/80 via-[#0b101a]/70 to-[#080c14]/90" />
        <div className="absolute right-12 top-1/2 h-px w-1/3 -translate-y-1/2 bg-gradient-to-l from-amber-400/35 to-transparent" />
        <div
          className={`absolute inset-y-0 left-0 w-1.5 transition-colors duration-200 ${
            isUnlocking || isOpening
              ? 'bg-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.95)]'
              : 'bg-cyan-500/40'
          }`}
        />
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l from-transparent via-cyan-400/40 to-amber-400/60" />
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-l from-transparent via-cyan-400/35 to-amber-400/50" />
      </div>

      {/* Center Magnetic Vault Seal & Entry Briefing Panel */}
      <div
        className={`relative z-10 flex h-full w-full items-center justify-center px-4 transition-all duration-300 ease-out ${
          isOpening
            ? 'scale-105 opacity-0'
            : isUnlocking
            ? 'scale-98 opacity-90'
            : 'scale-100 opacity-100'
        }`}
      >
        <div className="sci-hud sci-corner-frame relative w-full max-w-[660px] rounded-2xl px-7 py-8 md:px-10 md:py-10 text-center shadow-[0_24px_90px_rgba(0,0,0,0.82)]">
          {/* Mechanical vault iris emblem */}
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center">
            <svg
              viewBox="0 0 64 64"
              className={`h-16 w-16 transition-transform duration-300 ${
                isUnlocking ? 'rotate-90 scale-110' : 'rotate-0'
              }`}
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r="29"
                fill="none"
                stroke="rgba(34,211,238,0.35)"
                strokeWidth="1.5"
                strokeDasharray="10 6"
              />
              <circle
                cx="32"
                cy="32"
                r="21"
                fill="rgba(8,14,26,0.95)"
                stroke={isUnlocking ? '#22d3ee' : '#f59e0b'}
                strokeWidth="1.75"
              />
              <polygon
                points="32,16 45,24 45,40 32,48 19,40 19,24"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.5"
              />
              <circle cx="32" cy="32" r="5" fill={isUnlocking ? '#22d3ee' : '#fbbf24'} />
            </svg>
          </div>

          <p className="text-xs font-medium tracking-wide text-cyan-300">
            Armory Vault · 3D 数字员工空间超市
          </p>

          <h1
            className="mt-2.5 font-display text-3xl md:text-4xl font-bold tracking-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            推开舱门，进入你的数字员工仓库
          </h1>

          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
            库内按 6 大核心展区陈列 <span className="font-mono font-semibold text-amber-300 tabular-nums">{totalEmployees}</span> 位通用职能数字员工。可先在前台智能匹配领料单，再步入 3D 货架亲手挑选、一键打包并接驳企业或个人知识库。
          </p>

          {/* Clean architectural spec row (zero pills) */}
          <div className="mt-6 grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-4 text-left">
            <div className="px-3 md:px-4">
              <div className="font-mono text-lg font-bold text-white tabular-nums">
                {totalEmployees}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">全量在架通用数字员工</div>
            </div>
            <div className="px-3 md:px-4">
              <div className="font-mono text-lg font-bold text-cyan-300 tabular-nums">A1–A6</div>
              <div className="mt-0.5 text-[11px] text-slate-400">6 大展区立体货架陈列</div>
            </div>
            <div className="px-3 md:px-4">
              <div className="font-mono text-lg font-bold text-amber-300">ZIP / MD</div>
              <div className="mt-0.5 text-[11px] text-slate-400">多平台一键打包与小票</div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={triggerOpenDoors}
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-amber-500 px-7 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_28px_rgba(245,158,11,0.35)] transition-all hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap"
            >
              <span>{isUnlocking ? '正在解锁舱门...' : '开启舱门，进入仓库'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenGuide}
              className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-5 py-3 text-sm font-medium text-cyan-200 transition-colors hover:bg-cyan-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4" />
              <span>使用指南与知识库接驳</span>
            </button>
          </div>

          {/* Quiet general-capability notice */}
          <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
            <span>
              说明：所有员工均为通用职能 Skill 模板，业务落地前建议喂入自有数据并做个性化调优。
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
