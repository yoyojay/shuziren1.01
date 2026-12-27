import * as THREE from 'three';
import { AISLE_ZONES } from '../data/armoryCatalog';
import { AisleZone, DigitalEmployee, ZoneId } from '../types/armory';
import {
  createAisleSignTexture,
  createConcreteFloorTexture,
  createContactShadowTexture,
  createPackagingScreenTexture,
  createReceptionScreenTexture,
  createVaultBrandTexture,
} from './textures';
import {
  createEmployeeStatueGeometry,
  createHologramStatueMaterial,
  FIGURE_ARCHETYPES,
  FigureArchetypeId,
  resolveFigureArchetype,
} from './employeeFigures';

export const PODS_PER_BAY = 12; // 3 tiers x 4 columns per modular rack bay
const BAY_WIDTH = 7.2;
const BAY_DEPTH = 1.45;
const BAY_HEIGHT = 4.95;
const BAY_STRIDE_X = 8.0;
const CORRIDOR_HALF_GAP_Z = 3.7;
const WING_Z_ROWS = [-12.5, 0, 12.5];

export interface PodSlotRecord {
  instanceIndex: number;
  employee: DigitalEmployee;
  zone: AisleZone;
  bayIndex: number;
  bayCode: string; // e.g., A4-02
  worldPos: THREE.Vector3;
  worldCenter: THREE.Vector3;
  rotationY: number;
  inspectCameraPos: THREE.Vector3;
  figureArchetype: FigureArchetypeId;
  figureSubIndex: number;
  phase: number;
}

export interface BayCameraMeta {
  bayIndex: number;
  bayCode: string;
  label: string;
  employeeIds: string[];
  divisionIds: string[];
  pos: [number, number, number];
  target: [number, number, number];
}

export interface WingCameraInfo {
  zoneId: ZoneId;
  bayCount: number;
  wingCameraPos: [number, number, number];
  wingCameraTarget: [number, number, number];
  bayCameras: BayCameraMeta[];
}

export interface InstancedWarehouseHandle {
  rootGroup: THREE.Group;
  pods: PodSlotRecord[];
  podsById: Map<string, PodSlotRecord>;
  proxyInst: THREE.InstancedMesh;
  portalProxies: THREE.Mesh[];
  bayHeaderProxies: THREE.Mesh[];
  ringInst: THREE.InstancedMesh;
  topHaloInst: THREE.InstancedMesh;
  plaqueStripInst: THREE.InstancedMesh;
  gyroOuterInst: THREE.InstancedMesh;
  gyroInnerInst: THREE.InstancedMesh;
  statueInsts: Map<FigureArchetypeId, { mesh: THREE.InstancedMesh; records: PodSlotRecord[] }>;
  wingCameras: Map<ZoneId, WingCameraInfo>;
  hallHalfWidth: number;
}

export interface PackagingStationHandle {
  group: THREE.Group;
  coresGroup: THREE.Group;
  orbitRingA: THREE.Mesh;
  orbitRingB: THREE.Mesh;
  outerRingMat: THREE.MeshStandardMaterial;
  screenMat: THREE.MeshBasicMaterial;
  proxyMesh: THREE.Mesh;
}

export interface ReceptionCounterHandle {
  group: THREE.Group;
  holoEmblem: THREE.Group;
  screenMat: THREE.MeshBasicMaterial;
  proxyMesh: THREE.Mesh;
}

