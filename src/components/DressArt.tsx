/**
 * Draws a product as a garment sketch (from its category + colour) — used until boutiques upload real photos,
 * so the shop looks finished from day one.
 */
import { Category, lineOf, Product } from '@/data/mock';
import { templateSpec } from '@/sketch/garment';
import { PatternFill, SketchView, TemplateId } from '@/sketch/types';

const TEMPLATE: Record<Category, TemplateId> = {
  Sarees: 'saree', Lehenga: 'lehenga', Kurtis: 'kurti', Blouses: 'crop_top', Gowns: 'gown', Anarkali: 'anarkali',
  'Co-ords': 'coord', 'Crop Tops': 'coord_pants', Bodycon: 'bodycon', Jumpsuits: 'jumpsuit', 'Party Dresses': 'western', Streetwear: 'coord_pants',
};
const PRINT: Partial<Record<Category, PatternFill>> = { Sarees: 'butti', Lehenga: 'butti', Anarkali: 'butti', Kurtis: 'floral' };

export function artFor(p: Pick<Product, 'id' | 'category' | 'hex'>, colour?: string): SketchView {
  const t = TEMPLATE[p.category] ?? 'western';
  const c = colour ?? p.hex ?? '#C98C8F';
  const g = templateSpec(t);
  const patch: Partial<typeof g> = { colour: c };
  if (lineOf(p) === 'modern') patch.pattern = 'solid'; // modern pieces read as clean solids
  if (t === 'coord' || t === 'jumpsuit') patch.colour2 = c;
  if (p.category === 'Crop Tops') patch.colour2 = '#3B4A6B'; // styled with denim
  if (p.category === 'Streetwear') { patch.colour2 = c; patch.pants = 'palazzo'; patch.fabric = 'denim'; }
  if (p.category === 'Party Dresses') { patch.skirt = 'flared'; patch.length = 'knee'; patch.sleeve = 'none'; patch.neckline = 'sweetheart'; patch.pattern = 'solid'; patch.fabric = 'silk'; }
  if (PRINT[p.category]) { patch.pattern = PRINT[p.category]; patch.accent = '#E9C46A'; }
  return { garment: { ...g, ...patch }, showGarment: true, layers: [] };
}
