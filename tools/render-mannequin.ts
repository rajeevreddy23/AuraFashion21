/**
 * Offline renderer for the 2D studio's model: builds the same sculpted 3D body the 3D view uses (src/studio/humanGeo.ts,
 * mannequin finish, no painted face), lights it like a photo studio (key, fill, rim, sky ambient, screen-space ambient
 * occlusion) and rasterises it in software, so no GPU is needed. Output: raw RGBA (premultiplied) per view, mapped onto
 * the 600 x 800 artboard the garment drawings use.
 *
 *   npx tsx tools/render-mannequin.ts <outDir> [scale]
 *
 * tools/build-mannequins.py turns the output into the shipped WebP files in assets/models/.
 */
import * as THREE from 'three';
import { writeFileSync, mkdirSync } from 'fs';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { footGeometry, forearmGeometry, handGeometry, legGeometry, smoothProfile, torsoGeometry, upperArmGeometry } from '../src/studio/humanGeo';

const g2 = (x: number, s: number) => Math.exp(-(x * x) / (s * s));
function smooth(g: THREE.BufferGeometry) {
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); return m;
}
/** sculpted head: egg-shaped skull with brow, closed eyelids, nose, lips, cheekbones and chin; face toward +z, unit = hs.
 *  A `tint` attribute carries where the lips (x) and the brow and lash line (y) are, for colour in the shader. */
