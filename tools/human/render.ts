/**
 * Photographic studio render of the realistic model for the 2D studio (front and back, every skin tone).
 *
 * The body is a real human anatomy mesh (tools/human/build_body.py: MakeHuman base mesh and targets, CC0), lit like a
 * fashion studio (soft key, fill, rim, sky, ambient occlusion) with skin that scatters light, a painted face (brows,
 * lashes, lips, blush), real eyes, strand-shaded hair and seamless fitting underwear. Software rasteriser, no GPU.
 *
 *   npx tsx tools/human/render.ts <outDir> [scale] [tones]
 *   python3 tools/build-mannequins.py <outDir>
 *
 * Output is raw RGBA per view on the 600 x 800 artboard the garment drawings use (floor y=778, waist y=322).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

type Kind = 'female' | 'male';
type V3 = [number, number, number];
export interface Mesh {
  pos: number[]; tri: number[]; arm: number[]; head: number[]; hand: number[]; foot: number[]; torso: number[]; leg: number[];
  eyes: { c: V3; r: number }[]; joints: Record<string, V3>;
}

const DIR = __dirname;
export const load = (k: Kind): Mesh => JSON.parse(readFileSync(join(DIR, `${k}.json`), 'utf8'));

/* ------------------------------------------------------------------ small maths */
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const g2 = (x: number, s: number) => Math.exp(-(x * x) / (s * s));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v: number[]): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: number[], b: number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lin = (c: number) => Math.pow(c / 255, 2.2);
const hexLin = (h: string): V3 => { const n = parseInt(h.replace('#', ''), 16); return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)]; };

/** smooth 3D value noise in [-1, 1] */
function hash(x: number, y: number, z: number) {
  let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const c = (a: number, b: number, d: number) => hash(xi + a, yi + b, zi + d);
  const x00 = mix(c(0, 0, 0), c(1, 0, 0), u), x10 = mix(c(0, 1, 0), c(1, 1, 0), u);
  const x01 = mix(c(0, 0, 1), c(1, 0, 1), u), x11 = mix(c(0, 1, 1), c(1, 1, 1), u);
  return mix(mix(x00, x10, v), mix(x01, x11, v), w) * 2 - 1;
}
const fbm = (x: number, y: number, z: number, oct = 4) => {
  let a = 0, f = 1, amp = 0.5;
  for (let i = 0; i < oct; i++) { a += amp * vnoise(x * f, y * f, z * f); f *= 2.03; amp *= 0.5; }
  return a;
};

/* ------------------------------------------------------------------ the model */
export interface Look {
  skin: V3; mannequin: boolean; male: boolean;
  hair: V3; iris: V3; lip: V3; under: V3;
}

export interface Frame {
  /** eye midpoint and interocular distance: the face is painted in these units */
  eo: V3; iod: number;
  waistY: number; crotchY: number; bustY: number; hipY: number; navelY: number; shoulderY: number; neckY: number;
  headTop: number; headC: V3; bun: V3; bust: [number, number];
}

export function frame(m: Mesh, P: Float32Array, male: boolean): Frame {
  const [l, r] = m.eyes;
  const eo: V3 = [(l.c[0] + r.c[0]) / 2, (l.c[1] + r.c[1]) / 2, (l.c[2] + r.c[2]) / 2];
  const iod = Math.abs(l.c[0] - r.c[0]);
  const n = P.length / 3;
  // waist: the narrowest torso section between the pelvis and the ribs
  const pel = m.joints['pelvis.L'][1], sh = m.joints['upperarm01.L'][1];
  let best = 1e9, waistY = (pel + sh) / 2;
  for (let y = pel + 0.04; y < pel + 0.3; y += 0.004) {
    let w = 0;
    for (let i = 0; i < n; i++) if (m.arm[i] < 0.2 && Math.abs(P[i * 3 + 1] - y) < 0.004) w = Math.max(w, Math.abs(P[i * 3]));
    if (w > 0 && w < best) { best = w; waistY = y; }
  }
  // crotch: the highest point where the legs separate at the centre line
  let crotchY = 0;
  for (let i = 0; i < n; i++) if (Math.abs(P[i * 3]) < 0.006 && P[i * 3 + 1] < pel && P[i * 3 + 2] > -0.05) crotchY = Math.max(crotchY, 0);
  let lo = 1e9;
  for (let i = 0; i < n; i++) if (Math.abs(P[i * 3]) < 0.004 && m.torso[i] + m.leg[i] > 0.5 && P[i * 3 + 1] < pel + 0.02) lo = Math.min(lo, P[i * 3 + 1]);
  crotchY = lo;
  let headTop = 0;
  for (let i = 0; i < n; i++) headTop = Math.max(headTop, P[i * 3 + 1]);
  const headC: V3 = [0, eo[1] + 0.2 * iod, eo[2] - 1.35 * iod];
  return {
    eo, iod, waistY, crotchY,
    bustY: waistY + (male ? 0.2 : 0.17) * (sh - waistY) / 0.3,
    hipY: (waistY + crotchY) / 2 - 0.02,
    navelY: m.joints['pelvis.L'][1] + (male ? 0.115 : 0.12),
    shoulderY: sh, neckY: m.joints['neck01'][1], headTop, headC,
    bun: [0, eo[1] - 0.55 * iod, eo[2] - 2.6 * iod],
    bust: [Math.abs(m.joints['breastTip.L'][0]) * 0.86, m.joints['breastTip.L'][1] + 0.005],
  };
}

/* ------------------------------------------------------------------ geometry */
export interface Geo { P: Float32Array; N: Float32Array; T: Uint32Array; attr: Float32Array; na: number; mat: number; /** drop pixels where attr[1] (coverage) is under a noisy threshold */ cut?: boolean }
/** per-vertex attributes carried to each pixel: arm, head, hand, foot, torso, leg */
export const NA = 6;

function vertexNormals(P: Float32Array, T: Uint32Array) {
  const N = new Float32Array(P.length);
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
    const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const n = cross(e1, e2);
    for (const v of [a, b, c]) { N[v] += n[0]; N[v + 1] += n[1]; N[v + 2] += n[2]; }
  }
  for (let i = 0; i < N.length; i += 3) { const v = norm([N[i], N[i + 1], N[i + 2]]); N[i] = v[0]; N[i + 1] = v[1]; N[i + 2] = v[2]; }
  return N;
}

