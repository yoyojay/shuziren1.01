import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DigitalEmployee } from '../types/armory';

export type FigureArchetypeId =
  | 'architect'
  | 'designer'
  | 'commander'
  | 'creator'
  | 'guardian'
  | 'scientist'
  | 'deal-closer'
  | 'specialist';

export const FIGURE_ARCHETYPES: FigureArchetypeId[] = [
  'architect',
  'designer',
  'commander',
  'creator',
  'guardian',
  'scientist',
  'deal-closer',
  'specialist',
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministically assigns one of 8 distinct sculpted human silhouettes based on
 * the employee's division / zone and unique code so adjacent pods look varied yet
 * domain-authentic.
 */
export function resolveFigureArchetype(emp: DigitalEmployee): FigureArchetypeId {
  const key = `${emp.code || ''}:${emp.slug}:${emp.name}`;
  const h = hashString(key);
  const div = (emp.divisionId || '').toLowerCase();

  if (div === 'engineering') {
    const pool: FigureArchetypeId[] = ['architect', 'specialist', 'guardian', 'architect'];
    return pool[h % pool.length];
  }
  if (div === 'design' || div === 'product' || div === 'game-development' || div === 'spatial-computing') {
    const pool: FigureArchetypeId[] = ['designer', 'architect', 'specialist', 'designer'];
    return pool[h % pool.length];
  }
  if (div === 'marketing' || div === 'paid-media') {
    const pool: FigureArchetypeId[] = ['creator', 'designer', 'commander', 'creator'];
    return pool[h % pool.length];
  }
  if (div === 'sales') {
    const pool: FigureArchetypeId[] = ['deal-closer', 'commander', 'creator'];
    return pool[h % pool.length];
  }
  if (div === 'testing' || div === 'security') {
    const pool: FigureArchetypeId[] = ['guardian', 'architect', 'specialist'];
    return pool[h % pool.length];
  }
  if (
    div === 'academic' ||
    div === 'finance' ||
    div === 'gis' ||
    div === 'healthcare' ||
    div === 'research' ||
    div === 'data'
  ) {
    const pool: FigureArchetypeId[] = ['scientist', 'architect', 'deal-closer'];
    return pool[h % pool.length];
  }
  if (div === 'project-management' || div === 'strategy' || div === 'support') {
    const pool: FigureArchetypeId[] = ['commander', 'deal-closer', 'specialist'];
    return pool[h % pool.length];
  }
  if (div === 'specialized') {
    return FIGURE_ARCHETYPES[h % FIGURE_ARCHETYPES.length];
  }

  switch (emp.zoneId) {
    case 'engineering':
      return (['architect', 'specialist', 'guardian'] as FigureArchetypeId[])[h % 3];
    case 'product':
      return (['designer', 'architect', 'specialist'] as FigureArchetypeId[])[h % 3];
    case 'data':
      return (['scientist', 'architect', 'deal-closer'] as FigureArchetypeId[])[h % 3];
    case 'growth':
      return (['creator', 'deal-closer', 'commander'] as FigureArchetypeId[])[h % 3];
    case 'security':
      return (['guardian', 'architect', 'scientist'] as FigureArchetypeId[])[h % 3];
    case 'orchestration':
    default:
      return (['commander', 'specialist', 'deal-closer'] as FigureArchetypeId[])[h % 3];
  }
}

// ============================================================================
// Organic Sculpted Humanoid Mesh Builders
// ============================================================================

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();

  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }
  for (const attrName of Object.keys(nonIndexed.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal') {
      nonIndexed.deleteAttribute(attrName);
    }
  }
  return nonIndexed;
}

function pushPart(
  parts: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  pos: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number],
): void {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  if (rot) {
    q.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ'));
  }
  const s = scale ? new THREE.Vector3(scale[0], scale[1], scale[2]) : new THREE.Vector3(1, 1, 1);
  m.compose(new THREE.Vector3(pos[0], pos[1], pos[2]), q, s);
  geo.applyMatrix4(m);
  parts.push(normalizeForMerge(geo));
}

/**
 * Builds a single continuous, organically contoured human torso from lower pelvis
 * through hips, tapered waist, ribcage, chest, natural sloping shoulders/trapezius,
 * and slender neck — zero flat bucket edges or stepped joints.
 */
