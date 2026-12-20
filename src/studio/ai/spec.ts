/**
 * Fashion Prompt Understanding (on-device) + Garment Editing rules.
 * The same DesignSpec drives the live sketch preview, every AI prompt (built on the server) and every view,
 * so the back, side and try-on images all describe one design.
 * When the server has a language model connected, its reading is merged on top of this one.
 */
import { BACKS, CLASSIC_CATEGORIES, COLOURS, DETAILS, FABRICS, GARMENT_TYPES, GENZ_AESTHETICS, LENGTHS, NECKLINES, PRINTS, SILHOUETTES, SLEEVES, World, WORLD_INFO } from './catalog';

export interface DesignSpec {
  world: World;
  fusion?: boolean;
  aesthetics?: string[];
  garment?: string;
  neckline?: string;
  sleeves?: string;
  silhouette?: string;
  length?: string;
  fit?: string;
  fabric?: string;
  colour?: string;
  colour2?: string;
  print?: string;
  details?: string[];
  back?: string;
  accessories?: string;
  occasion?: string;
  notes?: string;
  /** bumps when the user asks for "another version" so the engine gives a fresh take */
  variation?: number;
}

export const SPEC_FIELDS: { key: keyof DesignSpec; label: string }[] = [
  { key: 'garment', label: 'Garment' }, { key: 'aesthetics', label: 'Aesthetic' }, { key: 'silhouette', label: 'Silhouette' },
  { key: 'length', label: 'Length' }, { key: 'fit', label: 'Fit' }, { key: 'neckline', label: 'Neckline' }, { key: 'sleeves', label: 'Sleeves' },
  { key: 'fabric', label: 'Fabric' }, { key: 'colour', label: 'Colour' }, { key: 'colour2', label: 'Accent' }, { key: 'print', label: 'Print' },
  { key: 'details', label: 'Details' }, { key: 'back', label: 'Back' }, { key: 'accessories', label: 'Accessories' }, { key: 'occasion', label: 'Occasion' },
];

const low = (s: string) => s.toLowerCase();
const has = (t: string, w: string) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(t);