/** one Loop-style smoothing subdivision (midpoints, then Laplacian relax) for rounder silhouettes and smoother shading */
function subdivide(P: Float32Array, T: Uint32Array, A: Float32Array) {
  const edge = new Map<string, number>();
  const nv0 = P.length / 3;
  const Pn: number[] = Array.from(P), An: number[] = Array.from(A);
  const mid = (a: number, b: number) => {
    const k = a < b ? a + '_' + b : b + '_' + a;
    let i = edge.get(k);
    if (i === undefined) {
      i = Pn.length / 3;
      for (let c = 0; c < 3; c++) Pn.push((P[a * 3 + c] + P[b * 3 + c]) / 2);
      for (let c = 0; c < NA; c++) An.push((A[a * NA + c] + A[b * NA + c]) / 2);
      edge.set(k, i);
    }
    return i;
  };
  const Tn: number[] = [];
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], c = T[t + 2];
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    Tn.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  const P2 = new Float32Array(Pn);
  // relax: move every vertex a little toward its neighbours' average (keeps the shape, removes facets)
  const nb: number[][] = Array.from({ length: P2.length / 3 }, () => []);
  for (let t = 0; t < Tn.length; t += 3) for (let j = 0; j < 3; j++) { nb[Tn[t + j]].push(Tn[t + (j + 1) % 3]); }
  const out = new Float32Array(P2);
  for (let i = 0; i < nb.length; i++) {
    if (!nb[i].length) continue;
    const w = i < nv0 ? 0.25 : 0.12;
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (const j of nb[i]) s += P2[j * 3 + c];
      out[i * 3 + c] = mix(P2[i * 3 + c], s / nb[i].length, w);
    }
  }
  return { P: out, T: new Uint32Array(Tn), A: new Float32Array(An) };
}

export function bodyGeo(m: Mesh, subdiv = true): Geo {
  let P = new Float32Array(m.pos), T = new Uint32Array(m.tri);
  const n = P.length / 3;
  let A = new Float32Array(n * NA);
  for (let i = 0; i < n; i++) {
    A[i * NA] = m.arm[i]; A[i * NA + 1] = m.head[i]; A[i * NA + 2] = m.hand[i]; A[i * NA + 3] = m.foot[i]; A[i * NA + 4] = m.torso[i]; A[i * NA + 5] = m.leg[i];
  }
  if (subdiv) ({ P, T, A } = subdivide(P, T, A));
  return { P, N: vertexNormals(P, T), T, attr: A, na: NA, mat: 0 };
}

/** an ellipsoid (for the bun) */
function ellipsoid(c: V3, r: V3, seg = 48): Geo {
  const P: number[] = [], T: number[] = [];
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= seg; j++) {
    const th = (i / seg) * Math.PI, ph = (j / seg) * Math.PI * 2;
    P.push(c[0] + r[0] * Math.sin(th) * Math.cos(ph), c[1] + r[1] * Math.cos(th), c[2] + r[2] * Math.sin(th) * Math.sin(ph));
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    T.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const Pf = new Float32Array(P), Tf = new Uint32Array(T);
  const A = new Float32Array((P.length / 3) * NA);
  for (let i = 0; i < P.length / 3; i++) A[i * NA + 1] = 1;
  return { P: Pf, N: vertexNormals(Pf, Tf), T: Tf, attr: A, na: NA, mat: 1 };
}

/** hair: the scalp of the head mesh lifted along its normals, full on the crown and thinning to nothing at the hairline */
export function hairShell(body: Geo, F: Frame, male: boolean, back: boolean): Geo {
  const { P, N, T } = body;
  const n = P.length / 3;
  const H = new Float32Array(n); // hair thickness per vertex (m)
  const C = new Float32Array(n); // coverage
  for (let i = 0; i < n; i++) {
    if (!male && back && body.attr[i * NA] < 0.3) {
      // long hair: falls from the back of the head over the neck and shoulders to the shoulder blades
      const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
      const endY = F.shoulderY - 0.13 + 0.05 * (Math.abs(px) / 0.15) ** 2; // a soft V at the ends
      const behind = sstep(-0.005, -0.03, pz) * (py > F.neckY + 0.06 ? 1 : 1); // behind the neck and shoulders
      const half = mix(0.075, 0.125, sstep(F.neckY + 0.04, F.shoulderY - 0.06, py));
      const wide = sstep(half, half - 0.035, Math.abs(px));
      const below = py < F.eo[1] - 0.04 && py > endY - 0.02;
      if (below && behind > 0 && wide > 0) {
        const c = behind * wide * sstep(endY - 0.01, endY + 0.04, py);
        const neck = g2(py - (F.neckY + 0.02), 0.07);
        C[i] = Math.max(C[i], c);
        H[i] = Math.max(H[i], c * (0.022 + 0.035 * neck + 0.01 * sstep(F.shoulderY, F.eo[1], py)));
      }
    }
    if (body.attr[i * NA + 1] < 0.4) continue;
    const x = (P[i * 3] - F.eo[0]) / F.iod, y = (P[i * 3 + 1] - F.eo[1]) / F.iod, z = (P[i * 3 + 2] - F.eo[2]) / F.iod;
    const ax = Math.abs(x);
    const front = sstep(-1.7, -0.7, z); // 1 at the face, 0 behind the ears
    const temple = sstep(0.5, 1.25, ax);
    // hairline height around the head: forehead, temples, in front of the ears, nape
    let line = male
      ? mix(mix(1.12, 1.0, temple), 0.3, sstep(1.0, 1.4, ax)) * front + (1 - front) * mix(0.3, -0.75, sstep(-1.9, -2.5, z))
      : mix(mix(1.08, 0.92, temple), -1.55, sstep(1.0, 1.35, ax) * sstep(-0.2, -0.75, z)) * front + (1 - front) * mix(-1.55, -1.75, sstep(-1.7, -2.4, z));
    if (!male) line += 0.05 * g2(x, 0.06) * front; // a small dip at the centre parting
    // keep the ear lobes clear
    const ear = male ? g2(y + 0.25, 0.32) * sstep(1.22, 1.4, ax) * g2(z + 1.3, 0.5) : 0;
    const c = sstep(line - 0.02, line + (male ? 0.16 : 0.2), y) * (1 - ear);
    if (c <= 0) continue;
    C[i] = Math.max(C[i], c);
    const crown = sstep(0.6, 2.0, y);
    H[i] = Math.max(H[i], c * (male
      ? 0.006 + 0.016 * crown * (0.5 + 0.5 * front) + 0.003 * (1 - temple)
      : 0.012 + 0.022 * crown + 0.02 * temple + 0.012 * sstep(0.2, -1.0, y)));
  }
  const keep: number[] = [];
  for (let t = 0; t < T.length; t += 3) if (C[T[t]] > 0 || C[T[t + 1]] > 0 || C[T[t + 2]] > 0) keep.push(T[t], T[t + 1], T[t + 2]);
  const Ph = new Float32Array(P.length);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) Ph[i * 3 + c] = P[i * 3 + c] + N[i * 3 + c] * (H[i] + 0.0006);
  const A = new Float32Array(n * NA);
  for (let i = 0; i < n; i++) A[i * NA + 1] = C[i];
  const Tf = new Uint32Array(keep);
  return { P: Ph, N: vertexNormals(Ph, Tf), T: Tf, attr: A, na: NA, mat: 1, cut: true };
}

