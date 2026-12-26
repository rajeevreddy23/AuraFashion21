/**
 * Plain-language shop search: "red saree under 5000 for a wedding" becomes a category, a colour family, a top price
 * and an occasion, and whatever words are left must appear in the piece itself. Runs on the device; pure and unit-tested.
 */
import { standing } from './rank';
import type { Product } from '@/data/mock';
import { Family, FAMILY_INFO, familyOf, SHADES } from './colour';

export type OccasionKey = 'wedding' | 'haldi' | 'mehendi' | 'sangeet' | 'reception' | 'festive' | 'party' | 'daily' | 'office' | 'festival' | 'gym' | 'date';
export interface Query { cats: string[]; families: Family[]; shades: string[]; min?: number; max?: number; occasion?: OccasionKey; words: string[] }
export interface Hit { p: Product; score: number }

const CAT_WORDS: [string, string[]][] = [
  ['Sarees', ['saree', 'sarees', 'sari', 'saris']], ['Lehenga', ['lehenga', 'lehengas', 'lehnga', 'lengha', 'ghagra']], ['Kurtis', ['kurti', 'kurtis', 'kurta', 'kurtas']],
  ['Anarkali', ['anarkali', 'anarkalis']], ['Salwar', ['salwar', 'salwars', 'churidar', 'punjabi suit']], ['Gowns', ['gown', 'gowns']], ['Blouses', ['blouse', 'blouses']],
  ['Co-ords', ['co-ord', 'co-ords', 'coord', 'coords', 'co ord', 'co ords']], ['Pant Sets', ['pant set', 'pant sets']], ['Crop Tops', ['crop top', 'crop tops', 'bustier']],
  ['Bodycon', ['bodycon']], ['Jumpsuits', ['jumpsuit', 'jumpsuits']], ['Activewear', ['activewear', 'gym wear', 'athleisure', 'leggings', 'workout']],
  ['Festival Sets', ['festival set', 'festival sets']], ['Grunge Layers', ['grunge']], ['Dark Academia', ['dark academia', 'academia', 'blazer', 'tweed', 'tartan']],
  ['Sharara', ['sharara', 'shararas', 'gharara', 'ghararas']], ['Menswear', ['men', 'mens', "men's", 'sherwani', 'nehru jacket', 'kurta pajama', 'groom']],
  ['Indo-western', ['indo-western', 'indo western', 'fusion']], ['Streetwear', ['streetwear', 'street wear', 'hoodie', 'cargo', 'cargos', 'oversized']],
  ['Winter Wear', ['winter', 'coat', 'coats', 'trench', 'jacket', 'jackets']],
];
const OCCASION_WORDS: [OccasionKey, string[]][] = [
  ['wedding', ['wedding', 'bridal', 'bride', 'shaadi', 'shadi', 'marriage']], ['haldi', ['haldi']], ['mehendi', ['mehendi', 'mehndi']], ['sangeet', ['sangeet', 'garba', 'dandiya']],
  ['reception', ['reception', 'cocktail', 'engagement']], ['festive', ['festive', 'diwali', 'puja', 'pooja', 'eid', 'navratri', 'sankranti', 'ugadi', 'onam']],
  ['party', ['party', 'birthday', 'night out', 'clubbing', 'club', 'new year']], ['daily', ['daily', 'everyday', 'casual', 'college']], ['office', ['office', 'work', 'formal']],
  ['festival', ['concert', 'music festival', 'fest']], ['gym', ['gym', 'yoga', 'running']], ['date', ['date night', 'date', 'brunch']],
];
export const OCCASION_NAME: Record<OccasionKey, string> = {
  wedding: 'Wedding', haldi: 'Haldi', mehendi: 'Mehendi', sangeet: 'Sangeet', reception: 'Reception', festive: 'Festive', party: 'Party', daily: 'Everyday', office: 'Office', festival: 'Concert', gym: 'Workout', date: 'Date night',
};
const STOP = new Set(['a', 'an', 'the', 'for', 'in', 'with', 'and', 'or', 'of', 'my', 'me', 'i', 'to', 'show', 'find', 'want', 'need', 'some', 'something', 'outfit', 'outfits', 'dress', 'dresses', 'look', 'looks', 'wear', 'rs', 'inr', 'colour', 'color', 'colored', 'coloured', 'nice', 'good', 'best', 'function', 'ceremony', 'on', 'at', 'is', 'please', 'rupees', 'budget', 'price']);

