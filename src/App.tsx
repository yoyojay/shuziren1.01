import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Package } from 'lucide-react';
import { BottomControlDock } from './components/BottomControlDock';
import { BundleCheckoutDrawer } from './components/BundleCheckoutDrawer';
import { CatalogDrawer } from './components/CatalogDrawer';
import { CategoryShelfPanel } from './components/CategoryShelfPanel';
import { EmployeeInspectorModal } from './components/EmployeeInspectorModal';
import { PaymentCheckoutModal } from './components/PaymentCheckoutModal';
import { PickListSlipHud } from './components/PickListSlipHud';
import { ReceptionMatcherModal } from './components/ReceptionMatcherModal';
import { RepoSyncModal } from './components/RepoSyncModal';
import { UsageGuideModal } from './components/UsageGuideModal';
import { VaultEntranceOverlay } from './components/VaultEntranceOverlay';
import { WarehouseCanvas } from './components/WarehouseCanvas';
import {
  DEFAULT_EMPLOYEES,
  DEFAULT_REPO_NAME,
  DEFAULT_REPO_OWNER,
} from './data/armoryCatalog';
import { BayCameraMeta } from './scene/builders';
import { armoryAudio } from './services/soundEffects';
import {
  BundleConfig,
  CameraPresetId,
  DigitalEmployee,
  OrchestrationMode,
  RepoSourceState,
  RequisitionSlip,
  SavedBundle,
  ZoneId,
} from './types/armory';

