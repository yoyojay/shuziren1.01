import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AISLE_ZONES } from '../data/armoryCatalog';
import {
  BayCameraMeta,
  buildFocusHalo,
  buildPackagingStation,
  buildPickListBeacons,
  buildReceptionCounter,
  buildScalableWarehouseCatalog,
  buildWarehouseShell,
  InstancedWarehouseHandle,
  PackagingStationHandle,
  ReceptionCounterHandle,
  rebuildPackagedCores,
} from '../scene/builders';
import {
  createPackagingScreenTexture,
  createReceptionScreenTexture,
} from '../scene/textures';
import { CameraPresetId, DigitalEmployee, ZoneId } from '../types/armory';

interface WarehouseCanvasProps {
  employees: DigitalEmployee[];
  repoLabel: string;
  selectedIds: string[];
  pickListIds: string[];
  focusedEmployeeId: string | null;
  externalHoverId?: string | null;
  activePreset: CameraPresetId;
  activeBayIndex: number;
  cameraRequestNonce: number;
  walkMode: boolean;
  hasEnteredWarehouse: boolean;
  onSelectEmployee: (employeeId: string, zoneId: ZoneId, bayIndex: number) => void;
  onQuickToggleEmployee: (employeeId: string) => void;
  onEnterZone: (zoneId: ZoneId, bayIndex?: number) => void;
  onOpenReception: () => void;
  onOpenPackaging: () => void;
  onWingBaysReady?: (baysByZone: Record<ZoneId, BayCameraMeta[]>) => void;
  onPodBayMapReady?: (bayMap: Record<string, string>) => void;
}

interface HoverTooltip {
  x: number;
  y: number;
  title: string;
  subtitle: string;
  statusNote?: string;
  selected: boolean;
  isSpecial?: boolean;
}

const ENTRANCE_STAGING_CAM: { pos: [number, number, number]; target: [number, number, number] } = {
  pos: [0, 11.4, 34.8],
  target: [0, 2.7, -5.5],
};

const OVERVIEW_CAM: { pos: [number, number, number]; target: [number, number, number] } = {
  pos: [0, 9.6, 28.4],
  target: [0, 2.5, -3.5],
};

const RECEPTION_CAM: { pos: [number, number, number]; target: [number, number, number] } = {
  pos: [-3.2, 3.2, 26.2],
  target: [-4.6, 1.9, 21.0],
};

const PACKAGING_CAM: { pos: [number, number, number]; target: [number, number, number] } = {
  pos: [3.2, 3.4, 26.2],
  target: [4.6, 1.6, 21.0],
};

// Reusable module-scope math helpers (zero GC in render loop)
const _mouse = new THREE.Vector2();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dummy = new THREE.Object3D();
const _colorTmp = new THREE.Color();
const _amberColor = new THREE.Color(0xfbbf24);
const _cyanTargetColor = new THREE.Color(0x22d3ee);

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh || (child as THREE.Points).isPoints) {
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      if (Array.isArray(m.material)) {
        m.material.forEach((mat) => {
          (mat as THREE.MeshBasicMaterial).map?.dispose();
          mat.dispose();
        });
      } else if (m.material) {
        (m.material as THREE.MeshBasicMaterial).map?.dispose();
        m.material.dispose();
      }
    }
  });
}

