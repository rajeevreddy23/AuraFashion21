/**
 * Parametric garment engine: turns a GarmentSpec (template + components) into SVG parts.
 * Every component (neckline, sleeve, collar, waistline, skirt, length, border, embroidery…) changes
 * real geometry, so the drawing stays a garment that a boutique can read — not a random doodle.
 */
import { printName } from './heroPrints';
import { ART_W, GarmentSpec, Length, PartKey, TemplateId } from './types';
import { buildStreet, describeStreet } from './street';

const CX = ART_W / 2;
const N = 132; // neck base y
const SH_Y = 150;
const SH = 88; // shoulder half-width
const ARM_Y = 222;
const BUST = 78;
const WH = 62; // waist half-width
const HIP_Y = 410;
const HIP = 92;
const WAIST_Y = { empire: 258, natural: 322, drop: 384, low: 350 } as const;
const HEM_Y: Record<Length, number> = { crop: 290, hip: 430, knee: 575, midi: 650, ankle: 735, floor: 778 };

export interface Part {
  id: string;
  d: string;
  fill: string;
  stroke?: string;
  width?: number;
  opacity?: number;
  /** fabric parts get pattern + texture overlays */
  fabric?: boolean;
  dash?: string;
  /** which designable piece this belongs to (for per-part colour / print / fabric) */
  part?: PartKey;
  /** light and shadow drawn over the fabric (no contact shadow, no colour override) */
  shade?: boolean;
}

interface TemplateInfo { label: string; top: boolean; skirt: boolean; pants: boolean; saree?: boolean; topToHem?: boolean; cropTop?: boolean; modern?: boolean; street?: boolean }
export const TEMPLATES: Record<TemplateId, TemplateInfo> = {
  saree: { label: 'Saree & Blouse', top: true, skirt: true, pants: false, saree: true },
  lehenga: { label: 'Lehenga', top: true, skirt: true, pants: false },
  kurti: { label: 'Kurti', top: true, skirt: true, pants: true },
  salwar: { label: 'Salwar Suit', top: true, skirt: true, pants: true },
  anarkali: { label: 'Anarkali', top: true, skirt: true, pants: true },
  gown: { label: 'Gown', top: true, skirt: true, pants: false },
  western: { label: 'Western Dress', top: true, skirt: true, pants: false },
  shirt: { label: 'Shirt / Top', top: true, skirt: false, pants: false, topToHem: true },
  trousers: { label: 'Trousers', top: false, skirt: false, pants: true },
  skirt: { label: 'Skirt', top: false, skirt: true, pants: false },
  crop_top: { label: 'Crop Top', top: true, skirt: false, pants: false, topToHem: true, modern: true },
  coord: { label: 'Co-ord Skirt Set', top: true, skirt: true, pants: false, cropTop: true, modern: true },
  coord_pants: { label: 'Co-ord Pant Set', top: true, skirt: false, pants: true, cropTop: true, modern: true },
  bodycon: { label: 'Bodycon Dress', top: true, skirt: true, pants: false, modern: true },
  jumpsuit: { label: 'Jumpsuit', top: true, skirt: false, pants: true, modern: true },
  custom: { label: 'Free sketch (blank)', top: false, skirt: false, pants: false },
  hoodie: { label: 'Hoodie', top: false, skirt: false, pants: false, modern: true, street: true },
  tee_oversized: { label: 'Oversized tee', top: false, skirt: false, pants: false, modern: true, street: true },
  cargo: { label: 'Baggy cargos', top: false, skirt: false, pants: false, modern: true, street: true },
  wide_jeans: { label: 'Wide-leg jeans', top: false, skirt: false, pants: false, modern: true, street: true },
  corset: { label: 'Corset top', top: false, skirt: false, pants: false, modern: true, street: true },
  jacket: { label: 'Cropped jacket', top: false, skirt: false, pants: false, modern: true, street: true },
  mini_skirt: { label: 'Mini skirt', top: false, skirt: false, pants: false, modern: true, street: true },
  slip_dress: { label: 'Slip dress', top: false, skirt: false, pants: false, modern: true, street: true },
};

const base: Omit<GarmentSpec, 'template'> = {
  neckline: 'round', sleeve: 'short', collar: 'none', waistline: 'natural', skirt: 'a_line', length: 'knee',
  pants: 'straight', border: 'thin', embroidery: 'none', pattern: 'solid', fabric: 'cotton',
  colour: '#0B5D3F', colour2: '#E6DCCB', accent: '#E6DCCB', dupatta: false,
};