/** long hair (women): a smooth hull over the skull and ears, parted at the centre, falling behind the shoulders to the
 *  shoulder blades. Built on a (polar, azimuth) grid around the skull so it never follows the ears or the neck. */
export function hairVolume(body: Geo, F: Frame, fall = true, res = 1): Geo {
  const { P } = body;
  const n = P.length / 3;
  const C: V3 = [0, F.eo[1] + 0.35 * F.iod, F.eo[2] - 1.35 * F.iod];
  const NT = Math.round(56 * res), NP = Math.round(128 * res), TH = 1.8, NF = Math.round(36 * res);
  const R = new Float32Array(NT * NP);
  // skull radius per direction (max over the head vertices)
  for (let i = 0; i < n; i++) {
    if (body.attr[i * NA + 1] < 0.4) continue;
    const x = P[i * 3] - C[0], y = P[i * 3 + 1] - C[1], z = P[i * 3 + 2] - C[2];
    const r = Math.hypot(x, y, z);
    const th = Math.acos(clamp(y / r, -1, 1)), ph = Math.atan2(x, z);
    if (th > TH) continue;
    const ti = Math.min(NT - 1, Math.floor((th / TH) * NT)), pi = Math.min(NP - 1, Math.floor(((ph + Math.PI) / (2 * Math.PI)) * NP));
    R[ti * NP + pi] = Math.max(R[ti * NP + pi], r);
  }
  // fill and smooth (wraps in azimuth), never smaller than the skull
  const blur = (src: Float32Array, rad: number) => {
    const o = new Float32Array(src.length);
    for (let t = 0; t < NT; t++) for (let q = 0; q < NP; q++) {
      let a = 0, w = 0;
      for (let dt = -rad; dt <= rad; dt++) for (let dq = -rad; dq <= rad; dq++) {
        const tt = t + dt; if (tt < 0 || tt >= NT) continue;
        const v = src[tt * NP + ((q + dq + NP) % NP)]; if (v <= 0) continue;
        const k = Math.exp(-(dt * dt + dq * dq) / (rad * rad)); a += v * k; w += k;
      }
      o[t * NP + q] = w ? a / w : 0;
    }
    return o;
  };
  let S = blur(R, Math.max(1, Math.round(3 * res)));
  for (let i = 0; i < S.length; i++) S[i] = Math.max(S[i], R[i]);
  S = blur(S, Math.max(1, Math.round(4 * res)));
  for (let t = 1; t < NT; t++) for (let q = 0; q < NP; q++) if (S[t * NP + q] <= 0) S[t * NP + q] = S[(t - 1) * NP + q];
  // body radius around the vertical axis through C, per height and azimuth (neck, shoulders, upper back)
  const yb0 = F.shoulderY - 0.2, NY = 60, ystep = (C[1] - yb0) / NY;
  const B = new Float32Array(NY * NP);
  for (let i = 0; i < n; i++) {
    if (body.attr[i * NA] > 0.3) continue;
    const y = P[i * 3 + 1]; if (y < yb0 || y >= C[1]) continue;
    const x = P[i * 3] - C[0], z = P[i * 3 + 2] - C[2];
    const yi = Math.floor((y - yb0) / ystep), pi = Math.min(NP - 1, Math.floor(((Math.atan2(x, z) + Math.PI) / (2 * Math.PI)) * NP));
    B[yi * NP + pi] = Math.max(B[yi * NP + pi], Math.hypot(x, z));
  }
  const bodyR = (y: number, q: number) => {
    const yi = clamp(Math.floor((y - yb0) / ystep), 0, NY - 1);
    let m = 0;
    for (let d = -2; d <= 2; d++) for (let e = -1; e <= 1; e++) m = Math.max(m, B[clamp(yi + e, 0, NY - 1) * NP + ((q + d + NP) % NP)]);
    return m;
  };
  const pos: number[] = [], cov: number[] = [];
  const thick = (th: number) => 0.016 + 0.012 * Math.cos(th * 0.8);
  const ROWS = NT + NF;
  const iod = F.iod;
  for (let r = 0; r < ROWS; r++) for (let q = 0; q <= NP; q++) {
    const qq = q % NP;
    const ph = (q / NP) * 2 * Math.PI - Math.PI;
    const back = Math.abs(ph) > 1.35; // behind the ears
    let p: V3;
    if (r < NT) {
      const th = ((r + 0.5) / NT) * TH;
      const rr = S[r * NP + qq] + thick(th);
      p = [C[0] + rr * Math.sin(th) * Math.sin(ph), C[1] + rr * Math.cos(th), C[2] + rr * Math.sin(th) * Math.cos(ph)];
    } else {
      // the fall: straight down from the bottom of the hull, kept clear of the neck and shoulders
      const top = NT - 1, th = ((top + 0.5) / NT) * TH, rr0 = S[top * NP + qq] + thick(th);
      const y0 = C[1] + rr0 * Math.cos(th);
      const end = F.shoulderY - 0.14 + 0.06 * (1 - Math.abs(Math.cos(ph))) ** 2; // a soft curve at the ends
      const f = (r - NT + 1) / NF;
      const y = mix(y0, end, f);
      const rad = Math.max(rr0 * Math.sin(th) * (1 - 0.08 * f), Math.min(bodyR(y, qq) + 0.014, rr0 * Math.sin(th) + 0.05));
      p = [C[0] + rad * Math.sin(ph), y, C[2] + rad * Math.cos(ph)];
    }
    // coverage: open the face oval, part at the centre, the fall only behind the ears
    const u = (p[0] - F.eo[0]) / iod, v = (p[1] - F.eo[1]) / iod, w = (p[2] - F.eo[2]) / iod;
    const au = Math.abs(u);
    let c = 1;
    if (w > -1.2) {
      // rounded forehead hairline, then down past the temples and over the ears
      const line = mix(1.0 + 0.06 * g2(u, 0.08) - 0.12 * (au / 0.9) ** 2, -2.4, sstep(0.9, 1.3, au));
      c = sstep(line - 0.03, line + 0.18, v);
    }
    if (r >= NT) c *= fall ? sstep(1.0, 1.35, Math.abs(ph)) : 0;
    pos.push(...p); cov.push(c);
  }
  const T: number[] = [];
  const W = NP + 1;
  for (let r = 0; r < ROWS - 1; r++) for (let q = 0; q < NP; q++) {
    const a = r * W + q, b = a + W;
    if (cov[a] + cov[a + 1] + cov[b] + cov[b + 1] <= 0) continue;
    T.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const Pf = new Float32Array(pos), Tf = new Uint32Array(T);
  const A = new Float32Array((pos.length / 3) * NA);
  for (let i = 0; i < cov.length; i++) A[i * NA + 1] = cov[i];
  return { P: Pf, N: vertexNormals(Pf, Tf), T: Tf, attr: A, na: NA, mat: 1, cut: true };
}

/* ------------------------------------------------------------------ rasteriser */
interface Buffers {
  W: number; H: number; z: Float32Array; n: Float32Array; p: Float32Array; a: Float32Array; mat: Uint8Array; eye: Int8Array;
}

function raster(geos: Geo[], eyes: { c: V3; r: number }[], toX: (x: number) => number, toY: (y: number) => number, back: boolean, W: number, H: number): Buffers {
  const zb = new Float32Array(W * H).fill(-1e9), nb = new Float32Array(W * H * 3), pb = new Float32Array(W * H * 3), ab = new Float32Array(W * H * NA);
  const mb = new Uint8Array(W * H), eb = new Int8Array(W * H).fill(-1);
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const g of geos) {
    const { P, N, T, attr } = g;
    for (let t = 0; t < T.length; t += 3) {
      const id = [T[t], T[t + 1], T[t + 2]];
      for (let j = 0; j < 3; j++) { const i = id[j]; S[j][0] = toX(P[i * 3]); S[j][1] = toY(P[i * 3 + 1]); S[j][2] = back ? -P[i * 3 + 2] : P[i * 3 + 2]; }
      const x0 = Math.max(0, Math.floor(Math.min(S[0][0], S[1][0], S[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(S[0][0], S[1][0], S[2][0])));
      const y0 = Math.max(0, Math.floor(Math.min(S[0][1], S[1][1], S[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(S[0][1], S[1][1], S[2][1])));
      const area = (S[1][0] - S[0][0]) * (S[2][1] - S[0][1]) - (S[2][0] - S[0][0]) * (S[1][1] - S[0][1]);
      if (Math.abs(area) < 1e-12) continue;
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const cx = px + 0.5, cy = py + 0.5;
        const w0 = ((S[1][0] - cx) * (S[2][1] - cy) - (S[2][0] - cx) * (S[1][1] - cy)) / area;
        const w1 = ((S[2][0] - cx) * (S[0][1] - cy) - (S[0][0] - cx) * (S[2][1] - cy)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const z = w0 * S[0][2] + w1 * S[1][2] + w2 * S[2][2];
        const k = py * W + px;
        if (z <= zb[k]) continue;
        if (g.cut) {
          const cov = w0 * attr[id[0] * NA + 1] + w1 * attr[id[1] * NA + 1] + w2 * attr[id[2] * NA + 1];
          const qx = w0 * P[id[0] * 3] + w1 * P[id[1] * 3] + w2 * P[id[2] * 3], qy = w0 * P[id[0] * 3 + 1] + w1 * P[id[1] * 3 + 1] + w2 * P[id[2] * 3 + 1], qz = w0 * P[id[0] * 3 + 2] + w1 * P[id[1] * 3 + 2] + w2 * P[id[2] * 3 + 2];
          // wispy edge: fine strands along y, broken up at the hairline
          const th = 0.5 + 0.22 * vnoise(qx * 2200, qy * 120, qz * 2200) + 0.12 * vnoise(qx * 300, qy * 60, qz * 300);
          if (cov < th) continue;
        }
        zb[k] = z; mb[k] = g.mat; eb[k] = -1;
        for (let c = 0; c < 3; c++) {
          nb[k * 3 + c] = w0 * N[id[0] * 3 + c] + w1 * N[id[1] * 3 + c] + w2 * N[id[2] * 3 + c];
          pb[k * 3 + c] = w0 * P[id[0] * 3 + c] + w1 * P[id[1] * 3 + c] + w2 * P[id[2] * 3 + c];
        }
        for (let c = 0; c < NA; c++) ab[k * NA + c] = w0 * attr[id[0] * NA + c] + w1 * attr[id[1] * NA + c] + w2 * attr[id[2] * NA + c];
      }
    }
  }
  // eyeballs: analytic spheres
  if (!back) eyes.forEach((e, ei) => {
    const cx = toX(e.c[0]), cy = toY(e.c[1]), rp = Math.abs(toX(e.c[0] + e.r) - cx);
    for (let py = Math.floor(cy - rp); py <= Math.ceil(cy + rp); py++) for (let px = Math.floor(cx - rp); px <= Math.ceil(cx + rp); px++) {
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const dx = (px + 0.5 - cx) / rp, dy = -(py + 0.5 - cy) / rp, d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const dz = Math.sqrt(1 - d2);
      const z = e.c[2] + dz * e.r * 0.97; // sits just behind the lids
      const k = py * W + px;
      if (z <= zb[k]) continue;
      zb[k] = z; mb[k] = 2; eb[k] = ei;
      nb[k * 3] = dx; nb[k * 3 + 1] = dy; nb[k * 3 + 2] = dz;
      pb[k * 3] = e.c[0] + dx * e.r; pb[k * 3 + 1] = e.c[1] + dy * e.r; pb[k * 3 + 2] = z;
      for (let c = 0; c < NA; c++) ab[k * NA + c] = 0;
    }
  });
  return { W, H, z: zb, n: nb, p: pb, a: ab, mat: mb, eye: eb };
}

/** screen-space ambient occlusion on the depth buffer */
function ssao(b: Buffers, pxPerM: number) {
  const { W, H, z } = b;
  const ao = new Float32Array(W * H).fill(1);
  const R = Math.round(0.05 * pxPerM), dirs = 12;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    if (z[i] < -1e8) continue;
    let occ = 0;
    for (let d = 0; d < dirs; d++) {
      const a = (d / dirs) * Math.PI * 2 + hash(px, py, d) * 0.5;
      let best = 0;
      for (let r = 2; r <= R; r += Math.max(1, R / 7)) {
        const qx = Math.round(px + Math.cos(a) * r), qy = Math.round(py + Math.sin(a) * r);
        if (qx < 0 || qy < 0 || qx >= W || qy >= H) break;
        const dz = z[qy * W + qx] - z[i];
        if (dz > 0.001 && dz < 0.1) best = Math.max(best, Math.min(1, dz / (r / pxPerM + 1e-4)) * (1 - r / (R + 1)));
      }
      occ += best;
    }
    ao[i] = 1 - Math.min(0.7, (occ / dirs) * 1.15);
  }
  return ao;
}

/* ------------------------------------------------------------------ shading */
const aces = (x: number) => clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));

function shadeAll(b: Buffers, ao: Float32Array, F: Frame, L: Look, back: boolean, pxPerM: number) {
  const { W, H } = b;
  const flip = back ? -1 : 1;
  const key = norm([-0.5 * flip, 0.55, 0.68 * flip]), fill = norm([0.8 * flip, 0.05, 0.5 * flip]), rim = norm([0.75 * flip, 0.3, -0.7 * flip]), rim2 = norm([-0.8 * flip, 0.25, -0.6 * flip]);
  const view: V3 = [0, 0, flip];
  const hk = norm([key[0] + view[0], key[1] + view[1], key[2] + view[2]]);
  const out = new Float32Array(W * H * 3);
  const iod = F.iod;
  for (let i = 0; i < W * H; i++) {
    if (b.z[i] < -1e8) continue;
    const P: V3 = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2]];
    let n = norm([b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]]);
    const at = (c: number) => b.a[i * NA + c];
    const mat = b.mat[i];
    const a = ao[i];
    let col: V3;
    if (mat === 2) col = shadeEye(P, n, b.eye[i], L, F, key, view, a);
    else if (mat === 1) col = shadeHair(P, n, at(1), L, F, key, fill, rim, view, a);
    else {
      // face coordinates (interocular units)
      const u = (P[0] - F.eo[0]) / iod, v = (P[1] - F.eo[1]) / iod, wz = (P[2] - F.eo[2]) / iod;
      const head = at(1), ax = Math.abs(u);
      // skin micro relief: pores and fine lines as a bump on the normal
      if (!L.mannequin) {
        const f = 900, e = 0.0005;
        const h0 = vnoise(P[0] * f, P[1] * f, P[2] * f);
        const gx = (vnoise((P[0] + e) * f, P[1] * f, P[2] * f) - h0), gy = (vnoise(P[0] * f, (P[1] + e) * f, P[2] * f) - h0);
        n = norm([n[0] - gx * 0.06, n[1] - gy * 0.06, n[2]]);
      }
      let base: V3 = [...L.skin];
      let rough = 0.55, specK = 0.03, fabric = 0;
      if (!L.mannequin) {
        // pigment variation: mottling, warmer extremities, redder cheeks, nose, ears, lips, knees, elbows and knuckles
        const mot = fbm(P[0] * 35, P[1] * 35, P[2] * 35, 3) * 0.06 + fbm(P[0] * 160, P[1] * 160, P[2] * 160, 2) * 0.03;
        let red = 0;
        red += head * (0.5 * g2(v + 0.55, 0.4) * g2(ax - 0.75, 0.35) * sstep(-0.6, 0, wz)); // cheeks
        red += head * 0.35 * g2(u, 0.18) * g2(v + 0.55, 0.3) * sstep(-0.2, 0.3, wz); // nose
        red += head * 0.4 * sstep(1.15, 1.35, ax) * g2(v + 0.2, 0.6); // ears
        red += 0.35 * at(2) + 0.2 * at(3); // hands and feet
        red += 0.25 * g2(P[1] - (F.crotchY - 0.42), 0.04) * sstep(0, 0.06, P[2]) * (1 - at(0)); // knees
        const r = red * (L.male ? 0.6 : 1);
        base = [base[0] * (1 + mot + 0.1 * r), base[1] * (1 + mot - 0.1 * r), base[2] * (1 + mot * 1.1 - 0.12 * r)];
        // face: brows, lash line, lips, lids, a soft contour
        if (head > 0.3 && !back) {
          const fc = paintFace(u, v, wz, L, F, P);
          base = [mix(base[0], fc.col[0], fc.a), mix(base[1], fc.col[1], fc.a), mix(base[2], fc.col[2], fc.a)];
          rough = mix(rough, fc.rough, fc.a);
          specK = mix(specK, 0.1, fc.lip);
        }
        // oil on forehead, nose and chin
        specK += head * 0.025 * (g2(u, 0.3) * (g2(v - 1.0, 0.4) + g2(v + 0.45, 0.25) + g2(v + 1.55, 0.25)));
      }
      {
        // seamless underwear (the dress form gets the same smooth cover in its own finish)
        const uw = underwear(P, n, at, F, L);
        if (uw > 0) {
          const tex = 1 + 0.04 * vnoise(P[0] * 2500, P[1] * 300, P[2] * 2500) + 0.03 * fbm(P[0] * 60, P[1] * 60, P[2] * 60, 2);
          base = [mix(base[0], L.under[0] * tex, uw), mix(base[1], L.under[1] * tex, uw), mix(base[2], L.under[2] * tex, uw)];
          fabric = uw; rough = mix(rough, 0.9, uw); specK = mix(specK, 0.006, uw);
        }
      }
      col = shadeSkin(n, base, L, key, fill, rim, rim2, hk, view, a, rough, specK, fabric, P, F);
    }
    out[i * 3] = col[0]; out[i * 3 + 1] = col[1]; out[i * 3 + 2] = col[2];
  }
  void pxPerM;
  return out;
}

