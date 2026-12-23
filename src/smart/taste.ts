/**
 * Style match: learns a shopper's taste from the pieces they like and pass on, ranks the shop by it, and can say why.
 * Everything stays on the device. Pure and unit-tested.
 */
import type { Product } from '@/data/mock';
import { FAMILY_INFO, Family, familyOf } from './colour';

export interface Taste { likes: string[]; passes: string[] }
export const EMPTY_TASTE: Taste = { likes: [], passes: [] };
type Kind = 'cat' | 'colour' | 'fabric' | 'tag' | 'price';
export type Weights = Record<string, number>;

const NOISE = /^(blossom collection|dry clean only|custom tailored)$/i;
const band = (n = NaN) => (Number.isNaN(n) ? 'unset' : n < 2000 ? 'low' : n < 5000 ? 'mid' : n < 9000 ? 'high' : 'luxe');
function features(p: Product): [Kind, string, number][] {
  return [
    ['cat', p.category, 1.2], ['colour', familyOf(p.color), 1.3], ['fabric', p.fabric, 0.7], ['price', band(p.price), 0.5],
    ...p.tags.filter((t) => !NOISE.test(t) && t !== p.fabric && t !== p.category).map((t): [Kind, string, number] => ['tag', t, 0.8]),
  ];
}

export function weightsOf(list: Product[], taste: Taste): Weights {
  const by = new Map(list.map((p) => [p.id, p]));
  const w: Weights = {};
  const learn = (ids: string[], sign: number) => ids.forEach((id) => { const p = by.get(id); if (p) for (const [k, v, x] of features(p)) w[`${k}:${v}`] = (w[`${k}:${v}`] ?? 0) + sign * x; });
  learn(taste.likes, 1);
  learn(taste.passes, -0.45);
  return w;
}
export function scoreOf(p: Product, w: Weights): number {
  const f = features(p);
  return f.reduce((s, [k, v]) => s + (w[`${k}:${v}`] ?? 0), 0) / Math.sqrt(f.length);
}

/** Pieces to suggest: best match first, never one already judged, and no more than three of a kind in a row. */
export function picksFor(list: Product[], taste: Taste, n = 12): Product[] {
  if (!taste.likes.length) return [];
  const w = weightsOf(list, taste);
  const seen = new Set([...taste.likes, ...taste.passes]);
  const pool = list.filter((p) => !seen.has(p.id)).map((p) => ({ p, s: scoreOf(p, w) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  const out: Product[] = [], later: Product[] = [];
  for (const { p } of pool) {
    const tail = out.slice(-3);
    if (tail.length === 3 && tail.every((x) => x.category === p.category)) later.push(p); else out.push(p);
    if (out.length >= n) break;
  }
  return [...out, ...later].slice(0, n);
}

/** A short true reason, from the strongest thing this piece shares with the liked ones. */
export function whyFor(p: Product, w: Weights): string | null {
  const best = features(p).filter(([k]) => k !== 'price').map(([k, v]) => ({ k, v, s: w[`${k}:${v}`] ?? 0 })).sort((a, b) => b.s - a.s)[0];
  if (!best || best.s <= 0) return null;
  const v = best.k === 'colour' ? FAMILY_INFO[best.v as Family].name.toLowerCase() : best.v.toLowerCase();
  return `Because you like ${v}`;
}

export interface StyleProfile { name: string; line: string; colours: Family[]; top: string[] }
export function profileOf(list: Product[], taste: Taste): StyleProfile | null {
  if (taste.likes.length < 3) return null;
  const w = weightsOf(list, taste);
  const top = (kind: Kind, n: number) => Object.entries(w).filter(([k, s]) => k.startsWith(kind + ':') && s > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k.slice(kind.length + 1));
  const colours = top('colour', 3) as Family[];
  const tags = top('tag', 4);
  const cats = top('cat', 2);
  const is = (re: RegExp) => [...tags, ...cats, ...top('fabric', 2)].some((x) => re.test(x));
  const lead = colours[0];
  const [name, line] = is(/grunge|leather/i) ? ['The Rebel', 'Worn-in layers, dark tones and a bit of noise.']
    : is(/academia|tailored|tartan/i) ? ['The Scholar', 'Tweed, tartan and sharp tailoring.']
    : is(/athleisure|activewear/i) ? ['The Mover', 'Clean lines you can actually move in.']
    : is(/festival|bandana|y2k|cargo/i) ? ['The Free Spirit', 'Colour, print and pockets, ready for a crowd.']
    : is(/sequin|crystal|corset|night out/i) ? ['The Showstopper', 'If it catches the light, it is yours.']
    : is(/bridal|zardozi|velvet/i) ? ['The Royal', 'Rich fabric, heavy handwork and a sense of occasion.']
    : is(/organza|floral|ruffle/i) ? ['The Romantic', 'Soft drapes, florals and light-as-air fabric.']
    : is(/handloom|handwoven|cotton|daily/i) ? ['The Purist', 'Honest fabric, easy shapes, made to live in.']
    : lead === 'black' || lead === 'white' ? ['The Minimalist', 'Quiet colours and strong shapes.']
    : ['The Classicist', 'Timeless pieces that never need explaining.'];
  return { name, line, colours, top: [...new Set([...cats, ...tags])].slice(0, 5) };
}

/** Cards for the deck: a mix of kinds, skipping what was already judged. */
export function deckFor(list: Product[], taste: Taste, n = 24): Product[] {
  const seen = new Set([...taste.likes, ...taste.passes]);
  const groups = new Map<string, Product[]>();
  for (const p of list) if (!seen.has(p.id)) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
  const cols = [...groups.values()], out: Product[] = [];
  for (let i = 0; out.length < n && cols.some((c) => i < c.length); i++) for (const c of cols) if (i < c.length && out.length < n) out.push(c[i]);
  return out;
}
