/**
 * 2D parts studio: which garments a user can design, and the parts each one is drawn in.
 * Every garment comes from the parametric engine (garment.ts), so each part has a real outline to draw inside,
 * and the parts combine into the full outfit by construction.
 */
import { buildGarment, TEMPLATES } from './garment';
import { pathBox, unionBox, Box } from './pathBox';
import { isStreet, streetPartName } from './street';
import { GarmentSpec, PartKey, TemplateId } from './types';

export type Category = 'traditional' | 'genz';

export interface GarmentChoice {
  id: string;
  name: string;
  template: TemplateId;
  cat: Category;
  patch?: Partial<GarmentSpec>;
  /** kept so older designs still open, but not offered for new ones */
  hidden?: boolean;
}

export const GARMENTS: GarmentChoice[] = [
  { id: 'saree', name: 'Saree & blouse', template: 'saree', cat: 'traditional' },
  { id: 'lehenga', name: 'Lehenga choli', template: 'lehenga', cat: 'traditional' },
  { id: 'half_saree', name: 'Half saree', template: 'lehenga', cat: 'traditional', patch: { skirt: 'a_line', sleeve: 'elbow', neckline: 'round', colour: '#0B5D3F', colour2: '#C9A24D', dupatta: true, embroidery: 'none' } },
  { id: 'blouse', name: 'Saree blouse', template: 'crop_top', cat: 'traditional', patch: { neckline: 'deep_u', sleeve: 'elbow', fabric: 'silk', pattern: 'solid', colour: '#7A2E3A', accent: '#C9A24D' } },
  { id: 'kurti', name: 'Kurti', template: 'kurti', cat: 'traditional' },
  { id: 'salwar', name: 'Salwar suit', template: 'salwar', cat: 'traditional' },
  { id: 'anarkali', name: 'Anarkali', template: 'anarkali', cat: 'traditional' },
  { id: 'gown', name: 'Traditional gown', template: 'gown', cat: 'traditional' },
  { id: 'hoodie', name: 'Hoodie', template: 'hoodie', cat: 'genz' },
  { id: 'oversized_tee', name: 'Oversized tee', template: 'tee_oversized', cat: 'genz' },
  { id: 'baby_tee', name: 'Baby tee', template: 'tee_oversized', cat: 'genz', patch: { cut: 'baby_tee', colour: '#F4A7C4', colour2: '#F4A7C4', accent: '#FFFFFF' } },
  { id: 'cargo_baggy', name: 'Baggy cargos', template: 'cargo', cat: 'genz' },
  { id: 'parachute', name: 'Parachute pants', template: 'cargo', cat: 'genz', patch: { cut: 'parachute', colour: '#2B2B2B', colour2: '#2B2B2B', accent: '#9A9A96' } },
  { id: 'wide_jeans', name: 'Wide-leg jeans', template: 'wide_jeans', cat: 'genz' },
  { id: 'corset', name: 'Corset top', template: 'corset', cat: 'genz' },
  { id: 'cropped_jacket', name: 'Cropped jacket', template: 'jacket', cat: 'genz' },
  { id: 'bomber', name: 'Bomber jacket', template: 'jacket', cat: 'genz', patch: { cut: 'bomber', fit: 'oversized', fabric: 'cotton', colour: '#3F4A2F', colour2: '#1E1E1E', accent: '#F26B1D' } },
  { id: 'mini_skirt', name: 'Mini skirt', template: 'mini_skirt', cat: 'genz' },
  { id: 'slip_dress', name: 'Slip dress', template: 'slip_dress', cat: 'genz' },
  { id: 'crop_top', name: 'Crop top', template: 'crop_top', cat: 'genz' },
  { id: 'coord', name: 'Co-ord skirt set', template: 'coord', cat: 'genz' },
  { id: 'coord_pants', name: 'Co-ord pant set', template: 'coord_pants', cat: 'genz' },
  { id: 'bodycon', name: 'Bodycon dress', template: 'bodycon', cat: 'genz' },
  { id: 'jumpsuit', name: 'Jumpsuit', template: 'jumpsuit', cat: 'genz' },
  { id: 'shirt', name: 'Shirt', template: 'shirt', cat: 'genz' },
  // older Gen-Z entries, still opened by saved designs
  { id: 'tee', name: 'T-shirt', template: 'shirt', cat: 'genz', hidden: true, patch: { collar: 'none', neckline: 'round', sleeve: 'short', length: 'hip', fabric: 'cotton', colour: '#1A1A1A', accent: '#F2EFEA' } },
  { id: 'jeans', name: 'Jeans', template: 'trousers', cat: 'genz', hidden: true, patch: { fabric: 'denim', colour: '#2F4A6D', pants: 'straight' } },
  { id: 'cargo', name: 'Cargo pants', template: 'trousers', cat: 'genz', hidden: true, patch: { fabric: 'cotton', colour: '#5B5F3A', pants: 'palazzo' } },
  { id: 'trousers', name: 'Trousers', template: 'trousers', cat: 'genz', hidden: true },
  { id: 'skirt', name: 'Skirt', template: 'skirt', cat: 'genz', hidden: true },
  { id: 'dress', name: 'Dress', template: 'western', cat: 'genz', hidden: true },
];