function buildOrganicTorso(
  parts: THREE.BufferGeometry[],
  opts: {
    liftY: number;
    hipShiftX: number;
    torsoLeanZ: number;
    torsoYaw: number;
    shoulderScale: number;
    waistScale: number;
    hipScale: number;
    feminineContour?: boolean;
  },
): void {
  // Smooth anatomical profile from y = 0.305 (lower pelvis) to y = 0.585 (upper neck)
  // Using normalized height t in [0, 1] and smooth LatheGeometry + vertex sculpting
  const profilePoints: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.302), // closed smooth bottom
    new THREE.Vector2(0.044, 0.312), // pelvic floor
    new THREE.Vector2(0.072 * opts.hipScale, 0.342), // lower hip / glute
    new THREE.Vector2(0.074 * opts.hipScale, 0.368), // iliac crest
    new THREE.Vector2(0.058 * opts.waistScale, 0.405), // natural waist taper
    new THREE.Vector2(0.066 * opts.waistScale, 0.438), // lower ribcage
    new THREE.Vector2(0.082 * opts.shoulderScale, 0.482), // chest / bust
    new THREE.Vector2(0.095 * opts.shoulderScale, 0.514), // upper chest / shoulder blend
    new THREE.Vector2(0.082 * opts.shoulderScale, 0.532), // shoulder-to-trapezius slope
    new THREE.Vector2(0.046, 0.546), // trapezius base
    new THREE.Vector2(0.025, 0.56), // neck base
    new THREE.Vector2(0.022, 0.582), // upper neck
    new THREE.Vector2(0.001, 0.592), // closed smooth top inside head
  ];

  // Smooth the lathe profile with SplineCurve and clamp radii strictly positive
  const curve = new THREE.SplineCurve(profilePoints);
  const smoothProfile = curve.getPoints(30).map((p) => new THREE.Vector2(Math.max(0.001, p.x), p.y));
  const geo = new THREE.LatheGeometry(smoothProfile, 20);

  const pos = geo.getAttribute('position');
  const yMin = 0.302;
  const yMax = 0.592;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const t = THREE.MathUtils.clamp((y - yMin) / (yMax - yMin), 0, 1);

    // Human torso cross-section is elliptical (wider X, slimmer Z), transitioning to circular at neck
    const neckBlend = THREE.MathUtils.smoothstep(t, 0.78, 0.92);
    const xStretch = THREE.MathUtils.lerp(1.16, 1.0, neckBlend);
    const zFlatten = THREE.MathUtils.lerp(0.66, 0.98, neckBlend);

    x *= xStretch;
    z *= zFlatten;

    // Subtle natural anatomical S-curve spine & chest/glute contour
    const gluteBump = Math.exp(-Math.pow((t - 0.16) / 0.1, 2)) * (z < 0 ? -0.014 : 0.003);
    const lumbarHollow = Math.exp(-Math.pow((t - 0.36) / 0.11, 2)) * (z < 0 ? 0.009 : -0.004);
    const chestFullness =
      Math.exp(-Math.pow((t - 0.65) / 0.12, 2)) *
      (z > 0 ? (opts.feminineContour ? 0.017 : 0.012) : -0.007);
    const neckForward = THREE.MathUtils.smoothstep(t, 0.82, 1.0) * 0.007;

    z += gluteBump + lumbarHollow + chestFullness + neckForward;

    // Natural posture lean & contrapposto hip shift
    const leanWeight = THREE.MathUtils.smoothstep(t, 0.15, 0.85);
    const hipCurve = Math.sin(t * Math.PI) * opts.hipShiftX;
    x += hipCurve;
    z += leanWeight * opts.torsoLeanZ;

    // Apply gentle torso yaw around Y
    if (Math.abs(opts.torsoYaw) > 0.001) {
      const yaw = opts.torsoYaw * THREE.MathUtils.smoothstep(t, 0.25, 0.85);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const rx = x * c + z * s;
      const rz = -x * s + z * c;
      x = rx;
      z = rz;
    }

    pos.setXYZ(i, x, y + opts.liftY, z);
  }

  geo.computeVertexNormals();
  parts.push(normalizeForMerge(geo));
}

/**
 * Builds a natural sculpted human head with cranial fullness, tapered jawline,
 * subtle chin, and optional natural hairstyle silhouette.
 */
