/**
 * Realistic avatar geometry: a sculpted body, face and hair built from smooth spline profiles and
 * soft anatomical shaping (no external model files, so it still follows every body measurement).
 * All builders return plain three.js geometries; Garment3D places them with the existing pose rig.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const SKIN_TONES = [
  { id: 'porcelain', label: 'Porcelain', color: '#F1D6C2' },
  { id: 'fair', label: 'Fair', color: '#E8BE9E' },
  { id: 'wheatish', label: 'Wheatish', color: '#D7A27A' },
  { id: 'golden', label: 'Golden', color: '#C48A5D' },
  { id: 'tan', label: 'Tan', color: '#A56C45' },
  { id: 'deep', label: 'Deep', color: '#7A4B2F' },
  { id: 'ebony', label: 'Ebony', color: '#4E2F1E' },
];
export const HAIR_STYLES = [
  { id: 'bun', label: 'Bridal bun' },
  { id: 'long', label: 'Long open' },
  { id: 'bob', label: 'Bob' },
  { id: 'short', label: 'Short' },
] as const;
export const HAIR_COLORS = [
  { id: 'black', label: 'Black', color: '#16100c' },
  { id: 'dark', label: 'Dark brown', color: '#2c1b12' },
  { id: 'brown', label: 'Brown', color: '#4d3020' },
  { id: 'auburn', label: 'Auburn', color: '#6e2f1b' },
  { id: 'blonde', label: 'Blonde', color: '#b38f5c' },
  { id: 'grey', label: 'Grey', color: '#9b968f' },
];
export const EYE_COLORS = [
  { id: 'brown', label: 'Brown', color: '#4a2b18' },
  { id: 'hazel', label: 'Hazel', color: '#6b5226' },
  { id: 'green', label: 'Green', color: '#3e5a35' },
  { id: 'blue', label: 'Blue', color: '#3d5f86' },
  { id: 'grey', label: 'Grey', color: '#69737a' },
];

const g2 = (x: number, s: number) => Math.exp(-(x * x) / (s * s));
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** smooth a [radius, y] profile (bottom → top) with a Catmull-Rom spline */
export function smoothProfile(pts: [number, number][], n = 64): THREE.Vector2[] {
  const c = new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0005), y)));
  return c.getPoints(n);
}

/** weld the lathe seam and recompute normals so the surface shades as one smooth skin */
function finish(g: THREE.BufferGeometry) {
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5);
  m.computeVertexNormals();
  return m;
}

function smoothLathe(pts: [number, number][], segs: number, n = 64) {
  // phiStart = PI puts the seam at the back, where it is never seen
  return new THREE.LatheGeometry(smoothProfile(pts, n), segs, Math.PI, Math.PI * 2);
}