function shadeSkin(n: V3, base: V3, L: Look, key: V3, fill: V3, rim: V3, rim2: V3, hk: V3, view: V3, a: number, rough: number, specK: number, fabric: number, P: V3, F: Frame): V3 {
  const nk = dot(n, key), nf = dot(n, fill);
  const sss = L.mannequin ? [0.25, 0.25, 0.25] : [0.55 - 0.25 * fabric, 0.32 - 0.1 * fabric, 0.22];
  const sky = 0.2 + 0.1 * n[1];
  const fres = Math.pow(1 - Math.max(0, dot(n, view)), 4);
  const spec = Math.pow(Math.max(0, dot(n, hk)), mix(80, 12, rough)) * specK * 4 + Math.pow(Math.max(0, dot(n, hk)), 10) * specK * 0.8;
  const rimL = (Math.max(0, dot(n, rim)) + 0.6 * Math.max(0, dot(n, rim2))) * fres;
  const fall = 0.9 + 0.12 * clamp(P[1] / Math.max(1, F.headTop));
  const out: V3 = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const w = sss[c];
    const dk = Math.max(0, (nk + w) / (1 + w)) ** (1 + 0.5 * (1 - w)); // wrapped: light bleeds red past the terminator
    const df = Math.max(0, (nf + w) / (1 + w));
    const diff = 1.55 * dk + 0.42 * df + sky * (0.85 + 0.15 * a);
    out[c] = base[c] * diff * (0.35 + 0.65 * a) * fall + (spec * (0.6 + 0.4 * a) + rimL * 0.6) * (L.mannequin ? 1 : 0.95);
  }
  return out;
}