export function buildWarehouseShell(
  hallHalfWidth: number,
  totalEmployees: number,
  repoLabel: string,
  maxAnisotropy: number,
): { group: THREE.Group; shadowTexture: THREE.CanvasTexture; motes: THREE.Points } {
  const shellGroup = new THREE.Group();
  shellGroup.name = 'warehouse-shell';

  const hallWidth = hallHalfWidth * 2;
  const hallDepth = 62;

  const floorTex = createConcreteFloorTexture(
    maxAnisotropy,
    Math.max(8, Math.round(hallWidth / 5.5)),
    11,
  );
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.68,
    metalness: 0.16,
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hallWidth + 4, hallDepth + 4), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 3.5;
  floor.receiveShadow = true;
  shellGroup.add(floor);

  // Central promenade recessed brushed titanium + subtle cyan/amber energy guide strips
  const guideMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    metalness: 0.85,
    roughness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const cyanLineMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.5,
  });
  const amberLineMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.5,
  });

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 48), guideMat);
    rail.position.set(side * 4.2, 0.015, 2.5);
    rail.receiveShadow = true;
    shellGroup.add(rail);

    const accentStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.028, 46),
      side === -1 ? cyanLineMat : amberLineMat,
    );
    accentStrip.position.set(side * 3.96, 0.016, 2.5);
    shellGroup.add(accentStrip);
  }

  // Wing corridor floor energy tracks
  for (const zRow of WING_Z_ROWS) {
    const corridorStrip = new THREE.Mesh(
      new THREE.BoxGeometry(hallWidth - 6, 0.022, 0.09),
      guideMat,
    );
    corridorStrip.position.set(0, 0.013, zRow);
    shellGroup.add(corridorStrip);
  }

  // Architectural perimeter walls
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x141821,
    roughness: 0.84,
    metalness: 0.12,
  });
  const steelFrameMat = new THREE.MeshStandardMaterial({
    color: 0x232a36,
    roughness: 0.35,
    metalness: 0.82,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x2b3342,
    roughness: 0.6,
    metalness: 0.3,
  });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(hallWidth + 2, 12.2, 0.6), wallMat);
  backWall.position.set(0, 6.1, -24.5);
  shellGroup.add(backWall);

  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(hallWidth + 2, 12.2, 0.6), wallMat);
  frontWall.position.set(0, 6.1, 31.5);
  shellGroup.add(frontWall);

  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12.2, hallDepth), wallMat);
    sideWall.position.set(side * hallHalfWidth, 6.1, 3.5);
    shellGroup.add(sideWall);
  }

  // Structural steel columns & roof trusses
  const colZPositions = [-19.0, -6.2, 6.2, 19.0, 27.5];
  const colFootGeo = new THREE.BoxGeometry(1.1, 0.55, 1.1);
  const colShaftGeo = new THREE.BoxGeometry(0.65, 11.2, 0.65);

  for (const z of colZPositions) {
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(colFootGeo, plinthMat);
      foot.position.set(side * (hallHalfWidth - 0.8), 0.275, z);
      shellGroup.add(foot);

      const shaft = new THREE.Mesh(colShaftGeo, steelFrameMat);
      shaft.position.set(side * (hallHalfWidth - 0.8), 5.9, z);
      shellGroup.add(shaft);
    }

    const beam = new THREE.Mesh(new THREE.BoxGeometry(hallWidth, 0.52, 0.42), steelFrameMat);
    beam.position.set(0, 11.4, z);
    shellGroup.add(beam);
  }

  // Overhead skylight lightbars
  const skylightMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    metalness: 0.78,
    roughness: 0.3,
  });

  for (const z of WING_Z_ROWS) {
    const bayLightCount = Math.max(2, Math.floor((hallHalfWidth - 4) / 8));
    for (const side of [-1, 1]) {
      for (let b = 0; b < bayLightCount; b++) {
        const lx = side * (8.5 + b * 8.0);
        const housing = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.72), housingMat);
        housing.position.set(lx, 10.9, z);
        shellGroup.add(housing);

        const diffuser = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.06, 0.52), skylightMat);
        diffuser.position.set(lx, 10.81, z);
        shellGroup.add(diffuser);
      }
    }
  }

  // === GRAND ARCHITECTURAL BACK FEATURE WALL & VAULT MONUMENT ===
  const monumentAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x161c28,
    metalness: 0.86,
    roughness: 0.28,
  });
  const monumentTrimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.18,
  });
  const warmAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.24,
    metalness: 0.65,
  });
  const coolAccentMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.95,
    roughness: 0.24,
    metalness: 0.65,
  });

  // Rhythmic vertical architectural alloy pilasters spanning the entire back wall
  const ribSpacing = 2.6;
  const ribSpan = Math.floor((hallHalfWidth - 2) / ribSpacing);
  const ribGeo = new THREE.BoxGeometry(0.32, 11.4, 0.45);
  for (let r = -ribSpan; r <= ribSpan; r++) {
    const rx = r * ribSpacing;
    if (Math.abs(rx) < 7.2) continue; // leave center clear for the monument
    const rib = new THREE.Mesh(ribGeo, monumentAlloyMat);
    rib.position.set(rx, 5.7, -24.05);
    shellGroup.add(rib);

    // Subtle inlaid horizontal brushed steel band across flanking walls
    if (Math.abs(r) % 2 === 1) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 9.6, 0.08),
        Math.abs(rx) < 12.5 ? coolAccentMat : monumentTrimMat,
      );
      strip.position.set(rx, 5.4, -23.81);
      shellGroup.add(strip);
    }
  }

  // Horizontal architectural datum bands along the back wall
  for (const hy of [1.8, 8.6]) {
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(hallWidth - 2, 0.14, 0.28),
      monumentAlloyMat,
    );
    band.position.set(0, hy, -24.1);
    shellGroup.add(band);
  }

  // Grounded 3-tier stepped architectural dais beneath the Grand Brand Monument
  const dais1 = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.36, 2.2), monumentAlloyMat);
  dais1.position.set(0, 0.18, -23.3);
  dais1.receiveShadow = true;
  shellGroup.add(dais1);

  const dais2 = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.44, 1.55), monumentAlloyMat);
  dais2.position.set(0, 0.58, -23.55);
  shellGroup.add(dais2);

  const daisTrim = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.06, 0.08), warmAccentMat);
  daisTrim.position.set(0, 0.8, -22.76);
  shellGroup.add(daisTrim);

  const dais3 = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.72, 1.05), housingMat);
  dais3.position.set(0, 1.16, -23.75);
  shellGroup.add(dais3);

  // Twin flanking angled architectural wing pylons with vertical cyan/amber light channels
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 8.8, 0.95), monumentAlloyMat);
    pylon.position.set(side * 6.85, 4.9, -23.65);
    shellGroup.add(pylon);

    const pylonTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 8.6, 1.02), monumentTrimMat);
    pylonTrim.position.set(side * 6.26, 4.9, -23.62);
    shellGroup.add(pylonTrim);

    const pylonGlow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 7.6, 0.1), coolAccentMat);
    pylonGlow.position.set(side * 6.85, 4.9, -23.15);
    shellGroup.add(pylonGlow);

    // Outer stepped fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.2, 0.55), housingMat);
    fin.position.set(side * 7.85, 4.2, -23.85);
    shellGroup.add(fin);

    const finBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 6.2, 0.08), warmAccentMat);
    finBar.position.set(side * 7.85, 4.2, -23.55);
    shellGroup.add(finBar);
  }

  // Sculpted cantilevered upper canopy & crown beam over the monument
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.42, 1.65), monumentAlloyMat);
  canopy.position.set(0, 8.85, -23.45);
  shellGroup.add(canopy);

  const crestTopBar = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.12, 0.14), warmAccentMat);
  crestTopBar.position.set(0, 8.64, -22.64);
  shellGroup.add(crestTopBar);

  const canopyUnderGlow = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.06, 0.16), coolAccentMat);
  canopyUnderGlow.position.set(0, 8.62, -23.1);
  shellGroup.add(canopyUnderGlow);

  // Recessed monolith screen housing + beveled titanium frame
  const crestBack = new THREE.Mesh(new THREE.BoxGeometry(12.2, 6.15, 0.55), monumentAlloyMat);
  crestBack.position.set(0, 5.15, -23.82);
  shellGroup.add(crestBack);

  const brandTex = createVaultBrandTexture(totalEmployees, repoLabel, maxAnisotropy);
  const brandFace = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, 5.8),
    new THREE.MeshBasicMaterial({ map: brandTex }),
  );
  brandFace.position.set(0, 5.15, -23.52);
  shellGroup.add(brandFace);

  // Subtle architectural decorative halo crest above the canopy
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.045, 10, 48, Math.PI),
    warmAccentMat,
  );
  haloRing.position.set(0, 9.05, -23.45);
  shellGroup.add(haloRing);

  const haloInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.03, 10, 40, Math.PI),
    coolAccentMat,
  );
  haloInner.position.set(0, 9.05, -23.45);
  shellGroup.add(haloInner);

  // Subtle ambient floating holographic micro-motes throughout warehouse volume
  const moteCount = 320;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * (hallWidth - 4);
    motePos[i * 3 + 1] = 0.6 + Math.random() * 8.8;
    motePos[i * 3 + 2] = -20 + Math.random() * 42;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.08,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  shellGroup.add(motes);

  return { group: shellGroup, shadowTexture: createContactShadowTexture(), motes };
}

