/**
 * Body rig for the cloth simulation: where the avatar's hips, legs and torso are at time t for each motion,
 * as collision shapes. The avatar mesh reads the same pose, so what you see is what the cloth collides with.
 */
import type { Capsule, Collider, SimEnv, Vec3 } from './cloth';

export type SimQuality = 'draft' | 'standard' | 'high';
export type SimResolution = 'low' | 'medium' | 'high';

/** everything the Simulation panel controls */
export interface SimSettings {
  speed: number; // 0.25..2 time scale
  gravity: number; // m/s²
  wind: number; // m/s
  gust: number; // 0..1
  stretch: number; // multiplier on the fabric's stretch compliance (0.25..4)
  bend: number; // multiplier on the fabric's bending compliance (0.25..4, higher = softer)
  damping: number; // multiplier (0..3)
  quality: SimQuality; // sub-steps per frame
  resolution: SimResolution; // particle count
  selfCollision: boolean; // cloth cannot pass through itself (costs ~2× time)
  petticoat: boolean; // the stiff can-can / petticoat under a lehenga or saree that holds its shape
  sewn?: boolean; // the blouse is sewn from its pattern pieces as real cloth (instead of the fitted shell)
}

export const DEFAULT_SIM: SimSettings = { speed: 1, gravity: 9.81, wind: 1.2, gust: 0.4, stretch: 1, bend: 1, damping: 1, quality: 'standard', resolution: 'medium', selfCollision: true, petticoat: true, sewn: true };

export const SUBSTEPS: Record<SimQuality, number> = { draft: 5, standard: 10, high: 18 };
export const SKIRT_GRID: Record<SimResolution, { rings: number; segs: number }> = {
  low: { rings: 14, segs: 48 },
  medium: { rings: 20, segs: 72 },
  high: { rings: 28, segs: 112 },
};
export const SHEET_GRID: Record<SimResolution, { cols: number; rows: number }> = {
  low: { cols: 9, rows: 22 },
  medium: { cols: 12, rows: 30 },
  high: { cols: 16, rows: 42 },
};

export type RigMotion = 'drape' | 'walk' | 'twirl' | 'turn' | 'sit' | 'runway';

/** one keyframe of a custom pose timeline: joint angles in rad, body turn in degrees, hip sway in m */
export interface PoseKey { t: number; legs: [number, number]; knees: [number, number]; spin: number; sway: number; sit: number; arms?: [number, number]; armsFwd?: [number, number] }
export type PoseValues = Omit<PoseKey, 't'>;

export const STAND: PoseValues = { legs: [0, 0], knees: [0, 0], spin: 0, sway: 0, sit: 0 };
/** ready poses for stills and as starting keyframes */
export const POSE_PRESETS: { id: string; label: string; v: PoseValues }[] = [
  { id: 'stand', label: 'Stand', v: STAND },
  { id: 'contrapposto', label: 'Relaxed hip', v: { legs: [0.05, -0.02], knees: [0.3, 0], spin: 0, sway: 0.02, sit: 0, arms: [-0.3, -0.2], armsFwd: [0, 0.1] } },
  { id: 'one-arm-out', label: 'One arm out', v: { legs: [0.04, -0.02], knees: [0.25, 0], spin: -15, sway: 0.022, sit: 0, arms: [-0.35, 0.35], armsFwd: [0.05, -0.25] } },
  { id: 'arms-open', label: 'Arms open', v: { legs: [0, 0], knees: [0, 0], spin: 0, sway: 0, sit: 0, arms: [0.55, 0.55], armsFwd: [0.15, 0.15] } },
  { id: 'three-quarter', label: 'Three-quarter', v: { legs: [0.05, -0.02], knees: [0.28, 0], spin: -35, sway: 0.018, sit: 0 } },
  { id: 'stride', label: 'Stride', v: { legs: [0.34, -0.28], knees: [0.1, 0.22], spin: 0, sway: 0, sit: 0, arms: [-0.35, -0.35], armsFwd: [-0.3, 0.3] } },
  { id: 'cross-step', label: 'Runway cross', v: { legs: [0.2, -0.06], knees: [0.05, 0.32], spin: 0, sway: -0.024, sit: 0 } },
  { id: 'profile', label: 'Side profile', v: { legs: [0.12, -0.05], knees: [0.18, 0], spin: 90, sway: 0, sit: 0 } },
  { id: 'back', label: 'Back view', v: { legs: [0, 0], knees: [0.2, 0], spin: 180, sway: 0.015, sit: 0 } },
  { id: 'seated', label: 'Seated', v: { legs: [Math.PI / 2, Math.PI / 2], knees: [Math.PI / 2, Math.PI / 2], spin: 0, sway: 0, sit: 1 } },
];

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
/** values at time t (s): smooth ease between keys; loops over the timeline's length (a single key is a still) */
export function sampleKeys(keys: PoseKey[], t: number, loop = true): PoseValues {
  const ks = [...keys].sort((a, b) => a.t - b.t);
  if (ks.length === 1) return { arms: [0, 0], armsFwd: [0, 0], ...ks[0] };
  const end = ks[ks.length - 1].t;
  const tt = loop && end > 0 ? ((t % (end + 1)) + end + 1) % (end + 1) : Math.min(t, end); // 1 s blend back to the first key
  let a = ks[ks.length - 1], b = ks[0], f = 0;
  if (tt > end) { f = smooth(tt - end); } else {
    for (let i = 1; i < ks.length; i++) if (tt <= ks[i].t) { a = ks[i - 1]; b = ks[i]; f = smooth((tt - a.t) / Math.max(1e-6, b.t - a.t)); break; }
    if (tt <= ks[0].t) { a = ks[0]; b = ks[0]; f = 0; }
  }
  return {
    legs: [lerp(a.legs[0], b.legs[0], f), lerp(a.legs[1], b.legs[1], f)],
    knees: [lerp(a.knees[0], b.knees[0], f), lerp(a.knees[1], b.knees[1], f)],
    spin: lerp(a.spin, b.spin, f),
    sway: lerp(a.sway, b.sway, f),
    sit: lerp(a.sit, b.sit, f),
    arms: [lerp(a.arms?.[0] ?? 0, b.arms?.[0] ?? 0, f), lerp(a.arms?.[1] ?? 0, b.arms?.[1] ?? 0, f)],
    armsFwd: [lerp(a.armsFwd?.[0] ?? 0, b.armsFwd?.[0] ?? 0, f), lerp(a.armsFwd?.[1] ?? 0, b.armsFwd?.[1] ?? 0, f)],
  };
}

