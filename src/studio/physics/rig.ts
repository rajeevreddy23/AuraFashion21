/**
 * Body rig for the cloth simulation: where the avatar's hips, legs and torso are at time t for each motion,
 * as collision shapes. The avatar mesh reads the same pose, so what you see is what the cloth collides with.
 */
import type { Collider, SimEnv } from './cloth';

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
}

export const DEFAULT_SIM: SimSettings = { speed: 1, gravity: 9.81, wind: 1.2, gust: 0.4, stretch: 1, bend: 1, damping: 1, quality: 'standard', resolution: 'medium' };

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

export type RigMotion = 'drape' | 'walk' | 'twirl' | 'turn';

export interface Pose {
  t: number;
  spin: number; // body yaw, rad
  spinVel: number;
  legs: [number, number]; // forward swing of left / right leg, rad
  hip: [number, number]; // hip sway x, bob y (m)
}

export interface BodyDims { k: number; waistY: number; waistR: number; hipR: number; bustR: number; sh: number; legX: number; thigh: number }

export function bodyDims(b: { height: number; waist: number; hip: number; bust: number; shoulder: number }, male: boolean): BodyDims {
  const cm = (v: number) => v / 100;
  const k = cm(b.height) / 1.65;
  const hipR = cm(b.hip) / (2 * Math.PI);
  return {
    k,
    waistY: 1.02 * k,
    waistR: cm(b.waist) / (2 * Math.PI),
    hipR,
    bustR: (cm(b.bust) / (2 * Math.PI)) * (male ? 1 : 1.05),
    sh: cm(b.shoulder) / 2,
    legX: hipR * 0.46,
    thigh: Math.min(hipR * 0.58, 0.1 * k) * (male ? 1.02 : 1),
  };
}

/** hip joint height (the legs pivot here) */
export const hipJointY = (d: BodyDims) => 0.82 * d.k;

/** advance the pose by dt for a motion; spin integrates an angular velocity so a twirl speeds up and slows down */
export function stepPose(p: Pose, motion: RigMotion, dt: number) {
  p.t += dt;
  const w = motion === 'twirl' ? 7.5 : 0; // ~1.2 turns per second
  if (motion === 'turn') {
    // a model's runway turn: rotate 180°, hold, rotate back
    const cyc = (p.t % 6) / 6;
    const target = cyc < 0.25 ? Math.PI * smooth(cyc / 0.25) : cyc < 0.5 ? Math.PI : cyc < 0.75 ? Math.PI * (1 - smooth((cyc - 0.5) / 0.25)) : 0;
    p.spinVel = (target - p.spin) / Math.max(dt, 1e-3);
    p.spin = target;
  } else {
    p.spinVel += (w - p.spinVel) * Math.min(1, dt * 1.6);
    p.spin += p.spinVel * dt;
  }
  if (motion === 'walk') {
    const ph = p.t * Math.PI * 2 * 0.95; // ~0.95 strides per second
    const a = 0.36 * Math.sin(ph);
    p.legs = [a, -a];
    p.hip = [0.018 * Math.sin(ph), 0.012 * Math.abs(Math.cos(ph))];
  } else {
    // ease legs back to standing
    p.legs = [p.legs[0] * (1 - Math.min(1, dt * 6)), p.legs[1] * (1 - Math.min(1, dt * 6))];
    p.hip = [p.hip[0] * (1 - Math.min(1, dt * 6)), p.hip[1] * (1 - Math.min(1, dt * 6))];
  }
}
const smooth = (x: number) => x * x * (3 - 2 * x);

export const newPose = (): Pose => ({ t: 0, spin: 0, spinVel: 0, legs: [0, 0], hip: [0, 0] });

/** rotate (x, z) by the body yaw */
export function yawXZ(x: number, z: number, a: number): [number, number] {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}

/** collision shapes of the body in its current pose (body-local, y up, front = +z) */
export function bodyColliders(d: BodyDims, p: Pose, withUpperBody: boolean): Collider[] {
  const [hx, hy] = p.hip;
  const out: Collider[] = [];
  // hips and seat: a surface of revolution matching the avatar's lathe profile
  out.push({ kind: 'ring', y0: d.waistY - 0.22 * d.k + hy, r0: d.hipR * 0.85, y1: d.waistY - 0.12 * d.k + hy, r1: d.hipR, cx: hx, cz: 0 });
  out.push({ kind: 'ring', y0: d.waistY - 0.12 * d.k + hy, r0: d.hipR, y1: d.waistY + 0.04 * d.k + hy, r1: d.waistR, cx: hx, cz: 0 });
  if (withUpperBody) {
    out.push({ kind: 'ring', y0: d.waistY + 0.04 * d.k, r0: d.waistR, y1: d.waistY + 0.24 * d.k, r1: d.bustR, cx: hx, cz: 0 });
    out.push({ kind: 'ring', y0: d.waistY + 0.24 * d.k, r0: d.bustR, y1: d.waistY + 0.38 * d.k, r1: d.sh * 0.72, cx: hx, cz: 0 });
    // shoulders, so a dupatta rests on them
    for (const sgn of [-1, 1]) {
      const [ax, az] = yawXZ(sgn * 0.05, 0, p.spin);
      const [bx, bz] = yawXZ(sgn * d.sh * 0.95, 0, p.spin);
      out.push({ kind: 'capsule', a: [ax + hx, d.waistY + 0.4 * d.k, az], b: [bx + hx, d.waistY + 0.36 * d.k, bz], r: 0.045 * d.k });
    }
  }
  // legs: hip joint to knee to ankle, swung forward/back about the hip
  const hj = hipJointY(d);
  for (let i = 0; i < 2; i++) {
    const sgn = i === 0 ? -1 : 1;
    const a = p.legs[i];
    const thighL = 0.38 * d.k, shinL = 0.38 * d.k;
    const knee = [sgn * d.legX, hj - Math.cos(a) * thighL, Math.sin(a) * thighL];
    const bend = Math.max(0, -a) * 0.8; // the trailing leg bends at the knee
    const ankle = [knee[0], knee[1] - Math.cos(a - bend) * shinL, knee[2] + Math.sin(a - bend) * shinL];
    const hipP = [sgn * d.legX, hj, 0];
    const tr = (q: number[]) => { const [x, z] = yawXZ(q[0], q[2], p.spin); return [x + hx, q[1] + hy, z] as [number, number, number]; };
    out.push({ kind: 'capsule', a: tr(hipP), b: tr(knee), r: d.thigh * 0.95 });
    out.push({ kind: 'capsule', a: tr(knee), b: tr(ankle), r: d.thigh * 0.6 });
  }
  return out;
}

export function simEnv(s: SimSettings, floor = 0): SimEnv {
  // wind blows from the front-left towards the back of the figure
  return { gravity: s.gravity, wind: [s.wind * 0.35, 0, -s.wind], gust: s.gust, floor };
}