function buildModularBayFrame(
  zone: AisleZone,
  bayLabel: string,
  bayItemCount: number,
  maxAnisotropy: number,
  shadowTexture: THREE.CanvasTexture,
  sharedMats: {
    frameMat: THREE.MeshStandardMaterial;
    deckMat: THREE.MeshStandardMaterial;
    trimMat: THREE.MeshStandardMaterial;
    backPanelMat: THREE.MeshStandardMaterial;
    ledMat: THREE.MeshBasicMaterial;
  },
): THREE.Group {
  const rack = new THREE.Group();

  const accentStripMat = new THREE.MeshStandardMaterial({
    color: zone.accentNum,
    emissive: zone.accentNum,
    emissiveIntensity: 0.8,
    roughness: 0.25,
    metalness: 0.5,
  });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(BAY_WIDTH + 1.4, BAY_DEPTH + 1.8),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  rack.add(shadowPlane);

  const basePlinth = new THREE.Mesh(
    new THREE.BoxGeometry(BAY_WIDTH, 0.24, BAY_DEPTH),
    sharedMats.frameMat,
  );
  basePlinth.position.y = 0.12;
  basePlinth.receiveShadow = true;
  rack.add(basePlinth);

  const baseAccent = new THREE.Mesh(
    new THREE.BoxGeometry(BAY_WIDTH - 0.24, 0.045, 0.045),
    accentStripMat,
  );
  baseAccent.position.set(0, 0.22, BAY_DEPTH / 2 + 0.01);
  rack.add(baseAccent);

  const postXs = [-BAY_WIDTH / 2 + 0.1, 0, BAY_WIDTH / 2 - 0.1];
  for (const px of postXs) {
    const backPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, BAY_HEIGHT, 0.14),
      sharedMats.frameMat,
    );
    backPost.position.set(px, BAY_HEIGHT / 2, -BAY_DEPTH / 2 + 0.1);
    rack.add(backPost);
  }
  for (const side of [-1, 1]) {
    const frontPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, BAY_HEIGHT, 0.14),
      sharedMats.frameMat,
    );
    frontPost.position.set(side * (BAY_WIDTH / 2 - 0.1), BAY_HEIGHT / 2, BAY_DEPTH / 2 - 0.1);
    rack.add(frontPost);

    // Vertical cyber-strip along front stanchions
    const sideLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, BAY_HEIGHT - 0.5, 0.03),
      accentStripMat,
    );
    sideLed.position.set(side * (BAY_WIDTH / 2 - 0.04), BAY_HEIGHT / 2, BAY_DEPTH / 2 - 0.03);
    rack.add(sideLed);
  }

  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(BAY_WIDTH - 0.18, BAY_HEIGHT - 0.4, 0.07),
    sharedMats.backPanelMat,
  );
  backPanel.position.set(0, BAY_HEIGHT / 2, -BAY_DEPTH / 2 + 0.05);
  rack.add(backPanel);

  // 3 Display decks (y = 0.52, 1.96, 3.40) + Top canopy (y = 4.82)
  const shelfYs = [0.52, 1.96, 3.4, 4.82];
  for (let i = 0; i < shelfYs.length; i++) {
    const sy = shelfYs[i];
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(BAY_WIDTH - 0.14, 0.1, BAY_DEPTH - 0.06),
      sharedMats.deckMat,
    );
    deck.position.set(0, sy, 0);
    deck.receiveShadow = true;
    rack.add(deck);

    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(BAY_WIDTH - 0.14, 0.035, 0.045),
      sharedMats.trimMat,
    );
    lip.position.set(0, sy + 0.025, BAY_DEPTH / 2 - 0.015);
    rack.add(lip);

    if (i > 0) {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(BAY_WIDTH - 0.5, 0.02, 0.07),
        sharedMats.ledMat,
      );
      led.position.set(0, sy - 0.06, 0.3);
      rack.add(led);
    }
  }

  const signHousing = new THREE.Mesh(
    new THREE.BoxGeometry(BAY_WIDTH - 0.35, 0.92, 0.2),
    sharedMats.frameMat,
  );
  signHousing.position.set(0, BAY_HEIGHT + 0.38, 0.16);
  rack.add(signHousing);

  const signTex = createAisleSignTexture(zone, bayItemCount, maxAnisotropy, bayLabel);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(BAY_WIDTH - 0.48, 0.82),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signFace.position.set(0, BAY_HEIGHT + 0.38, 0.27);
  rack.add(signFace);

  // Clickable bay signboard proxy so users can click any shelf header to glide straight face-on
  const headerProxy = new THREE.Mesh(
    new THREE.BoxGeometry(BAY_WIDTH - 0.2, 1.15, 0.55),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  headerProxy.position.set(0, BAY_HEIGHT + 0.38, 0.18);
  headerProxy.name = 'bay-header-proxy';
  rack.add(headerProxy);

  return rack;
}