/** one clip of a motion sequence (the timeline) */
export interface Clip { motion: RigMotion; secs: number }

export interface Pose {
  t: number;
  /** current clip and the time spent in it */
  motion: RigMotion;
  clipT: number;
  spin: number; // body yaw, rad
  spinVel: number;
  spinBase: number; // yaw when the clip started (turns are relative to it)
  legs: [number, number]; // hip flexion of left / right leg, rad (forward = positive)
  knees: [number, number]; // knee flexion, rad
  /** body translation: x sway, y (bob / sitting down), z (walking forward on the runway) */
  root: [number, number, number];
  sit: number; // 0 standing … 1 seated
  /** arm raise from the A-pose (rad, + away from the body) and swing forward (rad), left / right */
  arms: [number, number];
  armsFwd: [number, number];
}

export interface BodyDims {
  k: number; waistY: number; waistR: number; hipR: number; bustR: number; sh: number; legX: number; thigh: number;
  /** arm: shoulder radius, upper arm and forearm lengths (m); match the avatar's arm meshes */
  armR: number; upperL: number; foreL: number;
  /** a woman's bust forms stand out of the round torso: the blouse collides with them too */
  female?: boolean;
}

/** A-pose arm angle (rad) shared by the avatar, sleeves and the arm colliders */
export const ARM_ANGLE = 0.52;

export function bodyDims(b: { height: number; waist: number; hip: number; bust: number; shoulder: number; bicep?: number; armLength?: number }, male: boolean): BodyDims {
  const cm = (v: number) => v / 100;
  const k = cm(b.height) / 1.65;
  const hipR = cm(b.hip) / (2 * Math.PI);
  const armLen = cm(b.armLength ?? 58 * k);
  return {
    armR: (cm(b.bicep ?? 28) / (2 * Math.PI)) * 0.98,
    upperL: armLen * 0.8,
    foreL: armLen * 0.72,
    k,
    waistY: 1.02 * k,
    waistR: cm(b.waist) / (2 * Math.PI),
    hipR,
    bustR: (cm(b.bust) / (2 * Math.PI)) * (male ? 1 : 1.05),
    sh: cm(b.shoulder) / 2,
    legX: hipR * 0.46,
    thigh: Math.min(hipR * 0.58, 0.1 * k) * (male ? 1.02 : 1),
    female: !male,
  };
}

/** hip joint and knee heights (the legs pivot here) */
export const hipJointY = (d: BodyDims) => 0.82 * d.k;
export const kneeY = (d: BodyDims) => 0.45 * d.k;
/** the stool used by the sit pose (box: x half-width, seat height, z depth from the hip joint backwards) */
export const stool = (d: BodyDims) => ({ half: 0.2 * d.k, top: 0.43 * d.k, back: -0.2 * d.k, front: 0.17 * d.k });

