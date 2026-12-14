/**
 * Realistic body for the 3D avatar: a real human body (MakeHuman base mesh, targets and rig weights, CC0, built by
 * tools/human/export_body.ts) in place of the sculpted mannequin parts. It meets the real head of realHead.ts at the
 * neck, and is fitted at load time onto the avatar rig and the garment measurements:
 *  - heights: floor, ankle, knee, hip joint, waist, bust and shoulder land where the rig and the garments expect them;
 *  - the torso's width and depth follow the measured torso (bust, waist, hip, shoulder), so garments never clip it;
 *  - legs hang on the rig's leg axes, arms are laid along the rig's upper arm and forearm with the measured lengths.
 * The result is a skinned mesh whose bones follow the same pose as the garments (walk, turn, arm and leg poses).
 */
import * as THREE from 'three';
import { Buffer } from 'buffer';
import data from './realBody.json';

type V3 = [number, number, number];
interface Raw {
  pos: string; tri: string; bones: string;
  joints: Record<'shoulder' | 'elbow' | 'wrist' | 'shoulderR' | 'elbowR' | 'wristR' | 'hip' | 'knee' | 'ankle' | 'hipR' | 'kneeR' | 'ankleR' | 'neck', V3>;
  y: { floor: number; crotch: number; waist: number; bust: number; shoulder: number; neck: number };
}
const RAW = (data as unknown as { female: Raw }).female;

const bytes = (b64: string) => { const b = Buffer.from(b64, 'base64'); return new Uint8Array(new Uint8Array(b.buffer, b.byteOffset, b.byteLength)); };

export const hasRealBody = (kind: 'female' | 'male') => kind === 'female';