const SYN: Record<string, string[]> = {
  'V-neck': ['v neck', 'v-neck', 'plunging'], 'Square neck': ['square neck', 'square-neck'], Sweetheart: ['sweetheart'], Halter: ['halter'],
  'Off-shoulder': ['off shoulder', 'off-shoulder', 'bardot'], Asymmetric: ['asymmetric', 'asymmetrical', 'one-sided'], 'High neck': ['high neck', 'turtle', 'mock neck'],
  'Boat neck': ['boat neck', 'bateau'], 'Round neck': ['round neck', 'crew neck'],
  Sleeveless: ['sleeveless', 'strapless', 'spaghetti'], 'Full sleeve': ['full sleeve', 'long sleeves', 'full sleeves'], 'Puff sleeve': ['puff sleeve', 'puffed', 'puff sleeves'],
  'Bell sleeve': ['bell sleeve', 'flared sleeve'], 'One-shoulder': ['one shoulder', 'one-shoulder'], 'Mesh sleeve': ['mesh sleeve', 'mesh sleeves', 'sheer sleeve'],
  'Balloon sleeve': ['balloon sleeve'], 'Cap sleeve': ['cap sleeve'], 'One long sleeve': ['one long sleeve', 'single sleeve', 'one sleeve'],
  Bodycon: ['bodycon', 'body con', 'figure hugging'], 'A-line': ['a-line', 'a line'], 'Fit and flare': ['fit and flare', 'fit & flare', 'skater'],
  Oversized: ['oversized', 'baggy', 'boxy'], Mermaid: ['mermaid', 'fishtail'], 'Corset fit': ['corset'], Layered: ['layered', 'tiered'], Pleated: ['pleated'], Draped: ['draped', 'drape'],
  Cropped: ['cropped', 'crop'], Mini: ['mini', 'short dress', 'short skirt'], Midi: ['midi'], 'Floor length': ['floor length', 'floor-length', 'maxi', 'gown'], Ankle: ['ankle'],
  Zippers: ['zip', 'zipper'], Buttons: ['button'], Ribbons: ['ribbon'], Bows: ['bow'], Lace: ['lace'], Frills: ['frill'], Ruffles: ['ruffle'], Embroidery: ['embroider', 'zari', 'zardozi', 'thread work'],
  Beads: ['bead'], Sequins: ['sequin', 'sparkle'], Piping: ['piping'], Pockets: ['pocket', 'cargo'], 'Cut-outs': ['cut-out', 'cutout', 'cut out'], Chains: ['chain'], 'Decorative straps': ['strap'],
  Floral: ['floral', 'flower'], Abstract: ['abstract'], Geometric: ['geometric'], 'Animal print': ['leopard', 'zebra', 'animal print', 'snake'], Stripes: ['stripe', 'striped'], Gradient: ['gradient', 'ombre', 'ombré'],
  Backless: ['backless', 'open back'], 'Low back': ['low back', 'deep back'], 'Lace-up back': ['lace-up back', 'lace up back', 'tie-up back'], 'Keyhole back': ['keyhole'], 'Bow back': ['bow back'], 'Cross straps': ['cross strap', 'criss-cross'],
};
const GARMENT_SYN: Record<string, string[]> = {
  'Crop top': ['crop top', 'cropped top', 'bralette'], Top: ['top', 'tee', 't-shirt', 'tank'], Blouse: ['blouse', 'choli'], Shirt: ['shirt'],
  Skirt: ['skirt'], 'Mini dress': ['mini dress', 'party dress', 'short dress'], 'Midi dress': ['midi dress', 'dress'], 'Maxi dress': ['maxi dress', 'maxi'],
  Gown: ['gown'], 'Co-ord set': ['co-ord', 'coord', 'set', 'two-piece', 'outfit'], Jacket: ['jacket', 'blazer'], Saree: ['saree', 'sari'], Lehenga: ['lehenga', 'ghagra'],
  Anarkali: ['anarkali'], Kurti: ['kurti', 'kurta'], 'Salwar suit': ['salwar', 'suit', 'sharara', 'palazzo'],
};
const CLASSIC_ONLY = ['Saree', 'Lehenga', 'Anarkali', 'Kurti', 'Salwar suit'];
const AESTHETIC_SYN: Record<string, string[]> = {
  'Y2K Fashion': ['y2k'], 'Korean Fashion': ['korean', 'k-fashion', 'kpop', 'k-pop'], Streetwear: ['street', 'streetwear'], 'Coquette Aesthetic': ['coquette'],
  'Old Money Modern': ['old money', 'quiet luxury'], 'Dark Feminine': ['dark feminine', 'gothic', 'goth'], 'Soft Girl Aesthetic': ['soft girl'], 'Grunge Fashion': ['grunge'],
  'Cyberpunk Fashion': ['cyber', 'techwear', 'neon'], 'Indie Fashion': ['indie'], 'Minimalist Contemporary': ['minimal'], 'Oversized Fashion': ['oversized'],
  'Pinterest Trending Outfits': ['pinterest'], 'Festival Fashion': ['festival', 'boho'], Partywear: ['party', 'club', 'night out'], 'Experimental Couture': ['couture', 'avant', 'experimental'],
  Athleisure: ['athleisure', 'gym', 'sporty'],
};
const FABRIC_SYN: Record<string, string[]> = {
  Satin: ['satin'], Silk: ['silk'], Cotton: ['cotton'], Denim: ['denim', 'jean'], Velvet: ['velvet'], Chiffon: ['chiffon'], Organza: ['organza'], Lace: ['lace fabric', 'all-over lace'],
  Mesh: ['mesh', 'net'], Georgette: ['georgette'], Linen: ['linen'], 'Sequined fabric': ['sequined fabric', 'sequinned', 'all-over sequin'], Leather: ['leather', 'vinyl', 'pu '],
};