function buildOrganicHead(
  parts: THREE.BufferGeometry[],
  center: [number, number, number],
  rot: [number, number, number],
  hairStyle: 'short' | 'bun' | 'sleek' | 'crest' | 'headset',
): void {
  const geo = new THREE.SphereGeometry(0.052, 18, 14);
  const pos = geo.getAttribute('position');

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Natural head proportions: slightly narrower width, taller vertical axis
    x *= 0.84;
    y *= 1.12;
    z *= 0.95;

    // Taper jawline & lower face smoothly toward chin
    if (y < 0) {
      const jawT = THREE.MathUtils.clamp(-y / 0.058, 0, 1);
      x *= 1 - jawT * 0.34;
      if (z > 0) {
        // Gentle chin projection forward
        z *= 1 + Math.sin(jawT * Math.PI) * 0.14;
      } else {
        // Clean undercut behind jaw into neck
        z *= 1 - jawT * 0.28;
      }
    } else {
      // Slightly fuller back-top cranium
      const topT = THREE.MathUtils.clamp(y / 0.058, 0, 1);
      if (z < 0) {
        z *= 1 + Math.sin(topT * Math.PI) * 0.12;
      }
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  pushPart(parts, geo, center, rot);

  // Sculpted hair / headgear contour integrated cleanly with head transform
  const qHead = new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ'));
  const headOrigin = new THREE.Vector3(...center);
  const placeOnHead = (
    g: THREE.BufferGeometry,
    localPos: [number, number, number],
    localRot: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1],
  ) => {
    const lp = new THREE.Vector3(...localPos).applyQuaternion(qHead).add(headOrigin);
    const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(...localRot, 'XYZ'));
    const fq = qHead.clone().multiply(lq);
    const m = new THREE.Matrix4().compose(lp, fq, new THREE.Vector3(...scale));
    g.applyMatrix4(m);
    parts.push(normalizeForMerge(g));
  };

  if (hairStyle === 'short') {
    placeOnHead(new THREE.SphereGeometry(0.053, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), [0, 0.008, -0.005], [-0.18, 0, 0], [0.89, 1.02, 0.99]);
  } else if (hairStyle === 'bun') {
    placeOnHead(new THREE.SphereGeometry(0.053, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), [0, 0.008, -0.006], [-0.22, 0, 0], [0.9, 1.04, 1.0]);
    placeOnHead(new THREE.SphereGeometry(0.032, 12, 10), [0, 0.038, -0.048], [-0.3, 0, 0], [0.92, 1.08, 0.96]);
  } else if (hairStyle === 'sleek') {
    placeOnHead(new THREE.SphereGeometry(0.053, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.64), [0, 0.007, -0.008], [-0.25, 0, 0], [0.91, 1.04, 1.03]);
  } else if (hairStyle === 'crest') {
    // Sleek sculpted tactical visor helmet ridge
    placeOnHead(new THREE.SphereGeometry(0.054, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), [0, 0.007, -0.003], [-0.1, 0, 0], [0.92, 1.05, 1.02]);
    placeOnHead(new THREE.CapsuleGeometry(0.009, 0.068, 6, 8), [0, 0.056, -0.004], [Math.PI / 2 - 0.18, 0, 0]);
  } else if (hairStyle === 'headset') {
    placeOnHead(new THREE.SphereGeometry(0.052, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), [0, 0.008, -0.005], [-0.18, 0, 0], [0.89, 1.02, 0.98]);
    placeOnHead(new THREE.TorusGeometry(0.055, 0.007, 8, 20, Math.PI), [0, 0.01, 0.002]);
    placeOnHead(new THREE.CylinderGeometry(0.019, 0.019, 0.014, 12), [-0.049, 0.002, 0.002], [0, 0, Math.PI / 2]);
    placeOnHead(new THREE.CylinderGeometry(0.019, 0.019, 0.014, 12), [0.049, 0.002, 0.002], [0, 0, Math.PI / 2]);
  }
}

/**
 * Builds a single continuous variable-radius organic swept tube along a 3D spline.
 * Produces seamless anatomical legs (thigh -> knee -> calf -> ankle) and arms
 * (deltoid -> bicep -> elbow -> forearm -> wrist) with smooth normals and zero joints!
 */
