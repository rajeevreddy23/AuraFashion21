/**
 * Ready-made design library (130+ designs). Every design is a real GarmentSpec for the parametric engine,
 * so a tapped design opens in the 2D studio where each part (top, sleeves, skirt, dupatta, border…) can be restyled,
 * drawn on, tried on and sent to a boutique. Colour-ways x style presets keep the list large without hand-drawing each one.
 */
import { GarmentSpec, TemplateId } from './types';

export type DesignGroup = 'Bridal' | 'Festive' | 'Party' | 'Daily' | 'Office' | 'Street';
export type DesignMode = 'classic' | 'genz' | 'both';
export const DESIGN_GROUPS: DesignGroup[] = ['Bridal', 'Festive', 'Party', 'Daily', 'Office', 'Street'];

export interface DesignPreset {
  id: string;
  name: string;
  group: DesignGroup;
  mode: DesignMode;
  template: TemplateId;
  spec: Partial<GarmentSpec>;
}

/** colour, second colour (border / pants / blouse), accent (embroidery / print) */
const WAYS: Record<string, [string, string, string]> = {
  Emerald: ['#0B5D3F', '#C9A24D', '#E9D08B'],
  Wine: ['#7A2E3A', '#C9A24D', '#F2D9A0'],
  Crimson: ['#9E1B32', '#C9A24D', '#F2D9A0'],
  'Rani Pink': ['#C2185B', '#F2C94C', '#FFE08A'],
  Navy: ['#1F2F5C', '#C9A24D', '#E8D9A8'],
  Peacock: ['#0F5E6B', '#C9A24D', '#EBCB9E'],
  Mustard: ['#D4A017', '#7A2E3A', '#FFF1C2'],
  Ivory: ['#F3EEE2', '#C9A24D', '#B6843F'],
  Blush: ['#F1C5C8', '#B8475A', '#8C3A6B'],
  Lavender: ['#C9B6E4', '#6C3BD1', '#FFFFFF'],
  Sage: ['#9DB39A', '#4B6B4A', '#FFFFFF'],
  Peach: ['#F2B8A0', '#C0466F', '#FFF4EA'],
  Purple: ['#5B2A86', '#C9A24D', '#EBCB9E'],
  Sky: ['#A9CCEE', '#1F4E79', '#FFFFFF'],
  Coral: ['#FF6F61', '#24131F', '#FFFFFF'],
  Black: ['#1A1A1A', '#C9A24D', '#FFFFFF'],
  Butter: ['#FFE98A', '#6C3BD1', '#FF4F9A'],
  Mint: ['#B8E8D0', '#2E8B57', '#FFFFFF'],
  Hot: ['#FF4F9A', '#24131F', '#FFD84D'],
  Denim: ['#4B6A9A', '#F2EFEA', '#FFFFFF'],
};

interface Style {
  t: TemplateId;
  label: string;
  group: DesignGroup;
  mode: DesignMode;
  patch: Partial<GarmentSpec>;
  ways: string[];
}