export function templateSpec(t: TemplateId, view: 'front' | 'back' = 'front'): GarmentSpec {
  const s: Record<TemplateId, Partial<GarmentSpec>> = {
    saree: { neckline: 'round', sleeve: 'short', skirt: 'straight', length: 'floor', border: 'broad', pattern: 'butti', fabric: 'silk', colour: '#7A2E3A' },
    lehenga: { neckline: 'sweetheart', sleeve: 'elbow', skirt: 'flared', length: 'floor', border: 'broad', embroidery: 'butti', fabric: 'silk', dupatta: true },
    kurti: { neckline: 'round', sleeve: 'three_quarter', skirt: 'straight', length: 'knee', pattern: 'floral', colour: '#1F4E79', colour2: '#F2EFEA' },
    salwar: { neckline: 'v', sleeve: 'three_quarter', skirt: 'a_line', length: 'knee', pants: 'salwar', dupatta: true, colour: '#7A2E3A' },
    anarkali: { neckline: 'round', sleeve: 'full', waistline: 'empire', skirt: 'flared', length: 'ankle', pants: 'churidar', embroidery: 'yoke', fabric: 'georgette', colour: '#5B2A86' },
    gown: { neckline: 'sweetheart', sleeve: 'none', skirt: 'ball', length: 'floor', border: 'none', fabric: 'silk', colour: '#B8475A' },
    western: { neckline: 'square', sleeve: 'puff', skirt: 'a_line', length: 'knee', border: 'none', pattern: 'polka', colour: '#1A1A1A', accent: '#F2EFEA' },
    shirt: { neckline: 'closed', collar: 'shirt', sleeve: 'full', length: 'hip', border: 'none', colour: '#F2EFEA', accent: '#1F4E79' },
    trousers: { pants: 'straight', length: 'ankle', border: 'none', colour2: '#2B2B2B', fabric: 'linen' },
    skirt: { skirt: 'a_line', length: 'midi', pattern: 'checks', colour: '#795905', accent: '#F2EFEA' },
    crop_top: { neckline: 'square', sleeve: 'puff', length: 'crop', border: 'none', fabric: 'cotton', colour: '#E8B4B8', accent: '#FFFFFF' },
    coord: { neckline: 'square', sleeve: 'none', skirt: 'pleated', length: 'knee', waistline: 'natural', border: 'none', pattern: 'checks', fabric: 'linen', colour: '#C0466F', colour2: '#C0466F', accent: '#FFFFFF' },
    coord_pants: { neckline: 'v', sleeve: 'short', pants: 'palazzo', border: 'none', pattern: 'stripes', fabric: 'linen', colour: '#4B1D52', colour2: '#4B1D52', accent: '#EBCB9E' },
    bodycon: { neckline: 'halter', sleeve: 'none', skirt: 'straight', length: 'knee', border: 'none', fabric: 'velvet', colour: '#1A1A1A' },
    jumpsuit: { neckline: 'v', sleeve: 'cap', collar: 'none', pants: 'palazzo', border: 'none', fabric: 'georgette', colour: '#2E8B57', colour2: '#2E8B57' },
    custom: { border: 'none' },
    hoodie: { sleeve: 'full', border: 'none', fabric: 'cotton', fit: 'oversized', cut: 'pullover', colour: '#1E1E1E', colour2: '#1E1E1E', accent: '#F2EFEA' },
    tee_oversized: { sleeve: 'short', border: 'none', fabric: 'cotton', fit: 'oversized', cut: 'crew', colour: '#F2EFEA', colour2: '#F2EFEA', accent: '#1E1E1E' },
    cargo: { sleeve: 'none', border: 'none', fabric: 'cotton', cut: 'baggy', colour: '#5B5F3A', colour2: '#5B5F3A', accent: '#2B2B2B' },
    wide_jeans: { sleeve: 'none', border: 'none', fabric: 'denim', cut: 'wide_leg', colour: '#6E8FB5', colour2: '#6E8FB5', accent: '#B08D57' },
    corset: { sleeve: 'none', border: 'none', fabric: 'silk', cut: 'sweetheart', colour: '#1A1A1A', colour2: '#1A1A1A', accent: '#C9A24D' },
    jacket: { sleeve: 'full', border: 'none', fabric: 'denim', fit: 'boxy', cut: 'denim', colour: '#4F6F96', colour2: '#4F6F96', accent: '#B08D57' },
    mini_skirt: { sleeve: 'none', border: 'none', fabric: 'cotton', cut: 'pleated', colour: '#F2EFEA', colour2: '#1F4E79', accent: '#1F4E79' },
    slip_dress: { sleeve: 'none', border: 'none', fabric: 'silk', cut: 'v_neck', colour: '#8A9A5B', colour2: '#F2EFEA', accent: '#F2EFEA' },
  };
  const spec = { ...base, ...s[t], template: t } as GarmentSpec;
  if (view === 'back' && !TEMPLATES[t].street) spec.neckline = spec.neckline === 'sweetheart' || spec.neckline === 'v' ? 'deep_u' : spec.neckline === 'closed' ? 'closed' : 'round';
  return spec;
}