/** where the rig puts things (avatar coordinates, metres; the figure faces +z, its left arm is +x) */
export interface RigFit {
  k: number;
  /** the head's frame: eye midpoint in avatar coordinates and the head's scale (realHead.ts) */
  eye: V3; sc: number;
  waistY: number; sh: number; legX: number; hipJointY: number; kneeY: number;
  upperL: number; foreL: number; armAngle: number;
  /** the sleeves' arm radii (m) at the shoulder, elbow and wrist */
  armR: [number, number, number];
  /** the measured torso (humanGeo torsoGeometry) the body's torso is fitted to */
  torso: THREE.BufferGeometry;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const sstep = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** piecewise-linear map through sorted knots [from, to] */
function knotMap(knots: [number, number][]) {
  return (x: number) => {
    if (x <= knots[0][0]) return knots[0][1] + (x - knots[0][0]) * ((knots[1][1] - knots[0][1]) / (knots[1][0] - knots[0][0]));
    for (let i = 1; i < knots.length; i++) {
      if (x <= knots[i][0]) return lerp(knots[i - 1][1], knots[i][1], (x - knots[i - 1][0]) / (knots[i][0] - knots[i - 1][0]));
    }
    const n = knots.length;
    return knots[n - 1][1] + (x - knots[n - 1][0]) * ((knots[n - 1][1] - knots[n - 2][1]) / (knots[n - 1][0] - knots[n - 2][0]));
  };
}

/** per-height silhouette of a geometry: half width, front and back, in bins */
export function silhouette(P: ArrayLike<number>, n: number, y0: number, y1: number, bins: number, keep?: (i: number) => boolean) {
  const W = new Float32Array(bins), F = new Float32Array(bins).fill(-1e9), B = new Float32Array(bins).fill(1e9);
  for (let i = 0; i < n; i++) {
    if (keep && !keep(i)) continue;
    const b = Math.floor(((P[i * 3 + 1] - y0) / (y1 - y0)) * bins);
    if (b < 0 || b >= bins) continue;
    W[b] = Math.max(W[b], Math.abs(P[i * 3]));
    F[b] = Math.max(F[b], P[i * 3 + 2]);
    B[b] = Math.min(B[b], P[i * 3 + 2]);
  }
  // fill empty bins from their neighbours, then smooth
  for (const A of [W, F, B]) {
    for (let b = 0; b < bins; b++) if (!isFinite(A[b]) || Math.abs(A[b]) >= 1e8 || (A === W && A[b] === 0)) {
      let j = 1;
      while (j < bins && !(b - j >= 0 && Math.abs(A[b - j]) < 1e8 && A[b - j] !== 0) && !(b + j < bins && Math.abs(A[b + j]) < 1e8 && A[b + j] !== 0)) j++;
      const src = b - j >= 0 && Math.abs(A[b - j]) < 1e8 && A[b - j] !== 0 ? b - j : b + j;
      if (src >= 0 && src < bins) A[b] = A[src];
    }
    const C = Float32Array.from(A);
    for (let b = 0; b < bins; b++) A[b] = (C[Math.max(0, b - 1)] + 2 * C[b] + C[Math.min(bins - 1, b + 1)]) / 4;
  }
  return { W, F, B };
}

/** the body fitted onto the rig, as a skinned mesh, with its bones (torso, arms, legs) ready to pose */
export function realBodyMesh(fit: RigFit, material: THREE.Material) {
  const src = new Int16Array(bytes(RAW.pos).buffer);
  const tri = new Uint16Array(bytes(RAW.tri).buffer);
  const bw = bytes(RAW.bones);
  const n = src.length / 3;
  const P0 = Float32Array.from(src, (v) => v / 10000);
  const J = RAW.joints, Y = RAW.y, sc = fit.sc, E = fit.eye, k = fit.k;
  // uniform placement in the head's frame (exact at the neck seam)
  const U = (p: V3): V3 => [E[0] + sc * p[0], E[1] + sc * p[1], E[2] + sc * p[2]];
  const uy = (y: number) => E[1] + sc * y;

  // 1) heights: the body's landmarks onto the rig's
  const shoulderY = fit.waistY + 0.36 * k;
  const mapY = knotMap([
    [Y.floor, 0],
    [J.ankle[1], 0.065 * k],
    [J.knee[1], fit.kneeY],
    [J.hip[1], fit.hipJointY],
    [Y.waist, fit.waistY],
    [Y.bust, fit.waistY + 0.235 * k],
    [Y.shoulder, shoulderY],
    [Y.neck, uy(Y.neck)],
    [0.5, uy(0.5)],
  ]);

  // 2) torso: width and depth per height follow the measured torso
  const tp = fit.torso.attributes.position as THREE.BufferAttribute;
  const ty0 = fit.waistY - 0.26 * k, ty1 = shoulderY + 0.02 * k, bins = 48;
  const T = silhouette(tp.array, tp.count, ty0, ty1, bins);
  const boneOf = (i: number, j: 0 | 1) => bw[i * 3 + j];
  const wOf = (i: number, b: number) => {
    const w0 = bw[i * 3 + 2] / 255;
    return (boneOf(i, 0) === b ? w0 : 0) + (boneOf(i, 1) === b ? 1 - w0 : 0);
  };
  // the body's own torso silhouette after the height map (torso-only vertices: no arm or leg weight)
  const PY = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = U([P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]]);
    PY[i * 3] = u[0]; PY[i * 3 + 1] = mapY(P0[i * 3 + 1]); PY[i * 3 + 2] = u[2];
  }
  const M = silhouette(PY, n, ty0, ty1, bins, (i) => wOf(i, 1) + wOf(i, 2) + wOf(i, 3) + wOf(i, 4) < 0.05);
  const binOf = (y: number) => Math.min(bins - 1, Math.max(0, Math.floor(((y - ty0) / (ty1 - ty0)) * bins)));
  const torsoMap = (i: number): V3 => {
    const x = PY[i * 3], y = PY[i * 3 + 1], z = PY[i * 3 + 2];
    const b = binOf(y);
    const cm = (M.F[b] + M.B[b]) / 2, ct = (T.F[b] + T.B[b]) / 2;
    const lim = (r: number) => Math.min(1.35, Math.max(0.7, r));
    const sx = lim(T.W[b] / Math.max(1e-4, M.W[b]));
    const sz = 0.975 * lim(z > cm ? (T.F[b] - ct) / Math.max(1e-4, M.F[b] - cm) : (ct - T.B[b]) / Math.max(1e-4, cm - M.B[b]));
    // full fit from the hips to the bust (where garments sit), easing back to the body's own shoulders and neck
    const t = 1 - sstep(shoulderY - 0.03 * k, shoulderY + 0.04 * k, y);
    return [lerp(x, x * sx, t), y, lerp(z, ct + (z - cm) * sz, t)];
  };

  // 3) legs: on the rig's vertical leg axes
  const legMap = (i: number, side: 1 | -1, shin: boolean): V3 => {
    const hip = side > 0 ? J.hip : J.hipR, knee = side > 0 ? J.knee : J.kneeR, ank = side > 0 ? J.ankle : J.ankleR;
    const py = P0[i * 3 + 1];
    const [a, b] = py > knee[1] ? [hip, knee] : [knee, ank];
    const t = clamp01((py - a[1]) / (b[1] - a[1]));
    const ax = lerp(a[0], b[0], t), az = lerp(a[2], b[2], t);
    void shin;
    return [side * fit.legX + sc * (P0[i * 3] - ax), mapY(py), 0.005 + sc * (P0[i * 3 + 2] - az)];
  };

  // 4) arms: each segment laid along the rig's segment, stretched to the measured length
  const A = fit.armAngle;
  const armFrames = (side: 1 | -1) => {
    const S = side > 0 ? J.shoulder : J.shoulderR, El = side > 0 ? J.elbow : J.elbowR, W = side > 0 ? J.wrist : J.wristR;
    const Sr = new THREE.Vector3(side * fit.sh * 0.95, shoulderY, 0);
    const du = new THREE.Vector3(side * Math.sin(A), -Math.cos(A), 0);
    const Er = Sr.clone().addScaledVector(du, fit.upperL);
    // the forearm hangs from the elbow turned as the avatar's forearm group: rotation (-0.16, 0, -0.05 side)
    const armQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, side * A));
    const foreQ = armQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, 0, side * -0.05)));
    const df = new THREE.Vector3(0, -1, 0).applyQuaternion(foreQ);
    const seg = (from: V3, to: V3, origin: THREE.Vector3, dir: THREE.Vector3, len: number) => {
      const o = new THREE.Vector3(...from).multiplyScalar(sc);
      const u = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).multiplyScalar(sc);
      const L = u.length();
      u.normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(u, dir);
      const s = len / L;
      return { o, u, L, q, s, origin, dir };
    };
    const up = seg(S, El, Sr, du, fit.upperL), fore = seg(El, W, Er, df, fit.foreL);
    // radial profile of the body's arm (outer extent along the bone), so the arm can be slimmed to the sleeve's arm
    const profile = (f: typeof up, b: number, r0: number, r1: number) => {
      const bins = 12, R = new Float32Array(bins);
      const v = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        if (wOf(i, b) < 0.9) continue;
        v.set(P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]).multiplyScalar(sc).sub(f.o);
        const a = v.dot(f.u);
        if (a < 0 || a > f.L) continue;
        const r = v.addScaledVector(f.u, -a).length();
        const j = Math.min(bins - 1, Math.floor((a / f.L) * bins));
        R[j] = Math.max(R[j], r);
      }
      for (let j = 0; j < bins; j++) if (!R[j]) R[j] = R[Math.max(0, j - 1)] || R[Math.min(bins - 1, j + 1)];
      return (a: number) => {
        const t = clamp01(a / f.L);
        const j = Math.min(bins - 1, Math.floor(t * bins));
        const want = lerp(r0, r1, t) * 0.97;
        return R[j] > 0 ? Math.min(1.15, Math.max(0.6, want / R[j])) : 1;
      };
    };
    const [r0, r1, r2] = fit.armR;
    const upR = profile(up, side > 0 ? 1 : 3, r0, r1), foreR = profile(fore, side > 0 ? 2 : 4, r1, r2);
    return { up: { ...up, rad: upR }, fore: { ...fore, rad: foreR }, Sr, Er, armQ, foreQ };
  };
  const arms = { 1: armFrames(1), [-1]: armFrames(-1) } as Record<number, ReturnType<typeof armFrames>>;
  const v = new THREE.Vector3(), perp = new THREE.Vector3();
  const armMap = (i: number, side: 1 | -1, fore: boolean): V3 => {
    const f = fore ? arms[side].fore : arms[side].up;
    v.set(P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]).multiplyScalar(sc).sub(f.o);
    let a = v.dot(f.u);
    perp.copy(v).addScaledVector(f.u, -a).applyQuaternion(f.q).multiplyScalar(f.rad(Math.min(a, f.L)));
    // stretch the bone's length, keep the hand (past the wrist) its natural size
    a = fore && a > f.L ? f.L * f.s + (a - f.L) : a * f.s;
    perp.addScaledVector(f.dir, a).add(f.origin);
    return [perp.x, perp.y, perp.z];
  };

  // blend each vertex's placements by its skinning weights
  const pos = new Float32Array(n * 3);
  const skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  const place = (i: number, b: number): V3 => {
    switch (b) {
      case 0: return torsoMap(i);
      case 1: return armMap(i, 1, false);
      case 2: return armMap(i, 1, true);
      case 3: return armMap(i, -1, false);
      case 4: return armMap(i, -1, true);
      case 5: return legMap(i, 1, false);
      case 6: return legMap(i, 1, true);
      case 7: return legMap(i, -1, false);
      default: return legMap(i, -1, true);
    }
  };
  for (let i = 0; i < n; i++) {
    const b0 = boneOf(i, 0), b1 = boneOf(i, 1), w0 = bw[i * 3 + 2] / 255;
    const p0 = place(i, b0);
    const p1 = w0 < 1 ? place(i, b1) : p0;
    pos[i * 3] = lerp(p1[0], p0[0], w0);
    pos[i * 3 + 1] = lerp(p1[1], p0[1], w0);
    pos[i * 3 + 2] = lerp(p1[2], p0[2], w0);
    skinIndex[i * 4] = b0; skinIndex[i * 4 + 1] = b1;
    skinWeight[i * 4] = w0; skinWeight[i * 4 + 1] = 1 - w0;
  }
  // keep the chest and back inside the measured torso, where blended arm and torso placements can bulge out
  for (let i = 0; i < n; i++) {
    const armW = wOf(i, 1) + wOf(i, 2) + wOf(i, 3) + wOf(i, 4);
    const y = pos[i * 3 + 1];
    if (armW > 0.97 || y < ty0 || y > shoulderY + 0.05 * k) continue;
    const b = binOf(y);
    // the measured torso's section is close to an ellipse (half width W, front F, back B about its centre):
    // a point outside it is pulled in toward the centre, onto the ellipse just inside the garments
    const lim2 = lerp(0.97, 0.88, sstep(fit.waistY + 0.27 * k, shoulderY, y));
    const ct = (T.F[b] + T.B[b]) / 2, x = pos[i * 3], dz = pos[i * 3 + 2] - ct;
    const half = dz > 0 ? T.F[b] - ct : ct - T.B[b];
    const r = Math.hypot(x / T.W[b], dz / half);
    if (r <= lim2 || r > 1.6) continue;
    const f = lerp(1, lim2 / r, clamp01((0.97 - armW) / 0.4));
    pos[i * 3] = x * f;
    pos[i * 3 + 2] = ct + dz * f;
  }
  // underwear (charcoal bralette and briefs), painted as vertex colours over the skin colour of the material
  const mask = new Float32Array(n);
  const bustY = fit.waistY + 0.235 * k;
  for (let i = 0; i < n; i++) {
    const armW = wOf(i, 1) + wOf(i, 2) + wOf(i, 3) + wOf(i, 4);
    if (armW > 0.5) continue;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const band = (v: number, lo: number, hi: number, soft: number) => sstep(lo - soft, lo + soft, v) * (1 - sstep(hi - soft, hi + soft, v));
    const top = bustY + 0.045 * k + (z > 0 ? 0.03 * k * Math.exp(-(((Math.abs(x) - fit.sh * 0.42) / (0.05 * k)) ** 2)) : -0.01 * k);
    const cup = band(y, bustY - 0.075 * k, top, 0.0025 * k);
    const strap = band(y, bustY, shoulderY + 0.04 * k, 0.004 * k) * (1 - sstep(0.008 * k, 0.014 * k, Math.abs(Math.abs(x) - fit.sh * 0.5)));
    const briefs = band(y, fit.hipJointY - 0.075 * k, fit.waistY - 0.1 * k, 0.0025 * k);
    const m = Math.max(cup, strap, briefs);
    // charcoal (linear colour, multiplied with the skin colour of the material)
    mask[i] = m;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  g.setIndex(new THREE.BufferAttribute(tri, 1));
  // underwear as vertex colours (linear, multiplied with the skin colour of the material)
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const c = lerp(1, 0.02, mask[i]); col[i * 3] = c; col[i * 3 + 1] = c * 0.95; col[i * 3 + 2] = c * 1.02; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();

  // bones in the rest pose (the avatar's A-pose), matching ArmPivot and LegPivot in Garment3D
  const root = new THREE.Bone();
  const mk = (parent: THREE.Object3D, p: V3, r?: THREE.Euler) => { const b = new THREE.Bone(); b.position.set(...p); if (r) b.rotation.copy(r); parent.add(b); return b; };
  const upL = mk(root, [arms[1].Sr.x, arms[1].Sr.y, 0], new THREE.Euler(0, 0, A, 'XZY'));
  const foL = mk(upL, [0, -fit.upperL, 0], new THREE.Euler(-0.16, 0, -0.05));
  const upR = mk(root, [arms[-1].Sr.x, arms[-1].Sr.y, 0], new THREE.Euler(0, 0, -A, 'XZY'));
  const foR = mk(upR, [0, -fit.upperL, 0], new THREE.Euler(-0.16, 0, 0.05));
  const thL = mk(root, [fit.legX, fit.hipJointY, 0]);
  const shL = mk(thL, [0, fit.kneeY - fit.hipJointY, 0]);
  const thR = mk(root, [-fit.legX, fit.hipJointY, 0]);
  const shR = mk(thR, [0, fit.kneeY - fit.hipJointY, 0]);
  const bones = [root, upL, foL, upR, foR, thL, shL, thR, shR];
  const mesh = new THREE.SkinnedMesh(g, material);
  mesh.add(root);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, bones: { upL, foL, upR, foR, thL, shL, thR, shR } };
}