const smooth = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
const ease = (cur: number, target: number, rate: number, dt: number) => cur + (target - cur) * Math.min(1, dt * rate);

export const newPose = (): Pose => ({ t: 0, motion: 'drape', clipT: 0, spin: 0, spinVel: 0, spinBase: 0, legs: [0, 0], knees: [0, 0], root: [0, 0, 0], sit: 0, arms: [0, 0], armsFwd: [0, 0] });

/** which clip of a looping sequence is playing at time t */
export function clipAt(seq: Clip[], t: number): { index: number; local: number } {
  const total = seq.reduce((s, c) => s + c.secs, 0);
  if (!seq.length || total <= 0) return { index: -1, local: t };
  let r = t % total;
  for (let i = 0; i < seq.length; i++) {
    if (r < seq[i].secs) return { index: i, local: r };
    r -= seq[i].secs;
  }
  return { index: seq.length - 1, local: 0 };
}

/** advance the pose by dt; spin integrates an angular velocity so a twirl speeds up and slows down */
export function stepPose(p: Pose, motion: RigMotion, dt: number, d?: BodyDims, keys?: PoseKey[]) {
  p.t += dt;
  if (motion !== p.motion) { p.motion = motion; p.clipT = 0; p.spinBase = p.spin; }
  p.clipT += dt;
  const k = d?.k ?? 1;
  const T = p.clipT;
  if (keys && keys.length) {
    // keyframed pose: every joint follows the timeline; the cloth sees the moving colliders like any motion
    const q = sampleKeys(keys, T);
    p.sit = q.sit;
    p.legs = [q.legs[0], q.legs[1]];
    p.knees = [q.knees[0], q.knees[1]];
    p.arms = [q.arms?.[0] ?? 0, q.arms?.[1] ?? 0];
    p.armsFwd = [q.armsFwd?.[0] ?? 0, q.armsFwd?.[1] ?? 0];
    const target = (q.spin * Math.PI) / 180;
    p.spinVel = (target - p.spin) / Math.max(dt, 1e-3);
    p.spin = target;
    p.root[0] = q.sway;
    p.root[1] = -(hipJointY(d ?? DIM1) - stool(d ?? DIM1).top - (d ?? DIM1).thigh) * smooth(q.sit);
    p.root[2] = ease(p.root[2], 0, 1.5, dt);
    return;
  }
  // sitting: ease down over ~1.5 s, ease back up when another motion starts
  p.sit = ease(p.sit, motion === 'sit' ? 1 : 0, 2.2, dt);
  const sitS = smooth(p.sit);

  // yaw
  if (motion === 'turn') {
    // a model's turn: rotate 180°, hold, rotate back
    const cyc = (T % 6) / 6;
    const f = cyc < 0.25 ? smooth(cyc / 0.25) : cyc < 0.5 ? 1 : cyc < 0.75 ? 1 - smooth((cyc - 0.5) / 0.25) : 0;
    const target = p.spinBase + Math.PI * f;
    p.spinVel = (target - p.spin) / Math.max(dt, 1e-3);
    p.spin = target;
  } else if (motion === 'runway') {
    // walk 3 s towards the camera, turn 180° in 1.2 s, walk back, turn again
    const cyc = T % 8.4;
    const f = cyc < 3 ? 0 : cyc < 4.2 ? smooth((cyc - 3) / 1.2) : cyc < 7.2 ? 1 : 1 + smooth((cyc - 7.2) / 1.2);
    const target = p.spinBase + Math.PI * f;
    p.spinVel = (target - p.spin) / Math.max(dt, 1e-3);
    p.spin = target;
  } else {
    p.spinVel += ((motion === 'twirl' ? 7.5 : 0) - p.spinVel) * Math.min(1, dt * 1.6);
    p.spin += p.spinVel * dt;
  }

  // arms back to the studio A-pose (walking swings them gently)
  const sw = motion === 'walk' || motion === 'runway' ? 0.22 * Math.sin(p.t * Math.PI * 2 * 0.95) : 0;
  p.arms = [ease(p.arms[0], 0, 5, dt), ease(p.arms[1], 0, 5, dt)];
  p.armsFwd = [ease(p.armsFwd[0], -sw, 8, dt), ease(p.armsFwd[1], sw, 8, dt)];
  // legs
  const walking = motion === 'walk' || (motion === 'runway' && ((T % 8.4) < 3 || ((T % 8.4) >= 4.2 && (T % 8.4) < 7.2)));
  if (walking) {
    const ph = p.t * Math.PI * 2 * 0.95; // ~0.95 strides per second
    const a = 0.36 * Math.sin(ph);
    p.legs = [a, -a];
    // the knee bends while the leg swings forward
    p.knees = [0.55 * Math.max(0, Math.sin(ph + 1.2)), 0.55 * Math.max(0, Math.sin(ph + 1.2 + Math.PI))];
    p.root[0] = 0.018 * Math.sin(ph);
    p.root[1] = 0.012 * Math.abs(Math.cos(ph));
    if (motion === 'runway') {
      // move along the way the body faces, kept within ±0.45 m of the centre
      p.root[2] += Math.cos(p.spin) * 0.3 * dt;
      p.root[2] = Math.max(-0.45 * k, Math.min(0.45 * k, p.root[2]));
    }
  } else {
    const hip = (Math.PI / 2) * sitS;
    p.legs = [ease(p.legs[0], hip, 6, dt), ease(p.legs[1], hip, 6, dt)];
    p.knees = [ease(p.knees[0], hip, 6, dt), ease(p.knees[1], hip, 6, dt)];
    p.root[0] = ease(p.root[0], 0, 6, dt);
    p.root[1] = ease(p.root[1], -(hipJointY(d ?? DIM1) - stool(d ?? DIM1).top - (d ?? DIM1).thigh) * sitS, 8, dt);
    if (motion !== 'runway') p.root[2] = ease(p.root[2], 0, 1.5, dt);
  }
}
const DIM1: BodyDims = { k: 1, waistY: 1.02, waistR: 0.11, hipR: 0.15, bustR: 0.14, sh: 0.19, legX: 0.07, thigh: 0.085, armR: 0.044, upperL: 0.46, foreL: 0.42 };