/* ------------------------------------------------------------------ helpers */
const f = (n: number) => Math.round(n * 10) / 10;
const mirror = (x: number) => 2 * CX - x;
const P = (x: number, y: number) => `${f(x)} ${f(y)}`;

function necklineD(s: GarmentSpec, nh: number, from: 'right'): string {
  // path from right neck point to left neck point
  const R = CX + nh, L = CX - nh;
  switch (s.neckline) {
    case 'v': return `L ${P(CX, N + 92)} L ${P(L, N)}`;
    case 'sweetheart': return `Q ${P(R, N + 72)} ${P(CX, N + 56)} Q ${P(L, N + 72)} ${P(L, N)}`;
    case 'boat': return `Q ${P(CX, N + 20)} ${P(L, N)}`;
    case 'square': return `L ${P(R, N + 62)} L ${P(L, N + 62)} L ${P(L, N)}`;
    case 'high': case 'closed': return `Q ${P(CX, N + 12)} ${P(L, N)}`;
    case 'halter': return `Q ${P(CX, N + 40)} ${P(L, N)}`;
    case 'deep_u': return `L ${P(R, N + 70)} Q ${P(CX, N + 140)} ${P(L, N + 70)} L ${P(L, N)}`;
    case 'keyhole': return `Q ${P(CX, N + 14)} ${P(L, N)}`;
    default: return `Q ${P(CX, N + 56)} ${P(L, N)}`; // round
  }
  void from;
}

function neckHalf(s: GarmentSpec) {
  return s.neckline === 'boat' ? 58 : s.neckline === 'high' || s.neckline === 'closed' || s.neckline === 'keyhole' ? 24 : s.neckline === 'halter' ? 16 : 32;
}

/** Bodice from neck to `bottom` (waist, or hem for shirts / saree blouse). */
function bodice(s: GarmentSpec, bottom: number): string {
  const nh = neckHalf(s);
  const halter = s.neckline === 'halter';
  const shX = halter ? CX - 46 : CX - SH, shY = halter ? ARM_Y - 20 : SH_Y + 8;
  const bh = bottom > HIP_Y - 30 ? HIP : bottom > WAIST_Y.natural ? (WH + HIP) / 2 : WH + 4;
  const left = `M ${P(CX - nh, halter ? N - 12 : N)} L ${P(shX, shY)} Q ${P(CX - BUST - 6, ARM_Y - 34)} ${P(CX - BUST, ARM_Y)} Q ${P(CX - WH - 6, (ARM_Y + bottom) / 2)} ${P(CX - bh, bottom)}`;
  const right = `L ${P(CX + bh, bottom)} Q ${P(CX + WH + 6, (ARM_Y + bottom) / 2)} ${P(CX + BUST, ARM_Y)} Q ${P(CX + BUST + 6, ARM_Y - 34)} ${P(mirror(shX), shY)} L ${P(CX + nh, halter ? N - 12 : N)}`;
  return `${left} ${right} ${necklineD(s, nh, 'right')} Z`;
}

export const SLEEVE_LEN = { none: 0, cap: 34, short: 78, elbow: 150, three_quarter: 215, full: 292, puff: 70, bell: 230, cold_shoulder: 200 } as const;

/** lowest point of the sleeve cuff on the artboard, or null when the garment has no sleeves */
export function sleeveBottom(s: GarmentSpec): number | null {
  const len = SLEEVE_LEN[s.sleeve];
  if (!len || s.neckline === 'halter') return null;
  const cuffHalf = s.sleeve === 'bell' ? 70 : s.sleeve === 'full' || s.sleeve === 'three_quarter' ? 24 : s.sleeve === 'elbow' ? 30 : 36;
  return SH_Y + 8 + 0.95 * len + 0.3 * cuffHalf;
}

function sleeve(s: GarmentSpec, side: -1 | 1): string | null {
  const len = SLEEVE_LEN[s.sleeve];
  if (!len || s.neckline === 'halter') return null;
  const sx = CX + side * SH, sy = SH_Y + 8, ax = CX + side * BUST, ay = ARM_Y;
  const dx = side * 0.3, dy = 0.95;
  const start = s.sleeve === 'cold_shoulder' ? 60 : 0;
  const s0x = sx + dx * start + side * 6, s0y = sy + dy * start;
  const cuffHalf = s.sleeve === 'bell' ? 70 : s.sleeve === 'full' || s.sleeve === 'three_quarter' ? 24 : s.sleeve === 'elbow' ? 30 : 36;
  const ex = sx + dx * len, ey = sy + dy * len;
  // cuff is perpendicular to the arm
  const px = dy * side, py = -dx * side;
  const o1x = ex + px * cuffHalf, o1y = ey + py * cuffHalf * 0.4;
  const i1x = ex - px * cuffHalf * 0.6, i1y = ey - py * cuffHalf;
  const bulge = s.sleeve === 'puff' ? 46 : 14;
  return `M ${P(s0x, s0y)} Q ${P(s0x + side * bulge, s0y + len * 0.3)} ${P(o1x, o1y)} L ${P(i1x, i1y)} L ${P(ax, ay)} ${start ? `L ${P(s0x - side * 10, s0y + 6)}` : `L ${P(sx, sy)}`} Z`;
}