function buildWingPortalArch(
  zone: AisleZone,
  zoneCount: number,
  maxAnisotropy: number,
  frameMat: THREE.MeshStandardMaterial,
): { arch: THREE.Group; portalProxy: THREE.Mesh } {
  const arch = new THREE.Group();
  const z = WING_Z_ROWS[zone.rowIndex] ?? 0;
  const sideSign = zone.side === 'west' ? -1 : 1;
  arch.position.set(sideSign * 5.8, 0, z);
  arch.rotation.y = zone.side === 'west' ? Math.PI / 2 : -Math.PI / 2;

  const accentMat = new THREE.MeshStandardMaterial({
    color: zone.accentNum,
    emissive: zone.accentNum,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.5,
  });

  for (const px of [-3.95, 3.95]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.2, 0.3), frameMat);
    pillar.position.set(px, 3.1, 0);
    arch.add(pillar);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 5.4, 0.34), accentMat);
    stripe.position.set(px, 3.0, 0);
    arch.add(stripe);
  }

  const headerBox = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.25, 0.36), frameMat);
  headerBox.position.set(0, 6.2, 0);
  arch.add(headerBox);

  const tex = createAisleSignTexture(zone, zoneCount, maxAnisotropy);
  const faceFront = new THREE.Mesh(
    new THREE.PlaneGeometry(7.9, 1.12),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  faceFront.position.set(0, 6.2, 0.19);
  arch.add(faceFront);

  const faceBack = new THREE.Mesh(
    new THREE.PlaneGeometry(7.9, 1.12),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  faceBack.position.set(0, 6.2, -0.19);
  faceBack.rotation.y = Math.PI;
  arch.add(faceBack);

  // Clickable header proxy (leaves the lower walkthrough opening clear for pod clicking!)
  const portalProxy = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 1.8, 0.95),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  portalProxy.position.set(0, 6.2, 0);
  portalProxy.userData = {
    kind: 'zone-portal',
    zoneId: zone.id,
    zoneCode: zone.code,
    zoneName: zone.name,
    count: zoneCount,
  };
  arch.add(portalProxy);

  return { arch, portalProxy };
}


