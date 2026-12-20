/** Drawn stand-in for a product photo: the dress on a shaded model, from the product's category and colour. */
import type { GarmentSpec, TemplateId } from '@/sketch/types';
import type { Product } from './mock';

const TEMPLATE: Record<string, TemplateId> = {
  Sarees: 'saree', Lehenga: 'lehenga', Kurtis: 'kurti', Blouses: 'crop_top', Gowns: 'gown', Anarkali: 'anarkali', Salwar: 'salwar',
  'Co-ords': 'coord', 'Pant Sets': 'coord_pants', 'Crop Tops': 'crop_top', Bodycon: 'bodycon', Jumpsuits: 'jumpsuit', Dresses: 'western',
  Activewear: 'coord_pants', 'Festival Sets': 'coord_pants', 'Grunge Layers': 'coord_pants', 'Dark Academia': 'coord',
};
const COLOURS: Record<string, [string, string]> = {
  Peach: ['#F2B8A0', '#C0466F'], Emerald: ['#0B5D3F', '#C9A24D'], Ivory: ['#F3EEE2', '#C9A24D'], 'Rani Pink': ['#C2185B', '#F2C94C'],
  'Dusty Rose': ['#C98C8F', '#C9A24D'], Champagne: ['#E9D3B0', '#B6843F'], Maroon: ['#7A2E3A', '#C9A24D'], Sage: ['#9DB39A', '#4B6B4A'],
  Teal: ['#0F5E6B', '#C9A24D'], Peacock: ['#0F5E6B', '#C9A24D'], Lavender: ['#C9B6E4', '#6C3BD1'], Butter: ['#FFE98A', '#6C3BD1'],
  Black: ['#1A1A1A', '#C9A24D'], Coral: ['#FF6F61', '#24131F'], Mint: ['#B8E8D0', '#2E8B57'], Wine: ['#7A2E3A', '#C9A24D'],
  Denim: ['#4B6A9A', '#F2EFEA'], 'Hot Pink': ['#FF4F9A', '#FFD84D'], Sky: ['#A9CCEE', '#1F4E79'], Mustard: ['#D4A017', '#7A2E3A'],
  Navy: ['#1F2F5C', '#C9A24D'], Purple: ['#5B2A86', '#C9A24D'],
};

export function productArt(p: Pick<Product, 'category' | 'color' | 'fabric'>): { template: TemplateId; spec: Partial<GarmentSpec> } {
  const template = TEMPLATE[p.category] ?? 'western';
  const [colour, colour2] = COLOURS[p.color] ?? ['#C98C8F', '#C9A24D'];
  const traditional = ['saree', 'lehenga', 'anarkali', 'salwar', 'kurti', 'gown'].includes(template);
  return { template, spec: { colour, colour2, accent: colour2, ...(traditional ? { border: 'thin' as const, pattern: 'butti' as const } : { pattern: 'solid' as const }) } };
}