function collar(s: GarmentSpec): Part[] {
  const nh = neckHalf(s);
  const c = s.colour2, st = '#00000055';
  switch (s.collar) {
    case 'mandarin': return [{ id: 'collar', d: `M ${P(CX - nh - 2, N + 2)} L ${P(CX - nh, N - 18)} Q ${P(CX, N - 26)} ${P(CX + nh, N - 18)} L ${P(CX + nh + 2, N + 2)} Q ${P(CX, N - 6)} ${P(CX - nh - 2, N + 2)} Z`, fill: c, stroke: st }];
    case 'peter_pan': return [-1, 1].map((sd) => ({ id: `collar${sd}`, d: `M ${P(CX, N + 10)} Q ${P(CX + sd * (nh + 40), N - 4)} ${P(CX + sd * (nh + 30), N + 34)} Q ${P(CX + sd * 18, N + 44)} ${P(CX, N + 10)} Z`, fill: '#ffffff', stroke: st }));
    case 'shirt': return [-1, 1].map((sd) => ({ id: `collar${sd}`, d: `M ${P(CX + sd * 2, N + 14)} L ${P(CX + sd * (nh + 26), N - 6)} L ${P(CX + sd * (nh + 6), N - 16)} L ${P(CX + sd * 2, N + 2)} Z`, fill: s.colour, stroke: st, fabric: true }));
    case 'shawl': return [{ id: 'collar', d: `M ${P(CX - nh - 18, N - 4)} Q ${P(CX - 30, N + 70)} ${P(CX, N + 110)} Q ${P(CX + 30, N + 70)} ${P(CX + nh + 18, N - 4)} L ${P(CX + nh, N)} Q ${P(CX + 12, N + 70)} ${P(CX, N + 86)} Q ${P(CX - 12, N + 70)} ${P(CX - nh, N)} Z`, fill: c, stroke: st }];
    default: return [];
  }
}

interface SkirtGeo { d: string; hemY: number; hemHalf: number; topY: number; topHalf: number }

function skirtGeo(s: GarmentSpec): SkirtGeo {
  const topY = TEMPLATES[s.template].top ? WAIST_Y[s.waistline] : WAIST_Y.natural;
  const topHalf = s.waistline === 'drop' || s.waistline === 'low' ? WH + 14 : WH;
  const hemY = Math.max(HEM_Y[s.length], topY + 90);
  const drop = hemY - topY;
  const spread = { a_line: 0.42, flared: 0.62, straight: 0, mermaid: 0.4, ball: 0.72, pleated: 0.45, tiered: 0.55 }[s.skirt];
  const hemHalf = Math.min(285, s.skirt === 'straight' ? HIP + 4 : topHalf + drop * spread + 30);
  const L = CX - topHalf, R = CX + topHalf, hl = CX - hemHalf, hr = CX + hemHalf;
  let leftSide: string, rightSide: string;
  if (s.skirt === 'straight') {
    leftSide = `Q ${P(CX - HIP - 6, Math.min(HIP_Y, topY + drop * 0.5))} ${P(hl, hemY)}`;
    rightSide = `Q ${P(CX + HIP + 6, Math.min(HIP_Y, topY + drop * 0.5))} ${P(R, topY)}`;
  } else if (s.skirt === 'mermaid') {
    const ky = topY + drop * 0.62;
    leftSide = `C ${P(CX - HIP - 10, topY + drop * 0.25)} ${P(CX - 70, ky - 40)} ${P(CX - 72, ky)} Q ${P(CX - 90, hemY - 40)} ${P(hl, hemY)}`;
    rightSide = `Q ${P(CX + 90, hemY - 40)} ${P(CX + 72, ky)} C ${P(CX + 70, ky - 40)} ${P(CX + HIP + 10, topY + drop * 0.25)} ${P(R, topY)}`;
  } else if (s.skirt === 'ball') {
    leftSide = `C ${P(L - 60, topY + 20)} ${P(hl - 10, topY + drop * 0.45)} ${P(hl, hemY)}`;
    rightSide = `C ${P(hr + 10, topY + drop * 0.45)} ${P(R + 60, topY + 20)} ${P(R, topY)}`;
  } else {
    leftSide = `Q ${P(L - 14, topY + drop * 0.3)} ${P(hl, hemY)}`;
    rightSide = `Q ${P(R + 14, topY + drop * 0.3)} ${P(R, topY)}`;
  }
  const curve = s.skirt === 'straight' ? 10 : 24;
  const hem = s.skirt === 'tiered' || s.border === 'scallop'
    ? scallopHem(hl, hr, hemY, curve)
    : `Q ${P(CX, hemY + curve)} ${P(hr, hemY)}`;
  return { d: `M ${P(L, topY)} ${leftSide} ${hem} ${rightSide} Z`, hemY, hemHalf, topY, topHalf };
}