export function buildScalableWarehouseCatalog(
  employees: DigitalEmployee[],
  selectedSet: Set<string>,
  pickListSet: Set<string>,
  maxAnisotropy: number,
  shadowTexture: THREE.CanvasTexture,
  isSoftwareGl: boolean,
): InstancedWarehouseHandle {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'scalable-catalog-root';

  const sharedMats = {
    frameMat: new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      metalness: 0.82,
      roughness: 0.28,
    }),
    deckMat: new THREE.MeshStandardMaterial({
      color: 0x262e3d,
      metalness: 0.62,
      roughness: 0.36,
    }),
    trimMat: new THREE.MeshStandardMaterial({
      color: 0xdbe3ee,
      metalness: 0.92,
      roughness: 0.18,
    }),
    backPanelMat: new THREE.MeshStandardMaterial({
      color: 0x131720,
      metalness: 0.4,
      roughness: 0.72,
    }),
    ledMat: new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
  };

  const byZone: Record<ZoneId, DigitalEmployee[]> = {
    engineering: [],
    product: [],
    data: [],
    growth: [],
    security: [],
    orchestration: [],
  };
  for (const emp of employees) {
    const bucket = byZone[emp.zoneId] || byZone.orchestration;
    bucket.push(emp);
  }

  const pods: PodSlotRecord[] = [];
  const podsById = new Map<string, PodSlotRecord>();
  const wingCameras = new Map<ZoneId, WingCameraInfo>();
  const portalProxies: THREE.Mesh[] = [];
  const bayHeaderProxies: THREE.Mesh[] = [];
  const figureCounters: Record<FigureArchetypeId, number> = {
    architect: 0,
    designer: 0,
    commander: 0,
    creator: 0,
    guardian: 0,
    scientist: 0,
    'deal-closer': 0,
    specialist: 0,
  };

  let maxCorridorReachX = 16;

  const shelfDeckYs = [0.57, 2.01, 3.45];
  const colXs = [-2.55, -0.85, 0.85, 2.55];

  for (const zone of AISLE_ZONES) {
    const list = byZone[zone.id];
    const sideSign = zone.side === 'west' ? -1 : 1;
    const wingZ = WING_Z_ROWS[zone.rowIndex] ?? 0;

    const { arch: portalArch, portalProxy } = buildWingPortalArch(
      zone,
      list.length,
      maxAnisotropy,
      sharedMats.frameMat,
    );
    rootGroup.add(portalArch);
    portalProxies.push(portalProxy);

    const bayCount = Math.max(1, Math.ceil(list.length / PODS_PER_BAY));
    const bayPairs = Math.max(1, Math.ceil(bayCount / 2));

    const bayCameras: BayCameraMeta[] = [];

    for (let pairIdx = 0; pairIdx < bayPairs; pairIdx++) {
      const bayCenterX = sideSign * (10.2 + pairIdx * BAY_STRIDE_X);
      const reach = Math.abs(bayCenterX) + BAY_WIDTH / 2 + 3.5;
      if (reach > maxCorridorReachX) maxCorridorReachX = reach;

      for (const sideInPair of [0, 1]) {
        const bayIdx = pairIdx * 2 + sideInPair;
        if (bayIdx >= bayCount) continue;

        const sliceStart = bayIdx * PODS_PER_BAY;
        const bayEmployees = list.slice(sliceStart, sliceStart + PODS_PER_BAY);
        const bayCode = `${zone.code}-${String(bayIdx + 1).padStart(2, '0')}`;

        const rackZ = sideInPair === 0 ? wingZ - CORRIDOR_HALF_GAP_Z : wingZ + CORRIDOR_HALF_GAP_Z;
        const rackRotY = sideInPair === 0 ? 0 : Math.PI;
        const faceDirZ = sideInPair === 0 ? 1 : -1;

        // Crisp face-on shelf camera standing inside the wide aisle looking directly at all 12 capsules!
        const camZ = rackZ + faceDirZ * 5.25;
        const divisionIds = Array.from(
          new Set(bayEmployees.map((e) => e.divisionId).filter((d): d is string => Boolean(d))),
        );
        bayCameras.push({
          bayIndex: bayIdx,
          bayCode,
          label: `${bayCode} 货架`,
          employeeIds: bayEmployees.map((e) => e.id),
          divisionIds,
          pos: [bayCenterX, 2.48, camZ],
          target: [bayCenterX, 2.28, rackZ],
        });

        const bayMesh = buildModularBayFrame(
          zone,
          bayCode,
          bayEmployees.length,
          maxAnisotropy,
          shadowTexture,
          sharedMats,
        );
        bayMesh.position.set(bayCenterX, 0, rackZ);
        bayMesh.rotation.y = rackRotY;
        const headerProxy = bayMesh.getObjectByName('bay-header-proxy') as THREE.Mesh | undefined;
        if (headerProxy) {
          headerProxy.userData = {
            kind: 'bay-header',
            zoneId: zone.id,
            bayIndex: bayIdx,
            bayCode,
            count: bayEmployees.length,
          };
          bayHeaderProxies.push(headerProxy);
        }
        rootGroup.add(bayMesh);

        const rackQuat = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          rackRotY,
        );
        const rackOrigin = new THREE.Vector3(bayCenterX, 0, rackZ);
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(rackQuat);

        bayEmployees.forEach((emp, slotIdx) => {
          const tier = Math.floor(slotIdx / 4);
          const col = slotIdx % 4;
          const localPos = new THREE.Vector3(colXs[col], shelfDeckYs[tier], 0.08);
          const worldPos = localPos.clone().applyQuaternion(rackQuat).add(rackOrigin);
          const worldCenter = worldPos.clone().add(new THREE.Vector3(0, 0.56, 0));
          const inspectCameraPos = worldCenter
            .clone()
            .addScaledVector(forward, 2.45)
            .add(new THREE.Vector3(0, 0.14, 0));

          const archetype = resolveFigureArchetype(emp);
          const record: PodSlotRecord = {
            instanceIndex: pods.length,
            employee: emp,
            zone,
            bayIndex: bayIdx,
            bayCode,
            worldPos,
            worldCenter,
            rotationY: rackRotY,
            inspectCameraPos,
            figureArchetype: archetype,
            figureSubIndex: figureCounters[archetype]++,
            phase: pods.length * 0.67,
          };
          pods.push(record);
          podsById.set(emp.id, record);
        });
      }
    }

    wingCameras.set(zone.id, {
      zoneId: zone.id,
      bayCount: bayCameras.length,
      wingCameraPos: bayCameras[0]?.pos ?? [sideSign * 10.2, 2.5, wingZ + 1.5],
      wingCameraTarget: bayCameras[0]?.target ?? [sideSign * 10.2, 2.3, wingZ - 3.7],
      bayCameras,
    });
  }

  // === HIGH-TECH SCI-FI QUANTUM CAPSULE INSTANCED LAYERS (11 distinct hardware components per pod!) ===
  const count = Math.max(1, pods.length);

  const obsidianAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x151a24,
    metalness: 0.9,
    roughness: 0.22,
  });
  const brushedTitaniumMat = new THREE.MeshStandardMaterial({
    color: 0xd8e2f0,
    metalness: 0.95,
    roughness: 0.16,
  });
  const gyroMetalMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    metalness: 0.88,
    roughness: 0.15,
  });
  const gyroInnerMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.14,
  });
  const emissiveRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cryoGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    metalness: 0.08,
    roughness: 0.06,
    transmission: isSoftwareGl ? 0 : 0.62,
    ior: 1.52,
    thickness: 0.12,
    transparent: true,
    opacity: isSoftwareGl ? 0.17 : 0.3,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  // 1. Hexagonal stepped obsidian quantum pedestal
  const baseLowerInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.42, 0.5, 0.11, 6),
    obsidianAlloyMat,
    count,
  );
  // 2. Machined titanium emitter collar
  const baseUpperInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.35, 0.4, 0.07, 6),
    brushedTitaniumMat,
    count,
  );
  // 3. Bright luminous energy base conduit ring (colored via instanceColor)
  const ringInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.37, 0.026, 8, 24),
    emissiveRingMat,
    count,
  );
  // 4. Four slim chamfered titanium exo-frame armor ribs gripping each capsule cleanly at the corners
  const finInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.03, 0.82, 0.056),
    brushedTitaniumMat,
    count * 4,
  );
  // 5. Subtle internal holographic projection column behind the employee figure
  const beamInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.015, 0.022, 0.74, 8),
    beamMat,
    count,
  );
  beamInst.renderOrder = 1;

  // 6 & 7. Dual counter-rotating lower holographic projection rings framing the statue plinth
  const gyroOuterInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.285, 0.011, 8, 28),
    gyroMetalMat,
    count,
  );
  const gyroInnerInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.24, 0.009, 8, 24),
    gyroInnerMat,
    count,
  );

  // 8. Upper magnetic collector crown cap + top glowing telemetry halo
  const crownInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.28, 0.4, 0.09, 6),
    obsidianAlloyMat,
    count,
  );
  const topHaloInst = new THREE.InstancedMesh(
    new THREE.TorusGeometry(0.29, 0.018, 8, 24),
    emissiveRingMat,
    count,
  );

  // 9. Hex-faceted cryo-containment glass shield
  const glassInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.78, 8, 1, true),
    cryoGlassMat,
    count,
  );
  glassInst.renderOrder = 2;

  // 10. Front holo-dock nameplate housing + luminous status LED strip
  const plaqueBaseInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.76, 0.2, 0.045),
    obsidianAlloyMat,
    count,
  );
  const plaqueStripInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.72, 0.035, 0.052),
    emissiveRingMat,
    count,
  );

  // Invisible raycast proxy
  const proxyInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.18, 1.18, 1.08),
    new THREE.MeshBasicMaterial({ visible: false }),
    count,
  );
  proxyInst.userData = { kind: 'agent-instanced' };

  // 11. Eight sculpted 3D human figure silhouette statue InstancedMeshes (289 colossi in 8 draw calls)
  const statueInsts = new Map<
    FigureArchetypeId,
    { mesh: THREE.InstancedMesh; records: PodSlotRecord[] }
  >();
  for (const archetype of FIGURE_ARCHETYPES) {
    const aRecords = pods.filter((p) => p.figureArchetype === archetype);
    if (aRecords.length === 0) continue;
    const statueGeo = createEmployeeStatueGeometry(archetype);
    const statueMat = createHologramStatueMaterial();
    const mesh = new THREE.InstancedMesh(statueGeo, statueMat, aRecords.length);
    mesh.frustumCulled = false;
    statueInsts.set(archetype, { mesh, records: aRecords });
    rootGroup.add(mesh);
  }

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  const selectedAmber = new THREE.Color(0xfbbf24);
  const pickCyan = new THREE.Color(0x22d3ee);

  pods.forEach((pod, i) => {
    const { worldPos, rotationY, zone } = pod;
    const isSel = selectedSet.has(pod.employee.id);
    const isPickTarget = !isSel && pickListSet.has(pod.employee.id);
    colorTmp.setHex(zone.accentNum);
    const activeStatusColor = isSel ? selectedAmber : isPickTarget ? pickCyan : colorTmp;

    // 1. Base lower hex pedestal
    dummy.position.set(worldPos.x, worldPos.y + 0.055, worldPos.z);
    dummy.rotation.set(0, rotationY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    baseLowerInst.setMatrixAt(i, dummy.matrix);

    // 2. Base upper collar
    dummy.position.set(worldPos.x, worldPos.y + 0.14, worldPos.z);
    dummy.updateMatrix();
    baseUpperInst.setMatrixAt(i, dummy.matrix);

    // 3. Base energy ring
    dummy.position.set(worldPos.x, worldPos.y + 0.18, worldPos.z);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    ringInst.setMatrixAt(i, dummy.matrix);
    ringInst.setColorAt(i, activeStatusColor);

    // 4. Four corner exo-frame armor fins (spaced wide at corners so figure silhouette is clear)
    for (let f = 0; f < 4; f++) {
      const ang = rotationY + (f * Math.PI) / 2 + Math.PI / 4;
      dummy.position.set(
        worldPos.x + Math.cos(ang) * 0.375,
        worldPos.y + 0.58,
        worldPos.z + Math.sin(ang) * 0.375,
      );
      dummy.rotation.set(0, -ang, 0);
      dummy.updateMatrix();
      finInst.setMatrixAt(i * 4 + f, dummy.matrix);
    }

    // 5. Internal holographic backdrop beam
    dummy.position.set(worldPos.x, worldPos.y + 0.56, worldPos.z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    beamInst.setMatrixAt(i, dummy.matrix);

    // 6 & 7. Initial lower pedestal gyro rings
    dummy.position.set(worldPos.x, worldPos.y + 0.28, worldPos.z);
    dummy.rotation.set(Math.PI / 2 + 0.18, rotationY, 0.1);
    dummy.updateMatrix();
    gyroOuterInst.setMatrixAt(i, dummy.matrix);
    gyroInnerInst.setMatrixAt(i, dummy.matrix);

    // 11. Upright sculpted human figure statue facing shopper
    const statueEntry = statueInsts.get(pod.figureArchetype);
    if (statueEntry) {
      dummy.position.set(worldPos.x, worldPos.y + 0.21, worldPos.z);
      dummy.rotation.set(0, rotationY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      statueEntry.mesh.setMatrixAt(pod.figureSubIndex, dummy.matrix);
      statueEntry.mesh.setColorAt(pod.figureSubIndex, activeStatusColor);
    }

    // 8. Upper collector crown + top glowing telemetry halo
    dummy.position.set(worldPos.x, worldPos.y + 1.0, worldPos.z);
    dummy.rotation.set(0, rotationY, 0);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(worldPos.x, worldPos.y + 1.06, worldPos.z);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    topHaloInst.setMatrixAt(i, dummy.matrix);
    topHaloInst.setColorAt(i, activeStatusColor);

    // 9. Cryo-containment faceted glass shield
    dummy.position.set(worldPos.x, worldPos.y + 0.58, worldPos.z);
    dummy.rotation.set(0, rotationY, 0);
    dummy.updateMatrix();
    glassInst.setMatrixAt(i, dummy.matrix);

    // 10. Front holo-dock + glowing LED strip
    const sinR = Math.sin(rotationY);
    const cosR = Math.cos(rotationY);
    dummy.position.set(worldPos.x + sinR * 0.45, worldPos.y + 0.12, worldPos.z + cosR * 0.45);
    dummy.rotation.set(0, rotationY, 0);
    dummy.rotateX(-0.45);
    dummy.updateMatrix();
    plaqueBaseInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(worldPos.x + sinR * 0.46, worldPos.y + 0.2, worldPos.z + cosR * 0.46);
    dummy.rotation.set(0, rotationY, 0);
    dummy.rotateX(-0.45);
    dummy.updateMatrix();
    plaqueStripInst.setMatrixAt(i, dummy.matrix);
    plaqueStripInst.setColorAt(i, activeStatusColor);

    // Raycast proxy
    dummy.position.set(worldPos.x, worldPos.y + 0.58, worldPos.z);
    dummy.rotation.set(0, rotationY, 0);
    dummy.updateMatrix();
    proxyInst.setMatrixAt(i, dummy.matrix);
  });

  for (const inst of [
    baseLowerInst,
    baseUpperInst,
    ringInst,
    finInst,
    beamInst,
    gyroOuterInst,
    gyroInnerInst,
    crownInst,
    topHaloInst,
    glassInst,
    plaqueBaseInst,
    plaqueStripInst,
    proxyInst,
  ]) {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.frustumCulled = false;
    rootGroup.add(inst);
  }
  if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
  if (topHaloInst.instanceColor) topHaloInst.instanceColor.needsUpdate = true;
  if (plaqueStripInst.instanceColor) plaqueStripInst.instanceColor.needsUpdate = true;
  statueInsts.forEach(({ mesh }) => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  });

  return {
    rootGroup,
    pods,
    podsById,
    proxyInst,
    portalProxies,
    bayHeaderProxies,
    ringInst,
    topHaloInst,
    plaqueStripInst,
    gyroOuterInst,
    gyroInnerInst,
    statueInsts,
    wingCameras,
    hallHalfWidth: Math.max(21, maxCorridorReachX + 2),
  };
}

export function buildPickListBeacons(
  targetPods: PodSlotRecord[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'pick-list-beacons';
  if (targetPods.length === 0) return group;

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const diamondMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.4,
    metalness: 0.5,
    roughness: 0.15,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.85,
  });

  const beamGeo = new THREE.CylinderGeometry(0.05, 0.24, 2.2, 12, 1, true);
  const diamondGeo = new THREE.OctahedronGeometry(0.16, 0);
  const ringGeo = new THREE.TorusGeometry(0.46, 0.022, 8, 28);

  for (const pod of targetPods) {
    const beacon = new THREE.Group();
    beacon.position.copy(pod.worldCenter);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 0.85;
    beam.renderOrder = 4;
    beacon.add(beam);

    const diamond = new THREE.Mesh(diamondGeo, diamondMat);
    diamond.position.y = 0.72;
    diamond.name = 'waypoint-diamond';
    beacon.add(diamond);

    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.34;
    beacon.add(ring);

    group.add(beacon);
  }

  return group;
}