export const WarehouseCanvas: React.FC<WarehouseCanvasProps> = ({
  employees,
  repoLabel,
  selectedIds,
  pickListIds,
  focusedEmployeeId,
  externalHoverId = null,
  activePreset,
  activeBayIndex,
  cameraRequestNonce,
  walkMode,
  hasEnteredWarehouse,
  onSelectEmployee,
  onQuickToggleEmployee,
  onEnterZone,
  onOpenReception,
  onOpenPackaging,
  onWingBaysReady,
  onPodBayMapReady,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<HoverTooltip | null>(null);

  const callbacksRef = useRef({
    onSelectEmployee,
    onQuickToggleEmployee,
    onEnterZone,
    onOpenReception,
    onOpenPackaging,
    onWingBaysReady,
    onPodBayMapReady,
  });
  callbacksRef.current = {
    onSelectEmployee,
    onQuickToggleEmployee,
    onEnterZone,
    onOpenReception,
    onOpenPackaging,
    onWingBaysReady,
    onPodBayMapReady,
  };

  const selectedSetRef = useRef<Set<string>>(new Set(selectedIds));
  selectedSetRef.current = new Set(selectedIds);

  const pickListSetRef = useRef<Set<string>>(new Set(pickListIds));
  pickListSetRef.current = new Set(pickListIds);

  const focusedIdRef = useRef<string | null>(focusedEmployeeId);
  focusedIdRef.current = focusedEmployeeId;

  const externalHoverIdRef = useRef<string | null>(externalHoverId);
  externalHoverIdRef.current = externalHoverId;

  const walkModeRef = useRef<boolean>(walkMode);
  walkModeRef.current = walkMode;

  const runtimeRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    maxAnisotropy: number;
    isSoftwareGl: boolean;
    shellContainer: THREE.Group;
    catalogContainer: THREE.Group;
    beaconsContainer: THREE.Group;
    catalogHandle: InstancedWarehouseHandle | null;
    receptionCounter: ReceptionCounterHandle | null;
    packagingStation: PackagingStationHandle | null;
    motes: THREE.Points | null;
    focusHalo: THREE.Group;
    clickables: THREE.Object3D[];
    hallHalfWidth: number;
    camGoalPos: THREE.Vector3 | null;
    camGoalTarget: THREE.Vector3 | null;
  } | null>(null);

  // One-time WebGL & Scene setup
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('当前浏览器暂不支持 WebGL 3D 渲染，可点击顶部「能力目录」或「智能匹配」继续挑选打包。');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1017);
    scene.fog = new THREE.FogExp2(0x0c1017, 0.011);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      190,
    );
    camera.position.set(...ENTRANCE_STAGING_CAM.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...ENTRANCE_STAGING_CAM.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.minPolarAngle = 0.12;
    controls.minDistance = 1.8;
    controls.maxDistance = 52;
    controls.panSpeed = 0.9;

    // 3-point warm/cool studio lighting + lobby & monument accents
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x171c26, 0.98);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.55);
    keyLight.position.set(14, 22, 16);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -30;
    keyLight.shadow.camera.right = 30;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.75);
    rimLight.position.set(-18, 14, -18);
    scene.add(rimLight);

    const monumentWashLight = new THREE.PointLight(0x38bdf8, 14, 26, 1.6);
    monumentWashLight.position.set(0, 7.6, -18.5);
    scene.add(monumentWashLight);

    const receptionLight = new THREE.PointLight(0x22d3ee, 11, 15, 1.8);
    receptionLight.position.set(-4.6, 4.6, 21.0);
    scene.add(receptionLight);

    const packLight = new THREE.PointLight(0xf59e0b, 12, 15, 1.8);
    packLight.position.set(4.6, 4.6, 21.0);
    scene.add(packLight);

    const shellContainer = new THREE.Group();
    const catalogContainer = new THREE.Group();
    const beaconsContainer = new THREE.Group();
    const focusHalo = buildFocusHalo();
    scene.add(shellContainer, catalogContainer, beaconsContainer, focusHalo);

    const runtime = {
      scene,
      camera,
      controls,
      renderer,
      maxAnisotropy,
      isSoftwareGl,
      shellContainer,
      catalogContainer,
      beaconsContainer,
      catalogHandle: null as InstancedWarehouseHandle | null,
      receptionCounter: null as ReceptionCounterHandle | null,
      packagingStation: null as PackagingStationHandle | null,
      motes: null as THREE.Points | null,
      focusHalo,
      clickables: [] as THREE.Object3D[],
      hallHalfWidth: 21,
      camGoalPos: null as THREE.Vector3 | null,
      camGoalTarget: null as THREE.Vector3 | null,
    };
    runtimeRef.current = runtime;

    const onControlStart = () => {
      runtime.camGoalPos = null;
      runtime.camGoalTarget = null;
    };
    controls.addEventListener('start', onControlStart);

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const raycaster = new THREE.Raycaster();
    let hoveredEmployeeId: string | null = null;
    let lastHoverTime = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updateMouseNDC = (event: PointerEvent | MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const resolveHit = (event: PointerEvent | MouseEvent) => {
      updateMouseNDC(event);
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObjects(runtime.clickables, false);
      if (hits.length === 0) return null;

      const hit = hits[0];
      const meta = hit.object.userData as {
        kind?: string;
        zoneId?: ZoneId;
        zoneCode?: string;
        zoneName?: string;
        bayIndex?: number;
        bayCode?: string;
        count?: number;
      };
      if (meta.kind === 'reception') return { kind: 'reception' as const };
      if (meta.kind === 'packaging') return { kind: 'packaging' as const };
      if (meta.kind === 'zone-portal' && meta.zoneId) {
        return {
          kind: 'zone-portal' as const,
          zoneId: meta.zoneId,
          zoneCode: meta.zoneCode || '',
          zoneName: meta.zoneName || '',
          count: meta.count || 0,
        };
      }
      if (meta.kind === 'bay-header' && meta.zoneId !== undefined && meta.bayIndex !== undefined) {
        return {
          kind: 'bay-header' as const,
          zoneId: meta.zoneId,
          bayIndex: meta.bayIndex,
          bayCode: meta.bayCode || '',
          count: meta.count || 0,
        };
      }
      if (meta.kind === 'agent-instanced' && hit.instanceId !== undefined && runtime.catalogHandle) {
        const pod = runtime.catalogHandle.pods[hit.instanceId];
        if (pod) return { kind: 'agent' as const, pod };
      }
      return null;
    };

    const onPointerMove = (event: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;

      const res = resolveHit(event);
      if (res?.kind === 'reception') {
        hoveredEmployeeId = null;
        renderer.domElement.style.cursor = 'pointer';
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          title: '智能匹配前台柜台',
          subtitle: '点击填写你的人设与需求，生成专属领料拿货单据',
          selected: false,
          isSpecial: true,
        });
        return;
      }

      if (res?.kind === 'packaging') {
        hoveredEmployeeId = null;
        renderer.domElement.style.cursor = 'pointer';
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          title: '员工超市打包结算台',
          subtitle: `点击结算支付并打包导出（已拿取 ${selectedSetRef.current.size} 位）`,
          selected: selectedSetRef.current.size > 0,
          isSpecial: true,
        });
        return;
      }

      if (res?.kind === 'zone-portal') {
        hoveredEmployeeId = null;
        renderer.domElement.style.cursor = 'pointer';
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          title: `${res.zoneCode} ${res.zoneName}`,
          subtitle: `共 ${res.count} 位数字员工 · 点击直接进入该大类货架正面挑选`,
          selected: false,
          isSpecial: true,
        });
        return;
      }

      if (res?.kind === 'bay-header') {
        hoveredEmployeeId = null;
        renderer.domElement.style.cursor = 'pointer';
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          title: `${res.bayCode} 货架`,
          subtitle: `本架陈列 ${res.count} 位数字员工 · 点击正面平视挑选`,
          selected: false,
          isSpecial: true,
        });
        return;
      }

      if (res?.kind === 'agent') {
        const { pod } = res;
        hoveredEmployeeId = pod.employee.id;
        renderer.domElement.style.cursor = 'pointer';
        const isSel = selectedSetRef.current.has(pod.employee.id);
        const isPick = pickListSetRef.current.has(pod.employee.id);
        const codePrefix = pod.employee.code ? `#${pod.employee.code} ` : '';
        const divLabel = pod.employee.divisionName || pod.zone.name;
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          title: `${codePrefix}${pod.employee.name}`,
          subtitle: `${pod.bayCode} 货架 · ${divLabel} · ${pod.employee.roleTitle}`,
          statusNote: isPick && !isSel ? '领料单推荐拿取目标' : undefined,
          selected: isSel,
        });
        return;
      }

      hoveredEmployeeId = null;
      renderer.domElement.style.cursor = 'grab';
      setTooltip(null);
    };

    const onPointerDown = (event: PointerEvent) => {
      pointerDownPos = { x: event.clientX, y: event.clientY };
    };

    const onPointerUp = (event: PointerEvent) => {
      const dx = event.clientX - pointerDownPos.x;
      const dy = event.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;

      const res = resolveHit(event);
      if (!res) return;
      if (res.kind === 'reception') {
        callbacksRef.current.onOpenReception();
      } else if (res.kind === 'packaging') {
        callbacksRef.current.onOpenPackaging();
      } else if (res.kind === 'zone-portal') {
        callbacksRef.current.onEnterZone(res.zoneId, 0);
      } else if (res.kind === 'bay-header') {
        callbacksRef.current.onEnterZone(res.zoneId, res.bayIndex);
      } else if (res.kind === 'agent') {
        callbacksRef.current.onSelectEmployee(res.pod.employee.id, res.pod.zone.id, res.pod.bayIndex);
      }
    };

    const onDoubleClick = (event: MouseEvent) => {
      const res = resolveHit(event);
      if (res?.kind === 'agent') {
        callbacksRef.current.onQuickToggleEmployee(res.pod.employee.id);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D 视图上下文已暂停，正在尝试恢复...');
    };
    const onContextRestored = () => setWebglError(null);

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('dblclick', onDoubleClick);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

      // Smooth responsive camera transition glide
      if (runtime.camGoalPos && runtime.camGoalTarget) {
        const lambda = 7.4;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, runtime.camGoalPos.x, lambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, runtime.camGoalPos.y, lambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, runtime.camGoalPos.z, lambda, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, runtime.camGoalTarget.x, lambda, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, runtime.camGoalTarget.y, lambda, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, runtime.camGoalTarget.z, lambda, delta);

        if (
          camera.position.distanceTo(runtime.camGoalPos) < 0.04 &&
          controls.target.distanceTo(runtime.camGoalTarget) < 0.04
        ) {
          runtime.camGoalPos = null;
          runtime.camGoalTarget = null;
        }
      }

      // WASD / Arrow corridor walking
      const moveZ = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
      const moveX = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      if (moveZ !== 0 || moveX !== 0) {
        runtime.camGoalPos = null;
        runtime.camGoalTarget = null;
        camera.getWorldDirection(_forward);
        _forward.y = 0;
        if (_forward.lengthSq() > 0.0001) _forward.normalize();
        _right.crossVectors(_forward, _up).normalize();

        const speed = (walkModeRef.current ? 8.5 : 11.0) * delta;
        _move.set(0, 0, 0).addScaledVector(_forward, moveZ * speed).addScaledVector(_right, moveX * speed);

        camera.position.add(_move);
        controls.target.add(_move);

        const maxX = runtime.hallHalfWidth - 1.5;
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -maxX, maxX);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -22.0, 29.5);
        if (walkModeRef.current) {
          camera.position.y = THREE.MathUtils.damp(camera.position.y, 2.15, 6, delta);
        }
      }

      // Animate all 289+ sci-fi capsules: low pedestal holo-rings + upright sculpted employee figure statues
      if (runtime.catalogHandle) {
        const selSet = selectedSetRef.current;
        const pickSet = pickListSetRef.current;
        const { pods, gyroOuterInst, gyroInnerInst, statueInsts } = runtime.catalogHandle;
        const activeHighlightId = hoveredEmployeeId || externalHoverIdRef.current;

        for (let i = 0; i < pods.length; i++) {
          const rec = pods[i];
          const isSel = selSet.has(rec.employee.id);
          const isPick = !isSel && pickSet.has(rec.employee.id);
          const speedMul = isSel ? 1.55 : isPick ? 2.0 : 0.85;

          // Keep gyroscopic emitter rings hovering near the lower pedestal aura so the figure's head & torso stay 100% clear
          _dummy.position.set(rec.worldPos.x, rec.worldPos.y + 0.28, rec.worldPos.z);
          _dummy.rotation.set(
            Math.PI / 2 + Math.sin(elapsed * 0.9 * speedMul + rec.phase) * 0.2,
            elapsed * 0.45 * speedMul + rec.phase,
            elapsed * 0.7 * speedMul,
          );
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          gyroOuterInst.setMatrixAt(i, _dummy.matrix);

          _dummy.position.set(rec.worldPos.x, rec.worldPos.y + 0.34, rec.worldPos.z);
          _dummy.rotation.set(
            Math.PI / 2 - Math.cos(elapsed * 0.85 * speedMul + rec.phase) * 0.18,
            -elapsed * 0.55 * speedMul,
            -elapsed * 0.8 * speedMul + rec.phase,
          );
          _dummy.updateMatrix();
          gyroInnerInst.setMatrixAt(i, _dummy.matrix);
        }
        gyroOuterInst.instanceMatrix.needsUpdate = true;
        gyroInnerInst.instanceMatrix.needsUpdate = true;

        statueInsts.forEach(({ mesh, records }) => {
          for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            const isSel = selSet.has(rec.employee.id);
            const isHov = activeHighlightId === rec.employee.id;
            const yBob = Math.sin(elapsed * 2.0 + rec.phase) * 0.018;
            const yaw = isHov
              ? rec.rotationY + elapsed * 1.1
              : isSel
              ? rec.rotationY + Math.sin(elapsed * 1.2 + rec.phase) * 0.45
              : rec.rotationY + Math.sin(elapsed * 0.65 + rec.phase) * 0.22;

            _dummy.position.set(rec.worldPos.x, rec.worldPos.y + 0.21 + yBob, rec.worldPos.z);
            _dummy.rotation.set(0, yaw, 0);
            const s = isHov ? 1.12 : isSel ? 1.06 : 1.0;
            _dummy.scale.setScalar(s);
            _dummy.updateMatrix();
            mesh.setMatrixAt(i, _dummy.matrix);
          }
          mesh.instanceMatrix.needsUpdate = true;
        });

        // Position 3D focus halo
        const activePodId = hoveredEmployeeId || externalHoverIdRef.current || focusedIdRef.current;
        const activePod = activePodId ? runtime.catalogHandle.podsById.get(activePodId) : null;
        if (activePod) {
          runtime.focusHalo.visible = true;
          runtime.focusHalo.position.copy(activePod.worldCenter);
          runtime.focusHalo.rotation.y = elapsed * 1.4;
        } else {
          runtime.focusHalo.visible = false;
        }
      }

      // Animate Pick-List Waypoint Beacons
      runtime.beaconsContainer.traverse((obj) => {
        if (obj.name === 'waypoint-diamond') {
          obj.rotation.y = elapsed * 2.4;
          obj.position.y = 0.74 + Math.sin(elapsed * 3.5) * 0.08;
        }
      });

      // Animate Reception Counter holographic emblem
      if (runtime.receptionCounter) {
        runtime.receptionCounter.holoEmblem.rotation.y = elapsed * 0.8;
        runtime.receptionCounter.holoEmblem.position.y = 3.45 + Math.sin(elapsed * 1.8) * 0.07;
      }

      // Animate Packaging Station quantum rings & cores
      if (runtime.packagingStation) {
        runtime.packagingStation.coresGroup.rotation.y = elapsed * 0.65;
        runtime.packagingStation.coresGroup.position.y = 1.68 + Math.sin(elapsed * 1.5) * 0.04;
        runtime.packagingStation.orbitRingA.rotation.x = Math.PI / 3 + Math.sin(elapsed * 0.6) * 0.15;
        runtime.packagingStation.orbitRingA.rotation.y = elapsed * 0.55;
        runtime.packagingStation.orbitRingB.rotation.x = -Math.PI / 4;
        runtime.packagingStation.orbitRingB.rotation.z = -elapsed * 0.7;
      }

      // Gentle drift for ambient holographic data motes
      if (runtime.motes) {
        runtime.motes.rotation.y = elapsed * 0.012;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      disposeObjectTree(scene);
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      runtimeRef.current = null;
    };
  }, []);

  // Rebuild dynamic scalable mega-warehouse when employee catalog changes
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;

    while (rt.shellContainer.children.length > 0) {
      const c = rt.shellContainer.children[0];
      rt.shellContainer.remove(c);
      disposeObjectTree(c);
    }
    while (rt.catalogContainer.children.length > 0) {
      const c = rt.catalogContainer.children[0];
      rt.catalogContainer.remove(c);
      disposeObjectTree(c);
    }

    const tempShadow = createContactShadowPlaceholder();
    const catalog = buildScalableWarehouseCatalog(
      employees,
      selectedSetRef.current,
      pickListSetRef.current,
      rt.maxAnisotropy,
      tempShadow,
      rt.isSoftwareGl,
    );
    rt.catalogHandle = catalog;
    rt.hallHalfWidth = catalog.hallHalfWidth;
    rt.catalogContainer.add(catalog.rootGroup);

    const { group: shellGroup, shadowTexture, motes } = buildWarehouseShell(
      catalog.hallHalfWidth,
      employees.length,
      repoLabel,
      rt.maxAnisotropy,
    );
    rt.motes = motes;
    rt.shellContainer.add(shellGroup);

    const receptionCounter = buildReceptionCounter(rt.maxAnisotropy, shadowTexture);
    rt.receptionCounter = receptionCounter;
    rt.shellContainer.add(receptionCounter.group);

    const packagingStation = buildPackagingStation(
      rt.maxAnisotropy,
      shadowTexture,
      rt.isSoftwareGl,
      employees.length,
    );
    rt.packagingStation = packagingStation;
    rt.shellContainer.add(packagingStation.group);

    rt.clickables = [
      catalog.proxyInst,
      ...catalog.portalProxies,
      ...catalog.bayHeaderProxies,
      receptionCounter.proxyMesh,
      packagingStation.proxyMesh,
    ];

    if (callbacksRef.current.onWingBaysReady) {
      const baysByZone: Record<ZoneId, BayCameraMeta[]> = {
        engineering: [],
        product: [],
        data: [],
        growth: [],
        security: [],
        orchestration: [],
      };
      catalog.wingCameras.forEach((info, zoneId) => {
        baysByZone[zoneId] = info.bayCameras;
      });
      callbacksRef.current.onWingBaysReady(baysByZone);
    }

    if (callbacksRef.current.onPodBayMapReady) {
      const bayMap: Record<string, string> = {};
      for (const p of catalog.pods) {
        bayMap[p.employee.id] = p.bayCode;
      }
      callbacksRef.current.onPodBayMapReady(bayMap);
    }
  }, [employees, repoLabel]);

  // Sync cart selections + Pick-List target beacons & Lobby screens
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt || !rt.catalogHandle) return;

    const selSet = new Set(selectedIds);
    const pickSet = new Set(pickListIds);
    const { pods, ringInst, topHaloInst, plaqueStripInst, statueInsts } = rt.catalogHandle;

    const unpickedTargetPods = [];

    for (let i = 0; i < pods.length; i++) {
      const pod = pods[i];
      const isSel = selSet.has(pod.employee.id);
      const isPickTarget = !isSel && pickSet.has(pod.employee.id);
      if (isPickTarget) unpickedTargetPods.push(pod);

      _colorTmp.setHex(pod.zone.accentNum);
      const activeColor = isSel ? _amberColor : isPickTarget ? _cyanTargetColor : _colorTmp;
      ringInst.setColorAt(i, activeColor);
      topHaloInst.setColorAt(i, activeColor);
      plaqueStripInst.setColorAt(i, activeColor);

      const statueEntry = statueInsts.get(pod.figureArchetype);
      if (statueEntry) {
        statueEntry.mesh.setColorAt(pod.figureSubIndex, activeColor);
      }
    }
    if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
    if (topHaloInst.instanceColor) topHaloInst.instanceColor.needsUpdate = true;
    if (plaqueStripInst.instanceColor) plaqueStripInst.instanceColor.needsUpdate = true;
    statueInsts.forEach(({ mesh }) => {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });

    // Rebuild 3D holographic target beacons over unpicked requisition items
    while (rt.beaconsContainer.children.length > 0) {
      const c = rt.beaconsContainer.children[0];
      rt.beaconsContainer.remove(c);
      disposeObjectTree(c);
    }
    if (unpickedTargetPods.length > 0) {
      rt.beaconsContainer.add(buildPickListBeacons(unpickedTargetPods));
    }

    // Update Reception Counter holographic screen
    if (rt.receptionCounter) {
      const pickedFromSlip = pickListIds.filter((id) => selSet.has(id)).length;
      const oldRecScreen = rt.receptionCounter.screenMat.map;
      rt.receptionCounter.screenMat.map = createReceptionScreenTexture(
        pickListIds.length > 0,
        pickedFromSlip,
        pickListIds.length,
        rt.maxAnisotropy,
      );
      rt.receptionCounter.screenMat.needsUpdate = true;
      oldRecScreen?.dispose();
    }

    // Update Packaging Station cores & screen
    if (rt.packagingStation) {
      const selectedEmployees = employees.filter((e) => selSet.has(e.id));
      const zoneColors: Record<string, number> = {};
      for (const z of AISLE_ZONES) zoneColors[z.id] = z.accentNum;

      rebuildPackagedCores(rt.packagingStation.coresGroup, selectedEmployees, zoneColors);

      const oldScreen = rt.packagingStation.screenMat.map;
      rt.packagingStation.screenMat.map = createPackagingScreenTexture(
        selectedEmployees.length,
        employees.length,
        rt.maxAnisotropy,
      );
      rt.packagingStation.screenMat.needsUpdate = true;
      oldScreen?.dispose();

      rt.packagingStation.outerRingMat.emissiveIntensity = selectedEmployees.length > 0 ? 1.25 : 0.45;
    }
  }, [selectedIds, pickListIds, employees]);

  // Smooth camera glide to focused pod
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt || !focusedEmployeeId || !rt.catalogHandle) return;
    const pod = rt.catalogHandle.podsById.get(focusedEmployeeId);
    if (!pod) return;

    rt.camGoalPos = pod.inspectCameraPos.clone();
    rt.camGoalTarget = pod.worldCenter.clone();
  }, [focusedEmployeeId, cameraRequestNonce]);

  // Smooth camera glide to active preset / individual shelf bay face-on
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt || focusedEmployeeId || walkMode) return;

    if (!hasEnteredWarehouse) {
      rt.camGoalPos = new THREE.Vector3(...ENTRANCE_STAGING_CAM.pos);
      rt.camGoalTarget = new THREE.Vector3(...ENTRANCE_STAGING_CAM.target);
      return;
    }

    if (activePreset === 'overview') {
      rt.camGoalPos = new THREE.Vector3(...OVERVIEW_CAM.pos);
      rt.camGoalTarget = new THREE.Vector3(...OVERVIEW_CAM.target);
      return;
    }
    if (activePreset === 'reception') {
      rt.camGoalPos = new THREE.Vector3(...RECEPTION_CAM.pos);
      rt.camGoalTarget = new THREE.Vector3(...RECEPTION_CAM.target);
      return;
    }
    if (activePreset === 'packaging') {
      rt.camGoalPos = new THREE.Vector3(...PACKAGING_CAM.pos);
      rt.camGoalTarget = new THREE.Vector3(...PACKAGING_CAM.target);
      return;
    }

    const wingInfo = rt.catalogHandle?.wingCameras.get(activePreset);
    if (wingInfo) {
      const bayCam =
        wingInfo.bayCameras[Math.min(activeBayIndex, wingInfo.bayCameras.length - 1)] ||
        wingInfo.bayCameras[0];
      if (bayCam) {
        rt.camGoalPos = new THREE.Vector3(...bayCam.pos);
        rt.camGoalTarget = new THREE.Vector3(...bayCam.target);
      }
    }
  }, [activePreset, activeBayIndex, cameraRequestNonce, focusedEmployeeId, walkMode, hasEnteredWarehouse]);

  // Enter eye-level corridor walk mode without ever clobbering zone/pod transitions on exit
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt || !walkMode) return;
    rt.camGoalPos = new THREE.Vector3(0, 2.15, 16.5);
    rt.camGoalTarget = new THREE.Vector3(0, 2.1, -6.0);
  }, [walkMode]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0c1017]">
      <div ref={mountRef} className="w-full h-full" />

      {webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0c1017] px-6 text-center">
          <div className="max-w-md rounded-xl border border-white/10 bg-[#161b24] p-6">
            <h2 className="font-display text-lg font-semibold text-white">3D 仓库视图暂不可用</h2>
            <p className="mt-2 text-sm text-slate-400">{webglError}</p>
          </div>
        </div>
      )}

      {tooltip && (
        <div
          className="sci-hud sci-corner-frame pointer-events-none fixed z-30 rounded-lg px-3.5 py-2"
          style={{
            left: Math.min(tooltip.x + 16, window.innerWidth - 290),
            top: Math.max(68, tooltip.y - 16),
          }}
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white whitespace-nowrap">{tooltip.title}</span>
            {tooltip.selected && !tooltip.isSpecial && (
              <span className="text-xs font-medium text-amber-400 whitespace-nowrap">· 已拿取</span>
            )}
            {tooltip.statusNote && (
              <span className="text-xs font-medium text-cyan-400 whitespace-nowrap">
                · {tooltip.statusNote}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-400 whitespace-nowrap">{tooltip.subtitle}</p>
          {!tooltip.isSpecial && (
            <p className="mt-1 text-[11px] text-slate-500 whitespace-nowrap">
              单击检视详情 · 双击直接{tooltip.selected ? '放回货架' : '拿取并勾选'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

function createContactShadowPlaceholder(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