function scallopHem(hl: number, hr: number, y: number, curve: number) {
  const n = 9, w = (hr - hl) / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const x0 = hl + w * i, x1 = x0 + w, mid = (x0 + x1) / 2;
    const yy = y + curve * Math.sin((Math.PI * (i + 0.5)) / n);
    d += `Q ${P(mid, yy + 14)} ${P(x1, y + curve * Math.sin((Math.PI * (i + 1)) / n))} `;
  }
  return d;
}

/** curve along the hem at height offset `up` (0 = hem) */
function hemCurve(g: SkirtGeo, up: number, inset = 0, curve = 24) {
  const t = up / Math.max(1, g.hemY - g.topY);
  const half = g.hemHalf - (g.hemHalf - g.topHalf) * t - inset;
  const y = g.hemY - up;
  return { l: CX - half, r: CX + half, y, d: `M ${P(CX - half, y)} Q ${P(CX, y + curve * (1 - t))} ${P(CX + half, y)}` };
}

function band(g: SkirtGeo, from: number, to: number, curve: number): string {
  const a = hemCurve(g, from, 0, curve), b = hemCurve(g, to, 0, curve);
  return `M ${P(a.l, a.y)} Q ${P(CX, a.y + curve)} ${P(a.r, a.y)} L ${P(b.r, b.y)} Q ${P(CX, b.y + curve)} ${P(b.l, b.y)} Z`;
}

function pants(s: GarmentSpec, topY: number): Part[] {
  const hemY = s.template === 'trousers' ? HEM_Y[s.length === 'crop' || s.length === 'hip' ? 'ankle' : s.length] : HEM_Y.ankle;
  const style = s.pants;
  const out = style === 'palazzo' ? 80 : style === 'salwar' ? 64 : style === 'churidar' ? 26 : 42;
  const inner = style === 'churidar' ? 18 : style === 'palazzo' ? 12 : 22;
  const color = s.template === 'trousers' || s.template === 'jumpsuit' ? s.colour : s.colour2;
  return [-1, 1].map((sd) => {
    const ox = CX + sd * (HIP - 4), ix = CX + sd * 4;
    const ankleOut = CX + sd * (inner + out), ankleIn = CX + sd * inner;
    const bulge = style === 'salwar' ? `Q ${P(CX + sd * (HIP + 40), (topY + hemY) / 2)} ${P(ankleOut, hemY - 20)} L ${P(ankleOut - sd * 10, hemY)}` : `L ${P(ankleOut, hemY)}`;
    return {
      id: `leg${sd}`,
      d: `M ${P(ix, topY)} L ${P(ox, topY)} ${bulge} L ${P(ankleIn, hemY)} L ${P(CX + sd * 6, HIP_Y + 30)} Z`,
      fill: color, stroke: '#00000055', fabric: s.template === 'trousers' || s.template === 'jumpsuit' || s.template === 'coord_pants', part: 'bottom' as PartKey,
    };
  });
}

function sareeParts(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  const waist = WAIST_Y.natural;
  if (view === 'front') {
    return [
      { id: 'pallu', part: 'dupatta' as PartKey, d: `M ${P(CX - SH + 8, SH_Y + 4)} L ${P(CX - SH + 60, SH_Y - 2)} L ${P(CX + HIP + 20, waist + 70)} L ${P(CX + HIP - 30, waist + 120)} Z`, fill: s.colour, stroke: '#00000055', fabric: true, opacity: 0.95 },
      { id: 'pleats', part: 'bottom' as PartKey, d: [0, 1, 2, 3, 4].map((i) => `M ${P(CX - 30 + i * 12, waist + 10)} L ${P(CX - 40 + i * 16, HEM_Y.floor - 4)}`).join(' '), fill: 'none', stroke: '#00000033', width: 1.5 },
    ];
  }
  return [{ id: 'pallu', part: 'dupatta' as PartKey, d: `M ${P(CX - SH + 8, SH_Y + 4)} L ${P(CX - SH + 70, SH_Y)} L ${P(CX - 10, HEM_Y.knee)} L ${P(CX - 90, HEM_Y.knee + 20)} Z`, fill: s.colour, stroke: '#00000055', fabric: true, opacity: 0.95 }];
}

