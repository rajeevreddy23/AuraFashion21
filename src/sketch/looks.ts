/**
 * Studio presets and reference data for the 2D parts studio:
 * quick looks for traditional garments, fabric notes, print sizes, a wider colour book,
 * and the tailor's measurement sheet (size chart + fields per garment).
 */
import { TEMPLATES } from './garment';
import { Border, FabricTexture, GarmentSpec, PatternFill, TemplateId } from './types';

export interface QuickLook {
  id: string;
  name: string;
  colour: string;
  colour2: string;
  accent: string;
  pattern: PatternFill;
  fabric: FabricTexture;
  border?: Border;
}

/** Classic Indian looks, one tap sets colour, border, print and fabric on every part. */
export const QUICK_LOOKS: QuickLook[] = [
  { id: 'kanjivaram', name: 'Kanjivaram', colour: '#7A1F2B', colour2: '#C9A24D', accent: '#E3C26A', pattern: 'temple', fabric: 'silk', border: 'broad' },
  { id: 'banarasi', name: 'Banarasi', colour: '#9E1B32', colour2: '#C9A24D', accent: '#D8B65C', pattern: 'paisley', fabric: 'brocade', border: 'double' },
  { id: 'chanderi', name: 'Chanderi pastel', colour: '#E9D8C4', colour2: '#C9A24D', accent: '#B98E4A', pattern: 'butti', fabric: 'chanderi', border: 'thin' },
  { id: 'bandhani', name: 'Bandhani', colour: '#B3122E', colour2: '#F2B705', accent: '#FFF4D6', pattern: 'bandhani', fabric: 'georgette', border: 'thin' },
  { id: 'leheriya', name: 'Leheriya', colour: '#E0457B', colour2: '#F28C28', accent: '#FFE08A', pattern: 'leheriya', fabric: 'chiffon', border: 'thin' },
  { id: 'kalamkari', name: 'Kalamkari', colour: '#3B2A1E', colour2: '#B5562D', accent: '#E7C48A', pattern: 'kalamkari', fabric: 'cotton', border: 'broad' },
  { id: 'ikat', name: 'Pochampally ikat', colour: '#1F3A5F', colour2: '#B3122E', accent: '#F2EFEA', pattern: 'ikat', fabric: 'cotton', border: 'thin' },
  { id: 'velvet', name: 'Festive velvet', colour: '#4A0E2E', colour2: '#C9A24D', accent: '#D8B65C', pattern: 'solid', fabric: 'velvet', border: 'broad' },
  { id: 'organza', name: 'Pastel organza', colour: '#F3C6CF', colour2: '#EADBC8', accent: '#C9A24D', pattern: 'floral', fabric: 'organza', border: 'scallop' },
  { id: 'khadi', name: 'Khadi minimal', colour: '#EFE6D8', colour2: '#5B5F3A', accent: '#5B5F3A', pattern: 'pinstripe', fabric: 'khadi', border: 'thin' },
];

/** How each fabric falls and shines, in a tailor's words. */
export const FABRIC_INFO: Record<FabricTexture, { drape: string; sheen: string; weight: string; use: string }> = {
  silk: { drape: 'Fluid', sheen: 'High', weight: 'Medium', use: 'Sarees, blouses, festive wear' },
  cotton: { drape: 'Crisp', sheen: 'Matte', weight: 'Light', use: 'Kurtas, daily wear, summer' },
  velvet: { drape: 'Heavy', sheen: 'Soft glow', weight: 'Heavy', use: 'Winter weddings, blouses' },
  georgette: { drape: 'Flowing', sheen: 'Low', weight: 'Light', use: 'Sarees, anarkalis, dupattas' },
  chiffon: { drape: 'Very fluid', sheen: 'Low', weight: 'Very light', use: 'Sarees, dupattas, sleeves' },
  organza: { drape: 'Stiff, sheer', sheen: 'Crisp shine', weight: 'Very light', use: 'Dupattas, ruffles, layers' },
  satin: { drape: 'Fluid', sheen: 'Glossy', weight: 'Medium', use: 'Gowns, slip dresses, lining' },
  crepe: { drape: 'Soft', sheen: 'Matte', weight: 'Medium', use: 'Kurtas, co-ords, dresses' },
  chanderi: { drape: 'Light, crisp', sheen: 'Gentle', weight: 'Light', use: 'Sarees, kurtas, dupattas' },
  khadi: { drape: 'Structured', sheen: 'Matte', weight: 'Medium', use: 'Kurtas, jackets, shirts' },
  net: { drape: 'Airy', sheen: 'Low', weight: 'Very light', use: 'Lehenga layers, dupattas' },
  brocade: { drape: 'Stiff', sheen: 'Woven zari', weight: 'Heavy', use: 'Lehengas, blouses, jackets' },
  denim: { drape: 'Stiff', sheen: 'Matte', weight: 'Heavy', use: 'Jeans, jackets, Gen-Z wear' },
  linen: { drape: 'Relaxed', sheen: 'Matte', weight: 'Medium', use: 'Shirts, co-ords, summer' },
};

export const PRINT_SIZES: { label: string; k: number }[] = [
  { label: 'Small', k: 0.6 },
  { label: 'Medium', k: 1 },
  { label: 'Large', k: 1.6 },
];