/* ----------------------------------------------------------------- torso */
export function torsoGeometry(o: { waistY: number; k: number; bustR: number; waistR: number; hipR: number; sh: number; male: boolean }) {
  const { waistY: w, k, bustR, waistR, hipR, sh, male } = o;
  const g = smoothLathe(
    [
      [0.001, w - 0.27 * k],
      [hipR * 0.6, w - 0.262 * k],
      [hipR * 0.9, w - 0.235 * k],
      [hipR * 0.99, w - 0.19 * k],
      [hipR, w - 0.12 * k],
      [hipR * 0.93, w - 0.06 * k],
      [waistR * 1.02, w - 0.01 * k],
      [waistR, w + 0.04 * k],
      [(waistR + bustR) * (male ? 0.52 : 0.49), w + 0.12 * k],
      [bustR * (male ? 0.98 : 0.92), w + 0.19 * k],
      [bustR * (male ? 1.0 : 0.94), w + 0.26 * k],
      [bustR * (male ? 1.0 : 0.92), w + 0.32 * k],
      [sh * 0.74, w + 0.37 * k],
      [sh * 0.56, w + 0.4 * k],
      [sh * 0.38, w + 0.425 * k],
      [0.058 * k, w + 0.445 * k],
      [0.001, w + 0.455 * k],
    ],
    80,
    90
  );
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const bustY = w + 0.235 * k;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let { x, y, z } = v;
    // cross-section: deeper at the hips and chest, wide and flat across the shoulders
    const shoulder = sstep(w + 0.27 * k, w + 0.41 * k, y);
    x *= (male ? 1.06 : 1.0) * (1 + 0.32 * shoulder);
    z *= (male ? 0.88 : 0.9) * (1 - 0.3 * shoulder) * (1 - 0.06 * g2(y - w, 0.05 * k));
    if (z > 0) {
      // chest: two soft breast forms (female) or a flat pectoral shelf (male)
      const bx = bustR * (male ? 0.45 : 0.42);
      const amp = male ? bustR * 0.07 : bustR * 0.2;
      const sx = bustR * (male ? 0.42 : 0.3);
      const sy = (male ? 0.08 : 0.07) * k;
      const by = male ? bustY + 0.03 * k : bustY - 0.005 * k;
      z += amp * (g2(x - bx, sx) + g2(x + bx, sx)) * g2(y - by, sy) * Math.min(1, z / (bustR * 0.4));
      // soft lower belly and the collarbones
      z += (male ? 0.004 : 0.008) * k * g2(y - (w - 0.07 * k), 0.05 * k) * g2(x, waistR * 0.8);
      z += 0.006 * k * g2(y - (w + 0.385 * k), 0.012 * k) * (g2(Math.abs(x) - sh * 0.45, sh * 0.25));
    } else {
      // glutes, shoulder blades and the line of the spine
      const gx = hipR * 0.42;
      z -= hipR * (male ? 0.08 : 0.14) * (g2(x - gx, hipR * 0.38) + g2(x + gx, hipR * 0.38)) * g2(y - (w - 0.15 * k), 0.06 * k);
      z -= 0.01 * k * (g2(x - sh * 0.4, sh * 0.25) + g2(x + sh * 0.4, sh * 0.25)) * g2(y - (w + 0.3 * k), 0.05 * k);
      z += 0.006 * k * g2(x, 0.012 * k) * sstep(w - 0.08 * k, w, y) * (1 - sstep(w + 0.36 * k, w + 0.42 * k, y));
    }
    p.setXYZ(i, x, y, z);
  }
  return finish(g);
}

/* ----------------------------------------------------------------- neck */
export function neckGeometry(baseY: number, k: number, male: boolean) {
  const m = male ? 1.18 : 1;
  const g = smoothLathe(
    [
      [0.001, baseY - 0.03 * k],
      [0.072 * k * m, baseY - 0.01 * k],
      [0.062 * k * m, baseY + 0.03 * k],
      [0.05 * k * m, baseY + 0.07 * k],
      [0.048 * k * m, baseY + 0.11 * k],
      [0.052 * k * m, baseY + 0.14 * k],
      [0.001, baseY + 0.15 * k],
    ],
    40,
    40
  );
  g.scale(1, 1, 0.9);
  return finish(g);
}

/* ----------------------------------------------------------------- limbs */
/** upper arm hanging from the shoulder pivot (y 0 → −len): deltoid, biceps, elbow */
export function upperArmGeometry(len: number, r0: number, r1: number) {
  const g = smoothLathe(
    [
      [0.001, -len - r1 * 0.2],
      [r1 * 0.92, -len],
      [r1 * 1.0, -len * 0.88],
      [r0 * 0.95, -len * 0.62],
      [r0 * 1.02, -len * 0.42],
      [r0 * 1.12, -len * 0.16],
      [r0 * 1.05, -len * 0.02],
      [r0 * 0.6, len * 0.06],
      [0.001, len * 0.08],
    ],
    32,
    40
  );
  g.scale(1, 1, 0.9);
  return finish(g);
}