/** face paint in interocular units (u right, v up, 0 = between the eyes) */
export function paintFace(u: number, v: number, wz: number, L: Look, F: Frame, P: V3) {
  const ax = Math.abs(u);
  let a = 0, lip = 0;
  let col: V3 = [...L.skin];
  let rough = 0.5;
  const put = (c: V3, k: number) => { if (k <= 0) return; col = [mix(col[0], c[0], k / Math.max(k, a + k - a * k)), mix(col[1], c[1], k / Math.max(k, a + k - a * k)), mix(col[2], c[2], k / Math.max(k, a + k - a * k))]; a = a + k - a * k; };
  const front = sstep(-0.9, -0.2, wz);
  // brows: arched, tapered, made of short hairs
  {
    const t = (ax - 0.15) / 0.75; // 0 inner end, 1 tail
    if (t > -0.1 && t < 1.1) {
      const arch = (L.male ? 0.5 : 0.53) + (L.male ? 0.08 : 0.13) * Math.sin(clamp(t) * Math.PI * 0.85) - 0.05 * t;
      const thick = (L.male ? 0.11 : 0.075) * (1 - 0.55 * clamp(t)) + 0.015;
      const d = Math.abs(v - arch);
      const hairs = 0.75 + 0.35 * vnoise(u * 90 + v * 30, v * 22, 3.1);
      const k = sstep(thick, thick * 0.55, d) * sstep(-0.1, 0.06, t) * sstep(1.1, 0.9, t) * hairs * front;
      put(L.hair.map((c, i) => c * 1.1 + L.skin[i] * 0.03) as V3, clamp(k * 1.25));
    }
  }
  // upper lid crease and lid shadow, lash line and lower lash line
  {
    const e = ax - 0.5; // relative to each eye centre
    const er = Math.hypot(e / 0.3, (v - 0.0) / 0.15);
    if (!L.male) put([L.skin[0] * 0.72, L.skin[1] * 0.6, L.skin[2] * 0.58], 0.35 * g2(v - 0.17, 0.09) * g2(e, 0.26) * front); // soft lid shade
    put([L.skin[0] * 0.75, L.skin[1] * 0.66, L.skin[2] * 0.64], 0.4 * g2(v - 0.24, 0.025) * g2(e, 0.22) * front); // crease
    const lash = g2(er - 1.0, 0.12) * sstep(-0.02, 0.06, v) * g2(e, 0.36);
    put([0.012, 0.008, 0.006], clamp(lash * (L.male ? 0.85 : 1.25)) * front);
    const lower = g2(er - 1.0, 0.1) * sstep(0.0, -0.05, v) * g2(e, 0.28) * 0.35;
    put([L.skin[0] * 0.4, L.skin[1] * 0.3, L.skin[2] * 0.28], lower * front);
    void P;
  }
  // lips: shaped upper (cupid's bow) and fuller lower lip, a darker line between them
  {
    const mv = -1.27; // mouth line
    const w = L.male ? 0.4 : 0.36;
    const t = ax / w;
    if (t < 1.15) {
      const bow = 0.06 * g2(ax - 0.11, 0.07) - 0.03 * g2(ax, 0.05);
      const up = mv + (0.13 + bow) * Math.max(0, 1 - t * t) ** 0.6;
      const dn = mv - 0.17 * Math.max(0, 1 - t * t) ** 0.55;
      const inside = sstep(up + 0.03, up - 0.015, v) * sstep(dn - 0.03, dn + 0.015, v) * sstep(1.05, 0.8, t);
      lip = inside * front;
      put(L.lip, lip * (L.male ? 0.35 : 0.75));
      put([L.lip[0] * 0.45, L.lip[1] * 0.35, L.lip[2] * 0.35], g2(v - mv, 0.014) * sstep(1.05, 0.85, t) * front * 0.9);
      rough = mix(0.5, 0.3, lip);
    }
  }
  // blush and a little contour under the cheekbones
  if (!L.male) put([L.skin[0] * 1.02, L.skin[1] * 0.82, L.skin[2] * 0.8], 0.22 * g2(v + 0.55, 0.32) * g2(ax - 0.78, 0.3) * front);
  void F;
  return { col, a, rough, lip };
}

