/**
 * Fabric scan: turn a photo of a real fabric swatch into a studio fabric.
 * The pixels give the base colour, metallic thread (zari) colour, surface roughness (how much of the
 * picture is a sharp highlight), texture depth (local contrast) and whether it is a solid or a print.
 * The physical values (gsm, stretch, bending) come from the weight class the user picks, because a
 * photo cannot measure them. For a lab-grade digitisation, route the swatch to the "fabric_digitize"
 * engine (studioApi.ts) once a provider is connected.
 *
 * analyzeSwatch() is pure (runs in tests); pickSwatch() is the Expo part.
 */
import { decode } from 'jpeg-js';
import type { Fabric } from './model';
import { FABRIC_PRESETS } from './model';
import { hexToHsl, hslToHex } from './colorways';

export interface SwatchAnalysis {
  color: string; // dominant ground colour
  accent: string; // brightest saturated / metallic colour (zari candidate)
  roughness: number; // 0 glossy .. 1 matte
  metallic: number; // 0..1
  normalDepth: number; // 0..1 texture relief
  printed: boolean; // has a visible pattern / multiple colours
  palette: string[]; // up to 5 main colours
}

const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();

/** k-means (k ≤ 5) on a pixel sample — deterministic seeds so tests are stable */
function palette(px: number[][], k = 5): { c: number[]; n: number }[] {
  if (!px.length) return [{ c: [200, 200, 200], n: 1 }];
  const step = Math.max(1, Math.floor(px.length / k));
  let cents = Array.from({ length: k }, (_, i) => [...px[Math.min(px.length - 1, i * step)]]);
  let counts = new Array(k).fill(0);
  for (let it = 0; it < 8; it++) {
    const sum = cents.map(() => [0, 0, 0]);
    counts = new Array(k).fill(0);
    for (const p of px) {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < k; i++) {
        const c = cents[i];
        const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (dd < bd) { bd = dd; bi = i; }
      }
      sum[bi][0] += p[0]; sum[bi][1] += p[1]; sum[bi][2] += p[2]; counts[bi]++;
    }
    cents = cents.map((c, i) => (counts[i] ? sum[i].map((v) => v / counts[i]) : c));
  }
  return cents.map((c, i) => ({ c, n: counts[i] })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
}

export function analyzeSwatch(rgba: ArrayLike<number>, w: number, h: number): SwatchAnalysis {
  const lum: number[] = new Array(w * h);
  const sample: number[][] = [];
  const stride = Math.max(1, Math.floor((w * h) / 4000));
  for (let i = 0; i < w * h; i++) {
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
    lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (i % stride === 0) sample.push([r, g, b]);
  }
  const pal = palette(sample);
  const ground = pal[0].c;
  // highlights: pixels much brighter than the median
  const sorted = [...lum].sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  const p98 = sorted[Math.floor(sorted.length * 0.98)];
  const highlightShare = lum.filter((v) => v > med + 60).length / lum.length;
  const spread = p98 - med;
  // local contrast: mean absolute difference to the right/below neighbour
  let lc = 0, n = 0;
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x; lc += Math.abs(lum[i] - lum[i + 1]) + Math.abs(lum[i] - lum[i + w]); n += 2; }
  lc = n ? lc / n : 0;
  // accent: the most saturated bright palette entry that is not the ground
  const acc = pal.slice(1).map((p) => ({ p, hsl: hexToHsl(hex(p.c[0], p.c[1], p.c[2])) })).sort((a, b) => b.hsl[2] + b.hsl[1] * 0.5 - (a.hsl[2] + a.hsl[1] * 0.5))[0];
  const accent = acc ? hex(acc.p.c[0], acc.p.c[1], acc.p.c[2]) : hslToHex(...(([hh, ss, ll]) => [hh, ss, Math.min(0.9, ll + 0.3)] as [number, number, number])(hexToHsl(hex(ground[0], ground[1], ground[2]))));
  const [ah, as, al] = hexToHsl(accent);
  const goldish = ah >= 30 && ah <= 60 && as > 0.3 && al > 0.45;
  const silverish = as < 0.12 && al > 0.7;
  const metallic = Math.min(1, (goldish || silverish ? 0.5 : 0) + Math.min(0.5, spread / 255 * (highlightShare > 0.02 ? 1.2 : 0.4)));
  const printed = pal.length > 1 && pal[1].n / sample.length > 0.12 && Math.sqrt((pal[1].c[0] - ground[0]) ** 2 + (pal[1].c[1] - ground[1]) ** 2 + (pal[1].c[2] - ground[2]) ** 2) > 60;
  return {
    color: hex(ground[0], ground[1], ground[2]),
    accent,
    roughness: Math.round(Math.max(0.15, Math.min(0.95, 0.95 - highlightShare * 6 - spread / 600)) * 100) / 100,
    metallic: Math.round(metallic * 100) / 100,
    normalDepth: Math.round(Math.max(0.05, Math.min(1, lc / 22)) * 100) / 100,
    printed,
    palette: pal.slice(0, 5).map((p) => hex(p.c[0], p.c[1], p.c[2])),
  };
}

export type WeightClass = 'sheer' | 'light' | 'medium' | 'heavy' | 'stiff';
export const WEIGHT_CLASSES: { id: WeightClass; label: string; like: string; base: string }[] = [
  { id: 'sheer', label: 'Sheer', like: 'chiffon, organza, net', base: 'Silk Chiffon' },
  { id: 'light', label: 'Light', like: 'georgette, mulmul, crepe', base: 'Georgette' },
  { id: 'medium', label: 'Medium', like: 'katan silk, satin, cotton', base: 'Banarasi Katan Silk' },
  { id: 'heavy', label: 'Heavy', like: 'velvet, brocade, raw silk', base: 'Silk Velvet' },
  { id: 'stiff', label: 'Stiff', like: 'denim, jacquard, leather', base: 'Brocade Jacquard' },
];

export function fabricFromScan(a: SwatchAnalysis, weight: WeightClass, name: string): Fabric {
  const base = FABRIC_PRESETS.find((f) => f.name === WEIGHT_CLASSES.find((w) => w.id === weight)!.base) ?? FABRIC_PRESETS[0];
  return {
    ...base,
    name: name.trim().slice(0, 40) || 'Scanned fabric',
    sku: `SCAN-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    color: a.color,
    zari: a.metallic > 0.4 ? a.accent : base.zari,
    roughness: a.roughness,
    metallic: a.metallic,
    normalDepth: a.normalDepth,
    embroidery: a.metallic > 0.55 ? 'zardozi' : 'none',
    embellishDensity: a.metallic > 0.55 ? 40 : 0,
  };
}

/** decode JPEG bytes and analyse them */
export function analyzeJpeg(bytes: Uint8Array): SwatchAnalysis {
  const dec = decode(bytes, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 40 });
  return analyzeSwatch(dec.data, dec.width, dec.height);
}