function faceShift(x: number, y: number, z: number) {
  if (z <= 0) return 0;
  const front = Math.min(1, z / 0.55);
  const ax = Math.abs(x);
  let d = 0;
  d += 0.035 * g2(y - 0.2, 0.07) * g2(ax - 0.27, 0.2); // brow ridge
  d -= 0.04 * g2(y - 0.04, 0.1) * g2(ax - 0.3, 0.13); // eye sockets
  d += 0.024 * g2(y - 0.02, 0.06) * g2(ax - 0.3, 0.1); // closed eyelids
  const nt = Math.min(1, Math.max(0, (0.12 - y) / 0.34)); // 0 at the bridge, 1 at the tip
  d += (0.025 + 0.11 * nt * nt) * g2(x, 0.05 + 0.03 * nt) * (y < 0.14 && y > -0.3 ? 1 : g2(y + 0.3, 0.035));
  d += 0.035 * g2(y + 0.27, 0.04) * g2(ax - 0.075, 0.045); // nostril wings
  d += 0.03 * g2(y + 0.38, 0.035) * g2(x, 0.16); // upper lip
  d += 0.04 * g2(y + 0.47, 0.04) * g2(x, 0.14); // lower lip
  d -= 0.018 * g2(y + 0.425, 0.012) * g2(x, 0.15); // mouth line
  d -= 0.02 * g2(y + 0.57, 0.04) * g2(x, 0.12); // under the lip
  d += 0.04 * g2(y + 0.74, 0.1) * g2(x, 0.14); // chin
  d += 0.03 * g2(y + 0.06, 0.12) * g2(ax - 0.45, 0.14); // cheekbones
  return d * front;
}
function eggHead(hs: number, male: boolean, scale = 1, features = true) {
  const g = new THREE.SphereGeometry(1, 160, 120);
  const p = g.attributes.position as THREE.BufferAttribute;
  const tint = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const jaw = Math.max(0, -y);
    x *= (male ? 0.8 : 0.74) * (1 - (male ? 0.28 : 0.4) * jaw * jaw);
    z *= 0.9 * (1 - 0.18 * jaw * jaw);
    if (z < 0) z *= 1.08 + 0.1 * Math.max(0, y); // fuller back of the skull
    if (z > 0) z -= 0.06 * z * g2(y - 0.2, 0.35); // flatter face plane
    y *= 1.06;
    if (features) {
      z += faceShift(x, y, z);
      const ax = Math.abs(x);
      tint[i * 2] = z > 0.4 ? (g2(y + 0.38, 0.03) + g2(y + 0.47, 0.04)) * g2(x, male ? 0.11 : 0.13) : 0;
      tint[i * 2 + 1] = z > 0.3 ? Math.max(0.9 * g2(y - 0.2 + 0.08 * (ax - 0.27) ** 2 * 4, 0.022) * g2(ax - 0.28, 0.13), 0.7 * g2(y + 0.005, 0.012) * g2(ax - 0.31, 0.08)) : 0;
    }
    p.setXYZ(i, x * hs * scale, y * hs * scale, z * hs * scale);
  }
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 2));
  return smooth(g);
}
/** a hair shell over the skull with a natural hairline; women get a low bun */
function hairCap(hs: number, male: boolean) {
  const shell = eggHead(hs, male, male ? 1.06 : 1.1, false).toNonIndexed();
  {
    // volume: lift the crown and round the sides so it reads as hair, not a cap
    const q = shell.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i) / hs;
      const lift = Math.max(0, y) * (male ? 0.05 : 0.1);
      q.setY(i, q.getY(i) + lift * hs);
      const side = 1 + (male ? 0.02 : 0.06) * g2(y - 0.25, 0.4);
      q.setX(i, q.getX(i) * side);
    }
  }
  const p = shell.attributes.position as THREE.BufferAttribute;
  const keep: number[] = [];
  const ok = (x: number, y: number, z: number) => {
    x /= hs; y /= hs; z /= hs;
    const th = Math.abs(Math.atan2(x, z));
    const side = Math.min(1, th / (Math.PI / 2)), back = Math.max(0, (th - Math.PI / 2) / (Math.PI / 2));
    const part = male ? 0 : 0.06 * Math.exp(-((x - 0.12) ** 2) / 0.01); // soft side parting
    const ymin = (male ? 0.52 : 0.46) - part - (male ? 0.62 : 0.72) * side - (male ? 0.4 : 0.45) * back;
    return y > ymin;
  };
  for (let t = 0; t < p.count; t += 3) {
    let all = true;
    for (let j = 0; j < 3; j++) if (!ok(p.getX(t + j), p.getY(t + j), p.getZ(t + j))) all = false;
    if (all) for (let j = 0; j < 3; j++) keep.push(p.getX(t + j), p.getY(t + j), p.getZ(t + j));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  g.computeVertexNormals();
  const parts = [g];
  if (!male) {
    const bun = new THREE.SphereGeometry(0.46 * hs, 48, 32);
    bun.scale(1.2, 0.9, 0.85);
    bun.translate(0, -0.38 * hs, -1.0 * hs);
    parts.push(bun.toNonIndexed());
  }
  return parts;
}
/** ears, flattened ellipsoids at the sides of the head */
function ear(hs: number, s: number) {
  const e = new THREE.SphereGeometry(1, 24, 16);
  e.scale(0.07 * hs, 0.2 * hs, 0.13 * hs);
  e.rotateY(s * 0.35);
  e.translate(s * 0.72 * hs, -0.02 * hs, -0.06 * hs);
  return e;
}
/** neck that grows out of the shoulders and into the skull with no collar ring */
function smoothNeck(baseY: number, k: number, male: boolean, topY: number) {
  const r = (male ? 0.062 : 0.05) * k;
  const pts: [number, number][] = [[0.001, baseY - 0.07 * k], [r * 1.6, baseY - 0.075 * k], [r * 1.25, baseY - 0.035 * k], [r * 1.08, baseY + 0.03 * k], [r, baseY + 0.08 * k], [r * 0.98, topY - 0.02 * k], [r * 0.9, topY + 0.03 * k], [0.001, topY + 0.04 * k]];
  const g = new THREE.LatheGeometry(smoothProfile(pts, 64), 48, Math.PI, Math.PI * 2);
  g.scale(1, 1, 0.92);
  return smooth(g);
}