const amount = (n: string, k?: string) => Math.round(parseFloat(n.replace(/,/g, '')) * (k ? 1000 : 1));
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function parseQuery(raw: string): Query {
  let t = ` ${raw.toLowerCase().slice(0, 120).replace(/₹|\brs\.?(?=\s*\d)/g, ' ').replace(/[^\p{L}\p{N}\s.,-]/gu, ' ')} `;
  const q: Query = { cats: [], families: [], shades: [], words: [] };
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => { const m = t.match(re); if (m) { fn(m); t = t.replace(m[0], ' '); } };
  const N = '(\\d[\\d,]*(?:\\.\\d+)?)\\s*(k\\b)?';
  take(new RegExp(`(?:between|from)?\\s*${N}\\s*(?:to|and|-)\\s*${N}`), (m) => {
    const a = amount(m[1], m[2] ?? (m[4] && parseFloat(m[1]) < 100 ? 'k' : undefined)), b = amount(m[3], m[4]);
    q.min = Math.min(a, b); q.max = Math.max(a, b);
  });
  if (q.max === undefined) {
    take(new RegExp(`(?:under|below|less than|within|upto|up to|max|maximum)\\s*${N}`), (m) => { q.max = amount(m[1], m[2]); });
    take(new RegExp(`(?:over|above|more than|min|minimum|atleast|at least)\\s*${N}`), (m) => { q.min = amount(m[1], m[2]); });
  }
  const grab = (word: string) => { const re = new RegExp(`(?<![\\p{L}-])${esc(word)}(?![\\p{L}-])`, 'u'); if (!re.test(t)) return false; t = t.replace(re, ' '); return true; };
  for (const [cat, ws] of CAT_WORDS) for (const w of [...ws].sort((a, b) => b.length - a.length)) if (grab(w) && !q.cats.includes(cat)) q.cats.push(cat);
  for (const [k, ws] of OCCASION_WORDS) for (const w of ws) if (grab(w) && !q.occasion) q.occasion = k;
  for (const s of SHADES) if (grab(s.word)) { q.shades.push(s.word); if (!q.families.includes(s.family)) q.families.push(s.family); }
  q.words = [...new Set(t.split(/[\s,.]+/).map((w) => w.replace(/^-+|-+$/g, '')).filter((w) => w.length > 1 && !STOP.has(w)))];
  return q;
}

/** Does this piece suit the occasion? Worked out from what the catalogue says about it. */
export function suits(p: Product, o: OccasionKey): boolean {
  const tag = (re: RegExp) => p.tags.some((x) => re.test(x));
  const fam = familyOf(p.color);
  const ethnic = ['Sarees', 'Lehenga', 'Anarkali', 'Salwar', 'Kurtis', 'Gowns'].includes(p.category);
  const everyday = tag(/daily wear/i);
  switch (o) {
    case 'wedding': return tag(/bridal|wedding|zardozi|zari/i) || (p.category === 'Lehenga') || (p.category === 'Sarees' && !everyday && ['red', 'metallic', 'green', 'purple'].includes(fam));
    case 'haldi': return fam === 'yellow' || (ethnic && fam === 'orange');
    case 'mehendi': return ethnic && (fam === 'green' || tag(/mirror|floral/i));
    case 'sangeet': return tag(/sequin|mirror|crystal|ruffle|party wear/i) || p.category === 'Lehenga';
    case 'reception': return (p.category === 'Gowns') || tag(/sequin|crystal|zardozi|velvet|satin/i);
    case 'festive': return tag(/festive|party wear|zari|floral embroidery|silk|traditional|wedding/i) && ethnic;
    case 'party': return tag(/party wear|night out|sequin|corset/i);
    case 'daily': return everyday || tag(/casual|cotton|street|linen|y2k|summer/i);
    case 'office': return tag(/office|linen|tailored|block print/i) || (p.category === 'Kurtis' && p.fabric.includes('Cotton'));
    case 'festival': return tag(/festival|bandana|cargo|grunge|street/i);
    case 'gym': return p.category === 'Activewear' || tag(/athleisure/i);
    case 'date': return tag(/night out|satin|floral|corset|brunch|maxi/i) || ['Dresses', 'Bodycon'].includes(p.category);
  }
}