const STORAGE_CART_KEY = 'armory_vault_cart_v2_289';
const STORAGE_BUNDLES_KEY = 'armory_vault_saved_bundles_v1';
const STORAGE_SLIP_KEY = 'armory_vault_active_slip_v1';

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [employees, setEmployees] = useState<DigitalEmployee[]>(DEFAULT_EMPLOYEES);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    loadJsonStorage<string[]>(STORAGE_CART_KEY, ['armory-152', 'armory-011', 'armory-018']),
  );
  const [savedBundles, setSavedBundles] = useState<SavedBundle[]>(() =>
    loadJsonStorage<SavedBundle[]>(STORAGE_BUNDLES_KEY, []),
  );
  const [activeSlip, setActiveSlip] = useState<RequisitionSlip | null>(() =>
    loadJsonStorage<RequisitionSlip | null>(STORAGE_SLIP_KEY, null),
  );
  const [podBayMap, setPodBayMap] = useState<Record<string, string>>({});

  const [repoSource, setRepoSource] = useState<RepoSourceState>({
    owner: DEFAULT_REPO_OWNER,
    repo: DEFAULT_REPO_NAME,
    branch: 'main',
    sourceLabel: `${DEFAULT_REPO_OWNER}/${DEFAULT_REPO_NAME}`,
    mode: 'default-catalog',
    lastSyncedAt: null,
    itemCount: DEFAULT_EMPLOYEES.length,
  });

  const [bundleConfig, setBundleConfig] = useState<BundleConfig>({
    name: 'my-digital-employee-squad',
    description: '从 Armory Vault 3D 仓库精选打包的数字员工协作团队。',
    runtime: 'claude-cursor',
    orchestrationMode: 'orchestrator',
    includeInstallScript: true,
  });

  // 3D Camera & Navigation State
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [activeBayIndex, setActiveBayIndex] = useState(0);
  const [baysByZone, setBaysByZone] = useState<Record<ZoneId, BayCameraMeta[]>>({
    engineering: [],
    product: [],
    data: [],
    growth: [],
    security: [],
    orchestration: [],
  });
  const [cameraRequestNonce, setCameraRequestNonce] = useState(0);
  const [focusedEmployeeId, setFocusedEmployeeId] = useState<string | null>(null);
  const [externalHoverId, setExternalHoverId] = useState<string | null>(null);
  const [shelfPanelOpen, setShelfPanelOpen] = useState(true);
  const [walkMode, setWalkMode] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Overlays & Drawers
  const [hasEnteredWarehouse, setHasEnteredWarehouse] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [receptionOpen, setReceptionOpen] = useState(false);
  const [repoModalOpen, setRepoModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<'usage' | 'tuning' | 'enterprise' | 'personal'>('usage');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [checkoutTab, setCheckoutTab] = useState<'builder' | 'saved'>('builder');
  const [toast, setToast] = useState<string | null>(null);

  const handleOpenGuide = useCallback(
    (tab: 'usage' | 'tuning' | 'enterprise' | 'personal' = 'usage') => {
      setGuideTab(tab);
      setGuideOpen(true);
    },
    [],
  );

  const handleEnterWarehouse = useCallback(() => {
    armoryAudio.playVaultDoorOpen();
    setHasEnteredWarehouse(true);
    setActivePreset('overview');
    setActiveBayIndex(0);
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(selectedIds));
    } catch {
      // Ignore quota issues
    }
  }, [selectedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BUNDLES_KEY, JSON.stringify(savedBundles));
    } catch {
      // Ignore quota issues
    }
  }, [savedBundles]);

  useEffect(() => {
    try {
      if (activeSlip) {
        localStorage.setItem(STORAGE_SLIP_KEY, JSON.stringify(activeSlip));
      } else {
        localStorage.removeItem(STORAGE_SLIP_KEY);
      }
    } catch {
      // Ignore quota issues
    }
  }, [activeSlip]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.key === 'Escape') {
        setRepoModalOpen(false);
        setReceptionOpen(false);
        setCatalogOpen(false);
        setGuideOpen(false);
        setCheckoutOpen(false);
        setPaymentModalOpen(false);
        setFocusedEmployeeId(null);
      } else if (!inInput && (e.key === 'h' || e.key === 'H')) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedEmployees = useMemo(() => {
    const map = new Map(employees.map((e) => [e.id, e]));
    return selectedIds
      .map((id) => map.get(id))
      .filter((e): e is DigitalEmployee => Boolean(e));
  }, [employees, selectedIds]);

  const zoneEmployeeCounts = useMemo(() => {
    const counts: Record<ZoneId, number> = {
      engineering: 0,
      product: 0,
      data: 0,
      growth: 0,
      security: 0,
      orchestration: 0,
    };
    for (const emp of employees) {
      counts[emp.zoneId] = (counts[emp.zoneId] || 0) + 1;
    }
    return counts;
  }, [employees]);

  const focusedEmployee = useMemo(
    () => employees.find((e) => e.id === focusedEmployeeId) || null,
    [employees, focusedEmployeeId],
  );

  const pickListIds = useMemo(
    () => (activeSlip ? activeSlip.items.map((item) => item.employeeId) : []),
    [activeSlip],
  );

  const focusedPickListItem = useMemo(() => {
    if (!activeSlip || !focusedEmployeeId) return null;
    return activeSlip.items.find((item) => item.employeeId === focusedEmployeeId) || null;
  }, [activeSlip, focusedEmployeeId]);

  const handleSelectEmployee3D = useCallback(
    (employeeId: string, zoneId: ZoneId, bayIndex: number) => {
      armoryAudio.playSelect();
      setWalkMode(false);
      setActivePreset(zoneId);
      setActiveBayIndex(bayIndex);
      setFocusedEmployeeId(employeeId);
      setCameraRequestNonce((n) => n + 1);
    },
    [],
  );

  const handleLocateEmployeeById = useCallback(
    (employeeId: string) => {
      armoryAudio.playSelect();
      setWalkMode(false);
      const emp = employees.find((e) => e.id === employeeId);
      if (emp) {
        const zoneBays = baysByZone[emp.zoneId] || [];
        const foundBay = zoneBays.find((b) => b.employeeIds.includes(employeeId));
        setActivePreset(emp.zoneId);
        if (foundBay) setActiveBayIndex(foundBay.bayIndex);
      }
      setFocusedEmployeeId(employeeId);
      setCameraRequestNonce((n) => n + 1);
    },
    [employees, baysByZone],
  );

  const handleToggleEmployeeCart = useCallback(
    (employeeId: string) => {
      const emp = employees.find((e) => e.id === employeeId);
      const onSlip = activeSlip?.items.some((item) => item.employeeId === employeeId) ?? false;

      setSelectedIds((prev) => {
        if (prev.includes(employeeId)) {
          armoryAudio.playRemoveCart();
          if (emp) {
            showToast(onSlip ? `已放回货架并取消勾选：${emp.name}` : `已移出清单：${emp.name}`);
          }
          return prev.filter((id) => id !== employeeId);
        }

        const next = [...prev, employeeId];
        if (
          onSlip &&
          activeSlip &&
          activeSlip.items.every((item) => next.includes(item.employeeId))
        ) {
          armoryAudio.playExport();
          showToast('领料单全部拿货完成！可前往打包台结算打印小票');
        } else {
          armoryAudio.playAddCart();
          if (emp) {
            showToast(onSlip ? `已拿货并勾选：${emp.name}` : `已加入打包清单：${emp.name}`);
          }
        }
        return next;
      });
    },
    [employees, activeSlip, showToast],
  );

  const handleAcceptSlip = useCallback(
    (slip: RequisitionSlip) => {
      setActiveSlip(slip);
      setReceptionOpen(false);
      setWalkMode(false);
      setFocusedEmployeeId(null);
      setActivePreset('overview');
      setActiveBayIndex(0);
      setCameraRequestNonce((n) => n + 1);
      armoryAudio.playSelect();
      showToast(`已领取领料单（共 ${slip.items.length} 项），请前往 3D 仓库青色光柱货位亲自拿货`);
    },
    [showToast],
  );

  const handleSelectPreset = useCallback((preset: CameraPresetId, bayIndex = 0) => {
    setWalkMode(false);
    setFocusedEmployeeId(null);
    setActivePreset(preset);
    setActiveBayIndex(bayIndex);
    if (preset !== 'overview' && preset !== 'reception' && preset !== 'packaging') {
      setShelfPanelOpen(true);
    }
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleEnterZone3D = useCallback(
    (zoneId: ZoneId, bayIndex = 0) => {
      armoryAudio.playSelect();
      handleSelectPreset(zoneId, bayIndex);
    },
    [handleSelectPreset],
  );

  const handleToggleWalkMode = useCallback(() => {
    setFocusedEmployeeId(null);
    setWalkMode((prev) => {
      const next = !prev;
      if (!next) {
        setActivePreset('overview');
        setActiveBayIndex(0);
        setCameraRequestNonce((n) => n + 1);
      }
      return next;
    });
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      armoryAudio.enabled = next;
      return next;
    });
  }, []);

  const handleApplyStarterPack = useCallback(
    (ids: string[], mode: OrchestrationMode, packName: string) => {
      armoryAudio.playAddCart();
      setSelectedIds(ids);
      setBundleConfig((prev) => ({
        ...prev,
        name: packName,
        orchestrationMode: mode,
      }));
      showToast(`已一键装配「${packName}」（${ids.length} 位员工）`);
    },
    [showToast],
  );

  const handleAddCustomEmployee = useCallback(
    (newEmp: DigitalEmployee) => {
      armoryAudio.playAddCart();
      setEmployees((prev) => [newEmp, ...prev]);
      setSelectedIds((prev) => [...prev, newEmp.id]);
      setRepoSource((prev) => ({ ...prev, itemCount: prev.itemCount + 1 }));
      showToast(`已上架并加入清单：${newEmp.name}`);
    },
    [showToast],
  );

  const handleApplySyncedCatalog = useCallback(
    (nextEmployees: DigitalEmployee[], nextSource: RepoSourceState) => {
      setEmployees(nextEmployees);
      setRepoSource(nextSource);
      setFocusedEmployeeId(null);
      const validIds = nextEmployees.map((e) => e.id);
      setSelectedIds((prev) => {
        const kept = prev.filter((id) => validIds.includes(id));
        return kept.length > 0 ? kept : validIds.slice(0, Math.min(3, validIds.length));
      });
      setActivePreset('overview');
      setActiveBayIndex(0);
      setCameraRequestNonce((n) => n + 1);
      armoryAudio.playExport();
      showToast(`已全量上架 ${nextEmployees.length} 位数字员工至 3D 仓库`);
    },
    [showToast],
  );

  const handleSaveBundle = useCallback(() => {
    if (selectedEmployees.length === 0) return;
    const item: SavedBundle = {
      id: `bundle-${Date.now()}`,
      name: bundleConfig.name.trim() || `数字员工包 (${selectedEmployees.length}人)`,
      description: bundleConfig.description,
      employeeIds: selectedEmployees.map((e) => e.id),
      runtime: bundleConfig.runtime,
      orchestrationMode: bundleConfig.orchestrationMode,
      createdAt: new Date().toLocaleString('zh-CN', { hour12: false }),
    };
    setSavedBundles((prev) => [item, ...prev]);
    armoryAudio.playSelect();
    showToast(`已保存打包方案：${item.name}`);
  }, [bundleConfig, selectedEmployees, showToast]);

  const handleLoadSavedBundle = useCallback(
    (bundle: SavedBundle) => {
      const validIds = bundle.employeeIds.filter((id) => employees.some((e) => e.id === id));
      setSelectedIds(validIds);
      setBundleConfig((prev) => ({
        ...prev,
        name: bundle.name,
        description: bundle.description,
        runtime: bundle.runtime,
        orchestrationMode: bundle.orchestrationMode,
      }));
      armoryAudio.playAddCart();
      showToast(`已载入方案：${bundle.name}`);
    },
    [employees, showToast],
  );

  const handleDeleteSavedBundle = useCallback((bundleId: string) => {
    setSavedBundles((prev) => prev.filter((b) => b.id !== bundleId));
  }, []);

  const handleExportSuccess = useCallback(
    (filename: string) => {
      armoryAudio.playExport();
      showToast(`员工超市包已导出：${filename}`);
    },
    [showToast],
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e1116] text-[#f1f4f9]">
      {/* Top Bar: Clean 3-zone sci-fi HUD contract */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-15 items-center justify-between gap-4 md:gap-8 border-b border-cyan-400/22 bg-[#090e17]/95 px-4 md:px-6 shadow-[0_6px_28px_rgba(0,0,0,0.45)]">
        <button
          type="button"
          onClick={() => handleSelectPreset('overview', 0)}
          className="font-display text-base md:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
        >
          Armory Vault
        </button>

        <nav className="flex items-center gap-4 md:gap-7 overflow-x-auto text-xs md:text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={() => {
              setCatalogOpen(false);
              setReceptionOpen(false);
              setGuideOpen(false);
              setCheckoutOpen(false);
              setRepoModalOpen(false);
              handleSelectPreset('overview', 0);
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              !catalogOpen && !receptionOpen && !guideOpen && !checkoutOpen && !repoModalOpen
                ? 'text-cyan-200 underline underline-offset-8 decoration-cyan-400 decoration-2'
                : ''
            }`}
          >
            3D 空间仓库
          </button>

          <button
            type="button"
            onClick={() => {
              setCatalogOpen(false);
              setGuideOpen(false);
              setCheckoutOpen(false);
              setRepoModalOpen(false);
              handleSelectPreset('reception', 0);
              setReceptionOpen(true);
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              receptionOpen
                ? 'text-cyan-200 underline underline-offset-8 decoration-cyan-400 decoration-2'
                : ''
            }`}
          >
            智能匹配
          </button>

          <button
            type="button"
            onClick={() => {
              setReceptionOpen(false);
              setGuideOpen(false);
              setCheckoutOpen(false);
              setRepoModalOpen(false);
              setCatalogOpen(true);
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              catalogOpen
                ? 'text-amber-200 underline underline-offset-8 decoration-amber-400 decoration-2'
                : ''
            }`}
          >
            能力目录 ({employees.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setCatalogOpen(false);
              setReceptionOpen(false);
              setCheckoutOpen(false);
              setRepoModalOpen(false);
              handleOpenGuide('usage');
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              guideOpen
                ? 'text-cyan-200 underline underline-offset-8 decoration-cyan-400 decoration-2'
                : ''
            }`}
          >
            使用指南
          </button>

          <button
            type="button"
            onClick={() => {
              setCatalogOpen(false);
              setReceptionOpen(false);
              setGuideOpen(false);
              setCheckoutOpen(false);
              setRepoModalOpen(true);
            }}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-white ${
              repoModalOpen
                ? 'text-amber-200 underline underline-offset-8 decoration-amber-400 decoration-2'
                : ''
            }`}
          >
            导入仓库
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              setCatalogOpen(false);
              setReceptionOpen(false);
              setGuideOpen(false);
              setRepoModalOpen(false);
              setCheckoutTab('builder');
              setCheckoutOpen(true);
            }}
            className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-[0_0_20px_rgba(245,158,11,0.28)] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Package className="h-4 w-4" />
            <span>打包清单</span>
            <span className="font-mono tabular-nums">({selectedEmployees.length})</span>
          </button>
        </div>
      </header>

      {/* Main 100% Full-Viewport 3D Spatial Mega-Warehouse */}
      <main className="h-full w-full pt-15">
        <WarehouseCanvas
          employees={employees}
          repoLabel={repoSource.sourceLabel}
          selectedIds={selectedIds}
          pickListIds={pickListIds}
          focusedEmployeeId={focusedEmployeeId}
          externalHoverId={externalHoverId}
          activePreset={activePreset}
          activeBayIndex={activeBayIndex}
          cameraRequestNonce={cameraRequestNonce}
          walkMode={walkMode}
          hasEnteredWarehouse={hasEnteredWarehouse}
          onSelectEmployee={handleSelectEmployee3D}
          onQuickToggleEmployee={handleToggleEmployeeCart}
          onEnterZone={handleEnterZone3D}
          onOpenReception={() => {
            armoryAudio.playSelect();
            setReceptionOpen(true);
          }}
          onOpenPackaging={() => {
            setCheckoutTab('builder');
            setCheckoutOpen(true);
          }}
          onWingBaysReady={setBaysByZone}
          onPodBayMapReady={setPodBayMap}
        />
      </main>

      <PickListSlipHud
        slip={activeSlip}
        employees={employees}
        selectedIds={selectedIds}
        podBayMap={podBayMap}
        onLocatePod={handleLocateEmployeeById}
        onTogglePick={handleToggleEmployeeCart}
        onOpenReception={() => {
          handleSelectPreset('reception', 0);
          setReceptionOpen(true);
        }}
        onDiscardSlip={() => {
          setActiveSlip(null);
          showToast('已收起当前领料单');
        }}
        onGoToPackaging={() => {
          handleSelectPreset('packaging', 0);
          setCheckoutTab('builder');
          setCheckoutOpen(true);
        }}
      />

      <CategoryShelfPanel
        open={
          shelfPanelOpen &&
          !walkMode &&
          !focusedEmployee &&
          activePreset !== 'overview' &&
          activePreset !== 'reception' &&
          activePreset !== 'packaging'
        }
        zoneId={
          activePreset !== 'overview' &&
          activePreset !== 'reception' &&
          activePreset !== 'packaging'
            ? activePreset
            : null
        }
        bays={
          activePreset !== 'overview' &&
          activePreset !== 'reception' &&
          activePreset !== 'packaging'
            ? baysByZone[activePreset] || []
            : []
        }
        activeBayIndex={activeBayIndex}
        employees={employees}
        selectedIds={selectedIds}
        pickListIds={pickListIds}
        onSelectBay={(idx) => {
          if (
            activePreset !== 'overview' &&
            activePreset !== 'reception' &&
            activePreset !== 'packaging'
          ) {
            handleSelectPreset(activePreset, idx);
          }
        }}
        onInspectEmployee={handleLocateEmployeeById}
        onTogglePick={handleToggleEmployeeCart}
        onHoverEmployee={setExternalHoverId}
        onClose={() => setShelfPanelOpen(false)}
      />

      {walkMode && (
        <div className="sci-hud pointer-events-none fixed left-1/2 top-20 z-20 -translate-x-1/2 rounded-lg px-4 py-1.5 text-xs text-cyan-100 whitespace-nowrap">
          使用 W A S D 或方向键漫步通道 · 点击任意大区门头牌匾可直接进入正面挑选
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="sci-hud fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-lg border-amber-400/45 px-4 py-2 text-xs font-medium text-amber-200 whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      <BottomControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
        activePreset={activePreset}
        activeBayIndex={activeBayIndex}
        baysByZone={baysByZone}
        zoneEmployeeCounts={zoneEmployeeCounts}
        pickListIds={pickListIds}
        selectedIds={selectedIds}
        shelfPanelOpen={shelfPanelOpen}
        onToggleShelfPanel={() => setShelfPanelOpen((v) => !v)}
        onSelectPreset={handleSelectPreset}
        walkMode={walkMode}
        onToggleWalkMode={handleToggleWalkMode}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        selectedCount={selectedEmployees.length}
        hasActiveSlip={Boolean(activeSlip)}
        onOpenReception={() => setReceptionOpen(true)}
        onOpenPackaging={() => {
          setCheckoutTab('builder');
          setCheckoutOpen(true);
        }}
      />

      <EmployeeInspectorModal
        employee={focusedEmployee}
        isSelected={focusedEmployee ? selectedIds.includes(focusedEmployee.id) : false}
        pickListItem={focusedPickListItem}
        bayCode={focusedEmployee ? podBayMap[focusedEmployee.id] : undefined}
        onClose={() => setFocusedEmployeeId(null)}
        onToggleSelect={handleToggleEmployeeCart}
        onOpenGuide={handleOpenGuide}
      />

      <ReceptionMatcherModal
        open={receptionOpen}
        employees={employees}
        activeSlip={activeSlip}
        podBayMap={podBayMap}
        onAcceptSlip={handleAcceptSlip}
        onClose={() => setReceptionOpen(false)}
      />

      <CatalogDrawer
        open={catalogOpen}
        employees={employees}
        selectedIds={selectedIds}
        onClose={() => setCatalogOpen(false)}
        onToggleSelect={handleToggleEmployeeCart}
        onLocateIn3D={handleLocateEmployeeById}
        onApplyStarterPack={handleApplyStarterPack}
        onAddCustomEmployee={handleAddCustomEmployee}
      />

      <RepoSyncModal
        open={repoModalOpen}
        repoSource={repoSource}
        onClose={() => setRepoModalOpen(false)}
        onApplySyncedCatalog={handleApplySyncedCatalog}
      />

      <BundleCheckoutDrawer
        open={checkoutOpen}
        initialTab={checkoutTab}
        selectedEmployees={selectedEmployees}
        allEmployees={employees}
        repoSource={repoSource}
        savedBundles={savedBundles}
        bundleConfig={bundleConfig}
        onUpdateConfig={setBundleConfig}
        onRemoveEmployee={handleToggleEmployeeCart}
        onClearAll={() => {
          setSelectedIds([]);
          armoryAudio.playRemoveCart();
          showToast('已清空打包清单');
        }}
        onSaveBundle={handleSaveBundle}
        onLoadSavedBundle={handleLoadSavedBundle}
        onDeleteSavedBundle={handleDeleteSavedBundle}
        onStartPaymentCheckout={() => {
          setCheckoutOpen(false);
          setPaymentModalOpen(true);
        }}
        onOpenGuide={handleOpenGuide}
        onClose={() => setCheckoutOpen(false)}
      />

      <PaymentCheckoutModal
        open={paymentModalOpen}
        selectedEmployees={selectedEmployees}
        bundleConfig={bundleConfig}
        repoSource={repoSource}
        onExportSuccess={handleExportSuccess}
        onClose={() => setPaymentModalOpen(false)}
      />

      <VaultEntranceOverlay
        totalEmployees={employees.length}
        onEnter={handleEnterWarehouse}
        onOpenGuide={() => handleOpenGuide('usage')}
      />

      <UsageGuideModal
        open={guideOpen}
        initialTab={guideTab}
        totalEmployees={employees.length}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
}