/** the option mentioned first in the text (for fabrics: "silk lehenga with an organza dupatta" is silk) */
function first(text: string, table: Record<string, string[]>): string | undefined {
  let best: [string, number] | undefined;
  for (const [k, words] of Object.entries(table)) for (const w of words) {
    const m = new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').exec(text);
    if (m && (!best || m.index < best[1])) best = [k, m.index];
  }
  return best?.[0];
}
function pick(text: string, table: Record<string, string[]>): string | undefined {
  // longest synonym wins so "one long sleeve" beats "full sleeve"
  let best: [string, number] | undefined;
  for (const [k, words] of Object.entries(table)) for (const w of words) if (has(text, w) && (!best || w.length > best[1])) best = [k, w.length];
  return best?.[0];
}
const pickAll = (text: string, names: { name: string }[]) => names.map((n) => n.name).filter((n) => (SYN[n] ?? [low(n)]).some((w) => has(text, w)));

/** a colour that describes chains or jewellery is an accent; one on sleeves or trims comes next; the rest is the main colour */
const HARDWARE_AFTER = /^\s*(?:[a-z-]+\s){0,1}(chain|chains|jewel|jewellery|jewelry|accessor|earring|button|buttons|zip|hardware|piping|studs?)/i;
const PART_AFTER = /^\s*(?:[a-z-]+\s){0,1}(sleeve|sleeves|trim|trims|bow|bows|ribbon|ribbons|binding|border|straps?)/i;
function colours(text: string): string[] {
  const all = coloursRaw(text);
  const lowT = text.toLowerCase();
  const after = (c: string) => lowT.slice(lowT.indexOf(c) + c.length);
  const hw = all.filter((c) => HARDWARE_AFTER.test(after(c)));
  const part = all.filter((c) => !hw.includes(c) && PART_AFTER.test(after(c)));
  return [...all.filter((c) => !hw.includes(c) && !part.includes(c)), ...part, ...hw];
}
function coloursRaw(text: string): string[] {
  const found: [string, number][] = [];
  for (const c of COLOURS) {
    const i = low(text).indexOf(c.name);
    if (i >= 0 && !found.some(([n]) => n.includes(c.name))) found.push([c.name, i]);
  }
  for (const [w, n] of [['red', 'cherry red'], ['pink', 'blush pink'], ['blue', 'cobalt'], ['green', 'emerald'], ['purple', 'lavender'], ['yellow', 'mustard'], ['brown', 'chocolate'], ['beige', 'camel'], ['cream', 'ivory']] as const) {
    const i = low(text).search(new RegExp(`\\b${w}\\b`));
    if (i >= 0 && !found.some(([x]) => x.includes(w))) found.push([n, i]);
  }
  return found.sort((a, b) => a[1] - b[1]).map(([n]) => n);
}