/** rotate (x, z) by the body yaw */
export function yawXZ(x: number, z: number, a: number): [number, number] {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}

/** body-local point → stage point (yaw, then the root translation) */
export function toStage(p: Pose, x: number, y: number, z: number): [number, number, number] {
  const [rx, rz] = yawXZ(x, z, p.spin);
  return [rx + p.root[0], y + p.root[1], rz + p.root[2]];
}

/** collision shapes of the body in its current pose (stage frame, y up, front = +z) */
export function bodyColliders(d: BodyDims, p: Pose, withUpperBody: boolean, pad = 0): Collider[] {
  const [hx, hy, hz] = p.root;
  const out: Collider[] = [];
  // hips and seat: surfaces of revolution matching the avatar's lathe profile
  out.push({ kind: 'ring', y0: d.waistY - 0.22 * d.k + hy, r0: d.hipR * 0.85, y1: d.waistY - 0.12 * d.k + hy, r1: d.hipR, cx: hx, cz: hz });
  out.push({ kind: 'ring', y0: d.waistY - 0.12 * d.k + hy, r0: d.hipR, y1: d.waistY + 0.04 * d.k + hy, r1: d.waistR, cx: hx, cz: hz });
  if (withUpperBody) {
    // pad > 0 gives the outside of the blouse (jewellery rests on the garment, not the skin)
    out.push({ kind: 'ring', y0: d.waistY + 0.04 * d.k + hy, r0: d.waistR + pad, y1: d.waistY + 0.24 * d.k + hy, r1: d.bustR + pad, cx: hx, cz: hz });
    out.push({ kind: 'ring', y0: d.waistY + 0.24 * d.k + hy, r0: d.bustR + pad, y1: d.waistY + 0.38 * d.k + hy, r1: d.sh * 0.72 + pad, cx: hx, cz: hz });
    if (d.female) {
      // the avatar's two bust forms (humanGeo torsoGeometry): their front reaches about 0.98 x bustR
      const r = d.bustR * 0.3 + pad;
      for (const sgn of [-1, 1]) out.push({ kind: 'sphere', c: toStage(p, sgn * d.bustR * 0.4, d.waistY + 0.23 * d.k, d.bustR * 0.69), r });
    }
    out.push({ kind: 'capsule', a: toStage(p, 0, d.waistY + 0.38 * d.k, 0), b: toStage(p, 0, d.waistY + 0.5 * d.k, 0), r: 0.05 * d.k + pad * 0.3 });
    // shoulders, so a dupatta rests on them
    for (const sgn of [-1, 1]) {
      out.push({ kind: 'capsule', a: toStage(p, sgn * 0.05, d.waistY + 0.4 * d.k, 0), b: toStage(p, sgn * d.sh * 0.95, d.waistY + 0.36 * d.k, 0), r: 0.045 * d.k });
    }
  }
  out.push(...armColliders(d, p, pad));
  // legs: hip joint → knee → ankle
  const hj = hipJointY(d);
  const thighL = hj - kneeY(d), shinL = kneeY(d) - 0.06 * d.k;
  for (let i = 0; i < 2; i++) {
    const sgn = i === 0 ? -1 : 1;
    const a = p.legs[i], kb = p.knees[i];
    const knee: [number, number, number] = [sgn * d.legX, hj - Math.cos(a) * thighL, Math.sin(a) * thighL];
    const ankle: [number, number, number] = [knee[0], knee[1] - Math.cos(a - kb) * shinL, knee[2] + Math.sin(a - kb) * shinL];
    out.push({ kind: 'capsule', a: toStage(p, sgn * d.legX, hj, 0), b: toStage(p, ...knee), r: d.thigh * 0.95 });
    out.push({ kind: 'capsule', a: toStage(p, ...knee), b: toStage(p, ...ankle), r: d.thigh * 0.6 });
  }
  // the stool while sitting (it is part of the scene, so it does not turn with the body)
  if (p.sit > 0.05) {
    const s = stool(d);
    out.push({ kind: 'box', min: [-s.half, 0, s.back - 0.05], max: [s.half, s.top * Math.min(1, p.sit * 1.5), s.front - 0.08] });
  }
  return out;
}