export function buildFocusHalo(): THREE.Group {
  const halo = new THREE.Group();
  halo.visible = false;

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.92,
  });

  const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 10, 36), ringMat);
  lowerRing.rotation.x = Math.PI / 2;
  lowerRing.position.y = -0.38;
  halo.add(lowerRing);

  const upperRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.022, 10, 36), ringMat);
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.y = 0.48;
  halo.add(upperRing);

  return halo;
}

export function buildReceptionCounter(
  maxAnisotropy: number,
  shadowTexture: THREE.CanvasTexture,
): ReceptionCounterHandle {
  const group = new THREE.Group();
  group.name = 'reception-counter';
  group.position.set(-4.6, 0, 21.0);
  group.rotation.y = 0.22;

  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x161c28,
    metalness: 0.85,
    roughness: 0.26,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xd0dae8,
    metalness: 0.92,
    roughness: 0.18,
  });
  const cyanEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.0,
    roughness: 0.25,
    metalness: 0.4,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 4.2),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  // Stepped platform base
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 2.2), darkAlloyMat);
  base.position.y = 0.08;
  group.add(base);

  // Sculpted counter desk body
  const deskBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.02, 1.25), darkAlloyMat);
  deskBody.position.y = 0.67;
  group.add(deskBody);

  // Brushed titanium counter top overhang
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.09, 1.48), titaniumMat);
  deskTop.position.y = 1.2;
  group.add(deskTop);

  // Front illuminated cyan light bar
  const frontBar = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.055, 0.06), cyanEmissiveMat);
  frontBar.position.set(0, 0.96, 0.64);
  group.add(frontBar);

  // Elevated double-sided holographic kiosk screen
  const screenPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.16), titaniumMat);
  screenPost.position.set(0, 1.56, -0.1);
  group.add(screenPost);

  const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.18, 0.1), darkAlloyMat);
  screenFrame.position.set(0, 2.28, -0.1);
  group.add(screenFrame);

  const screenTex = createReceptionScreenTexture(false, 0, 0, maxAnisotropy);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });

  const screenFront = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 1.08), screenMat);
  screenFront.position.set(0, 2.28, -0.045);
  group.add(screenFront);

  const screenBack = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 1.08), screenMat);
  screenBack.position.set(0, 2.28, -0.155);
  screenBack.rotation.y = Math.PI;
  group.add(screenBack);

  // Hovering sci-fi neural matcher emblem above kiosk
  const holoEmblem = new THREE.Group();
  holoEmblem.position.set(0, 3.45, -0.1);
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.26, 0),
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.2,
      wireframe: true,
    }),
  );
  holoEmblem.add(core);

  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 8, 32), cyanEmissiveMat);
  r1.rotation.x = Math.PI / 3;
  holoEmblem.add(r1);

  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.014, 8, 32), titaniumMat);
  r2.rotation.y = Math.PI / 4;
  r2.rotation.x = -Math.PI / 4;
  holoEmblem.add(r2);
  group.add(holoEmblem);

  // Invisible raycast proxy
  const proxyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 3.8, 2.4),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 1.9;
  proxyMesh.userData = { kind: 'reception' };
  group.add(proxyMesh);

  return { group, holoEmblem, screenMat, proxyMesh };
}