function dupatta(s: GarmentSpec, view: 'front' | 'back'): Part {
  const d = view === 'front'
    ? `M ${P(CX - SH, SH_Y + 2)} Q ${P(CX, WAIST_Y.natural + 40)} ${P(CX + SH, SH_Y + 2)} L ${P(CX + SH + 10, SH_Y + 40)} L ${P(CX + SH + 30, HEM_Y.knee)} L ${P(CX + SH - 20, HEM_Y.knee + 10)} L ${P(CX + SH - 16, SH_Y + 60)} Q ${P(CX, WAIST_Y.natural + 70)} ${P(CX - SH + 16, SH_Y + 60)} Z`
    : `M ${P(CX - SH, SH_Y + 2)} L ${P(CX + SH, SH_Y + 2)} Q ${P(CX + SH + 40, HEM_Y.knee)} ${P(CX + SH - 20, HEM_Y.midi)} L ${P(CX - SH + 20, HEM_Y.midi)} Q ${P(CX - SH - 40, HEM_Y.knee)} ${P(CX - SH, SH_Y + 2)} Z`;
  return { id: 'dupatta', d, fill: s.colour2, stroke: '#00000044', opacity: 0.55, part: 'dupatta' };
}

function motifRow(xl: number, xr: number, y: number, n: number, r: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = xl + ((xr - xl) * (i + 0.5)) / n;
    d += `M ${P(x - r, y)} a ${r} ${r} 0 1 0 ${f(2 * r)} 0 a ${r} ${r} 0 1 0 ${f(-2 * r)} 0 `;
  }
  return d;
}

