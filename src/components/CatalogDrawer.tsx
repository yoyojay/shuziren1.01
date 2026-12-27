import React, { useMemo, useState } from 'react';
import { Check, Crosshair, Layers, Plus, Search, X } from 'lucide-react';
import { AISLE_ZONES, ARMORY_DIVISIONS, STARTER_PACKS, ZONE_MAP } from '../data/armoryCatalog';
import { DigitalEmployee, OrchestrationMode, ZoneId } from '../types/armory';

interface CatalogDrawerProps {
  open: boolean;
  employees: DigitalEmployee[];
  selectedIds: string[];
  onClose: () => void;
  onToggleSelect: (employeeId: string) => void;
  onLocateIn3D: (employeeId: string) => void;
  onApplyStarterPack: (employeeIds: string[], mode: OrchestrationMode, packName: string) => void;
  onAddCustomEmployee: (emp: DigitalEmployee) => void;
}

export const CatalogDrawer: React.FC<CatalogDrawerProps> = ({
  open,
  employees,
  selectedIds,
  onClose,
  onToggleSelect,
  onLocateIn3D,
  onApplyStarterPack,
  onAddCustomEmployee,
}) => {
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<'all' | ZoneId>('all');
  const [divisionFilter, setDivisionFilter] = useState<string>('all');
  const [onlyFreeOpen, setOnlyFreeOpen] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Custom employee creation fields
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newZone, setNewZone] = useState<ZoneId>('engineering');
  const [newSummary, setNewSummary] = useState('');
  const [newTools, setNewTools] = useState('filesystem, web-search');
  const [newPrompt, setNewPrompt] = useState('');

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const freeOpenCount = useMemo(
    () => employees.filter((e) => e.isFreeOpen).length,
    [employees],
  );

  // Compute live division counts present in current catalog
  const liveDivisions = useMemo(() => {
    const map = new Map<string, { id: string; nameZh: string; count: number }>();
    for (const d of ARMORY_DIVISIONS) {
      map.set(d.id, { id: d.id, nameZh: d.nameZh, count: 0 });
    }
    for (const e of employees) {
      if (!e.divisionId) continue;
      const prev = map.get(e.divisionId);
      if (prev) prev.count += 1;
      else map.set(e.divisionId, { id: e.divisionId, nameZh: e.divisionName || e.divisionId, count: 1 });
    }
    return Array.from(map.values()).filter((d) => d.count > 0);
  }, [employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#/, '');
    return employees.filter((e) => {
      if (zoneFilter !== 'all' && e.zoneId !== zoneFilter) return false;
      if (divisionFilter !== 'all' && e.divisionId !== divisionFilter) return false;
      if (onlyFreeOpen && !e.isFreeOpen) return false;
      if (!q) return true;
      return (
        (e.code && e.code.includes(q)) ||
        e.name.toLowerCase().includes(q) ||
        e.slug.toLowerCase().includes(q) ||
        e.roleTitle.toLowerCase().includes(q) ||
        (e.divisionName && e.divisionName.toLowerCase().includes(q)) ||
        e.summary.toLowerCase().includes(q) ||
        e.capabilities.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [employees, search, zoneFilter, divisionFilter, onlyFreeOpen]);

  if (!open) return null;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const slug =
      newName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\u4e00-\u9fa5-_]+/g, '-')
        .replace(/^-+|-+$/g, '') || `custom-agent-${Date.now()}`;

    const promptText =
      newPrompt.trim() ||
      `---\nname: ${slug}\nrole: ${newRole.trim() || newName.trim()}\nzone: ${newZone}\n---\n\n# ${newName.trim()}\n\n${newSummary.trim() || '自定义数字员工能力单元。'}`;

    const customEmp: DigitalEmployee = {
      id: `custom-${Date.now()}`,
      slug,
      name: newName.trim(),
      roleTitle: newRole.trim() || 'Custom Digital Employee',
      zoneId: newZone,
      divisionName: ZONE_MAP[newZone]?.name,
      isFreeOpen: true,
      summary: newSummary.trim() || '用户自定义上架的数字员工能力模块。',
      capabilities: ['自定义指令执行', '团队协同交付'],
      tools: newTools
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean),
      recommendedModel: 'Claude Sonnet / Gemini Pro',
      sourcePath: `agents/${newZone}/${slug}.md`,
      sourceOrigin: 'custom',
      tokenEstimate: Math.max(300, Math.round(promptText.length / 3)),
      systemPrompt: promptText,
    };

    onAddCustomEmployee(customEmp);
    setNewName('');
    setNewRole('');
    setNewSummary('');
    setNewPrompt('');
    setShowCreateForm(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/55">
      <div className="flex h-full w-[min(780px,100vw)] flex-col border-l border-white/12 bg-[#10141c] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              AI Agent Armory 全目录
            </h2>
            <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
              共 {employees.length} 位在架数字员工 · {liveDivisions.length} 个作战方向 · 已选 {selectedIds.length} 位
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showCreateForm ? '返回目录' : '上架新员工'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭目录"
              className="rounded-lg p-2 text-slate-400 hover:bg-white/8 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showCreateForm ? (
          <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              新增数字员工并上架到 3D 货架
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-300">员工名称 *</span>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="例如：海外增长策略师"
                  className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">所属 3D 货区</span>
                <select
                  value={newZone}
                  onChange={(e) => setNewZone(e.target.value as ZoneId)}
                  className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {AISLE_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.code} · {z.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-300">岗位头衔 (English / Role)</span>
                <input
                  type="text"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  placeholder="Global Growth Strategist"
                  className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">工具权限（逗号分隔）</span>
                <input
                  type="text"
                  value={newTools}
                  onChange={(e) => setNewTools(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">一句话能力简介</span>
              <input
                type="text"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="负责该岗位核心交付任务与质量校验..."
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">系统提示词 / SKILL.md 内容</span>
              <textarea
                rows={7}
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                placeholder="输入 Markdown 角色设定、工作流与输出规范..."
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2.5 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg border border-white/12 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/6"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                上架到 3D 货架并加入清单
              </button>
            </div>
          </form>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* Recommended Starter Packs */}
            <section>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <Layers className="h-3.5 w-3.5 text-amber-400" />
                <span>一键装配场景套餐</span>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {STARTER_PACKS.map((pack) => {
                  const availableIds = pack.employeeIds.filter((id) =>
                    employees.some((e) => e.id === id),
                  );
                  if (availableIds.length === 0) return null;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() =>
                        onApplyStarterPack(availableIds, pack.orchestrationMode, pack.name)
                      }
                      className="flex flex-col items-start rounded-lg border border-white/10 bg-[#151a24] p-3 text-left transition-colors hover:border-amber-400/50 hover:bg-[#1a202d]"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{pack.name}</span>
                        <span className="font-mono text-xs tabular-nums text-amber-400">
                          {availableIds.length} 人
                        </span>
                      </div>
                      <span className="mt-1 text-xs text-slate-400">{pack.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Search + Division + Free-Open Filters */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_210px]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="按编号（如 152）、名称、岗位或关键词搜索 289 位..."
                    className="w-full rounded-lg border border-white/12 bg-[#0b0e14] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {liveDivisions.length > 0 && (
                  <select
                    value={divisionFilter}
                    onChange={(e) => setDivisionFilter(e.target.value)}
                    aria-label="按 19 个作战方向筛选"
                    className="rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
                  >
                    <option value="all">全部 19 个作战方向 ({employees.length})</option>
                    {liveDivisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameZh} · {d.id} ({d.count})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setZoneFilter('all');
                    setDivisionFilter('all');
                  }}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    zoneFilter === 'all' && divisionFilter === 'all' && !onlyFreeOpen
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-white/6 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  全部 ({employees.length})
                </button>

                {freeOpenCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setOnlyFreeOpen((v) => !v)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      onlyFreeOpen
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'bg-white/6 text-emerald-300 hover:bg-white/12'
                    }`}
                  >
                    免费开放全文 ({freeOpenCount})
                  </button>
                )}

                {AISLE_ZONES.map((z) => {
                  const count = employees.filter((e) => e.zoneId === z.id).length;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => {
                        setZoneFilter(z.id);
                        setDivisionFilter('all');
                      }}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        zoneFilter === z.id
                          ? 'bg-white/18 text-white'
                          : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                      }`}
                    >
                      {z.code} {z.name.replace('区', '')} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Result count + Bulk select */}
            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3.5 text-xs">
              <span className="text-slate-400 tabular-nums">
                当前筛选命中 {filtered.length} 位数字员工
              </span>
              {filtered.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const filteredIds = filtered.map((e) => e.id);
                    const allIn = filteredIds.every((id) => selectedSet.has(id));
                    if (allIn) {
                      filteredIds.forEach((id) => onToggleSelect(id));
                    } else {
                      filteredIds.forEach((id) => {
                        if (!selectedSet.has(id)) onToggleSelect(id);
                      });
                    }
                  }}
                  className="text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap"
                >
                  {filtered.every((e) => selectedSet.has(e.id))
                    ? '取消全选当前筛选'
                    : `全选当前筛选 (${filtered.length})`}
                </button>
              )}
            </div>

            {/* Employee List */}
            <div className="divide-y divide-white/8 border-t border-white/10">
              {filtered.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  没有找到匹配的数字员工，请尝试其他编号、关键词或筛选条件。
                </div>
              ) : (
                filtered.map((emp) => {
                  const zone = ZONE_MAP[emp.zoneId];
                  const isSel = selectedSet.has(emp.id);
                  return (
                    <div key={emp.id} className="flex items-start justify-between gap-4 py-3.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          {emp.code && (
                            <>
                              <span className="font-mono font-semibold text-amber-400 tabular-nums">
                                #{emp.code}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="font-mono font-semibold" style={{ color: zone?.accentHex }}>
                            {zone?.code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{emp.divisionName || zone?.name}</span>
                          {emp.isFreeOpen && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-400">免费开放全文</span>
                            </>
                          )}
                        </div>
                        <h4 className="mt-1 text-sm font-semibold text-white">
                          {emp.name}{' '}
                          <span className="font-normal text-slate-400">({emp.roleTitle})</span>
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">{emp.summary}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            onLocateIn3D(emp.id);
                            onClose();
                          }}
                          title="在 3D 仓库中定位此货架"
                          className="rounded-lg border border-white/10 p-2 text-slate-400 transition-colors hover:border-white/25 hover:text-white"
                        >
                          <Crosshair className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleSelect(emp.id)}
                          className={`flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isSel
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 hover:bg-amber-500/30'
                              : 'bg-white/8 text-slate-200 hover:bg-amber-500 hover:text-slate-950'
                          }`}
                        >
                          {isSel ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          <span>{isSel ? '已选' : '加入'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