export function buildPackagingStation(
  maxAnisotropy: number,
  shadowTexture: THREE.CanvasTexture,
  isSoftwareGl: boolean,
  totalCatalogCount: number,
): PackagingStationHandle {
  const group = new THREE.Group();
  group.name = 'packaging-station';
  group.position.set(4.6, 0, 21.0);
  group.rotation.y = -0.22;

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x161c28,
    metalness: 0.86,
    roughness: 0.26,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xd0dae8,
    metalness: 0.92,
    roughness: 0.18,
  });
  const outerRingMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    metalness: 0.5,
    roughness: 0.22,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 6.6),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 0.16, 8), darkSteelMat);
  tier1.position.y = 0.08;
  tier1.receiveShadow = true;
  group.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.92, 0.16, 8), titaniumMat);
  tier2.position.y = 0.24;
  tier2.receiveShadow = true;
  group.add(tier2);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.28, 0.68, 8), darkSteelMat);
  pedestal.position.y = 0.66;
  group.add(pedestal);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.042, 12, 48), outerRingMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.02;
  group.add(ring);

  // Dual counter-rotating quantum containment rings around the packaging bay
  const orbitRingA = new THREE.Mesh(
    new THREE.TorusGeometry(1.36, 0.022, 10, 48),
    outerRingMat,
  );
  orbitRingA.position.y = 1.72;
  group.add(orbitRingA);

  const orbitRingB = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.018, 10, 48),
    titaniumMat,
  );
  orbitRingB.position.y = 1.72;
  group.add(orbitRingB);

  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    metalness: 0.06,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.64,
    ior: 1.48,
    thickness: 0.2,
    transparent: true,
    opacity: isSoftwareGl ? 0.18 : 0.34,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 1.25, 8, 1, true), domeMat);
  dome.position.y = 1.65;
  dome.renderOrder = 3;
  group.add(dome);

  const coresGroup = new THREE.Group();
  coresGroup.position.y = 1.68;
  group.add(coresGroup);

  // Interactive lectern console
  const lecternPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.12, 0.2), darkSteelMat);
  lecternPost.position.set(0, 0.68, 1.85);
  group.add(lecternPost);

  const lecternHead = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.92, 0.12), darkSteelMat);
  lecternHead.position.set(0, 1.32, 1.92);
  lecternHead.rotation.x = -0.35;
  group.add(lecternHead);

  const screenTex = createPackagingScreenTexture(0, totalCatalogCount, maxAnisotropy);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const screenFaceFront = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.82), screenMat);
  screenFaceFront.position.set(0, 1.345, 1.985);
  screenFaceFront.rotation.x = -0.35;
  group.add(screenFaceFront);

  const screenFaceBack = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.82), screenMat);
  screenFaceBack.position.set(0, 1.345, 1.855);
  screenFaceBack.rotation.y = Math.PI;
  screenFaceBack.rotation.x = 0.35;
  group.add(screenFaceBack);

  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.3, 2.8, 16),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 1.4;
  proxyMesh.userData = { kind: 'packaging' };
  group.add(proxyMesh);

  return {
    group,
    coresGroup,
    orbitRingA,
    orbitRingB,
    outerRingMat,
    screenMat,
    proxyMesh,
  };
}