/** fitting underwear: bra and briefs (women), trunks (men); returns coverage 0..1 */
function underwear(P: V3, n: V3, at: (c: number) => number, F: Frame, L: Look) {
  if (at(0) > 0.45 || at(1) > 0.3 || at(4) + at(5) < 0.3) return 0;
  const [x, y, z] = P;
  const ax = Math.abs(x);
  const e = 0.0015;
  const front = sstep(-0.02, 0.03, z);
  let cov = 0;
  // briefs / trunks
  const top = F.navelY - (L.male ? 0.045 : 0.06) + 0.015 * (1 - front);
  const open = L.male
    ? F.crotchY - 0.075
    : F.crotchY + mix(0.005 + 0.95 * Math.max(0, ax - 0.03), -0.025 + 0.35 * Math.max(0, ax - 0.03), 1 - front);
  cov = Math.max(cov, sstep(top + e, top - e, y) * sstep(open - e, open + e, y));
  if (!L.male) {
    const [bx, by] = F.bust;
    // a seamless bralette: band under the bust, a soft scoop neckline in front, wide straps
    const bot = by - 0.07;
    const topF = by + 0.045 - 0.035 * g2(x, 0.045) + 0.02 * sstep(bx * 0.9, bx * 1.6, ax);
    const topB = by + 0.0;
    const tp = mix(topB, topF, front);
    const body = sstep(bot - e, bot + e, y) * sstep(tp + e, tp - e, y);
    const sx = mix(bx * 0.95, 0.085, sstep(by, F.shoulderY + 0.03, y));
    const strap = sstep(0.013, 0.01, Math.abs(ax - sx)) * sstep(tp - 0.01, tp + 0.005, y);
    cov = Math.max(cov, body, strap);
  }
  void n;
  return cov;
}