/** Read a free-text description into a spec. Unmentioned fields stay empty (the engine decides). */
export function understand(text: string, world: World): { spec: DesignSpec; found: string[] } {
  const t = ` ${text} `;
  const spec: DesignSpec = { world };
  const found: string[] = [];
  const aest = Object.entries(AESTHETIC_SYN).filter(([, ws]) => ws.some((w) => has(t, w))).map(([k]) => k);
  if (aest.length) { spec.aesthetics = aest; found.push('aesthetic'); }
  let g = pick(t, GARMENT_SYN);
  spec.fusion = world === 'genz' && (has(t, 'fusion') || has(t, 'indo') || (!!g && CLASSIC_ONLY.includes(g)));
  if (g) { spec.garment = g; found.push('garment'); }
  const skirtAsym = /asymmetric(al)? (skirt|hem)/i.test(t) && !/asymmetric(al)? neck/i.test(t);
  const neck = pick(t, Object.fromEntries(NECKLINES.filter((n) => n.name !== 'Asymmetric' || !skirtAsym).map((n) => [n.name, SYN[n.name] ?? [low(n.name)]])));
  if (neck) { spec.neckline = neck; found.push('neckline'); }
  const sl = pick(t, Object.fromEntries(SLEEVES.map((n) => [n.name, SYN[n.name] ?? [low(n.name)]])));
  if (sl) { spec.sleeves = sl; found.push('sleeves'); }
  const asymSkirt = has(t, 'asymmetric skirt') || has(t, 'asymmetric hem') || has(t, 'asymmetrical skirt');
  const sil = pick(t, Object.fromEntries(SILHOUETTES.filter((n) => n.name !== 'Asymmetric' || asymSkirt).map((n) => [n.name, SYN[n.name] ?? [low(n.name)]])));
  if (sil) { spec.silhouette = asymSkirt ? 'Asymmetric' : sil; found.push('silhouette'); }
  const len = pick(t, Object.fromEntries(LENGTHS.map((n) => [n.name, SYN[n.name] ?? [low(n.name)]])));
  if (len) { spec.length = len; found.push('length'); }
  else if (/\bshort\b(?! sleeve)/i.test(t)) spec.length = 'Mini';
  if (has(t, 'fitted waist') || has(t, 'tight')) spec.fit = 'fitted waist';
  if (has(t, 'loose') || has(t, 'relaxed')) spec.fit = 'relaxed';
  const fabT = t.replace(/\b(mesh|net|lace|sheer)\s+(sleeve|sleeves|panel|panels|trim|trims|inserts?)\b/gi, '');
  const fab = first(fabT, FABRIC_SYN);
  if (fab) { spec.fabric = fab; found.push('fabric'); }
  if (has(t, 'corset') && spec.silhouette && spec.silhouette !== 'Corset fit') spec.fit = 'corset-fitted bodice';
  const cs = colours(t);
  if (cs[0]) { spec.colour = cs[0]; found.push('colour'); }
  if (cs[1]) spec.colour2 = cs[1];
  const pr = pickAll(t, PRINTS.filter((p) => !['Solid', 'Custom uploaded print', 'AI-generated print'].includes(p.name)));
  if (pr[0]) { spec.print = pr[0]; found.push('print'); }
  const det = pickAll(t, DETAILS);
  if (fab === 'Lace') det.splice(det.indexOf('Lace'), det.includes('Lace') ? 1 : 0);
  if (det.length) { spec.details = det.map((d) => (d === 'Chains' && has(t, 'silver chain') ? 'Silver chains' : d)); found.push('details'); }
  const back = pick(t, Object.fromEntries(BACKS.map((n) => [n.name, SYN[n.name] ?? [low(n.name)]])));
  if (back) { spec.back = back; found.push('back'); }
  if (has(t, 'wedding')) spec.occasion = 'wedding';
  else if (has(t, 'party') || has(t, 'club')) spec.occasion = 'party';
  else if (has(t, 'college') || has(t, 'casual')) spec.occasion = 'everyday';
  const acc = t.match(/\b(with|and) ((?:silver|gold|chunky|pearl|statement)[a-z ]{2,30}(?:jewellery|jewelry|accessories|earrings|necklace|belt|bag))/i);
  if (acc) spec.accessories = acc[2].trim();
  if (!g) spec.garment = world === 'genz' ? 'Mini dress' : 'Lehenga';
  spec.notes = text.trim().slice(0, 160);
  return { spec: guard(spec), found };
}

/** Gen-Z rule: never drift into traditional wear unless the user asked for fusion. */
export function guard(spec: DesignSpec): DesignSpec {
  if (spec.world === 'genz' && !spec.fusion && spec.garment && CLASSIC_ONLY.includes(spec.garment)) return { ...spec, garment: 'Co-ord set' };
  return spec;
}

