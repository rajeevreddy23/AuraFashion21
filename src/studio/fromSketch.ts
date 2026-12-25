/**
 * 2D pattern → 3D garment bridge ("CAD sync", CLO3D style).
 * The 2D studio edits a GarmentSpec; this turns it into the 3D `Design` that the avatar window drapes.
 */
import type { GarmentSpec, Length, SkirtShape, Sleeve, FabricTexture, Neckline } from '../sketch/types';
import { DEFAULT_SKIN } from '../sketch/figure';
import { Body, Design, FABRIC_PRESETS, GarmentType, MALE_BODY, newDesign } from './model';

const FLARE: Record<SkirtShape, number> = { a_line: 0.35, flared: 0.75, ball: 0.95, straight: 0.05, mermaid: 0.3, pleated: 0.5, tiered: 0.8 };
const KALI: Record<SkirtShape, number> = { a_line: 8, flared: 10, ball: 12, straight: 6, mermaid: 8, pleated: 14, tiered: 10 };
const SKIRT_LEN: Record<Length, number> = { crop: 0, hip: 25, knee: 58, midi: 75, ankle: 95, floor: 100 };
const SLEEVE_LEN: Record<Sleeve, number> = { none: 0, cap: 6, short: 14, elbow: 26, three_quarter: 38, full: 52, puff: 14, bell: 40, cold_shoulder: 20 };
const NECK: Record<Neckline, number> = { round: 12, v: 20, sweetheart: 14, boat: 6, square: 12, high: 4, halter: 10, deep_u: 24, keyhole: 10, closed: 3 };
const FABRIC_IDX: Record<FabricTexture, number> = { silk: 0, brocade: 0, net: 1, velvet: 2, georgette: 3, cotton: 7, linen: 8, denim: 15, chiffon: 3, organza: 1, satin: 0, crepe: 3, chanderi: 0, khadi: 7 };
const EMB_DENSITY = { none: 0, butti: 35, yoke: 55, all_over: 85, hem_band: 50 } as const;

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export interface AvatarSetup {
  sex: 'f' | 'm';
  skin?: string;
  body?: Partial<Body>;
  style?: 'mannequin' | 'human';
}

function typeFor(t: GarmentSpec['template']): { type: GarmentType; hasSkirt: boolean; hasPants: boolean; hasTop: boolean; blouseLen: number } {
  switch (t) {
    case 'saree': return { type: 'saree', hasSkirt: true, hasPants: false, hasTop: true, blouseLen: 36 };
    case 'lehenga': return { type: 'lehenga', hasSkirt: true, hasPants: false, hasTop: true, blouseLen: 36 };
    case 'gown': case 'western': case 'bodycon': case 'anarkali': return { type: 'gown', hasSkirt: true, hasPants: false, hasTop: true, blouseLen: 38 };
    case 'kurti': return { type: 'gown', hasSkirt: true, hasPants: false, hasTop: true, blouseLen: 38 };
    case 'salwar': return { type: 'gown', hasSkirt: true, hasPants: true, hasTop: true, blouseLen: 38 };
    case 'coord': case 'skirt': return { type: 'lehenga', hasSkirt: true, hasPants: false, hasTop: t === 'coord', blouseLen: 28 };
    case 'crop_top': return { type: 'blouse', hasSkirt: false, hasPants: false, hasTop: true, blouseLen: 30 };
    case 'shirt': return { type: 'blouse', hasSkirt: false, hasPants: false, hasTop: true, blouseLen: 52 };
    case 'coord_pants': return { type: 'blouse', hasSkirt: false, hasPants: true, hasTop: true, blouseLen: 30 };
    case 'trousers': return { type: 'blouse', hasSkirt: false, hasPants: true, hasTop: false, blouseLen: 0 };
    case 'jumpsuit': return { type: 'blouse', hasSkirt: false, hasPants: true, hasTop: true, blouseLen: 56 };
    default: return { type: 'blouse', hasSkirt: false, hasPants: false, hasTop: true, blouseLen: 34 };
  }
}

export function defaultBodyFor(sex: 'f' | 'm'): Partial<Body> {
  return sex === 'm' ? MALE_BODY : {};
}