type Kind = 'female' | 'male';
interface Body { height: number; bust: number; waist: number; hip: number; shoulder: number; armLength: number; bicep: number; heel: number }
/** bodies chosen so the figure fills the croquis the garments are drawn on */
const BODIES: Record<Kind, Body> = {
  female: { height: 172, bust: 94, waist: 70, hip: 100, shoulder: 39, armLength: 44, bicep: 29, heel: 0 },
  male: { height: 182, bust: 104, waist: 84, hip: 100, shoulder: 46, armLength: 50, bicep: 35, heel: 0 },
};
const ARM_ANGLE = 0.33;
const cm = (v: number) => v / 100;

function lathe(profile: [number, number][], segs = 64) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}
function splitProfile(prof: [number, number][], y: number): [[number, number][], [number, number][]] {
  const lo: [number, number][] = [], hi: [number, number][] = [];
  for (let i = 0; i < prof.length; i++) {
    const [r, py] = prof[i];
    if (py <= y) lo.push([r, py]);
    if (py >= y) hi.push([r, py]);
    const nx = prof[i + 1];
    if (nx && py < y && nx[1] > y) {
      const t = (y - py) / (nx[1] - py);
      const at: [number, number] = [r + (nx[0] - r) * t, y];
      lo.push(at); hi.push(at);
    }
  }
  return [lo, hi];
}
void lathe;

/** the avatar of Garment3D (mannequin style), as a list of world-space geometries */
function buildBody(kind: Kind): THREE.BufferGeometry[] {
  const male = kind === 'male';
  const b = BODIES[kind];
  const k = cm(b.height) / 1.65;
  const bustR = (cm(b.bust) / (2 * Math.PI)) * (male ? 1.0 : 1.05);
  const waistR = cm(b.waist) / (2 * Math.PI);
  const hipR = cm(b.hip) / (2 * Math.PI);
  const waistY = 1.02 * k;
  const sh = cm(b.shoulder) / 2;
  const out: THREE.BufferGeometry[] = [];
  const put = (g: THREE.BufferGeometry, m: THREE.Matrix4, arm = false) => { const c = g.clone(); c.applyMatrix4(m); c.userData.arm = arm; out.push(c); };
  const T = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);

  // pull the pelvis in below the hip line so the thighs, not a rounded torso base, shape the hips from the front
  const torso = torsoGeometry({ waistY, k, bustR, waistR, hipR, sh, male });
  {
    const p = torso.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = Math.min(1, Math.max(0, (waistY - 0.1 * k - y) / (0.14 * k)));
      const f = 1 - 0.22 * t * t * (3 - 2 * t);
      p.setX(i, p.getX(i) * f);
      p.setZ(i, p.getZ(i) * (1 - 0.26 * t * t * (3 - 2 * t)));
    }
    torso.computeVertexNormals();
  }
  out.push(torso);
  const headY = waistY + 0.555 * k + 0.02 * k;
  out.push(smoothNeck(waistY + 0.41 * k, k, male, headY - 0.06 * k).applyMatrix4(T(0, 0, -0.004)));
  // legs
  const th = Math.min(hipR * 0.58, 0.1 * k) * (male ? 1.02 : 1);
  const thTop = 0.1 * k * (th / (0.1 * k));
  const pts: [number, number][] = [[0.04, 0.028], [0.1, 0.03], [0.2, 0.045], [0.31, 0.058], [0.4, 0.05], [0.46, 0.053], [0.52, 0.06], [0.62, 0.076], [0.74, 0.087], [0.82, 0.09], [0.9, 0.088]];
  // fuller thighs than the 3D view so the hips flow into the legs from the front
  const legProf = pts.map(([y, r]) => [r * thTop * 10 * (1 + 0.2 * Math.max(0, (y - 0.45) / 0.45) ** 1.5), y * k] as [number, number]);
  const topR = legProf[legProf.length - 1][0];
  legProf.push([topR * 0.92, 0.95 * k], [topR * 0.6, 1.0 * k], [0.001, 1.02 * k]); // close the thigh with a dome hidden in the hips
  const [lo, hi] = splitProfile(legProf, 0.45 * k);
  const shin = legGeometry(lo), thigh = legGeometry(hi);
  const kneeR = lo[lo.length - 1][0];
  const foot = footGeometry(k, cm(b.heel) * (male ? 0.4 : 0.8));
  const legX = hipR * 0.47;
  for (const s of [-1, 1]) {
    put(shin, T(s * legX, 0, 0.005));
    put(thigh, T(s * legX, 0, 0.005));
    put(new THREE.SphereGeometry(kneeR, 32, 20), new THREE.Matrix4().compose(new THREE.Vector3(s * legX, 0.45 * k, 0.005), new THREE.Quaternion(), new THREE.Vector3(0.98, 1.05, 1.02)));
    put(foot, T(s * legX, 0, -0.03 * k));
  }
  // head: sculpted face, ears and hair
  const hs = 0.105 * k;
  put(eggHead(hs, male), T(0, headY, 0.004)); out[out.length - 1].userData.mat = 2;
  for (const s of [-1, 1]) { put(ear(hs, s), T(0, headY, 0.004)); out[out.length - 1].userData.mat = 2; }
  for (const h of hairCap(hs, male)) { put(h, T(0, headY, 0.004)); out[out.length - 1].userData.mat = 1; }
  // arms
  const upperL = cm(b.armLength) * 0.8, foreL = cm(b.armLength) * 0.72;
  const r0 = (cm(b.bicep) / (2 * Math.PI)) * 0.98, r1 = r0 * 0.78, r2 = r0 * 0.56;
  const upper = upperArmGeometry(upperL, r0, r1), fore = forearmGeometry(foreL, r1, r2);
  for (const s of [-1, 1]) {
    const pivot = new THREE.Matrix4().compose(new THREE.Vector3(s * sh * 0.9, waistY + 0.35 * k, -0.004), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, s * ARM_ANGLE)), new THREE.Vector3(1, 1, 1));
    put(upper, pivot, true);
    put(new THREE.SphereGeometry(r1 * 0.98, 24, 16), pivot.clone().multiply(T(0, -upperL, 0)), true);
    const elbow = pivot.clone().multiply(T(0, -upperL, 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.16, 0, s * -0.05)));
    put(fore, elbow, true);
    put(handGeometry(k, s), elbow.clone().multiply(T(0, -foreL + 0.004 * k, 0)), true);
  }
  return out;
}