export function describeSpec(s: DesignSpec): string {
  const bits = [s.colour && s.colour !== 'your pick' ? s.colour : '', s.fabric?.toLowerCase(), (s.aesthetics ?? [])[0]?.replace(/ (Fashion|Aesthetic)$/, ''), s.garment?.toLowerCase()].filter(Boolean);
  const tail = [s.neckline && `${s.neckline.toLowerCase()} neckline`, s.sleeves && s.sleeves.toLowerCase(), s.silhouette && s.silhouette.toLowerCase(), s.details?.length ? s.details.slice(0, 3).join(', ').toLowerCase() : ''].filter(Boolean);
  return `${bits.join(' ')}${tail.length ? ' with ' + tail.join(', ') : ''}`.replace(/^./, (c) => c.toUpperCase());
}

export const titleOf = (s: DesignSpec) => `${s.colour ? s.colour.replace(/^./, (c) => c.toUpperCase()) + ' ' : ''}${s.garment ?? 'outfit'}`.slice(0, 40);

/* ------------------------------------------------------------------ conversational edits */
export interface Edit { spec: DesignSpec; changed: string[]; instruction: string; regenerateAll?: boolean; understood: boolean }

const LEN_ORDER = ['Cropped', 'Micro mini', 'Mini', 'Above knee', 'Midi', 'Ankle', 'Floor length'];