function shadeHair(P: V3, n: V3, coverage: number, L: Look, F: Frame, key: V3, fill: V3, rim: V3, view: V3, a: number): V3 {
  // strand direction: combed from the hairline toward the bun (women) or back from the forehead (men)
  const side = Math.tanh((P[0] - F.eo[0]) / 0.012);
  const top = sstep(F.eo[1] + 0.6 * F.iod, F.eo[1] + 2.2 * F.iod, P[1]);
  const to: V3 = L.male
    ? norm([side * 0.35 * (1 - top) + 0.2, -0.5 + 0.4 * top, -1])
    : norm([side * (0.9 * top + 0.15), -1 + 0.6 * top, -0.25 * top]);
  const isBun = false;
  let t: V3;
  if (isBun) {
    // wound hair: strands circle the bun's centre
    const d = norm([P[0] - F.bun[0], P[1] - F.bun[1], 0]);
    t = norm(cross(n, d));
  } else {
    const k = dot(to, n);
    t = norm([to[0] - n[0] * k, to[1] - n[1] * k, to[2] - n[2] * k]);
  }
  const bn = cross(n, t);
  // strand pattern across the flow
  const s = dot(P, bn) * 3000;
  const along = dot(P, t) * 40;
  const strands = 0.45 + 0.35 * vnoise(s, along, 1.7) + 0.25 * vnoise(s * 2.7, along * 2, 5.3);
  const clump = 0.7 + 0.3 * vnoise(dot(P, bn) * 400, along * 0.4, 9.1);
  // Kajiya-Kay: two shifted highlights along the strands
  const hk = norm([key[0] + view[0], key[1] + view[1], key[2] + view[2]]);
  const kk = (shift: number, p: number) => {
    const tt = norm([t[0] + n[0] * shift, t[1] + n[1] * shift, t[2] + n[2] * shift]);
    const th = dot(tt, hk);
    return Math.pow(Math.sqrt(Math.max(0, 1 - th * th)), p);
  };
  const spec1 = kk(-0.1, 80) * 0.22, spec2 = kk(0.14, 24) * 0.1;
  const diff = 0.9 * Math.max(0, (dot(n, key) + 0.3) / 1.3) + 0.25 * Math.max(0, dot(n, fill)) + 0.14;
  const fres = Math.pow(1 - Math.max(0, dot(n, view)), 3);
  const rimL = Math.max(0, dot(n, rim)) * fres * 0.5;
  const out: V3 = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const h = L.hair[c] * strands * clump;
    const tint = c === 0 ? 1 : c === 1 ? 0.88 : 0.75;
    let v = h * diff * (0.4 + 0.6 * a) + (spec1 * strands + spec2 * L.hair[c] * 8 * tint) * (0.3 + 0.7 * a) + rimL * (h * 3 + 0.03);
    // the hairline: thin hair over the scalp
    v = mix(L.skin[c] * 0.5 * diff, v, clamp(0.55 + coverage * 0.6));
    out[c] = v;
  }
  return out;
}

function shadeEye(P: V3, n: V3, ei: number, L: Look, F: Frame, key: V3, view: V3, a: number): V3 {
  // gaze straight ahead, slightly converged
  const e = F.eo;
  const gaze = norm([ei === 0 ? -0.04 : 0.04, -0.02, 1]);
  const cosA = dot(n, gaze);
  const ang = Math.acos(clamp(cosA, -1, 1));
  const irisR = 0.56, pupilR = 0.2;
  // sclera: off-white, a little pink toward the corners, darker under the lid
  const sclera: V3 = [0.5, 0.45, 0.42];
  let base: V3 = [...sclera];
  const lidShadow = sstep(-0.3, 0.45, n[1]) * 0.7;
  if (ang < irisR + 0.03) {
    const r = ang / irisR;
    const phi = Math.atan2(n[1] - gaze[1], n[0] - gaze[0]);
    const fib = 0.75 + 0.25 * vnoise(Math.cos(phi) * 20, Math.sin(phi) * 20, r * 6) + 0.15 * (1 - r);
    const limbal = sstep(0.75, 1.0, r) * 0.6;
    const ir: V3 = [L.iris[0] * fib * (1 - limbal), L.iris[1] * fib * (1 - limbal), L.iris[2] * fib * (1 - limbal)];
    const k = sstep(irisR + 0.03, irisR - 0.01, ang);
    base = [mix(base[0], ir[0], k), mix(base[1], ir[1], k), mix(base[2], ir[2], k)];
    const pk = sstep(pupilR + 0.02, pupilR - 0.02, ang);
    base = [mix(base[0], 0.004, pk), mix(base[1], 0.003, pk), mix(base[2], 0.003, pk)];
  }
  const diff = 0.8 * Math.max(0, dot(n, key) * 0.5 + 0.5) + 0.25;
  // wet cornea: a sharp catch-light from the key softbox
  const hk = norm([key[0] + view[0], key[1] + view[1], key[2] + view[2]]);
  const spec = Math.pow(Math.max(0, dot(n, hk)), 400) * 2.2 + Math.pow(Math.max(0, dot(n, hk)), 60) * 0.08;
  void P; void e;
  return [base[0] * diff * (1 - lidShadow) * a + spec, base[1] * diff * (1 - lidShadow) * a + spec, base[2] * diff * (1 - lidShadow) * a + spec];
}