/** Colour book: rows of Indian textile colours, with names a tailor or dyer understands. */
export const COLOUR_BOOK: { name: string; hex: string }[] = [
  { name: 'Rani pink', hex: '#C2185B' }, { name: 'Sindoor', hex: '#D7263D' }, { name: 'Maroon', hex: '#7A1F2B' }, { name: 'Wine', hex: '#4A0E2E' },
  { name: 'Haldi', hex: '#F2B705' }, { name: 'Marigold', hex: '#F28C28' }, { name: 'Zari gold', hex: '#C9A24D' }, { name: 'Antique gold', hex: '#8C6D2E' },
  { name: 'Peacock', hex: '#0F6E73' }, { name: 'Bottle green', hex: '#0B5D3F' }, { name: 'Parrot', hex: '#6DBE45' }, { name: 'Mehendi', hex: '#5B5F3A' },
  { name: 'Indigo', hex: '#1F3A5F' }, { name: 'Royal blue', hex: '#1F4E79' }, { name: 'Sky', hex: '#8EC5E8' }, { name: 'Lavender', hex: '#B9A7E0' },
  { name: 'Purple', hex: '#5B2A86' }, { name: 'Onion pink', hex: '#E8B4B8' }, { name: 'Blush', hex: '#F3C6CF' }, { name: 'Peach', hex: '#F6B89A' },
  { name: 'Ivory', hex: '#F2EFEA' }, { name: 'Cream', hex: '#E9D8C4' }, { name: 'Beige', hex: '#D9C7AE' }, { name: 'White', hex: '#FFFFFF' },
  { name: 'Silver grey', hex: '#A7A9AC' }, { name: 'Slate', hex: '#708090' }, { name: 'Charcoal', hex: '#2B2B2B' }, { name: 'Black', hex: '#1A1A1A' },
];
export const colourName = (hex?: string) => COLOUR_BOOK.find((c) => c.hex.toLowerCase() === hex?.toLowerCase())?.name;
export const isHex = (s: string) => /^#?[0-9a-f]{6}$/i.test(s.trim());
export const normHex = (s: string) => {
  const t = s.trim().replace(/^#/, '');
  return `#${t.toUpperCase()}`;
};

/** Standard Indian women's size chart (cm), used to prefill the measurement sheet. */
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
const CHART: Record<string, Record<string, number>> = {
  XS: { bust: 81, waist: 66, hips: 89, shoulder: 34, armhole: 38, upperArm: 26 },
  S: { bust: 86, waist: 71, hips: 94, shoulder: 35, armhole: 40, upperArm: 27 },
  M: { bust: 91, waist: 76, hips: 99, shoulder: 36.5, armhole: 42, upperArm: 29 },
  L: { bust: 97, waist: 81, hips: 104, shoulder: 38, armhole: 44, upperArm: 31 },
  XL: { bust: 102, waist: 86, hips: 109, shoulder: 39.5, armhole: 46, upperArm: 33 },
  XXL: { bust: 109, waist: 94, hips: 117, shoulder: 41, armhole: 48, upperArm: 35 },
};

export interface MeasureField { k: string; label: string; min: number; max: number; hint?: string }

const BODY: MeasureField[] = [
  { k: 'bust', label: 'Bust', min: 60, max: 160, hint: 'Fullest part of the chest' },
  { k: 'waist', label: 'Waist', min: 50, max: 150 },
  { k: 'hips', label: 'Hips', min: 60, max: 170 },
  { k: 'shoulder', label: 'Shoulder', min: 28, max: 55, hint: 'Shoulder point to shoulder point' },
];

/** Garment measurements the boutique needs for this garment, with sensible defaults in cm. */
export function measureFields(t: TemplateId, g?: GarmentSpec): MeasureField[] {
  const info = TEMPLATES[t];
  const f: MeasureField[] = [...BODY];
  if (info.top || info.street) {
    f.push({ k: 'armhole', label: 'Armhole', min: 30, max: 60 });
    if (!g || g.sleeve !== 'none') f.push({ k: 'sleeveLen', label: 'Sleeve length', min: 5, max: 70 }, { k: 'upperArm', label: 'Upper arm', min: 20, max: 50 });
    f.push({ k: 'topLen', label: info.saree || t === 'lehenga' || t === 'crop_top' ? 'Blouse length' : 'Top length', min: 25, max: 120 });
    if (info.saree || t === 'lehenga' || t === 'crop_top') f.push({ k: 'frontNeck', label: 'Front neck depth', min: 8, max: 30 }, { k: 'backNeck', label: 'Back neck depth', min: 5, max: 35 });
  }
  if (info.skirt || info.pants) f.push({ k: 'bottomLen', label: info.saree ? 'Petticoat length' : info.pants && !info.skirt ? 'Pant length' : 'Skirt length', min: 30, max: 130 });
  f.push({ k: 'height', label: 'Height', min: 120, max: 210 });
  return f;
}

export function defaultsFor(size: string, t: TemplateId, g?: GarmentSpec): Record<string, number> {
  const c = CHART[size] ?? CHART.M;
  const info = TEMPLATES[t];
  const shortTop = info.saree || t === 'lehenga' || t === 'crop_top';
  const base: Record<string, number> = {
    ...c,
    sleeveLen: g?.sleeve === 'full' || g?.sleeve === 'bell' ? 56 : g?.sleeve === 'three_quarter' ? 42 : g?.sleeve === 'elbow' ? 30 : 15,
    topLen: shortTop ? 36 : t === 'kurti' || t === 'anarkali' || t === 'salwar' ? 100 : 64,
    frontNeck: 18, backNeck: 22,
    bottomLen: info.saree ? 100 : info.pants && !info.skirt ? 100 : 102,
    height: 160,
  };
  const out: Record<string, number> = {};
  for (const fl of measureFields(t, g)) if (base[fl.k] != null) out[fl.k] = base[fl.k];
  return out;
}

/** Rough stitching estimate a boutique can start from (₹), by garment. */
export const STITCH_FROM: Partial<Record<TemplateId, number>> = {
  saree: 1500, lehenga: 6500, kurti: 1400, salwar: 1800, anarkali: 3200, gown: 3500, crop_top: 1200,
};
