/**
 * Procedural fabric surface detail: tileable normal maps for the main weave families, so cloth reads as
 * woven fabric under light (thread ridges, satin floats, velvet pile, net holes) instead of smooth plastic.
 * Generated once per family as a small DataTexture (no image files).
 */
import * as THREE from 'three';
import type { Fabric } from './model';
import { b64ToBytes } from './tiles';

export type Weave = 'plain' | 'twill' | 'satin' | 'velvet' | 'net' | 'knit' | 'leather';

/** which weave a fabric uses, from its name */
export function weaveOf(f: Pick<Fabric, 'name'>): Weave {
  const n = f.name.toLowerCase();
  if (/velvet/.test(n)) return 'velvet';
  if (/denim|jacquard|brocade|wool/.test(n)) return 'twill';
  if (/satin|silk|katan|kanchipuram|banarasi|tissue|crepe/.test(n)) return 'satin';
  if (/net|organza|tulle|lace|chiffon|georgette/.test(n)) return 'net';
  if (/leather/.test(n)) return 'leather';
  if (/polyester|jersey|knit/.test(n)) return 'knit';
  return 'plain';
}

const N = 128;
const cache = new Map<Weave, THREE.DataTexture>();

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi % 32, yi % 32), b = hash((xi + 1) % 32, yi % 32), c = hash(xi % 32, (yi + 1) % 32), d = hash((xi + 1) % 32, (yi + 1) % 32);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** height field 0..1 for one tile of the weave */
function height(w: Weave, x: number, y: number): number {
  const t = N / 8; // 8 threads per tile
  const cx = (x % t) / t, cy = (y % t) / t;
  const ix = Math.floor(x / t), iy = Math.floor(y / t);
  const bump = (c: number) => Math.sin(Math.PI * c); // rounded thread profile
  switch (w) {
    case 'plain': { // over-under
      const warpUp = (ix + iy) % 2 === 0;
      return warpUp ? 0.55 + 0.45 * bump(cx) * (0.6 + 0.4 * bump(cy)) : 0.55 + 0.45 * bump(cy) * (0.6 + 0.4 * bump(cx));
    }
    case 'twill': { // diagonal ribs
      const d = ((x + y) % (t * 2)) / (t * 2);
      return 0.5 + 0.5 * bump(d) * (0.7 + 0.3 * bump(cy));
    }
    case 'satin': { // long smooth floats, faint
      const f = ((x + 3 * y) % (t * 5)) / (t * 5);
      return 0.75 + 0.25 * bump(cy) * (0.8 + 0.2 * bump(f));
    }
    case 'velvet': // soft pile noise
      return 0.5 + 0.5 * (0.6 * noise(x / 6, y / 6) + 0.4 * noise(x / 2.5, y / 2.5));
    case 'net': { // hexagon-ish mesh holes
      const hx = (x % (t * 2)) / (t * 2), hy = (y % (t * 2)) / (t * 2);
      const r = Math.hypot(hx - 0.5, hy - 0.5);
      return r < 0.3 ? 0.15 : 0.6 + 0.4 * bump(Math.min(1, (r - 0.3) / 0.2));
    }
    case 'knit': { // V loops
      const vx = Math.abs(cx - 0.5) * 2;
      return 0.5 + 0.5 * bump(clamp01(cy + vx * 0.5));
    }
    case 'leather': // grain
      return 0.5 + 0.35 * noise(x / 3, y / 3) + 0.15 * noise(x / 9, y / 9);
  }
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** tangent-space normal map for a weave (cached) */
export function weaveNormal(w: Weave): THREE.DataTexture {
  const hit = cache.get(w);
  if (hit) return hit;
  const data = new Uint8Array(N * N * 4);
  const H = (x: number, y: number) => height(w, (x + N) % N, (y + N) % N);
  const strength = w === 'satin' ? 1.2 : w === 'velvet' ? 2.2 : 3;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * N + x) * 4;
      data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  cache.set(w, tex);
  return tex;
}

/**
 * A normal map for a piece of fabric that is widthM × heightM metres in its UV space. Thread size follows the
 * fabric's weight: fine silks get a fine weave, heavy denim and brocade a coarse one.
 */
export function fabricNormal(f: Pick<Fabric, 'name' | 'gsm' | 'scanHeight' | 'scanTileCm'>, widthM: number, heightM: number) {
  const scan = f.scanHeight ? scanNormal(f.scanHeight) : null;
  if (scan) {
    const tex = scan.clone();
    tex.needsUpdate = true;
    const tileCm = Math.max(0.5, f.scanTileCm ?? 3);
    tex.repeat.set(Math.max(1, (widthM * 100) / tileCm), Math.max(1, (heightM * 100) / tileCm));
    return { normalMap: tex, normalScale: new THREE.Vector2(0.55, 0.55) };
  }
  const w = weaveOf(f);
  const tileCm = w === 'net' ? 0.6 : w === 'velvet' ? 1.2 : w === 'leather' ? 2.5 : Math.min(1.2, 0.35 + f.gsm / 600);
  const tex = weaveNormal(w).clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(1, (widthM * 100) / tileCm), Math.max(1, (heightM * 100) / tileCm));
  const scale = w === 'satin' ? 0.25 : w === 'velvet' ? 0.5 : w === 'net' ? 0.6 : w === 'leather' ? 0.45 : 0.4;
  return { normalMap: tex, normalScale: new THREE.Vector2(scale, scale) };
}

/** normal map from a scanned relief (photoAI.surfaceFromSwatch); null if the data is not a square map */
const scanCache = new Map<string, THREE.DataTexture>();
export function scanNormalData(b64: string): { n: number; data: Uint8Array } | null {
  const h = b64ToBytes(b64);
  const n = Math.round(Math.sqrt(h.length));
  if (n < 8 || n * n !== h.length) return null;
  const H = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)] / 255;
  const data = new Uint8Array(n * n * 4);
  const strength = 3;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  return { n, data };
}
export function scanNormal(b64: string): THREE.DataTexture | null {
  const hit = scanCache.get(b64);
  if (hit) return hit;
  const d = scanNormalData(b64);
  if (!d) return null;
  const tex = new THREE.DataTexture(d.data, d.n, d.n, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  if (scanCache.size > 16) scanCache.clear();
  scanCache.set(b64, tex);
  return tex;
}