/** the petticoat under the skirt: a stiff net layer the skirt drapes over (lehenga can-can, saree petticoat) */
export function petticoatShape(d: BodyDims, type: string, flare: number, skirtLen: number) {
  const top = d.waistY - 0.1 * d.k;
  const bottom = Math.max(0.08, d.waistY - skirtLen * 0.92);
  const r0 = d.hipR + 0.022;
  const r1 = type === 'saree' ? d.hipR + 0.05 : d.hipR + 0.04 + flare * 0.26;
  return { top, bottom, r0, r1 };
}

export function simEnv(s: SimSettings, floor = 0): SimEnv {
  // wind blows from the front-left towards the back of the figure
  return { gravity: s.gravity, wind: [s.wind * 0.35, 0, -s.wind], gust: s.gust, floor };
}

/**
 * The arms as capsules (upper arm and forearm with the hand), posed exactly like the avatar's ArmPivot:
 * hinged at the shoulder, A-pose angle plus the pose's raise (about z) and forward swing (about x),
 * with the forearm's small natural bend. Sleeves and dupattas collide with these instead of passing through.
 */
export function armColliders(d: BodyDims, p: Pose, pad = 0): Capsule[] {
  const out: Capsule[] = [];
  const shY = d.waistY + 0.36 * d.k;
  for (const sgn of [-1, 1]) {
    const side = sgn < 0 ? 1 : 0;
    const th = sgn * (ARM_ANGLE + (p.arms?.[side] ?? 0));
    const fw = p.armsFwd?.[side] ?? 0;
    // three.js Euler order XZY on a vector: first z (raise), then x (-forward swing)
    const rot = (v: Vec3): Vec3 => {
      const x1 = v[0] * Math.cos(th) - v[1] * Math.sin(th), y1 = v[0] * Math.sin(th) + v[1] * Math.cos(th), z1 = v[2];
      const phi = -fw;
      return [x1, y1 * Math.cos(phi) - z1 * Math.sin(phi), y1 * Math.sin(phi) + z1 * Math.cos(phi)];
    };
    // forearm in the upper arm's frame: rotation [-0.16, 0, sgn·-0.05] (XYZ) applied to (0, -foreL, 0)
    const a = sgn * -0.05, b = -0.16;
    const fx = d.foreL * Math.sin(a), fy0 = -d.foreL * Math.cos(a);
    const fore: Vec3 = [fx, fy0 * Math.cos(b), fy0 * Math.sin(b)];
    const sx = sgn * d.sh * 0.95;
    const elbowL = rot([0, -d.upperL, 0]);
    const f = rot(fore);
    const shoulder: Vec3 = [sx, shY, 0];
    const elbow: Vec3 = [sx + elbowL[0], shY + elbowL[1], elbowL[2]];
    const hand: Vec3 = [elbow[0] + f[0] * 1.1, elbow[1] + f[1] * 1.1, elbow[2] + f[2] * 1.1];
    out.push({ kind: 'capsule', a: toStage(p, ...shoulder), b: toStage(p, ...elbow), r: d.armR * 0.92 + pad });
    out.push({ kind: 'capsule', a: toStage(p, ...elbow), b: toStage(p, ...hand), r: d.armR * 0.7 + pad });
  }
  return out;
}