export function rebuildPackagedCores(
  coresGroup: THREE.Group,
  selectedEmployees: DigitalEmployee[],
  zoneColors: Record<string, number>,
): void {
  while (coresGroup.children.length > 0) {
    const child = coresGroup.children[0];
    coresGroup.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material.dispose();
      }
    });
  }

  if (selectedEmployees.length === 0) {
    const idleMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        wireframe: true,
        roughness: 0.4,
        metalness: 0.6,
      }),
    );
    coresGroup.add(idleMesh);
    return;
  }

  const nexus = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      metalness: 0.85,
      roughness: 0.16,
    }),
  );
  coresGroup.add(nexus);

  const count = Math.min(selectedEmployees.length, 36);
  for (let i = 0; i < count; i++) {
    const emp = selectedEmployees[i];
    const color = zoneColors[emp.zoneId] ?? 0xf59e0b;
    const ringLayer = Math.floor(i / 12);
    const countInLayer = Math.min(12, count - ringLayer * 12);
    const idxInLayer = i % 12;
    const angle = (idxInLayer / countInLayer) * Math.PI * 2 + ringLayer * 0.4;
    const radius = 0.54 + ringLayer * 0.18;
    const yOffset = (ringLayer - 1) * 0.22 + ((i % 2) - 0.5) * 0.08;

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: color,
        emissiveIntensity: 1.0,
        metalness: 0.72,
        roughness: 0.18,
      }),
    );
    gem.position.set(Math.cos(angle) * radius, yOffset, Math.sin(angle) * radius);
    coresGroup.add(gem);
  }
}