const STYLES: Style[] = [
  // ---- traditional ----
  { t: 'lehenga', label: 'Bridal Zardozi Lehenga', group: 'Bridal', mode: 'classic', patch: { fabric: 'velvet', neckline: 'sweetheart', sleeve: 'elbow', skirt: 'flared', length: 'floor', border: 'broad', embroidery: 'all_over', dupatta: true, pattern: 'butti' }, ways: ['Crimson', 'Wine', 'Emerald', 'Purple', 'Navy'] },
  { t: 'lehenga', label: 'Festive Butti Lehenga', group: 'Festive', mode: 'both', patch: { fabric: 'silk', neckline: 'boat', sleeve: 'short', skirt: 'flared', length: 'floor', border: 'thin', embroidery: 'yoke', dupatta: true, pattern: 'butti' }, ways: ['Rani Pink', 'Mustard', 'Peacock', 'Sage', 'Blush'] },
  { t: 'lehenga', label: 'Mirror-work Lehenga', group: 'Festive', mode: 'both', patch: { fabric: 'georgette', neckline: 'round', sleeve: 'cap', skirt: 'tiered', length: 'ankle', border: 'double', embroidery: 'hem_band', dupatta: true, pattern: 'polka' }, ways: ['Coral', 'Navy', 'Lavender', 'Sky', 'Mint'] },
  { t: 'saree', label: 'Banarasi Silk Saree', group: 'Bridal', mode: 'classic', patch: { fabric: 'silk', neckline: 'boat', sleeve: 'elbow', border: 'broad', pattern: 'butti', embroidery: 'hem_band' }, ways: ['Crimson', 'Emerald', 'Wine', 'Mustard', 'Purple'] },
  { t: 'saree', label: 'Organza Party Saree', group: 'Party', mode: 'both', patch: { fabric: 'georgette', neckline: 'deep_u', sleeve: 'none', border: 'thin', pattern: 'floral', embroidery: 'none' }, ways: ['Peach', 'Sage', 'Blush', 'Lavender', 'Ivory'] },
  { t: 'saree', label: 'Paithani Saree', group: 'Festive', mode: 'classic', patch: { fabric: 'brocade', neckline: 'round', sleeve: 'short', border: 'double', pattern: 'paisley', embroidery: 'none' }, ways: ['Peacock', 'Rani Pink', 'Mustard', 'Navy', 'Emerald'] },
  { t: 'saree', label: 'Everyday Cotton Saree', group: 'Daily', mode: 'classic', patch: { fabric: 'cotton', neckline: 'round', sleeve: 'elbow', border: 'thin', pattern: 'stripes', embroidery: 'none' }, ways: ['Sky', 'Sage', 'Peach', 'Mustard'] },
  { t: 'anarkali', label: 'Festive Anarkali', group: 'Festive', mode: 'both', patch: { fabric: 'silk', neckline: 'v', sleeve: 'three_quarter', skirt: 'flared', length: 'ankle', border: 'thin', embroidery: 'yoke', dupatta: true }, ways: ['Emerald', 'Wine', 'Navy', 'Blush', 'Ivory'] },
  { t: 'anarkali', label: 'Gota Patti Anarkali', group: 'Bridal', mode: 'classic', patch: { fabric: 'georgette', neckline: 'sweetheart', sleeve: 'full', skirt: 'flared', length: 'floor', border: 'broad', embroidery: 'all_over', dupatta: true }, ways: ['Crimson', 'Purple', 'Peacock', 'Peach'] },
  { t: 'kurti', label: 'Everyday Cotton Kurti', group: 'Daily', mode: 'both', patch: { fabric: 'cotton', neckline: 'round', sleeve: 'three_quarter', skirt: 'straight', length: 'knee', border: 'none', pattern: 'stripes', embroidery: 'none', pants: 'straight' }, ways: ['Sky', 'Sage', 'Peach', 'Mustard', 'Ivory'] },
  { t: 'kurti', label: 'Block-print Kurti', group: 'Daily', mode: 'classic', patch: { fabric: 'cotton', neckline: 'v', sleeve: 'elbow', skirt: 'a_line', length: 'knee', border: 'thin', pattern: 'paisley', embroidery: 'none', pants: 'palazzo' }, ways: ['Navy', 'Peacock', 'Coral', 'Wine'] },
  { t: 'kurti', label: 'Chikankari-style Kurti', group: 'Festive', mode: 'classic', patch: { fabric: 'georgette', neckline: 'closed', sleeve: 'three_quarter', skirt: 'straight', length: 'midi', border: 'none', pattern: 'floral', embroidery: 'yoke', pants: 'churidar', collar: 'mandarin' }, ways: ['Ivory', 'Blush', 'Lavender', 'Mint'] },
  { t: 'salwar', label: 'Salwar Suit', group: 'Daily', mode: 'classic', patch: { fabric: 'cotton', neckline: 'round', sleeve: 'three_quarter', skirt: 'straight', length: 'midi', border: 'thin', pattern: 'floral', embroidery: 'none', pants: 'salwar', dupatta: true }, ways: ['Peacock', 'Rani Pink', 'Lavender', 'Mustard', 'Sage'] },
  { t: 'gown', label: 'Reception Gown', group: 'Party', mode: 'both', patch: { fabric: 'net', neckline: 'sweetheart', sleeve: 'none', skirt: 'ball', length: 'floor', border: 'none', embroidery: 'yoke', pattern: 'solid' }, ways: ['Navy', 'Wine', 'Black', 'Ivory', 'Blush'] },
  { t: 'gown', label: 'Mermaid Gown', group: 'Party', mode: 'genz', patch: { fabric: 'silk', neckline: 'halter', sleeve: 'none', skirt: 'mermaid', length: 'floor', border: 'none', embroidery: 'none', pattern: 'solid' }, ways: ['Black', 'Crimson', 'Emerald', 'Hot'] },
  { t: 'skirt', label: 'Pleated Midi Skirt', group: 'Street', mode: 'genz', patch: { fabric: 'georgette', skirt: 'pleated', length: 'midi', border: 'none', pattern: 'solid' }, ways: ['Lavender', 'Sage', 'Black', 'Butter'] },
  // ---- office ----
  { t: 'shirt', label: 'Classic Shirt', group: 'Office', mode: 'both', patch: { fabric: 'cotton', collar: 'shirt', neckline: 'closed', sleeve: 'full', length: 'hip', pattern: 'stripes' }, ways: ['Sky', 'Ivory', 'Blush', 'Mint'] },
  { t: 'trousers', label: 'Tailored Trousers', group: 'Office', mode: 'both', patch: { fabric: 'linen', pants: 'straight', length: 'ankle', pattern: 'solid' }, ways: ['Black', 'Navy', 'Sage', 'Ivory'] },
  // ---- modern / gen-z ----
  { t: 'crop_top', label: 'Crop Top', group: 'Street', mode: 'genz', patch: { fabric: 'cotton', neckline: 'square', sleeve: 'cap', length: 'crop', pattern: 'floral' }, ways: ['Coral', 'Lavender', 'Mint', 'Hot', 'Butter'] },
  { t: 'crop_top', label: 'Halter Crop Top', group: 'Street', mode: 'genz', patch: { fabric: 'silk', neckline: 'halter', sleeve: 'none', length: 'crop', pattern: 'solid' }, ways: ['Black', 'Hot', 'Sky', 'Peach'] },
  { t: 'coord', label: 'Co-ord Skirt Set', group: 'Street', mode: 'genz', patch: { fabric: 'cotton', neckline: 'square', sleeve: 'short', skirt: 'a_line', length: 'midi', pattern: 'polka' }, ways: ['Lavender', 'Butter', 'Hot', 'Sage', 'Sky'] },
  { t: 'coord', label: 'Floral Co-ord Set', group: 'Party', mode: 'genz', patch: { fabric: 'georgette', neckline: 'sweetheart', sleeve: 'puff', skirt: 'flared', length: 'knee', pattern: 'floral' }, ways: ['Peach', 'Mint', 'Blush', 'Coral'] },
  { t: 'coord_pants', label: 'Pant Co-ord Set', group: 'Street', mode: 'genz', patch: { fabric: 'linen', neckline: 'v', sleeve: 'short', pants: 'palazzo', length: 'ankle', pattern: 'solid' }, ways: ['Black', 'Peach', 'Mustard', 'Sky', 'Lavender'] },
  { t: 'coord_pants', label: 'Striped Pant Set', group: 'Office', mode: 'genz', patch: { fabric: 'cotton', neckline: 'v', sleeve: 'elbow', pants: 'straight', length: 'ankle', pattern: 'stripes' }, ways: ['Navy', 'Sage', 'Ivory', 'Coral'] },
  { t: 'bodycon', label: 'Bodycon Dress', group: 'Party', mode: 'genz', patch: { fabric: 'silk', neckline: 'square', sleeve: 'none', skirt: 'straight', length: 'knee', pattern: 'solid' }, ways: ['Black', 'Wine', 'Coral', 'Navy', 'Hot'] },
  { t: 'bodycon', label: 'Midi Bodycon', group: 'Street', mode: 'genz', patch: { fabric: 'cotton', neckline: 'round', sleeve: 'short', skirt: 'straight', length: 'midi', pattern: 'stripes' }, ways: ['Sage', 'Lavender', 'Black', 'Butter'] },
  { t: 'jumpsuit', label: 'Jumpsuit', group: 'Street', mode: 'genz', patch: { fabric: 'linen', neckline: 'v', sleeve: 'short', pants: 'palazzo', length: 'ankle', pattern: 'solid' }, ways: ['Sage', 'Black', 'Mustard', 'Peacock', 'Hot'] },
  { t: 'jumpsuit', label: 'Denim Jumpsuit', group: 'Street', mode: 'genz', patch: { fabric: 'denim', neckline: 'v', sleeve: 'cap', pants: 'straight', length: 'ankle', pattern: 'solid' }, ways: ['Denim', 'Black', 'Sky'] },
  { t: 'western', label: 'Summer Sundress', group: 'Daily', mode: 'both', patch: { fabric: 'cotton', neckline: 'sweetheart', sleeve: 'cap', skirt: 'a_line', length: 'knee', pattern: 'floral' }, ways: ['Sky', 'Coral', 'Ivory', 'Lavender', 'Mustard'] },
  { t: 'western', label: 'Tiered Maxi Dress', group: 'Party', mode: 'genz', patch: { fabric: 'georgette', neckline: 'v', sleeve: 'short', skirt: 'tiered', length: 'ankle', pattern: 'polka' }, ways: ['Peach', 'Sage', 'Lavender', 'Hot'] },
  { t: 'western', label: 'Office Shift Dress', group: 'Office', mode: 'both', patch: { fabric: 'linen', neckline: 'boat', sleeve: 'elbow', skirt: 'straight', length: 'knee', pattern: 'solid' }, ways: ['Navy', 'Black', 'Wine', 'Ivory'] },
];

export const DESIGN_LIBRARY: DesignPreset[] = STYLES.flatMap((s) =>
  s.ways.map((w) => {
    const [colour, colour2, accent] = WAYS[w];
    return {
      id: `${s.t}-${s.label}-${w}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: `${w} ${s.label}`,
      group: s.group,
      mode: s.mode,
      template: s.t,
      spec: { ...s.patch, colour, colour2, accent },
    } satisfies DesignPreset;
  }),
);

export const designById = (id?: string) => (id ? DESIGN_LIBRARY.find((d) => d.id === id) : undefined);

/** Library as shown in the current look: Gen-Z gets the modern mix first, Classic gets the traditional collection first. */
export function designsFor(genz: boolean): DesignPreset[] {
  const want: DesignMode = genz ? 'genz' : 'classic';
  const rank = (d: DesignPreset) => (d.mode === want ? 0 : d.mode === 'both' ? 1 : 2);
  return [...DESIGN_LIBRARY].sort((a, b) => rank(a) - rank(b));
}
