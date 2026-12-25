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
  { id: 'saree_fullsleeve', name: 'Saree, full-sleeve blouse', template: 'saree', cat: 'traditional', patch: { neckline: 'boat', sleeve: 'full', colour: '#0F6E73', colour2: '#C9A24D', accent: '#E3C26A', pattern: 'temple', border: 'broad' } },
  { id: 'saree_party', name: 'Party saree, sleeveless', template: 'saree', cat: 'traditional', patch: { neckline: 'sweetheart', sleeve: 'none', fabric: 'georgette', pattern: 'solid', colour: '#1A1A1A', colour2: '#C9A24D', border: 'thin' } },
  { id: 'mermaid_lehenga', name: 'Mermaid lehenga', template: 'lehenga', cat: 'traditional', patch: { skirt: 'mermaid', neckline: 'sweetheart', sleeve: 'cap', colour: '#9E1B32', colour2: '#C9A24D', fabric: 'velvet', embroidery: 'hem_band' } },
  { id: 'tiered_lehenga', name: 'Tiered lehenga', template: 'lehenga', cat: 'traditional', patch: { skirt: 'tiered', neckline: 'square', sleeve: 'puff', colour: '#F3C6CF', colour2: '#C9A24D', fabric: 'organza', embroidery: 'none' } },
  { id: 'pleated_lehenga', name: 'Box-pleat lehenga', template: 'lehenga', cat: 'traditional', patch: { skirt: 'pleated', neckline: 'v', sleeve: 'elbow', colour: '#0B5D3F', colour2: '#C9A24D', fabric: 'silk', embroidery: 'butti' } },
  { id: 'palazzo_kurta', name: 'Kurta with palazzo', template: 'salwar', cat: 'traditional', patch: { pants: 'palazzo', neckline: 'round', sleeve: 'three_quarter', length: 'knee', colour: '#F2B705', colour2: '#F2EFEA', pattern: 'leheriya', fabric: 'cotton', dupatta: false } },
  { id: 'sharara', name: 'Sharara set', template: 'salwar', cat: 'traditional', patch: { pants: 'palazzo', neckline: 'v', sleeve: 'full', skirt: 'straight', length: 'hip', colour: '#E9D8C4', colour2: '#E9D8C4', accent: '#C9A24D', pattern: 'butti', fabric: 'georgette', dupatta: true } },
  { id: 'churidar_kurta', name: 'Churidar kurta', template: 'salwar', cat: 'traditional', patch: { pants: 'churidar', neckline: 'high', collar: 'mandarin', sleeve: 'full', length: 'knee', colour: '#1F3A5F', colour2: '#F2EFEA', pattern: 'solid', fabric: 'khadi', dupatta: false } },
  { id: 'floor_anarkali', name: 'Floor-length anarkali', template: 'anarkali', cat: 'traditional', patch: { length: 'floor', sleeve: 'three_quarter', neckline: 'sweetheart', colour: '#4A0E2E', accent: '#C9A24D', fabric: 'velvet', embroidery: 'hem_band' } },
  { id: 'a_line_kurti', name: 'A-line kurti', template: 'kurti', cat: 'traditional', patch: { skirt: 'a_line', neckline: 'keyhole', sleeve: 'elbow', colour: '#B5562D', colour2: '#F2EFEA', pattern: 'kalamkari', fabric: 'cotton' } },
  { id: 'ball_gown', name: 'Ball gown', template: 'gown', cat: 'traditional', patch: { skirt: 'ball', neckline: 'boat', sleeve: 'full', colour: '#1F4E79', fabric: 'satin', border: 'none' } },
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
  { id: 'cowl_slip', name: 'Cowl slip dress', template: 'slip_dress', cat: 'genz', patch: { cut: 'cowl', fabric: 'satin', colour: '#B9A7E0', colour2: '#B9A7E0' } },
  { id: 'zip_hoodie', name: 'Zip-up hoodie', template: 'hoodie', cat: 'genz', patch: { cut: 'zip_up', fit: 'boxy', colour: '#5B5F3A', colour2: '#5B5F3A', accent: '#F2EFEA' } },
  { id: 'vneck_tee', name: 'V-neck tee', template: 'tee_oversized', cat: 'genz', patch: { cut: 'v_neck', fit: 'regular', colour: '#F2EFEA', colour2: '#F2EFEA', accent: '#1A1A1A' } },
  { id: 'barrel_jeans', name: 'Barrel jeans', template: 'wide_jeans', cat: 'genz', patch: { cut: 'barrel' } },
  { id: 'flare_jeans', name: 'Flared jeans', template: 'wide_jeans', cat: 'genz', patch: { cut: 'flare' } },
  { id: 'plunge_corset', name: 'Plunge corset', template: 'corset', cat: 'genz', patch: { cut: 'plunge', colour: '#1A1A1A', colour2: '#1A1A1A', fabric: 'satin' } },
  { id: 'blazer', name: 'Oversized blazer', template: 'jacket', cat: 'genz', patch: { cut: 'blazer', fit: 'oversized', colour: '#2B2B2B', colour2: '#2B2B2B', fabric: 'crepe' } },
  { id: 'pleated_mini', name: 'Pleated mini skirt', template: 'mini_skirt', cat: 'genz', patch: { cut: 'pleated', pattern: 'checks', colour: '#5A1E22', accent: '#1A1A1A' } },
  { id: 'wrap_mini', name: 'Wrap mini skirt', template: 'mini_skirt', cat: 'genz', patch: { cut: 'wrap', colour: '#F6B89A', fabric: 'linen' } },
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