/** forearm from the elbow (y 0) to the wrist (y −len): fuller near the elbow, slim flat wrist */
export function forearmGeometry(len: number, r1: number, r2: number) {
  const g = smoothLathe(
    [
      [0.001, -len - r2 * 0.1],
      [r2 * 0.95, -len],
      [r2 * 1.0, -len * 0.9],
      [r2 * 1.08, -len * 0.7],
      [r1 * 1.0, -len * 0.38],
      [r1 * 1.08, -len * 0.14],
      [r1 * 0.98, 0],
      [0.001, r1 * 0.3],
    ],
    28,
    36
  );
  g.scale(1, 1, 0.78);
  return finish(g);
}

/** smooth (spline) version of the shared leg profile, so the legs read as shapely, not stepped */
export function legGeometry(profile: [number, number][]) {
  return finish(smoothLathe(profile, 36, Math.max(24, profile.length * 6)));
}

/** a relaxed hand: palm, four curled fingers and a thumb; palm faces the thigh (local −sgn·x) */
export function handGeometry(k: number, sgn: number) {
  const parts: THREE.BufferGeometry[] = [];
  const palm = new THREE.SphereGeometry(0.046 * k, 24, 18);
  palm.scale(0.34, 1, 0.88);
  palm.translate(0, -0.045 * k, 0);
  parts.push(palm);
  const curl = -sgn * 0.22;
  const fingers: [number, number][] = [
    [0.029, 0.062], [0.01, 0.072], [-0.01, 0.068], [-0.028, 0.054],
  ];
  for (const [zz, len] of fingers) {
    const r = 0.0085 * k * (len < 0.06 ? 0.88 : 1);
    let px = 0, py = -0.086 * k, ang = 0;
    for (const seg of [0.5, 0.32, 0.26]) {
      const L = len * k * seg;
      ang += curl;
      const c = new THREE.CapsuleGeometry(r * (1 - seg * 0.2), L, 4, 10);
      c.rotateZ(ang);
      // a −y segment rotated by ang about z points along (sin ang, −cos ang)
      c.translate(px + Math.sin(ang) * L * 0.5, py - Math.cos(ang) * L * 0.5, zz * k);
      parts.push(c);
      px += Math.sin(ang) * L;
      py -= Math.cos(ang) * L;
    }
  }
  // thumb: from the palm's front edge, angled forward and down
  const t1 = new THREE.CapsuleGeometry(0.0105 * k, 0.035 * k, 4, 10);
  t1.rotateX(-0.6);
  t1.rotateZ(-sgn * 0.15);
  t1.translate(-sgn * 0.004 * k, -0.04 * k, 0.04 * k);
  const t2 = new THREE.CapsuleGeometry(0.0095 * k, 0.026 * k, 4, 10);
  t2.rotateX(-0.25);
  t2.rotateZ(-sgn * 0.3);
  t2.translate(-sgn * 0.009 * k, -0.07 * k, 0.054 * k);
  parts.push(t1, t2);
  const m = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }));
  return m ?? palm;
}

/** a foot (bare mannequin foot or the base of a shoe), heel at the origin, toes toward +z */
export function footGeometry(k: number, heel: number) {
  const g = new THREE.SphereGeometry(0.05 * k, 32, 20);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const t = (v.z / (0.05 * k) + 1) / 2; // 0 heel → 1 toe
    const z = v.z * 2.5 + 0.1 * k;
    const width = 0.62 + 0.38 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.75);
    const lift = heel * (1 - sstep(0.25, 0.85, t)); // heel raised, toes on the floor
    const h = v.y > 0 ? v.y * (1.1 - 0.75 * t) : v.y * 0.35;
    p.setXYZ(i, v.x * width * 0.95, h + lift + 0.02 * k, z);
  }
  g.computeVertexNormals();
  return g;
}