const hay = (p: Product) => `${p.title} ${p.fabric} ${p.color} ${p.boutique} ${p.category} ${p.tags.join(' ')} ${p.description}`.toLowerCase();
/** one letter wrong, missing, extra or two swapped */
export function near(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)) return true;
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}
function wordScore(p: Product, w: string): number {
  const h = hay(p);
  if (h.includes(w)) return p.title.toLowerCase().includes(w) ? 6 : 3;
  return h.split(/[^\p{L}\p{N}]+/u).some((x) => near(x, w)) ? 2 : 0;
}

function run(list: Product[], q: Query): Hit[] {
  const out: Hit[] = [];
  for (const p of list) {
    if (q.max !== undefined && (p.price ?? Infinity) > q.max) continue;
    if (q.min !== undefined && (p.price ?? 0) < q.min) continue;
    if (q.cats.length && !q.cats.includes(p.category)) continue;
    if (q.families.length && !q.families.includes(familyOf(p.color))) continue;
    if (q.occasion && !suits(p, q.occasion)) continue;
    let score = p.rating + Math.min(2, standing(p) / 400);
    if (q.shades.some((s) => p.color.toLowerCase().includes(s))) score += 5;
    let ok = true;
    for (const w of q.words) { const s = wordScore(p, w); if (!s) { ok = false; break; } score += s; }
    if (ok) out.push({ p, score });
  }
  return out.sort((a, b) => b.score - a.score);
}

export interface SearchResult { query: Query; hits: Product[]; /** set when nothing matched exactly and part of the request was dropped */ relaxed?: string }

/** Search, and when nothing matches drop one part of the request at a time and say which. */
export function smartSearch(list: Product[], raw: string): SearchResult {
  const query = parseQuery(raw);
  const exact = run(list, query);
  if (exact.length) return { query, hits: exact.map((h) => h.p) };
  const tries: [string, Partial<Query>, boolean][] = [
    ['the price', { min: undefined, max: undefined }, query.min !== undefined || query.max !== undefined],
    ['the colour', { families: [], shades: [] }, query.families.length > 0],
    ['the occasion', { occasion: undefined }, !!query.occasion],
    ['the extra words', { words: [] }, query.words.length > 0 && (query.cats.length > 0 || query.families.length > 0 || !!query.occasion)],
  ];
  for (const [what, patch, applies] of tries) {
    if (!applies) continue;
    const next = { ...query, ...patch };
    if (!next.cats.length && !next.families.length && !next.occasion && !next.words.length && next.max === undefined && next.min === undefined) continue;
    const r = run(list, next);
    if (r.length) return { query, hits: r.map((h) => h.p), relaxed: what };
  }
  return { query, hits: [] };
}

/** What the search understood, as short labels. */
export function understood(q: Query): string[] {
  const rs = (n: number) => '₹' + n.toLocaleString('en-IN');
  const out = [...q.cats];
  q.families.forEach((f) => out.push(FAMILY_INFO[f].name));
  if (q.occasion) out.push(OCCASION_NAME[q.occasion]);
  if (q.min !== undefined && q.max !== undefined) out.push(`${rs(q.min)} to ${rs(q.max)}`);
  else if (q.max !== undefined) out.push(`Under ${rs(q.max)}`);
  else if (q.min !== undefined) out.push(`Over ${rs(q.min)}`);
  q.words.forEach((w) => out.push(`“${w}”`));
  return out;
}