/* ------------------------------------------------------------------ public */
export function buildGarment(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  const t = TEMPLATES[s.template] ?? TEMPLATES.custom;
  if (t.street) return buildStreet(s, view);
  const parts: Part[] = [];
  const st = '#00000066';
  let g: SkirtGeo | null = null;

  if (t.pants) {
    const topY = t.top ? WAIST_Y.natural : WAIST_Y.natural;
    parts.push(...pants(s, topY));
  }
  if (t.skirt) {
    g = skirtGeo(s);
    parts.push({ id: 'skirt', d: g.d, fill: t.cropTop ? s.colour2 : s.colour, stroke: st, fabric: true, part: 'bottom' });
    // drape: soft shadow and light wedges that open from the waist to the hem, so the drawing reads as cloth
    const n = s.skirt === 'pleated' ? 12 : s.skirt === 'straight' ? 4 : s.skirt === 'ball' || s.skirt === 'flared' ? 9 : 7;
    const span = g.hemY - g.topY;
    let dark = '', lite = '', crease = '';
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      const wob = Math.sin(i * 2.3) * 0.18;
      const x0 = CX - g.topHalf + 2 * g.topHalf * k;
      const x1 = CX - g.hemHalf + 2 * g.hemHalf * Math.min(0.98, Math.max(0.02, k + wob / n));
      const hy = g.hemY + (s.skirt === 'straight' ? 10 : 24) * Math.sin(Math.PI * k) - 4;
      const w = (2 * g.hemHalf / n) * (s.skirt === 'pleated' ? 0.32 : 0.42);
      const startY = g.topY + span * (s.skirt === 'pleated' ? 0.02 : 0.08 + 0.1 * Math.abs(wob));
      const mx = (x0 + x1) / 2 + (k - 0.5) * 18, my = g.topY + span * 0.55;
      // shadow on the side of the fold away from the key light (upper left)
      dark += `M ${P(x0, startY)} Q ${P(mx, my)} ${P(x1 - w * 0.1, hy)} Q ${P(x1 + w * 0.45, hy + 7)} ${P(x1 + w, hy - 2)} Q ${P(mx + w * 0.55, my)} ${P(x0 + 1.5, startY)} Z `;
      // highlight on the crest just left of it
      lite += `M ${P(x0 - 1, startY + span * 0.04)} Q ${P(mx - w * 0.35, my)} ${P(x1 - w * 0.75, hy - 3)} Q ${P(x1 - w * 0.45, hy + 1)} ${P(x1 - w * 0.2, hy - 4)} Q ${P(mx - w * 0.05, my)} ${P(x0, startY + span * 0.04)} Z `;
      crease += `M ${P(x0 + 0.5, startY)} Q ${P(mx + w * 0.2, my)} ${P(x1 + w * 0.15, hy - 1)} `;
    }
    // waist gathers: short soft folds just under the waist seam
    let gather = '';
    if (s.skirt !== 'straight' && s.skirt !== 'mermaid') {
      for (let i = 0; i < 14; i++) {
        const k = (i + 0.5) / 14, x = CX - g.topHalf + 2 * g.topHalf * k;
        gather += `M ${P(x, g.topY + 2)} Q ${P(x + 1.5, g.topY + 12)} ${P(x + (k - 0.5) * 6, g.topY + 22 + (i % 3) * 5)} `;
      }
    }
    // hem: the fabric turns under, so a darker band sits along the bottom edge
    const hemShade = band(g, 0, 6, s.skirt === 'straight' ? 10 : 24);
    parts.push({ id: 'drape-dark', part: 'bottom', shade: true, d: dark, fill: '#1A0F08', opacity: s.skirt === 'pleated' ? 0.2 : 0.16 });
    parts.push({ id: 'drape-lite', part: 'bottom', shade: true, d: lite, fill: '#FFFFFF', opacity: 0.13 });
    parts.push({ id: 'folds', part: 'bottom', shade: true, d: crease, fill: 'none', stroke: '#00000030', width: 0.9 });
    if (gather) parts.push({ id: 'gathers', part: 'bottom', shade: true, d: gather, fill: 'none', stroke: '#00000026', width: 0.9 });
    parts.push({ id: 'hem-shade', part: 'bottom', shade: true, d: hemShade, fill: '#000000', opacity: 0.18 });
    if (s.skirt === 'tiered') {
      parts.push({ id: 'tiers', d: [0.33, 0.66].map((k) => hemCurve(g!, (g!.hemY - g!.topY) * k).d).join(' '), fill: 'none', stroke: '#00000055', width: 1.6 });
    }
  }
  if (t.saree) parts.push(...sareeParts(s, view).filter((p) => p.id !== 'pallu' || view === 'back'));
  if (t.top) {
    const bottom = t.saree || t.cropTop ? HEM_Y.crop : t.topToHem ? HEM_Y[s.length === 'crop' ? 'crop' : 'hip'] : WAIST_Y[s.waistline];
    for (const sd of [-1, 1] as const) {
      const d = sleeve(s, sd);
      if (d) parts.push({ id: `sleeve${sd}`, d, fill: t.saree ? s.colour2 : s.colour, stroke: st, fabric: !t.saree, part: 'sleeves' });
    }
    parts.push({ id: 'bodice', d: bodice(s, bottom), fill: t.saree ? s.colour2 : s.colour, stroke: st, fabric: !t.saree, part: 'top' });
    if (s.neckline === 'keyhole') parts.push({ id: 'keyhole', d: `M ${P(CX - 10, N + 30)} a 10 16 0 1 0 20 0 a 10 16 0 1 0 -20 0`, fill: '#FBF9F6', stroke: st });
    if (s.template === 'shirt' && s.collar !== 'none' && view === 'front') parts.push({ id: 'placket', d: `M ${P(CX, N + 12)} L ${P(CX, HEM_Y.hip)} ${motifRow(CX, CX, 0, 0, 0)}` + [0, 1, 2, 3, 4].map((i) => ` M ${P(CX - 4, N + 40 + i * 55)} a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0`).join(''), fill: 'none', stroke: '#00000066', width: 1.4 });
    parts.push(...collar(s).map((c) => ({ ...c, part: 'collar' as PartKey })));
    if (!t.topToHem && !t.saree && !t.cropTop && t.skirt) {
      const wy = WAIST_Y[s.waistline];
      parts.push({ id: 'waistline', d: `M ${P(CX - WH - 2, wy)} Q ${P(CX, wy + 8)} ${P(CX + WH + 2, wy)}`, fill: 'none', stroke: s.colour2, width: 5 });
    }
  }
  if (t.saree) parts.push(...sareeParts(s, view).filter((p) => p.id === 'pallu' && view === 'front'));

  // borders on the hem (and pallu edge for sarees)
  if (g && s.border !== 'none') {
    const bw = { thin: 10, broad: 34, double: 8, scallop: 14, none: 0 }[s.border];
    parts.push({ id: 'border', part: 'border', d: band(g, 0, bw, s.skirt === 'straight' ? 10 : 24), fill: s.colour2, stroke: '#00000033' });
    if (s.border === 'double') parts.push({ id: 'border2', part: 'border', d: band(g, 16, 24, s.skirt === 'straight' ? 10 : 24), fill: s.colour2, stroke: '#00000033' });
  }
  // embroidery
  if (s.embroidery !== 'none') {
    let d = '';
    if (s.embroidery === 'yoke' && t.top) {
      for (let i = 0; i < 14; i++) {
        const a = Math.PI * (0.1 + (0.8 * i) / 13);
        const x = CX - Math.cos(a) * 62, y = N + 18 + Math.sin(a) * 62;
        d += `M ${P(x - 4, y)} a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0 `;
      }
    }
    if ((s.embroidery === 'hem_band' || s.embroidery === 'all_over') && g) {
      const row = hemCurve(g, s.border === 'broad' ? 50 : 26);
      d += motifRow(row.l + 12, row.r - 12, row.y, 16, 5);
    }
    if (d) parts.push({ id: 'embroidery', d, fill: s.accent, stroke: '#00000033', width: 0.8 });
  }
  if (s.dupatta && view === 'front' && t.top) parts.push(dupatta(s, view));
  if (s.dupatta && view === 'back' && t.top) parts.unshift(dupatta(s, view));
  return parts;
}