/* ----------------------------------------------------------------- head */
/** map a point of the unit sphere to the sculpted head (unit = hs); face looks toward +z */
export function headDeform(x: number, y: number, z: number, male: boolean): [number, number, number] {
  // chin flattened underneath, cranium a little taller
  let Y = y * 1.17;
  if (y < -0.78) Y = (-0.78 - (-0.78 - y) * 0.55) * 1.17;
  // width: temples, cheekbones, a defined jaw angle and a narrower chin
  let W = male ? 0.88 : 0.81;
  if (y < -0.25) W *= 1 - (male ? 0.12 : 0.2) * sstep(-0.25, -0.8, y);
  if (y > 0.35) W *= 1 - 0.05 * sstep(0.35, 1, y);
  let X = x * W;
  let Z = z;
  if (z > 0) {
    // the face is a flatter plane than a ball
    Z = z * 0.93 - 0.1 * x * x;
    // eye sockets, brow ridge, cheekbones, upper jaw and chin
    Z -= 0.075 * g2(Math.abs(x) - 0.33, 0.13) * g2(y - 0.03, 0.1);
    Z += (male ? 0.04 : 0.025) * g2(y - 0.19, 0.06) * g2(x, 0.5);
    const cheek = 0.045 * g2(Math.abs(x) - 0.5, 0.16) * g2(y + 0.12, 0.14);
    Z += cheek;
    X += Math.sign(x) * cheek * 0.5;
    Z += 0.05 * g2(y + 0.42, 0.2) * g2(x, 0.35);
    Z += (male ? 0.06 : 0.04) * g2(y + 0.86, 0.12) * g2(x, 0.25);
    // temples slightly hollow
    X -= Math.sign(x) * 0.025 * g2(y - 0.25, 0.15) * g2(z - 0.55, 0.25);
  } else {
    // the back of the skull bulges, then tucks into the neck
    Z = z * (y > -0.3 ? 1.08 : 1.08 - 0.35 * sstep(-0.3, -0.85, y));
  }
  return [X, Y, Z];
}

/** a point on the face surface for unit coords (x, y) (front of the head), in hs units */
export function facePoint(x: number, y: number, male: boolean, out = 0): THREE.Vector3 {
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const [X, Y, Z] = headDeform(x, y, z, male);
  return new THREE.Vector3(X, Y, Z + out);
}

export function headGeometry(hs: number, male: boolean) {
  const g = new THREE.SphereGeometry(1, 96, 72);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [X, Y, Z] = headDeform(p.getX(i), p.getY(i), p.getZ(i), male);
    p.setXYZ(i, X * hs, Y * hs, Z * hs);
  }
  return finish(g);
}

/** nose: bridge, rounded tip and the two wings; in hs units placed on the face */
export function noseGeometry(hs: number, male: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  const top = facePoint(0, 0.06, male, -0.02);
  const tip = facePoint(0, -0.27, male, 0.13 * (male ? 1.12 : 1));
  const dir = tip.clone().sub(top);
  const len = dir.length();
  const bridge = new THREE.CapsuleGeometry(0.05, len, 6, 16);
  bridge.scale(0.8, 1, 0.75);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  bridge.applyQuaternion(q);
  const mid = top.clone().add(tip).multiplyScalar(0.5);
  bridge.translate(mid.x, mid.y, mid.z - 0.03);
  const tipG = new THREE.SphereGeometry(0.06, 24, 18);
  tipG.scale(1, 0.85, 0.85);
  tipG.translate(tip.x, tip.y - 0.01, tip.z - 0.04);
  parts.push(bridge, tipG);
  for (const s of [-1, 1]) {
    const w = new THREE.SphereGeometry(0.045, 20, 14);
    w.scale(0.9, 0.75, 0.9);
    const a = facePoint(s * 0.085, -0.31, male, 0.035);
    w.translate(a.x, a.y, a.z);
    parts.push(w);
  }
  const m = mergeGeometries(parts.map((x) => { x.deleteAttribute('uv'); return x; }))!;
  m.scale(hs, hs, hs);
  return m;
}