/** Build the 3D design from the 2D garment spec + avatar setup. Pure and fast. */
export function designFromSketch(spec: GarmentSpec, av: AvatarSetup, name = 'Sketch'): Design {
  const info = typeFor(spec.template);
  const d = newDesign(info.type, name);
  d.sourceProductId = undefined;
  d.sex = av.sex;
  d.skin = av.skin ?? DEFAULT_SKIN;
  d.avatarStyle = av.style ?? 'human';
  d.body = { ...d.body, ...defaultBodyFor(av.sex), ...av.body };

  const look = spec.looks ?? {};
  const topCol = look.top?.colour ?? (spec.template === 'saree' ? spec.colour2 : spec.template === 'crop_top' || spec.template === 'coord' ? spec.colour : spec.colour);
  const botCol = look.bottom?.colour ?? (spec.template === 'coord' ? spec.colour2 : spec.colour);
  const dupCol = look.dupatta?.colour ?? spec.colour2;
  const pantCol = spec.template === 'trousers' || spec.template === 'jumpsuit' ? spec.colour : spec.colour2;
  const idx = FABRIC_IDX[spec.fabric] ?? 0;
  const mk = (col: string, f: FabricTexture, zari: string) => ({ ...clone(FABRIC_PRESETS[FABRIC_IDX[f] ?? idx]), color: col, zari });
  d.fabrics.skirt = { ...mk(botCol, look.bottom?.fabric ?? spec.fabric, spec.accent), embroidery: spec.embroidery === 'none' ? 'none' : d.fabrics.skirt.embroidery, embellishDensity: EMB_DENSITY[spec.embroidery] };
  d.fabrics.blouse = { ...mk(topCol, look.top?.fabric ?? spec.fabric, spec.accent), embroidery: spec.embroidery === 'none' ? 'none' : d.fabrics.blouse.embroidery, embellishDensity: EMB_DENSITY[spec.embroidery] };
  d.fabrics.dupatta = { ...mk(dupCol, look.dupatta?.fabric ?? 'georgette', spec.accent) };

  const p = d.pattern;
  p.blouseLength = info.blouseLen;
  p.sleeveLength = SLEEVE_LEN[spec.sleeve] ?? 14;
  p.neckDepthFront = NECK[spec.neckline] ?? 12;
  p.neckDepthBack = Math.max(8, (NECK[spec.neckline] ?? 12) + 6);
  p.skirtLength = info.hasSkirt ? SKIRT_LEN[spec.length] : 0;
  p.flare = FLARE[spec.skirt] ?? 0.5;
  p.kaliCount = KALI[spec.skirt] ?? 8;
  p.dupattaLength = spec.template === 'saree' ? 550 : 240;
  if (spec.template === 'saree') p.flare = Math.min(p.flare, 0.35);

  const adj = spec.patternAdj ?? {};
  if (adj.bodiceLen != null) p.blouseLength = adj.bodiceLen;
  if (adj.sleeveLen != null) p.sleeveLength = adj.sleeveLen;
  if (adj.skirtLen != null && info.hasSkirt) p.skirtLength = adj.skirtLen;
  if (adj.flare != null) p.flare = adj.flare;
  if (adj.panels != null) p.kaliCount = adj.panels;
  if (adj.ease != null) p.ease = adj.ease;
  if (adj.dupattaLen != null) p.dupattaLength = adj.dupattaLen;

  d.trims = spec.border === 'none' ? [] : ['zari'];
  d.hidden = [];
  if (!info.hasTop) d.hidden.push('blouse');
  if (!info.hasSkirt) d.hidden.push('skirt');
  if (!spec.dupatta && spec.template !== 'saree') d.hidden.push('dupatta');
  if (spec.template === 'crop_top' || spec.template === 'shirt' || spec.template === 'coord_pants' || spec.template === 'trousers' || spec.template === 'jumpsuit' || spec.template === 'bodycon') {
    if (!spec.dupatta && !d.hidden.includes('dupatta')) d.hidden.push('dupatta');
  }
  if (info.hasPants) {
    d.pants = spec.pants ?? 'straight';
    d.pantsColor = pantCol;
  } else {
    d.pants = 'none';
  }
  return d;
}