/** Light fashion croquis (figure guide) drawn behind the garment. */
export const CROQUIS = [
  `M ${P(CX - 22, 70)} a 22 28 0 1 0 44 0 a 22 28 0 1 0 -44 0`,
  `M ${P(CX - 10, 98)} L ${P(CX - 10, N)} M ${P(CX + 10, 98)} L ${P(CX + 10, N)}`,
  `M ${P(CX - SH, SH_Y + 6)} Q ${P(CX - BUST - 4, ARM_Y)} ${P(CX - WH, WAIST_Y.natural)} Q ${P(CX - HIP - 4, HIP_Y - 40)} ${P(CX - HIP + 8, HIP_Y + 20)} L ${P(CX - 40, 770)}`,
  `M ${P(CX + SH, SH_Y + 6)} Q ${P(CX + BUST + 4, ARM_Y)} ${P(CX + WH, WAIST_Y.natural)} Q ${P(CX + HIP + 4, HIP_Y - 40)} ${P(CX + HIP - 8, HIP_Y + 20)} L ${P(CX + 40, 770)}`,
  `M ${P(CX - SH, SH_Y + 6)} L ${P(CX - SH - 40, 440)} M ${P(CX + SH, SH_Y + 6)} L ${P(CX + SH + 40, 440)}`,
  `M ${P(CX - 30, N)} L ${P(CX + 30, N)}`,
];

export const OPTIONS = {
  neckline: ['round', 'v', 'sweetheart', 'boat', 'square', 'high', 'halter', 'deep_u', 'keyhole', 'closed'],
  sleeve: ['none', 'cap', 'short', 'elbow', 'three_quarter', 'full', 'puff', 'bell', 'cold_shoulder'],
  collar: ['none', 'mandarin', 'peter_pan', 'shirt', 'shawl'],
  waistline: ['empire', 'natural', 'drop', 'low'],
  skirt: ['a_line', 'flared', 'straight', 'mermaid', 'ball', 'pleated', 'tiered'],
  length: ['crop', 'hip', 'knee', 'midi', 'ankle', 'floor'],
  pants: ['straight', 'palazzo', 'churidar', 'salwar'],
  border: ['none', 'thin', 'broad', 'double', 'scallop'],
  embroidery: ['none', 'butti', 'yoke', 'all_over', 'hem_band'],
  pattern: ['solid', 'stripes', 'pinstripe', 'checks', 'houndstooth', 'polka', 'butti', 'paisley', 'floral', 'kalamkari', 'ikat', 'leheriya', 'bandhani', 'chevron', 'temple', 'geometric'],
  fabric: ['silk', 'cotton', 'velvet', 'georgette', 'chiffon', 'organza', 'satin', 'crepe', 'chanderi', 'khadi', 'net', 'brocade', 'denim', 'linen'],
} as const;

export const pretty = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const PALETTE = ['#0B5D3F', '#7A2E3A', '#B8475A', '#C9A24D', '#795905', '#1F4E79', '#5B2A86', '#1A1A1A', '#F2EFEA', '#FFFFFF', '#E8B4B8', '#2E8B57', '#D2691E', '#8B0000', '#4B0082', '#708090'];

/** Short text description used to build the generation prompt (keeps the AI aligned to the drawing). */
export function describe(s: GarmentSpec): string {
  const t = TEMPLATES[s.template];
  if (t.street) return [describeStreet(s), s.pattern !== 'solid' ? `${printName(s.pattern).toLowerCase()} pattern` : ''].filter(Boolean).join(', ');
  const bits = [t.label.toLowerCase()];
  if (t.top) bits.push(`${pretty(s.neckline).toLowerCase()} neckline`, s.sleeve === 'none' ? 'sleeveless' : `${pretty(s.sleeve).toLowerCase()} sleeves`);
  if (s.collar !== 'none') bits.push(`${pretty(s.collar).toLowerCase()} collar`);
  if (t.skirt) bits.push(`${pretty(s.skirt).toLowerCase()} skirt`, `${s.length} length`);
  if (s.border !== 'none') bits.push(`${s.border} border`);
  if (s.embroidery !== 'none') bits.push(`${pretty(s.embroidery).toLowerCase()} embroidery`);
  if (s.pattern !== 'solid') bits.push(`${printName(s.pattern).toLowerCase()} pattern`);
  return bits.join(', ');
}