export const garmentById = (id?: string) => GARMENTS.find((g) => g.id === id);

const ORDER: PartKey[] = ['top', 'sleeves', 'collar', 'bottom', 'dupatta', 'border'];

/** Name of a part for this garment, in the words a tailor uses. */
export function partName(t: TemplateId, k: PartKey, gid?: string, cut?: string): string {
  if (isStreet(t)) { const n = streetPartName(t, k, cut); if (n) return n; }
  if (gid === 'blouse' && k === 'top') return 'Blouse';
  if (gid === 'half_saree' && k === 'bottom') return 'Langa skirt';
  if (gid === 'half_saree' && k === 'dupatta') return 'Voni drape';
  if (gid === 'jeans' && k === 'bottom') return 'Jeans';
  if (gid === 'cargo' && k === 'bottom') return 'Cargo pants';
  switch (k) {
    case 'top':
      return t === 'saree' || t === 'lehenga' ? 'Blouse'
        : t === 'kurti' || t === 'salwar' || t === 'anarkali' ? 'Kurta'
        : t === 'shirt' ? 'Body' : t === 'crop_top' || t === 'coord' || t === 'coord_pants' ? 'Top'
        : t === 'jumpsuit' ? 'Top half' : 'Bodice';
    case 'sleeves': return 'Sleeves';
    case 'collar': return 'Collar';
    case 'bottom':
      return t === 'saree' ? 'Saree drape' : t === 'lehenga' ? 'Lehenga skirt'
        : t === 'trousers' || t === 'coord_pants' || t === 'jumpsuit' ? 'Pants'
        : t === 'kurti' || t === 'salwar' || t === 'anarkali' ? 'Lower kurta & pants'
        : t === 'skirt' || t === 'coord' ? 'Skirt' : 'Skirt';
    case 'dupatta': return t === 'saree' ? 'Pallu' : 'Dupatta';
    case 'border': return 'Border';
  }
}

export const PART_ICON: Record<PartKey, string> = {
  top: 'tshirt-crew-outline', sleeves: 'arm-flex-outline', collar: 'necklace', bottom: 'hanger', dupatta: 'scarf', border: 'border-bottom-variant',
};

/** Parts the user draws for this garment and side, in sewing order. Sleeves always show on tops, so they can be added. */
export function partsOf(g: GarmentSpec, side: 'front' | 'back'): PartKey[] {
  const have = new Set(buildGarment(g, side).filter((p) => p.part && !p.shade && p.fill !== 'none').map((p) => p.part!));
  const t = TEMPLATES[g.template];
  if (t.street) return (['top', 'bottom', 'sleeves', 'collar', 'border'] as PartKey[]).filter((k) => have.has(k));
  if (t.top && g.neckline !== 'halter') have.add('sleeves');
  if (t.skirt) have.add('border');
  if (t.top && g.template !== 'shirt' && g.template !== 'crop_top' && g.template !== 'bodycon' && g.template !== 'jumpsuit' && t.skirt) have.add('dupatta');
  return ORDER.filter((k) => have.has(k));
}

/** Outline box of one part on the artboard (null when the part has no outline yet, e.g. sleeveless). */
export function partBox(g: GarmentSpec, side: 'front' | 'back', k: PartKey): Box | null {
  return unionBox(buildGarment(g, side).filter((p) => p.part === k && !p.shade && p.fill !== 'none').map((p) => pathBox(p.d)));
}

/** Box around the whole garment (for framing the combined view). */
export function garmentBox(g: GarmentSpec, side: 'front' | 'back'): Box | null {
  return unionBox(buildGarment(g, side).filter((p) => !p.shade && p.fill !== 'none').map((p) => pathBox(p.d)));
}