/** the two nostril openings (dark), under the tip */
export function nostrilGeometry(hs: number, male: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const n = new THREE.SphereGeometry(0.028, 12, 8);
    n.scale(1.2, 0.5, 0.9);
    const a = facePoint(s * 0.045, -0.345, male, 0.07);
    n.translate(a.x, a.y, a.z);
    parts.push(n);
  }
  const m = mergeGeometries(parts.map((x) => { x.deleteAttribute('uv'); return x; }))!;
  m.scale(hs, hs, hs);
  return m;
}

/** upper lip with a cupid's bow, fuller lower lip; in hs units */
export function lipsGeometry(hs: number, male: boolean, lower: boolean) {
  const y = lower ? -0.56 : -0.47;
  const pts: THREE.Vector3[] = [];
  const W = male ? 0.2 : 0.19;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = (t * 2 - 1) * W;
    const bow = lower ? -0.012 * Math.cos(t * Math.PI * 2) : 0.012 * Math.cos(t * Math.PI * 4);
    const p = facePoint(x, y + bow - (lower ? 0 : 0.01) + 0.03 * Math.abs(t * 2 - 1) * (lower ? 1 : -0.4), male, 0.0);
    pts.push(p);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const r = lower ? (male ? 0.042 : 0.05) : male ? 0.034 : 0.042;
  const g = new THREE.TubeGeometry(curve, 32, 1, 12, false);
  // taper the tube toward the mouth corners and flatten it against the face
  const p = g.attributes.position as THREE.BufferAttribute;
  const segs = 33;
  const radial = 13;
  for (let i = 0; i < p.count; i++) {
    const seg = Math.floor(i / radial) / (segs - 1);
    const c = curve.getPointAt(Math.min(1, seg));
    const off = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(c);
    const taper = Math.pow(Math.sin(seg * Math.PI), 0.6) * r;
    off.multiplyScalar(taper);
    off.z *= 0.75;
    p.setXYZ(i, (c.x + off.x) * hs, (c.y + off.y) * hs, (c.z + off.z - 0.01) * hs);
  }
  g.computeVertexNormals();
  return g;
}

/** a curved brow of fine hair above each eye; in hs units */
export function browGeometry(hs: number, male: boolean, s: number) {
  const pts = [0.12, 0.28, 0.44, 0.56].map((x, i) => facePoint(s * x, 0.2 + (i === 1 || i === 2 ? 0.035 : 0) - (i === 3 ? 0.02 : 0), male, 0.012));
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, 20, 1, 8, false);
  const p = g.attributes.position as THREE.BufferAttribute;
  const radial = 9;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / radial) / 20;
    const c = curve.getPointAt(Math.min(1, t));
    const off = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(c);
    const r = (male ? 0.03 : 0.022) * (1 - 0.65 * t);
    off.multiplyScalar(r);
    off.z *= 0.4;
    p.setXYZ(i, (c.x + off.x) * hs, (c.y + off.y) * hs, (c.z + off.z) * hs);
  }
  g.computeVertexNormals();
  return g;
}

/** an ear: rim, inner bowl and lobe; local, facing +x for the right side (s = 1) */
export function earGeometry(hs: number, s: number) {
  const rim = new THREE.TorusGeometry(0.12, 0.032, 10, 28, Math.PI * 1.55);
  rim.rotateZ(-Math.PI * 0.62);
  rim.scale(0.75, 1.15, 1);
  const bowl = new THREE.SphereGeometry(0.11, 18, 14);
  bowl.scale(0.7, 1.1, 0.3);
  bowl.translate(0, 0, -0.02);
  const lobe = new THREE.SphereGeometry(0.05, 14, 10);
  lobe.scale(0.9, 1.1, 0.6);
  lobe.translate(0.01, -0.13, 0);
  const m = mergeGeometries([rim, bowl, lobe].map((x) => { x.deleteAttribute('uv'); return x; }))!;
  m.rotateY((s * Math.PI) / 2 + s * 0.25);
  m.scale(hs, hs, hs);
  return m;
}