interface Landmarks { floor: number; waistY: number; neckY: number }
function landmarks(kind: Kind): Landmarks {
  const k = cm(BODIES[kind].height) / 1.65;
  return { floor: 0, waistY: 1.02 * k, neckY: 1.43 * k };
}

/* ------------------------------------------------------------------ rasteriser */
const lin = (c: number) => Math.pow(c / 255, 2.2);
const hexLin = (h: string) => { const n = parseInt(h.slice(1), 16); return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)]; };
const HAIR = [0.018, 0.010, 0.007];
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

export function render(kind: Kind, back: boolean, skinHex: string, scale: number) {
  const W = 600 * scale, H = 800 * scale;
  const geos = buildBody(kind);
  const L = landmarks(kind);
  const minY = Math.min(...geos.map((g) => { g.computeBoundingBox(); return g.boundingBox!.min.y; }));
  // artboard: floor at 778, waist at 322 → px per metre; x uses the same scale, stretched slightly to the croquis
  const s = (778 - 322) / (L.waistY - minY);
  const sx = s * (kind === 'male' ? 1.0 : 1.04);
  const toX = (x: number) => (300 + (back ? -x : x) * sx) * scale;
  const toY = (y: number) => (778 - (y - minY) * s) * scale;
  const zbuf = new Float32Array(W * H).fill(-1e9);
  const nbuf = new Float32Array(W * H * 3);
  const pbuf = new Float32Array(W * H * 3);
  const armBuf = new Uint8Array(W * H);
  const matBuf = new Uint8Array(W * H);
  const tintBuf = new Float32Array(W * H * 2);
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.computeVertexNormals();
    // keep the shipped smooth normals when the builder made them (computeVertexNormals on non-indexed would facet)
    const src = g0.index ? g0.toNonIndexed() : g0;
    if (!g0.attributes.normal) g0.computeVertexNormals();
    const nrm = (g0.index ? g0.toNonIndexed() : g0).attributes.normal as THREE.BufferAttribute;
    const pos = src.attributes.position as THREE.BufferAttribute;
    const tintA = src.attributes.tint as THREE.BufferAttribute | undefined;
    for (let t = 0; t < pos.count; t += 3) {
      const P: number[][] = [], N: number[][] = [], S: number[][] = [];
      for (let j = 0; j < 3; j++) {
        const x = pos.getX(t + j), y = pos.getY(t + j), z = pos.getZ(t + j);
        P.push([x, y, z]);
        N.push([nrm.getX(t + j), nrm.getY(t + j), nrm.getZ(t + j)]);
        S.push([toX(x), toY(y), back ? -z : z]);
      }
      const x0 = Math.max(0, Math.floor(Math.min(S[0][0], S[1][0], S[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(S[0][0], S[1][0], S[2][0])));
      const y0 = Math.max(0, Math.floor(Math.min(S[0][1], S[1][1], S[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(S[0][1], S[1][1], S[2][1])));
      const area = (S[1][0] - S[0][0]) * (S[2][1] - S[0][1]) - (S[2][0] - S[0][0]) * (S[1][1] - S[0][1]);
      if (Math.abs(area) < 1e-9) continue;
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const cx = px + 0.5, cy = py + 0.5;
        const w0 = ((S[1][0] - cx) * (S[2][1] - cy) - (S[2][0] - cx) * (S[1][1] - cy)) / area;
        const w1 = ((S[2][0] - cx) * (S[0][1] - cy) - (S[0][0] - cx) * (S[2][1] - cy)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const z = w0 * S[0][2] + w1 * S[1][2] + w2 * S[2][2];
        const i = py * W + px;
        if (z <= zbuf[i]) continue;
        zbuf[i] = z;
        armBuf[i] = g0.userData.arm ? 1 : 0;
        matBuf[i] = g0.userData.mat ?? 0;
        if (tintA) for (let c = 0; c < 2; c++) tintBuf[i * 2 + c] = w0 * tintA.getComponent(t, c) + w1 * tintA.getComponent(t + 1, c) + w2 * tintA.getComponent(t + 2, c);
        else { tintBuf[i * 2] = 0; tintBuf[i * 2 + 1] = 0; }
        for (let c = 0; c < 3; c++) {
          nbuf[i * 3 + c] = w0 * N[0][c] + w1 * N[1][c] + w2 * N[2][c];
          pbuf[i * 3 + c] = w0 * P[0][c] + w1 * P[1][c] + w2 * P[2][c];
        }
      }
    }
  }
  // smooth-union shading: normals from a depth-aware blur of the depth buffer, so the joins between the body's
  // pieces (hips and thighs, neck and shoulders, elbows, knees) read as one continuous skin, while an arm in front
  // of the body (a depth step) keeps its edge
  const dn = new Float32Array(W * H * 3);
  {
    const rad = Math.round(10 * scale), sig = rad / 2, thr = 0.06;
    const wts = Array.from({ length: rad * 2 + 1 }, (_, j) => Math.exp(-((j - rad) ** 2) / (2 * sig * sig)));
    const pass = (src: Float32Array, horiz: boolean) => {
      const out = new Float32Array(W * H).fill(-1e9);
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const i = py * W + px, z0 = zbuf[i];
        if (z0 < -1e8) continue;
        let a = 0, wsum = 0;
        for (let j = -rad; j <= rad; j++) {
          const qx = horiz ? px + j : px, qy = horiz ? py : py + j;
          if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
          const q = qy * W + qx, zq = src[q];
          if (zq < -1e8 || Math.abs(zbuf[q] - z0) > thr) continue;
          const w = wts[j + rad];
          a += zq * w; wsum += w;
        }
        out[i] = a / wsum;
      }
      return out;
    };
    const zb = pass(pass(zbuf, true), false);
    const zs = s * scale; // depth to pixels
    for (let py = 1; py < H - 1; py++) for (let px = 1; px < W - 1; px++) {
      const i = py * W + px;
      if (zb[i] < -1e8) continue;
      const l = zb[i - 1], r = zb[i + 1], u = zb[i - W], d = zb[i + W];
      const ok = l > -1e8 && r > -1e8 && u > -1e8 && d > -1e8 && Math.abs(r - l) < thr && Math.abs(d - u) < thr;
      if (!ok) { dn[i * 3 + 2] = -9; continue; }
      const gx = ((r - l) / 2) * zs, gy = ((d - u) / 2) * zs;
      const flipX = back ? -1 : 1;
      const v = norm([-gx * flipX, gy, 1]);
      dn[i * 3] = v[0]; dn[i * 3 + 1] = v[1]; dn[i * 3 + 2] = back ? -v[2] : v[2];
    }
  }
  // screen-space ambient occlusion on the depth buffer (in metres)
  const ao = new Float32Array(W * H).fill(1);
  const R = Math.round(14 * scale);
  const dirs = 16;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    if (zbuf[i] < -1e8) continue;
    let occ = 0;
    for (let d = 0; d < dirs; d++) {
      const a = (d / dirs) * Math.PI * 2 + (px * 7 + py * 13) % 7 * 0.13;
      let best = 0;
      for (let r = 2; r <= R; r += Math.max(1, R / 6)) {
        const qx = Math.round(px + Math.cos(a) * r), qy = Math.round(py + Math.sin(a) * r);
        if (qx < 0 || qy < 0 || qx >= W || qy >= H) break;
        const dz = zbuf[qy * W + qx] - zbuf[i];
        if (dz > 0.002 && dz < 0.12) best = Math.max(best, Math.min(1, dz / (r / s / scale + 1e-4)) * (1 - r / (R + 1)));
      }
      occ += best;
    }
    ao[i] = 1 - Math.min(0.75, (occ / dirs) * 1.1);
  }
  // shading
  const base = hexLin(skinHex);
  const mannequin = skinHex.toUpperCase() === '#E9E6E2';
  const flip = back ? -1 : 1;
  const key = norm([-0.55 * flip, 0.62, 0.7 * flip]), fill = norm([0.75 * flip, 0.1, 0.55 * flip]), rimL = norm([0.8 * flip, 0.35, -0.6 * flip]);
  const view = [0, 0, flip];
  const rgba = new Uint8ClampedArray(W * H * 4);
  const enc = (v: number) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2));
  for (let i = 0; i < W * H; i++) {
    if (zbuf[i] < -1e8) continue;
    const mn = norm([nbuf[i * 3], nbuf[i * 3 + 1], nbuf[i * 3 + 2]]);
    const n = dn[i * 3 + 2] === -9 || (dn[i * 3] === 0 && dn[i * 3 + 1] === 0 && dn[i * 3 + 2] === 0) ? mn : (() => { const w = matBuf[i] === 0 ? 0.75 : matBuf[i] === 1 ? 0.45 : 0.12; return norm([(1 - w) * mn[0] + w * dn[i * 3], (1 - w) * mn[1] + w * dn[i * 3 + 1], (1 - w) * mn[2] + w * dn[i * 3 + 2]]); })();
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const nk = dot(n, key), nf = dot(n, fill), nr = dot(n, rimL);
    // wrap lighting softens the terminator the way skin and matte resin scatter light
    const wrap = (x: number, w: number) => Math.max(0, (x + w) / (1 + w));
    const diff = 1.2 * wrap(nk, mannequin ? 0.25 : 0.4) + 0.28 * wrap(nf, 0.3);
    const sky = 0.17 + 0.1 * n[1];
    const h = norm([key[0] + view[0], key[1] + view[1], key[2] + view[2]]);
    const spec = Math.pow(Math.max(0, dot(n, h)), mannequin ? 42 : 26) * (mannequin ? 0.42 : 0.16);
    const fres = Math.pow(1 - Math.max(0, dot(n, view)), 3);
    const rim = Math.max(0, nr) * fres * 0.9 + fres * 0.08;
    const a = ao[i];
    const y = pbuf[i * 3 + 1];
    const fall = 0.92 + 0.1 * Math.min(1, Math.max(0, (y - minY) / 1.7)); // a little darker toward the floor
    const mat = matBuf[i];
    const lip = tintBuf[i * 2], brow = tintBuf[i * 2 + 1];
    let col: number[];
    if (mat === 1) {
      // hair: dark brown with a soft sheen band and its own darker ambient
      const hb = HAIR;
      const sheen = Math.pow(Math.max(0, dot(n, h)), 14) * 0.22 + Math.pow(Math.max(0, 1 - Math.abs(n[1] - 0.45) * 3), 2) * 0.05;
      col = [0, 1, 2].map((c) => hb[c] * (0.9 * wrap(nk, 0.2) + 0.2 * wrap(nf, 0.3) + 0.12) * a + sheen * a * (c === 0 ? 1 : c === 1 ? 0.85 : 0.7) + rim * hb[c] * 2);
    } else {
      col = [0, 1, 2].map((c) => {
        // subsurface warmth on skin tones: shadows lean toward red
        const sss = mannequin ? 0 : (c === 0 ? 0.05 : c === 1 ? 0.012 : 0.004) * (1 - wrap(nk, 0));
        let b = base[c];
        if (!mannequin) {
          b *= 1 - lip * (c === 0 ? 0.25 : 0.5); // rosier, darker lips
          b = b * (1 - brow * 0.75) + HAIR[c] * brow * 0.75; // brows and lash line
        }
        return (b * (diff + sky) * a * fall + sss * a + spec * a * (1 - 0.6 * brow) + rim * (c === 2 ? 0.95 : 0.9) * b * 1.4);
      });
    }
    rgba[i * 4] = enc(col[0]); rgba[i * 4 + 1] = enc(col[1]); rgba[i * 4 + 2] = enc(col[2]); rgba[i * 4 + 3] = 255;
  }
  const arms = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) if (armBuf[i] && zbuf[i] > -1e8) for (let c = 0; c < 4; c++) arms[i * 4 + c] = rgba[i * 4 + c];
  return { W, H, rgba, arms };
}

if (require.main === module) {
  const outDir = process.argv[2] || 'tmp-models';
  const scale = Number(process.argv[3] || 2);
  const tones = (process.argv[4] || '#E9E6E2,#F3D2B8,#E5B58E,#C98F63,#9C6A45,#6F4730').split(',');
  mkdirSync(outDir, { recursive: true });
  for (const kind of ['female', 'male'] as Kind[]) for (const back of [false, true]) for (const t of tones) {
    const { W, H, rgba, arms } = render(kind, back, t, scale);
    writeFileSync(`${outDir}/${kind}-${back ? 'back' : 'front'}-${t.slice(1).toLowerCase()}.rgba`, Buffer.from(rgba.buffer));
    writeFileSync(`${outDir}/${kind}-${back ? 'back' : 'front'}-${t.slice(1).toLowerCase()}-arms.rgba`, Buffer.from(arms.buffer));
    writeFileSync(`${outDir}/size.txt`, `${W} ${H}`);
    console.log(kind, back ? 'back' : 'front', t);
  }
}