/** loose strands along the outline of the hair, so it reads as hair and not a cap */
function flyaways(rgba: Uint8ClampedArray, b: Buffers, scale: number) {
  const { W, H } = b;
  const isHair = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && b.mat[y * W + x] === 1;
  const empty = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || b.z[y * W + x] < -1e8;
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const strokes: { x: number; y: number; dx: number; dy: number; len: number; bend: number; c: number[] }[] = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!isHair(x, y)) continue;
    // outward direction from the hair mask gradient
    let gx = 0, gy = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (!isHair(x + i, y + j)) { gx += i; gy += j; }
    if (gx === 0 && gy === 0) continue;
    const edgeToBg = empty(x + Math.sign(gx), y + Math.sign(gy));
    if (rnd() > (edgeToBg ? 0.07 : 0.015)) continue;
    const l = Math.hypot(gx, gy);
    const k = (y * W + x) * 4;
    strokes.push({ x, y, dx: gx / l, dy: gy / l, len: (2 + rnd() * (edgeToBg ? 5 : 3)) * scale, bend: (rnd() - 0.5) * 0.02, c: [Math.min(rgba[k], 40), Math.min(rgba[k + 1], 28), Math.min(rgba[k + 2], 22)] });
  }
  for (const st of strokes) {
    let x = st.x + 0.5, y = st.y + 0.5, dx = st.dx * 0.8 + 0.3 * (rnd() - 0.5), dy = st.dy * 0.8 + 0.35; // strands fall
    const l0 = Math.hypot(dx, dy); dx /= l0; dy /= l0;
    const steps = Math.round(st.len * 2);
    for (let i = 0; i < steps; i++) {
      x += dx * 0.5; y += dy * 0.5;
      const a = Math.cos(st.bend); const s2 = Math.sin(st.bend);
      [dx, dy] = [dx * a - dy * s2, dx * s2 + dy * a];
      const px = Math.floor(x), py = Math.floor(y);
      if (px < 0 || py < 0 || px >= W || py >= H) break;
      const k = (py * W + px) * 4;
      const al = 0.45 * (1 - i / steps);
      if (rgba[k + 3] === 0) { rgba[k] = st.c[0]; rgba[k + 1] = st.c[1]; rgba[k + 2] = st.c[2]; rgba[k + 3] = Math.max(rgba[k + 3], Math.round(255 * al)); }
      else if (b.mat[py * W + px] === 0) for (let c = 0; c < 3; c++) rgba[k + c] = Math.round(mix(rgba[k + c], st.c[c], al));
    }
  }
}

/* ------------------------------------------------------------------ render */
export function render(kind: Kind, back: boolean, skinHex: string, scale: number) {
  const male = kind === 'male';
  const m = load(kind);
  const body = bodyGeo(m);
  const F = frame(m, body.P, male);
  const mannequin = skinHex.toUpperCase() === '#E9E6E2';
  const skin = hexLin(skinHex);
  const dark = (skin[0] + skin[1] + skin[2]) / 3 < 0.25;
  const look: Look = {
    skin, mannequin, male,
    hair: hexLin(male ? '#231912' : '#2a1b13'),
    iris: hexLin('#4a2e1c'),
    lip: male ? [skin[0] * 0.8, skin[1] * 0.58, skin[2] * 0.56] : dark ? [skin[0] * 0.7, skin[1] * 0.42, skin[2] * 0.45] : [skin[0] * 0.7, skin[1] * 0.4, skin[2] * 0.48],
    under: mannequin ? hexLin('#dcd8d2') : hexLin(male ? '#2b2d33' : '#2a2729'),
  };
  const geos: Geo[] = [body];
  if (!mannequin && !process.env.NOHAIR) {
    geos.push(male ? hairShell(body, F, male, back) : hairVolume(body, F));
  }
  // artboard fit: floor at 778, waist at 322
  const W = 600 * scale, H = 800 * scale;
  let minY = 1e9;
  for (let i = 1; i < body.P.length; i += 3) minY = Math.min(minY, body.P[i]);
  // floor at 778 and the crown of the head (hair included) at 20, so the face always fits the artboard
  const crown = F.headTop + (mannequin ? 0 : male ? 0.018 : 0.022);
  const s = (778 - 20) / (crown - minY);
  const toX = (x: number) => (300 + (back ? -x : x) * s) * scale;
  const toY = (y: number) => (778 - (y - minY) * s) * scale;
  const buf = raster(geos, mannequin || process.env.NOEYES ? [] : m.eyes, toX, toY, back, W, H);
  const pxPerM = s * scale;
  const ao = ssao(buf, pxPerM);
  const lin3 = shadeAll(buf, ao, F, look, back, pxPerM);
  const rgba = new Uint8ClampedArray(W * H * 4), arms = new Uint8ClampedArray(W * H * 4);
  const exposure = 0.92;
  const enc = (v: number) => Math.round(255 * Math.pow(aces(v * exposure), 1 / 2.2));
  for (let i = 0; i < W * H; i++) {
    if (buf.z[i] < -1e8) continue;
    rgba[i * 4] = enc(lin3[i * 3]); rgba[i * 4 + 1] = enc(lin3[i * 3 + 1]); rgba[i * 4 + 2] = enc(lin3[i * 3 + 2]); rgba[i * 4 + 3] = 255;
    if (buf.mat[i] === 0 && buf.a[i * NA] > 0.5) for (let c = 0; c < 4; c++) arms[i * 4 + c] = rgba[i * 4 + c];
  }
  if (!mannequin) flyaways(rgba, buf, scale);
  return { W, H, rgba, arms, landmarks: { waistPx: toY(F.waistY) / scale, headTopPx: toY(F.headTop) / scale, shoulderPx: toY(F.shoulderY) / scale, neckPx: toY(F.neckY) / scale, crotchPx: toY(F.crotchY) / scale } };
}

if (require.main === module) {
  const outDir = process.argv[2] || 'tmp-models';
  const scale = Number(process.argv[3] || 3);
  const tones = (process.argv[4] || '#E9E6E2,#F3D2B8,#E5B58E,#C98F63,#9C6A45,#6F4730').split(',');
  const kinds = (process.argv[5] || 'female,male').split(',') as Kind[];
  const views = (process.argv[6] || 'front,back').split(',');
  mkdirSync(outDir, { recursive: true });
  for (const kind of kinds) for (const view of views) for (const t of tones) {
    const back = view === 'back';
    const t0 = Date.now();
    const { W, H, rgba, arms, landmarks } = render(kind, back, t, scale);
    const name = `${kind}-${view}-${t.slice(1).toLowerCase()}`;
    writeFileSync(`${outDir}/${name}.rgba`, Buffer.from(rgba.buffer));
    writeFileSync(`${outDir}/${name}-arms.rgba`, Buffer.from(arms.buffer));
    writeFileSync(`${outDir}/size.txt`, `${W} ${H}`);
    console.log(name, Date.now() - t0, 'ms', JSON.stringify(landmarks));
  }
}