/** Apply one change request ("make the skirt shorter") to the spec, touching only what it names. */
export function applyEdit(spec: DesignSpec, text: string): Edit {
  const t = ` ${low(text)} `;
  const next: DesignSpec = { ...spec, details: [...(spec.details ?? [])] };
  const changed: string[] = [];
  const say = text.trim().replace(/\.$/, '');
  const addDetail = (d: string) => { if (!next.details!.includes(d)) next.details!.push(d); changed.push('details'); };
  const removeDetail = (d: string) => { next.details = next.details!.filter((x) => low(x) !== low(d)); changed.push('details'); };

  if (/(another|new|different) version|create (a )?variation|surprise me/.test(t)) {
    next.variation = (spec.variation ?? 0) + 1;
    return { spec: next, changed: ['variation'], instruction: 'Create a fresh variation of this design', regenerateAll: true, understood: true };
  }
  if (/more (unique|fashionable|trendy|stylish|edgy)/.test(t)) {
    next.notes = `${spec.notes ? spec.notes + '. ' : ''}${say}`.slice(0, 160);
    return { spec: next, changed: ['notes'], instruction: `${say}, keeping the same garment type and colours`, understood: true };
  }
  const shorter = /(shorter|shorten|less long)/.test(t), longer = /(longer|lengthen)/.test(t);
  if (shorter || longer) {
    const i = Math.max(0, LEN_ORDER.indexOf(spec.length ?? 'Midi'));
    const floor = /top|blouse|shirt|jacket/i.test(spec.garment ?? '') ? 0 : 1; // a dress or skirt is never "cropped"
    next.length = LEN_ORDER[Math.min(LEN_ORDER.length - 1, Math.max(floor, i + (shorter ? -1 : 1)))];
    changed.push('length');
  }
  if (/(tighter|more fitted|cinch|snatched)/.test(t)) { next.fit = has(t, 'waist') ? 'tightly fitted waist' : 'fitted'; changed.push('fit'); }
  if (/(looser|relaxed|more room)/.test(t)) { next.fit = 'relaxed'; changed.push('fit'); }
  if (/backless|open back/.test(t)) { next.back = 'Backless'; changed.push('back'); }
  else {
    const b = pick(t, Object.fromEntries(BACKS.map((n) => [n.name, SYN[n.name] ?? [low(n.name)]])));
    if (b && has(t, 'back')) { next.back = b; changed.push('back'); }
  }
  const fab = pick(t, FABRIC_SYN);
  if (fab && /(material|fabric|to |in |make it )/.test(t)) { next.fabric = fab; changed.push('fabric'); }
  if (/(sleeve)/.test(t)) {
    const sl = pick(t, Object.fromEntries(SLEEVES.map((n) => [n.name, SYN[n.name] ?? [low(n.name)]])));
    if (sl) { next.sleeves = sl; changed.push('sleeves'); } else if (/change|different/.test(t)) { next.sleeves = spec.sleeves === 'Puff sleeve' ? 'Bell sleeve' : 'Puff sleeve'; changed.push('sleeves'); }
  }
  if (/neck/.test(t)) {
    const n = pick(t, Object.fromEntries(NECKLINES.map((x) => [x.name, SYN[x.name] ?? [low(x.name)]])));
    if (n) { next.neckline = n; changed.push('neckline'); }
  }
  const sil = pick(t, Object.fromEntries(SILHOUETTES.map((n) => [n.name, SYN[n.name] ?? [low(n.name)]])));
  if (sil && /(make|change|skirt|silhouette|shape|into)/.test(t) && !changed.includes('fit')) { next.silhouette = sil; changed.push('silhouette'); }
  const cs = colours(t);
  if (cs.length && /(colou?r|make it|change|to )/.test(t) && !/accessor|chain|jewel/.test(t)) {
    if (/accent|trim|contrast|second/.test(t)) next.colour2 = cs[0]; else next.colour = cs[0];
    changed.push('colour');
  }
  if (/accessor|jewel|earring|necklace|bag|belt/.test(t) && /add|with|more/.test(t)) {
    const m = t.match(/add (?:some |a |an )?([a-z ]{3,40})/);
    next.accessories = (m?.[1] ?? say).trim();
    changed.push('accessories');
  }
  const remove = /(remove|without|no more|take off|drop)/.test(t);
  for (const d of DETAILS.map((x) => x.name)) {
    if ((SYN[d] ?? [low(d)]).some((w) => has(t, w)) && !(d === 'Decorative straps' && /back/.test(t))) {
      if (remove) removeDetail(d); else if (/add|with|put|more/.test(t)) addDetail(has(t, 'around the neck') || has(t, 'neckline') ? `${d} around the neckline` : d);
    }
  }
  const pr = pickAll(t, PRINTS.filter((p) => !['Solid', 'Custom uploaded print'].includes(p.name)));
  if (pr[0] && /(print|pattern)/.test(t)) { next.print = pr[0]; changed.push('print'); }
  if (/plain|solid colou?r/.test(t)) { next.print = 'Solid'; changed.push('print'); }

  const uniq = [...new Set(changed)];
  if (!uniq.length) {
    // not a known edit: keep it as a note, the image engine follows the wording
    next.notes = `${spec.notes ? spec.notes + '. ' : ''}${say}`.slice(-160);
    return { spec: next, changed: ['notes'], instruction: say, understood: false };
  }
  return { spec: guard(next), changed: uniq, instruction: say, understood: true };
}

/** Recommendations come only from the user's own world. */
export function recommendations(world: World) {
  return world === 'genz' ? GENZ_AESTHETICS : CLASSIC_CATEGORIES;
}
export const garmentsFor = (world: World) => GARMENT_TYPES.filter((g) => WORLD_INFO[world].garments.includes(g.name) || g.name === 'Custom outfit');
export const defaultSpec = (world: World): DesignSpec => (world === 'genz'
  ? { world, garment: 'Mini dress', neckline: 'Square neck', sleeves: 'Sleeveless', silhouette: 'Corset fit', length: 'Mini', fabric: 'Satin', colour: 'black', print: 'Solid', details: [] }
  : { world, garment: 'Anarkali', neckline: 'Round neck', sleeves: 'Full sleeve', silhouette: 'A-line', length: 'Floor length', fabric: 'Georgette', colour: 'maroon', colour2: 'gold', print: 'Solid', details: ['Embroidery'] });
export const FABRIC_NAMES = FABRICS.map((f) => f.name);