/* ----------------------------------------------------------------- hair */
function hairCap(hs: number, male: boolean, thetaMax: number, tilt: number, lift: number) {
  const g = new THREE.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, thetaMax);
  g.rotateX(-tilt);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const [X, Y, Z] = headDeform(x, y, z, male);
    // fine strand grooves running front to back give the hair its texture under the lights
    const phi = Math.atan2(x, z);
    const groove = 1 + 0.01 * Math.sin(phi * 64 + y * 3);
    const s = (1.045 + lift * Math.max(0, y)) * groove;
    p.setXYZ(i, X * s * hs, (Y * s + lift * 0.2 * Math.max(0, y)) * hs, Z * s * hs);
  }
  g.computeVertexNormals();
  return g;
}

function strands(hs: number, male: boolean, n: number, endY: number, back: number, spread: number, radius: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    // fan from one side of the face, round the back, to the other side (front of the face left open)
    const phi = Math.PI * (0.28 + 1.44 * t) + Math.sin(i * 12.9898) * 0.04;
    const sx = Math.sin(phi), sz = Math.cos(phi);
    const rootY = 0.3 + 0.25 * Math.abs(Math.cos(phi * 0.5));
    const [rx, ry, rz] = headDeform(sx * 0.75, rootY, sz * 0.75, male);
    const side = Math.abs(sx);
    const jitter = Math.sin(i * 78.233) * 0.08;
    const pts = [
      new THREE.Vector3(rx * 1.04, ry * 1.04, rz * 1.04),
      new THREE.Vector3(sx * 1.12, -0.2, sz * 1.12),
      new THREE.Vector3(sx * (1.08 + spread * 0.3), -0.2 + (endY + 0.2) * 0.35, sz * 1.08 - back * 0.3),
      new THREE.Vector3(sx * (1.0 + spread) + jitter, -0.2 + (endY + 0.2) * 0.7, (back < 0 ? sz : Math.min(sz, -0.2)) * (1.1 + back) - 0.15 * side),
      new THREE.Vector3(sx * (0.95 + spread) + jitter, endY, (back < 0 ? sz : Math.min(sz, -0.3)) * (1.1 + back) - 0.2 * side + jitter * 0.5),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 28, radius * (0.8 + 0.4 * Math.abs(Math.sin(i * 3.1))), 5, false);
    tube.deleteAttribute('uv');
    parts.push(tube);
  }
  const m = mergeGeometries(parts)!;
  m.scale(hs, hs, hs);
  return m;
}

/** hair for the realistic avatar, in head-local coordinates (unit hs) */
export function hairGeometry(hs: number, male: boolean, style: 'bun' | 'long' | 'bob' | 'short') {
  if (style === 'short') return hairCap(hs, male, 1.6, 0.55, 0.08);
  const parts: THREE.BufferGeometry[] = [hairCap(hs, male, 1.78, 0.62, 0.06)];
  if (style === 'bun') {
    // low bridal bun (juda) at the nape, wound from a twisted torus round a full centre
    const bun = new THREE.TorusGeometry(0.3, 0.15, 16, 40);
    bun.scale(1.15, 0.95, 1);
    bun.translate(0, -0.42, -1.08);
    const core = new THREE.SphereGeometry(0.3, 28, 20);
    core.scale(1.15, 0.95, 0.7);
    core.translate(0, -0.42, -1.12);
    core.scale(hs, hs, hs);
    bun.scale(hs, hs, hs);
    bun.deleteAttribute('uv');
    core.deleteAttribute('uv');
    parts.push(bun, core);
  } else if (style === 'long') {
    parts.push(strands(hs, male, 64, -4.2, 0.08, 0.12, 0.055));
  } else {
    parts.push(strands(hs, male, 56, -1.05, -0.02, 0.06, 0.06));
  }
  parts.forEach((x) => { if (x.attributes.uv) x.deleteAttribute('uv'); });
  return mergeGeometries(parts) ?? parts[0];
}
