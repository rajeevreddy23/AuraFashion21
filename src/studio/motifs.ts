/**
 * Small designs (motifs / buttis) placed on a garment.
 * Each shape is a polar function R(θ) in a unit box, so the SAME definition draws the
 * 2D SVG preview, the picker icon and the 3D fabric texture — they can never disagree.
 */
import * as THREE from 'three';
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

/* ---------------------------------------------------------------- 3D textures */
type Part = 'skirt' | 'blouse' | 'sleeve' | 'dupatta';
const cache = new Map<string, THREE.DataTexture>();

/**
 * Build the fabric texture (base colour, kali shading, zari border, embellishment, motifs)
 * for one garment part. u = around / across, v = top → bottom. Works on web and native (no canvas).
 */
export function partTexture(d: Design, part: Part): THREE.DataTexture {
  const fab = part === 'skirt' ? d.fabrics.skirt : part === 'dupatta' ? d.fabrics.dupatta : d.fabrics.blouse;
  const motifs = (d.motifs ?? []).filter((m) => ZONES.find((z) => z.zone === m.zone)!.part === part);
  // print placement (Colorways → Print placement): scale, rotate and move all-over repeats on this part
  const pp = d.printPlace?.[part === 'sleeve' ? 'blouse' : part];
  const key = JSON.stringify([part, fab.color, fab.zari, fab.embellishDensity, d.pattern.kaliCount, d.pattern.flare, d.pattern.skirtLength, d.body.hip, d.body.bust, motifs, pp]);
  const hit = cache.get(key);
  if (hit) return hit;

  const W = part === 'skirt' ? 1024 : 512, H = part === 'dupatta' ? 512 : 256;
  const hem = (d.body.hip + 40) * (1 + d.pattern.flare * 5);
  const spanU = part === 'skirt' ? hem : part === 'dupatta' ? d.pattern.dupattaWidth : part === 'sleeve' ? d.body.bicep * 1.2 : d.body.bust * 1.08;
  const spanV = part === 'skirt' ? d.pattern.skirtLength : part === 'dupatta' ? d.pattern.dupattaLength * 0.55 : part === 'sleeve' ? Math.max(8, d.pattern.sleeveLength) : d.pattern.blouseLength;
  const data = new Uint8Array(W * H * 4);
  const base = new THREE.Color(fab.color), zari = new THREE.Color(fab.zari), c = new THREE.Color();
  const rgb = { r: 0, g: 0, b: 0 };
  const mc = motifs.map((m) => new THREE.Color(m.color));
  const tl = motifs.map((m) => (m.tile ? decodeTile(m.tile) : null)); // decoded pictures for image motifs
  const tw = motifs.map((m) => (m.tile ? tileDims(m.tile, m.sizeCm).w / 2 : m.sizeCm / 2)); // half-width in cm (a picture is as wide as its proportions say)
  const dens = fab.embellishDensity / 100;

  const flipV = part === 'blouse' || part === 'sleeve'; // lathe / cylinder UVs run bottom → top
  const ps = Math.max(0.2, Math.min(5, pp?.scale ?? 1));
  const pr = ((pp?.rotate ?? 0) * Math.PI) / 180, pcos = Math.cos(pr), psin = Math.sin(pr);
  for (let y = 0; y < H; y++) {
    const v = flipV ? 1 - y / (H - 1) : y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      c.copy(base);
      if (part === 'skirt') {
        if (Math.floor(u * d.pattern.kaliCount) % 2) c.multiplyScalar(0.9);
        if (v > 0.9) c.lerp(zari, 0.85);
        else if (dens > 0 && v > 0.86 && v < 0.88) c.lerp(zari, 0.7);
        else if (dens > 0.3 && v > 0.12 && v < 0.8) {
          const gx = Math.floor(x / 8), gy = Math.floor(y / 8);
          const every = Math.max(2, Math.round(9 - dens * 7));
          if ((gx * 7 + gy * 3) % every === 0 && ((x % 8) - 4) ** 2 + ((y % 8) - 4) ** 2 < 5) c.lerp(zari, 0.75);
        }
      } else if (part === 'dupatta') {
        const edge = Math.min(u, 1 - u) * spanU;
        if (edge < 4 || v > 0.95) c.lerp(zari, 0.8);
      } else if (part === 'blouse' && v < 0.06) c.lerp(zari, 0.6);

      // motifs
      for (let k = 0; k < motifs.length; k++) {
        const m = motifs[k];
        const ucm = u * spanU, vcm = v * spanV;
        let cx: number, cy: number;
        if (m.at) {
          cx = m.at.u * spanU;
          cy = m.at.v * spanV;
          // the skirt wraps around: measure the shortest way round
          if (part === 'skirt' && Math.abs(ucm - cx) > spanU / 2) cx += ucm > cx ? spanU : -spanU;
        } else if (m.zone.endsWith('border')) {
          cy = part === 'skirt' ? spanV * 0.83 : spanV * 0.9;
          if (part === 'dupatta' && m.zone === 'dupatta-border') {
            cy = spanV * 0.88;
          }
          cx = (Math.floor(ucm / m.spacingCm) + 0.5) * m.spacingCm;
        } else {
          if (m.zone === 'skirt-allover' && (vcm < spanV * 0.06 || vcm > spanV * 0.8)) continue;
          if (m.zone === 'blouse-back' && (u < 0.32 || u > 0.68)) continue;
          if (m.zone === 'blouse-front' && u > 0.25 && u < 0.75) continue;
          // repeat grid in print space: rotated about the part centre, moved, scaled
          const ru = ucm - spanU / 2 - (pp?.dx ?? 0), rv = vcm - spanV / 2 - (pp?.dy ?? 0);
          const pu = (ru * pcos + rv * psin) / ps + spanU / 2, pv = (-ru * psin + rv * pcos) / ps + spanV / 2;
          const row = Math.floor(pv / m.spacingCm);
          const off = row % 2 ? m.spacingCm / 2 : 0;
          const gy = (row + 0.5) * m.spacingCm;
          const gx = (Math.floor((pu - off) / m.spacingCm) + 0.5) * m.spacingCm + off;
          const ddx = (pu - gx) / tw[k], ddy = -(pv - gy) / (m.sizeCm / 2);
          if (Math.abs(ddx) > 1 || Math.abs(ddy) > 1) continue;
          if (m.tile) {
            const px = tl[k] ? sampleTile(tl[k]!, ddx, ddy) : null;
            if (!px) continue;
            c.setRGB(px[0] / 255, px[1] / 255, px[2] / 255, THREE.SRGBColorSpace);
          } else if (motifInside(m.shape, ddx, ddy)) c.copy(mc[k]);
          else continue;
          const t = TECHNIQUES.find((x) => x.t === m.technique)!;
          if (t.metallic) c.multiplyScalar(0.85 + 0.3 * ((ddx + ddy + 2) / 4));
          break;
        }
        const h = m.sizeCm / 2;
        const dx = (ucm - cx) / tw[k], dy = -(vcm - cy) / h;
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
          if (m.tile) {
            const px = tl[k] ? sampleTile(tl[k]!, dx, dy) : null;
            if (!px) continue; // outside the picture: fabric shows through
            c.setRGB(px[0] / 255, px[1] / 255, px[2] / 255, THREE.SRGBColorSpace);
          } else if (motifInside(m.shape, dx, dy)) {
            c.copy(mc[k]);
          } else continue;
          const t = TECHNIQUES.find((x) => x.t === m.technique)!;
          if (t.metallic) c.multiplyScalar(0.85 + 0.3 * ((dx + dy + 2) / 4));
          break;
        }
      }
      const i = (y * W + x) * 4;
      c.getRGB(rgb, THREE.SRGBColorSpace);
      data[i] = Math.round(Math.min(1, rgb.r) * 255);
      data[i + 1] = Math.round(Math.min(1, rgb.g) * 255);
      data[i + 2] = Math.round(Math.min(1, rgb.b) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  if (cache.size > 24) cache.clear();
  cache.set(key, tex);
  return tex;
}
