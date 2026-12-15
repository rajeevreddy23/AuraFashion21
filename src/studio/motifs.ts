/**
 * Small designs (motifs / buttis) placed on a garment.
 * Each shape is a polar function R(θ) in a unit box, so the SAME definition draws the
 * 2D SVG preview, the picker icon and the 3D fabric texture — they can never disagree.
 */
import type { Design } from './model';
import { decodeTile, sampleTile, tileDims, type Tile } from './tiles';

/** 'image' = a picture tile (heritage border or the user's own upload) instead of a code-drawn shape. For these, sizeCm is the picture's HEIGHT. */
export type MotifShape = 'butti' | 'paisley' | 'lotus' | 'peacock' | 'star' | 'leaf' | 'image';
export type Zone = 'skirt-allover' | 'skirt-border' | 'blouse-front' | 'blouse-back' | 'blouse-sleeve' | 'dupatta-allover' | 'dupatta-border';
export type Technique = 'print' | 'resham' | 'zari' | 'sequin' | 'mirror';

export interface MotifPlacement {
  uid: string;
  shape: MotifShape;
  zone: Zone;
  technique: Technique;
  sizeCm: number; // motif height
  spacingCm: number; // centre-to-centre
  color: string;
  /** present when shape === 'image': the design picture itself (see tiles.ts) */
  tile?: Tile;
  /** a single motif placed by hand at (u, v) on the part (0..1 across, 0..1 top → bottom) instead of a repeat */
  at?: { u: number; v: number };
}

export const MOTIF_LIBRARY: { shape: MotifShape; name: string }[] = [
  { shape: 'butti', name: 'Round Butti' },
  { shape: 'paisley', name: 'Paisley (Kairi)' },
  { shape: 'lotus', name: 'Lotus' },
  { shape: 'peacock', name: 'Peacock Fan' },
  { shape: 'star', name: 'Star Sequin' },
  { shape: 'leaf', name: 'Leaf' },
];

export const ZONES: { zone: Zone; name: string; part: 'skirt' | 'blouse' | 'sleeve' | 'dupatta' }[] = [
  { zone: 'skirt-allover', name: 'Skirt — all over', part: 'skirt' },
  { zone: 'skirt-border', name: 'Skirt — border row', part: 'skirt' },
  { zone: 'blouse-front', name: 'Blouse — front', part: 'blouse' },
  { zone: 'blouse-back', name: 'Blouse — back', part: 'blouse' },
  { zone: 'blouse-sleeve', name: 'Sleeves', part: 'sleeve' },
  { zone: 'dupatta-allover', name: 'Dupatta — all over', part: 'dupatta' },
  { zone: 'dupatta-border', name: 'Dupatta — border', part: 'dupatta' },
];

export const TECHNIQUES: { t: Technique; name: string; ratePer3cm: number; metallic: boolean }[] = [
  { t: 'print', name: 'Block Print', ratePer3cm: 3, metallic: false },
  { t: 'resham', name: 'Resham Thread', ratePer3cm: 10, metallic: false },
  { t: 'zari', name: 'Zari', ratePer3cm: 15, metallic: true },
  { t: 'sequin', name: 'Sequin', ratePer3cm: 12, metallic: true },
  { t: 'mirror', name: 'Mirror (Abhla)', ratePer3cm: 18, metallic: true },
];

/** Radius (0..1) of the motif outline at angle θ (θ=0 → right, π/2 → up). */
export function motifRadius(shape: MotifShape, th: number): number {
  switch (shape) {
    case 'butti': return 0.82 + 0.18 * Math.abs(Math.cos(4 * th)) ** 4;
    case 'star': return 0.42 + 0.58 * Math.abs(Math.cos(2.5 * (th - Math.PI / 2))) ** 6;
    case 'lotus': return 0.5 + 0.5 * Math.abs(Math.cos(3 * th)) ** 1.5;
    case 'paisley': return 0.42 + 0.58 * ((1 + Math.cos(th - Math.PI * 0.72)) / 2) ** 3;
    case 'leaf': {
      const c = Math.cos(th), s = Math.sin(th);
      return 1 / Math.sqrt((c / 0.42) ** 2 + s * s);
    }
    case 'peacock': {
      const s = Math.sin(th);
      return s > -0.2 ? 0.78 + 0.22 * Math.abs(Math.cos(7 * th)) : 0.38;
    }
    case 'image': return 1; // tiles are sampled from their picture, not drawn from this outline
  }
}

/** Name shown in layer lists. */
export const motifName = (m: Pick<MotifPlacement, 'shape' | 'tile'>) => m.tile?.name ?? MOTIF_LIBRARY.find((x) => x.shape === m.shape)?.name ?? m.shape;

export function motifInside(shape: MotifShape, x: number, y: number) {
  const r = Math.hypot(x, y);
  if (r > 1) return false;
  return r <= motifRadius(shape, Math.atan2(y, x));
}

/** SVG path in a box centred on (cx, cy) with half-size h (y down). */
export function motifPath(shape: MotifShape, cx: number, cy: number, h: number, n = 40) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * Math.PI * 2;
    const r = motifRadius(shape, th) * h;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(th) * r).toFixed(1)} ${(cy - Math.sin(th) * r).toFixed(1)} `;
  }
  return d + 'Z';
}

/* ---------------------------------------------------------------- sizes & cost */
export function zoneSizeCm(d: Design, zone: Zone): { w: number; h: number } {
  const b = d.body, p = d.pattern;
  const hem = (b.hip + 40) * (1 + p.flare * 5);
  const skirtLen = p.skirtLength;
  switch (zone) {
    case 'skirt-allover': return { w: (b.waist + hem) / 2, h: skirtLen * 0.82 };
    case 'skirt-border': return { w: hem, h: 0 };
    case 'blouse-front': case 'blouse-back': return { w: b.bust / 2, h: p.blouseLength * 0.7 };
    case 'blouse-sleeve': return { w: b.bicep * 2.4, h: p.sleeveLength };
    case 'dupatta-allover': return { w: p.dupattaWidth, h: p.dupattaLength * 0.85 };
    case 'dupatta-border': return { w: p.dupattaLength * 2, h: 0 };
  }
}

export function motifCount(d: Design, m: MotifPlacement) {
  if (m.at) return 1;
  const z = zoneSizeCm(d, m.zone);
  if (z.w <= 0) return 0;
  const along = Math.floor(z.w / m.spacingCm);
  const rows = z.h > 0 ? Math.max(1, Math.floor(z.h / m.spacingCm)) : 1;
  return Math.max(0, along * rows);
}

/** Indicative handwork cost — the boutique quote is final. */
export function motifCostEstimate(d: Design, m: MotifPlacement) {
  const t = TECHNIQUES.find((x) => x.t === m.technique)!;
  return Math.round(motifCount(d, m) * t.ratePer3cm * Math.max(0.5, m.sizeCm / 3));
}