function buildSweptLimb(
  parts: THREE.BufferGeometry[],
  controlPoints: Array<[number, number, number]>,
  radiusAt: (t: number) => { rx: number; rz: number; backOffset?: number },
  tubularSegments = 16,
  radialSegments = 11,
): { endPoint: THREE.Vector3; endTangent: THREE.Vector3 } {
  const curve = new THREE.CatmullRomCurve3(
    controlPoints.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'centripetal',
  );

  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const indices: number[] = [];

  // Build ring vertices along curve + smooth dome caps at t=0 and t=1
  const rings = tubularSegments + 1;
  for (let i = 0; i < rings; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const { rx, rz, backOffset = 0 } = radiusAt(t);
    const ringCenter = center.clone();
    if (backOffset !== 0) {
      ringCenter.z += backOffset;
    }

    for (let j = 0; j < radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const vx = ringCenter.x + N.x * cos * rx + B.x * sin * rz;
      const vy = ringCenter.y + N.y * cos * rx + B.y * sin * rz;
      const vz = ringCenter.z + N.z * cos * rx + B.z * sin * rz;
      positions.push(vx, vy, vz);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const nextJ = (j + 1) % radialSegments;
      const a = i * radialSegments + j;
      const b = (i + 1) * radialSegments + j;
      const c = (i + 1) * radialSegments + nextJ;
      const d = i * radialSegments + nextJ;
      // Outward-facing winding for right-handed (N, B, T) frame
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Cap start and end seamlessly
  const startCenterIdx = positions.length / 3;
  const p0 = curve.getPointAt(0);
  positions.push(p0.x, p0.y, p0.z);
  for (let j = 0; j < radialSegments; j++) {
    const nextJ = (j + 1) % radialSegments;
    indices.push(startCenterIdx, nextJ, j);
  }

  const endCenterIdx = positions.length / 3;
  const p1 = curve.getPointAt(1);
  positions.push(p1.x, p1.y, p1.z);
  const lastRingOffset = tubularSegments * radialSegments;
  for (let j = 0; j < radialSegments; j++) {
    const nextJ = (j + 1) % radialSegments;
    indices.push(endCenterIdx, lastRingOffset + j, lastRingOffset + nextJ);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  parts.push(normalizeForMerge(geo));

  return {
    endPoint: p1,
    endTangent: curve.getTangentAt(1).normalize(),
  };
}

/**
 * Adds a smooth sculpted palm/hand extending seamlessly from the wrist along the forearm axis.
 */
function buildSculptedHand(
  parts: THREE.BufferGeometry[],
  wrist: THREE.Vector3,
  tangent: THREE.Vector3,
): void {
  const handCenter = wrist.clone().addScaledVector(tangent, 0.026);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
  const geo = new THREE.SphereGeometry(0.018, 10, 8);
  const m = new THREE.Matrix4().compose(handCenter, q, new THREE.Vector3(0.85, 1.55, 0.48));
  geo.applyMatrix4(m);
  parts.push(normalizeForMerge(geo));
}

/**
 * Adds a sleek, organically contoured shoe/foot (no brick boxes!).
 */
function buildSculptedFoot(
  parts: THREE.BufferGeometry[],
  ankle: [number, number, number],
  toeYaw: number,
): void {
  const geo = new THREE.CapsuleGeometry(0.021, 0.048, 6, 10);
  // Rotate horizontal so capsule points along +Z, then flatten sole slightly
  geo.rotateX(Math.PI / 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    // Flatten underside of sole cleanly
    if (y < -0.008) y = -0.011;
    // Taper toe slightly at front (+Z)
    if (z > 0.01) {
      const toeT = THREE.MathUtils.clamp((z - 0.01) / 0.04, 0, 1);
      x *= 1 - toeT * 0.22;
      if (y > 0) y *= 1 - toeT * 0.35;
    }
    pos.setXYZ(i, x * 0.92, y * 0.85, z);
  }
  geo.computeVertexNormals();

  const fx = ankle[0] + Math.sin(toeYaw) * 0.02;
  const fz = ankle[2] + Math.cos(toeYaw) * 0.02;
  pushPart(parts, geo, [fx, ankle[1] - 0.01, fz], [0, toeYaw, 0]);
}

/**
 * Adds a smoothly draped garment skirt / coat / cape using LatheGeometry with subtle fabric folds.
 */
function buildDrapedCoat(
  parts: THREE.BufferGeometry[],
  opts: {
    yTop: number;
    yBottom: number;
    rTop: number;
    rBottom: number;
    zOffset?: number;
    openFrontArc?: boolean;
    xStretch?: number;
    zFlatten?: number;
  },
): void {
  const pts: THREE.Vector2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = THREE.MathUtils.lerp(opts.yBottom, opts.yTop, t);
    // Gentle bell flare toward bottom hem
    const flare = Math.pow(1 - t, 1.35);
    const r = THREE.MathUtils.lerp(opts.rTop, opts.rBottom, flare);
    pts.push(new THREE.Vector2(r, y));
  }

  const phiStart = opts.openFrontArc ? Math.PI * 0.22 : 0;
  const phiLength = opts.openFrontArc ? Math.PI * 1.56 : Math.PI * 2;
  const geo = new THREE.LatheGeometry(pts, 22, phiStart, phiLength);

  const pos = geo.getAttribute('position');
  const xs = opts.xStretch ?? 1.1;
  const zf = opts.zFlatten ?? 0.78;
  const zOff = opts.zOffset ?? -0.006;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const hemFactor = 1 - THREE.MathUtils.clamp((y - opts.yBottom) / (opts.yTop - opts.yBottom), 0, 1);
    const ang = Math.atan2(z, x);
    // Soft vertical drapery folds near hem
    const fold = 1 + hemFactor * 0.045 * Math.sin(ang * 6);
    x = x * xs * fold;
    z = z * zf * fold + zOff - hemFactor * 0.012;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  parts.push(normalizeForMerge(geo));
}

// ============================================================================
// High-Level Natural Humanoid Assembly
// ============================================================================

interface NaturalPoseConfig {
  liftY?: number;
  hipShiftX?: number;
  torsoLeanZ?: number;
  torsoYaw?: number;
  shoulderScale?: number;
  waistScale?: number;
  hipScale?: number;
  feminineContour?: boolean;
  headRot?: [number, number, number];
  hairStyle: 'short' | 'bun' | 'sleek' | 'crest' | 'headset';
  leftFoot: [number, number, number];
  rightFoot: [number, number, number];
  leftKnee: [number, number, number];
  rightKnee: [number, number, number];
  leftElbow: [number, number, number];
  leftWrist: [number, number, number];
  rightElbow: [number, number, number];
  rightWrist: [number, number, number];
}

function assembleNaturalHumanoid(parts: THREE.BufferGeometry[], cfg: NaturalPoseConfig): void {
  const lift = cfg.liftY ?? 0;
  const hipShiftX = cfg.hipShiftX ?? 0;
  const torsoLeanZ = cfg.torsoLeanZ ?? 0.008;
  const torsoYaw = cfg.torsoYaw ?? 0;
  const shScale = cfg.shoulderScale ?? 1.0;

  // Low beveled holographic pedestal disk grounding the statue
  pushPart(parts, new THREE.CylinderGeometry(0.14, 0.16, 0.016, 20), [0, 0.008, 0]);

  // 1. Continuous organic torso + sloping shoulders + neck
  buildOrganicTorso(parts, {
    liftY: lift,
    hipShiftX,
    torsoLeanZ,
    torsoYaw,
    shoulderScale: shScale,
    waistScale: cfg.waistScale ?? 0.96,
    hipScale: cfg.hipScale ?? 1.0,
    feminineContour: cfg.feminineContour,
  });

  // 2. Sculpted head + jawline + hairstyle
  const headY = 0.625 + lift;
  const headZ = torsoLeanZ + 0.009;
  buildOrganicHead(parts, [hipShiftX * 0.25, headY, headZ], cfg.headRot ?? [0, 0, 0], cfg.hairStyle);

  // 3. Continuous anatomical legs (thigh -> soft knee -> gastrocnemius calf -> slender ankle)
  const legRadius = (t: number) => {
    // t=0 hip, t=0.48 knee, t=0.66 calf fullness, t=1 ankle
    const thigh = THREE.MathUtils.lerp(0.043, 0.027, THREE.MathUtils.smoothstep(t, 0, 0.48));
    const calfSwell = Math.exp(-Math.pow((t - 0.66) / 0.13, 2)) * 0.0065;
    const ankleTaper = THREE.MathUtils.lerp(0, -0.009, THREE.MathUtils.smoothstep(t, 0.68, 1.0));
    const r = Math.max(0.017, thigh + calfSwell + ankleTaper);
    return {
      rx: r * 0.96,
      rz: r * 1.04,
      backOffset: -calfSwell * 0.9, // calf muscle naturally curves slightly back
    };
  };

  const lHip: [number, number, number] = [hipShiftX - 0.046, 0.348 + lift, 0];
  const rHip: [number, number, number] = [hipShiftX + 0.046, 0.348 + lift, 0];
  const lKnee: [number, number, number] = [cfg.leftKnee[0], cfg.leftKnee[1] + lift, cfg.leftKnee[2]];
  const rKnee: [number, number, number] = [cfg.rightKnee[0], cfg.rightKnee[1] + lift, cfg.rightKnee[2]];
  const lAnkle: [number, number, number] = [cfg.leftFoot[0], cfg.leftFoot[1] + lift, cfg.leftFoot[2]];
  const rAnkle: [number, number, number] = [cfg.rightFoot[0], cfg.rightFoot[1] + lift, cfg.rightFoot[2]];

  buildSweptLimb(parts, [lHip, lKnee, lAnkle], legRadius, 16, 11);
  buildSweptLimb(parts, [rHip, rKnee, rAnkle], legRadius, 16, 11);

  // 4. Sculpted natural contoured shoes
  buildSculptedFoot(parts, lAnkle, 0.16);
  buildSculptedFoot(parts, rAnkle, -0.16);

  // 5. Continuous anatomical arms blended seamlessly inside the upper chest / shoulder slope
  const shX = 0.088 * shScale;
  const shY = 0.514 + lift;
  const shZ = torsoLeanZ * 0.85;
  const cY = Math.cos(torsoYaw);
  const sY = Math.sin(torsoYaw);

  const lShoulder: [number, number, number] = [
    -shX * cY + shZ * sY + hipShiftX * 0.4,
    shY,
    shX * sY + shZ * cY,
  ];
  const rShoulder: [number, number, number] = [
    shX * cY + shZ * sY + hipShiftX * 0.4,
    shY,
    -shX * sY + shZ * cY,
  ];

  // Add subtle mid-deltoid anchor point right outside shoulder so arms drape smoothly downward instead of jutting straight out
  const lDeltoid: [number, number, number] = [
    lShoulder[0] - 0.016,
    lShoulder[1] - 0.018,
    lShoulder[2] + (cfg.leftElbow[2] - lShoulder[2]) * 0.18,
  ];
  const rDeltoid: [number, number, number] = [
    rShoulder[0] + 0.016,
    rShoulder[1] - 0.018,
    rShoulder[2] + (cfg.rightElbow[2] - rShoulder[2]) * 0.18,
  ];

  const armRadius = (t: number) => {
    const base = THREE.MathUtils.lerp(0.029, 0.014, t);
    const deltoid = Math.exp(-Math.pow((t - 0.08) / 0.12, 2)) * 0.005;
    const forearmSwell = Math.exp(-Math.pow((t - 0.64) / 0.14, 2)) * 0.003;
    const r = Math.max(0.013, base + deltoid + forearmSwell);
    return { rx: r, rz: r * 1.02 };
  };

  const lElbow: [number, number, number] = [cfg.leftElbow[0], cfg.leftElbow[1] + lift, cfg.leftElbow[2]];
  const lWrist: [number, number, number] = [cfg.leftWrist[0], cfg.leftWrist[1] + lift, cfg.leftWrist[2]];
  const rElbow: [number, number, number] = [cfg.rightElbow[0], cfg.rightElbow[1] + lift, cfg.rightElbow[2]];
  const rWrist: [number, number, number] = [cfg.rightWrist[0], cfg.rightWrist[1] + lift, cfg.rightWrist[2]];

  const leftArmEnd = buildSweptLimb(parts, [lShoulder, lDeltoid, lElbow, lWrist], armRadius, 14, 10);
  const rightArmEnd = buildSweptLimb(parts, [rShoulder, rDeltoid, rElbow, rWrist], armRadius, 14, 10);

  buildSculptedHand(parts, leftArmEnd.endPoint, leftArmEnd.endTangent);
  buildSculptedHand(parts, rightArmEnd.endPoint, rightArmEnd.endTangent);
}

/**
 * Generates one of 8 natural, fluidly sculpted 3D human figure silhouettes.
 */
export function createEmployeeStatueGeometry(archetype: FigureArchetypeId): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  switch (archetype) {
    case 'architect': {
      // Relaxed confident architect holding a floating sleek schematic slate
      assembleNaturalHumanoid(parts, {
        hipShiftX: 0.008,
        torsoLeanZ: 0.008,
        torsoYaw: 0.08,
        shoulderScale: 1.04,
        waistScale: 0.96,
        headRot: [0.04, -0.06, 0],
        hairStyle: 'short',
        leftFoot: [-0.064, 0.024, 0.016],
        rightFoot: [0.066, 0.024, -0.016],
        leftKnee: [-0.058, 0.195, 0.03],
        rightKnee: [0.06, 0.195, 0.004],
        leftElbow: [-0.125, 0.415, 0.026],
        leftWrist: [-0.062, 0.445, 0.118],
        rightElbow: [0.128, 0.425, 0.03],
        rightWrist: [0.072, 0.495, 0.126],
      });
      // Sleek wrap-around AR visor band
      pushPart(parts, new THREE.TorusGeometry(0.046, 0.007, 6, 18, Math.PI * 0.85), [0.002, 0.632, 0.018], [0, -Math.PI * 0.425, 0]);
      // Floating holographic blueprint slate
      pushPart(parts, new THREE.BoxGeometry(0.135, 0.092, 0.008), [-0.026, 0.482, 0.155], [-0.42, 0.22, 0.06]);
      break;
    }

    case 'designer': {
      // Graceful contrapposto creative director with draped studio tunic, bun & stylus
      assembleNaturalHumanoid(parts, {
        hipShiftX: -0.014,
        torsoLeanZ: 0.006,
        torsoYaw: -0.1,
        shoulderScale: 0.9,
        waistScale: 0.82,
        hipScale: 1.04,
        feminineContour: true,
        headRot: [0.03, 0.12, -0.04],
        hairStyle: 'bun',
        leftFoot: [-0.048, 0.024, 0.022],
        rightFoot: [0.06, 0.024, -0.022],
        leftKnee: [-0.044, 0.195, 0.034],
        rightKnee: [0.056, 0.195, -0.002],
        leftElbow: [-0.14, 0.422, -0.008],
        leftWrist: [-0.088, 0.378, 0.026], // poised gently on hip
        rightElbow: [0.124, 0.425, 0.04],
        rightWrist: [0.115, 0.505, 0.122],
      });
      // Softly draped studio dress/tunic hem
      buildDrapedCoat(parts, {
        yTop: 0.398,
        yBottom: 0.225,
        rTop: 0.064,
        rBottom: 0.106,
        xStretch: 1.06,
        zFlatten: 0.82,
      });
      // Precision stylus + floating diamond emblem
      pushPart(parts, new THREE.CylinderGeometry(0.004, 0.006, 0.145, 8), [0.122, 0.542, 0.155], [0.5, 0, -0.32]);
      pushPart(parts, new THREE.OctahedronGeometry(0.032, 0), [0.035, 0.545, 0.172], [0.22, 0.45, 0]);
      break;
    }

    case 'commander': {
      // Heroic strategist in flowing open trench-coat cape gesturing forward
      assembleNaturalHumanoid(parts, {
        hipShiftX: 0.006,
        torsoLeanZ: 0.012,
        torsoYaw: 0.12,
        shoulderScale: 1.08,
        waistScale: 0.96,
        headRot: [0, -0.08, 0],
        hairStyle: 'sleek',
        leftFoot: [-0.072, 0.024, -0.014],
        rightFoot: [0.072, 0.024, 0.024],
        leftKnee: [-0.066, 0.195, 0.004],
        rightKnee: [0.068, 0.195, 0.034],
        leftElbow: [-0.126, 0.405, -0.018],
        leftWrist: [-0.088, 0.358, -0.038], // poised behind waist
        rightElbow: [0.136, 0.445, 0.056],
        rightWrist: [0.118, 0.505, 0.165], // directing forward
      });
      // Fluidly draped open-front strategist coat / cape
      buildDrapedCoat(parts, {
        yTop: 0.515,
        yBottom: 0.14,
        rTop: 0.098,
        rBottom: 0.152,
        openFrontArc: true,
        zOffset: -0.015,
        xStretch: 1.14,
        zFlatten: 0.82,
      });
      break;
    }

    case 'creator': {
      // Expressive content / growth creator with studio headset & broadcast mic
      assembleNaturalHumanoid(parts, {
        hipShiftX: -0.01,
        torsoLeanZ: 0.018,
        torsoYaw: -0.14,
        shoulderScale: 0.98,
        waistScale: 0.92,
        headRot: [0.04, 0.1, 0.05],
        hairStyle: 'headset',
        leftFoot: [-0.068, 0.024, 0.028],
        rightFoot: [0.064, 0.024, -0.024],
        leftKnee: [-0.06, 0.195, 0.042],
        rightKnee: [0.058, 0.195, -0.006],
        leftElbow: [-0.136, 0.435, 0.038],
        leftWrist: [-0.15, 0.518, 0.105], // open welcoming gesture
        rightElbow: [0.124, 0.43, 0.05],
        rightWrist: [0.058, 0.525, 0.125], // holding broadcast mic
      });
      pushPart(parts, new THREE.CylinderGeometry(0.006, 0.005, 0.095, 8), [0.052, 0.548, 0.138], [-0.42, 0, 0.24]);
      pushPart(parts, new THREE.SphereGeometry(0.017, 10, 8), [0.036, 0.588, 0.12]);
      break;
    }

    case 'guardian': {
      // Poised security sentinel with crested visor helm & hexagonal holographic shield
      assembleNaturalHumanoid(parts, {
        hipShiftX: 0.004,
        torsoLeanZ: 0.012,
        torsoYaw: 0.15,
        shoulderScale: 1.12,
        waistScale: 0.98,
        headRot: [0.02, -0.1, 0],
        hairStyle: 'crest',
        leftFoot: [-0.078, 0.024, 0.024],
        rightFoot: [0.076, 0.024, -0.02],
        leftKnee: [-0.07, 0.195, 0.04],
        rightKnee: [0.07, 0.195, -0.004],
        leftElbow: [-0.136, 0.415, 0.045],
        leftWrist: [-0.106, 0.448, 0.135],
        rightElbow: [0.134, 0.405, 0.006],
        rightWrist: [0.124, 0.338, 0.038],
      });
      // Sleek hexagonal energy shield mounted cleanly on left forearm
      pushPart(parts, new THREE.CylinderGeometry(0.105, 0.105, 0.012, 6), [-0.122, 0.448, 0.158], [Math.PI / 2, 0, -0.34]);
      break;
    }

    case 'scientist': {
      // Thoughtful researcher in softly draped lab coat cradling a floating orbital sphere
      assembleNaturalHumanoid(parts, {
        hipShiftX: 0.005,
        torsoLeanZ: 0.01,
        shoulderScale: 0.98,
        waistScale: 0.94,
        headRot: [0.1, 0, 0],
        hairStyle: 'sleek',
        leftFoot: [-0.056, 0.024, 0.002],
        rightFoot: [0.058, 0.024, 0.014],
        leftKnee: [-0.052, 0.195, 0.014],
        rightKnee: [0.054, 0.195, 0.024],
        leftElbow: [-0.12, 0.415, 0.04],
        leftWrist: [-0.058, 0.448, 0.126],
        rightElbow: [0.12, 0.415, 0.04],
        rightWrist: [0.058, 0.448, 0.126],
      });
      // Open-front tailored lab coat flowing to mid-thigh
      buildDrapedCoat(parts, {
        yTop: 0.44,
        yBottom: 0.195,
        rTop: 0.076,
        rBottom: 0.112,
        openFrontArc: true,
        zOffset: -0.006,
        xStretch: 1.08,
        zFlatten: 0.8,
      });
      // Floating holographic orbital sphere between hands
      pushPart(parts, new THREE.IcosahedronGeometry(0.038, 1), [0, 0.502, 0.156]);
      pushPart(parts, new THREE.TorusGeometry(0.06, 0.0055, 8, 22), [0, 0.502, 0.156], [1.1, 0.35, 0]);
      break;
    }

    case 'deal-closer': {
      // Tailored executive consultant with natural pitch posture & slim portfolio case
      assembleNaturalHumanoid(parts, {
        hipShiftX: -0.008,
        torsoLeanZ: 0.008,
        torsoYaw: -0.08,
        shoulderScale: 1.04,
        waistScale: 0.95,
        headRot: [0.02, 0.06, 0],
        hairStyle: 'short',
        leftFoot: [-0.06, 0.024, -0.006],
        rightFoot: [0.064, 0.024, 0.018],
        leftKnee: [-0.056, 0.195, 0.008],
        rightKnee: [0.06, 0.195, 0.026],
        leftElbow: [-0.116, 0.402, 0.004],
        leftWrist: [-0.122, 0.312, 0.016], // relaxed arm carrying slim portfolio
        rightElbow: [0.132, 0.422, 0.038],
        rightWrist: [0.112, 0.478, 0.145], // welcoming open pitch gesture
      });
      // Subtle tailored jacket skirt hem
      buildDrapedCoat(parts, {
        yTop: 0.415,
        yBottom: 0.295,
        rTop: 0.072,
        rBottom: 0.086,
        openFrontArc: true,
        zOffset: -0.004,
        xStretch: 1.08,
        zFlatten: 0.76,
      });
      // Slim beveled executive portfolio at left hand
      pushPart(parts, new THREE.BoxGeometry(0.022, 0.098, 0.135), [-0.138, 0.242, 0.022], [0, 0.06, 0.04]);
      break;
    }

    case 'specialist':
    default: {
      // Poised futuristic zero-G specialist with twin sleek aero-fins & subtle halo
      assembleNaturalHumanoid(parts, {
        liftY: 0.032,
        hipShiftX: 0,
        torsoLeanZ: 0.014,
        shoulderScale: 1.0,
        waistScale: 0.9,
        headRot: [-0.04, 0, 0],
        hairStyle: 'sleek',
        leftFoot: [-0.048, 0.034, -0.026],
        rightFoot: [0.054, 0.046, 0.012],
        leftKnee: [-0.052, 0.2, 0.02],
        rightKnee: [0.058, 0.212, 0.038],
        leftElbow: [-0.138, 0.432, 0.008],
        leftWrist: [-0.158, 0.388, 0.082],
        rightElbow: [0.138, 0.432, 0.008],
        rightWrist: [0.158, 0.388, 0.082],
      });
      // Twin swept sculpted aero-wings behind shoulder blades
      pushPart(parts, new THREE.BoxGeometry(0.14, 0.026, 0.012), [-0.102, 0.556, -0.058], [0.14, -0.32, 0.58]);
      pushPart(parts, new THREE.BoxGeometry(0.14, 0.026, 0.012), [0.102, 0.556, -0.058], [0.14, 0.32, -0.58]);
      pushPart(parts, new THREE.BoxGeometry(0.102, 0.018, 0.01), [-0.088, 0.492, -0.064], [0.12, -0.28, 0.34]);
      pushPart(parts, new THREE.BoxGeometry(0.102, 0.018, 0.01), [0.088, 0.492, -0.064], [0.12, 0.28, -0.34]);
      // Subtle floating halo behind head
      pushPart(parts, new THREE.TorusGeometry(0.075, 0.006, 8, 24), [0, 0.648, -0.052]);
      break;
    }
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error(`Failed to merge employee statue geometry for archetype: ${archetype}`);
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Custom sculpted holographic PBR statue material with crisp Fresnel silhouette rim-lighting,
 * subtle chiaroscuro vertical gradient, and ultra-fine scanlines tinted per instance.
 */
export function createHologramStatueMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2a3b56,
    metalness: 0.62,
    roughness: 0.32,
    side: THREE.DoubleSide,
  });

  mat.customProgramCacheKey = () => 'armory-holo-statue-v2';

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vHoloY;
varying vec3 vHoloTint;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vHoloY = position.y;
#if defined( USE_INSTANCING_COLOR )
  vHoloTint = instanceColor;
#else
  vHoloTint = vec3(0.22, 0.74, 0.97);
#endif`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vHoloY;
varying vec3 vHoloTint;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
vec3 holoN = normalize(normal);
vec3 holoV = normalize(vViewPosition);
float fresnel = pow(1.0 - clamp(abs(dot(holoN, holoV)), 0.0, 1.0), 2.15);
float heightLift = mix(0.78, 1.15, clamp(vHoloY / 0.68, 0.0, 1.0));
float scan = 0.91 + 0.09 * sin(vHoloY * 185.0);
totalEmissiveRadiance += vHoloTint * (0.24 + fresnel * 1.65) * heightLift * scan;`,
      );
  };

  return mat;
}
