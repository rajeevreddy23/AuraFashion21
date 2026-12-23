/** Flipkart-style shop filters: pure logic, shared by the Shop page and its tests. */
import type { Product } from './mock';

export interface ShopFilter {
  fabrics: string[];
  colors: string[];
  boutiques: string[];
  rating: 0 | 3 | 4 | 4.5;
  discount: 0 | 20 | 30 | 50;
  tryOn: boolean;
  custom: boolean;
}

export const NO_FILTER: ShopFilter = { fabrics: [], colors: [], boutiques: [], rating: 0, discount: 0, tryOn: false, custom: false };

export const discountOf = (p: Product) => (p.mrp && p.price !== undefined && p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0);

export function applyFilter(list: Product[], f: ShopFilter): Product[] {
  return list.filter((p) =>
    (!f.fabrics.length || f.fabrics.includes(p.fabric))
    && (!f.colors.length || f.colors.includes(p.color))
    && (!f.boutiques.length || f.boutiques.includes(p.boutique))
    && p.rating >= f.rating
    && discountOf(p) >= f.discount
    && (!f.tryOn || p.tryOnReady)
    && (!f.custom || p.customizable));
}

/** how many separate filters are on (for the badge on the Filter button) */
export function filterCount(f: ShopFilter): number {
  return f.fabrics.length + f.colors.length + f.boutiques.length + (f.rating ? 1 : 0) + (f.discount ? 1 : 0) + (f.tryOn ? 1 : 0) + (f.custom ? 1 : 0);
}

/** the values on offer for each list filter, most common first, with counts */
export function facets(list: Product[]) {
  const count = (pick: (p: Product) => string) => {
    const m = new Map<string, number>();
    for (const p of list) { const k = pick(p); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value, n]) => ({ value, n }));
  };
  return { fabrics: count((p) => p.fabric), colors: count((p) => p.color), boutiques: count((p) => p.boutique) };
}

/** one chip per active filter, each with the change that removes it */
export function activeChips(f: ShopFilter): { label: string; clear: (f: ShopFilter) => ShopFilter }[] {
  const out: { label: string; clear: (f: ShopFilter) => ShopFilter }[] = [];
  for (const v of f.fabrics) out.push({ label: v, clear: (x) => ({ ...x, fabrics: x.fabrics.filter((y) => y !== v) }) });
  for (const v of f.colors) out.push({ label: v, clear: (x) => ({ ...x, colors: x.colors.filter((y) => y !== v) }) });
  for (const v of f.boutiques) out.push({ label: v, clear: (x) => ({ ...x, boutiques: x.boutiques.filter((y) => y !== v) }) });
  if (f.rating) out.push({ label: `${f.rating}★ & above`, clear: (x) => ({ ...x, rating: 0 }) });
  if (f.discount) out.push({ label: `${f.discount}% off or more`, clear: (x) => ({ ...x, discount: 0 }) });
  if (f.tryOn) out.push({ label: 'Try-on ready', clear: (x) => ({ ...x, tryOn: false }) });
  if (f.custom) out.push({ label: 'Customisable', clear: (x) => ({ ...x, custom: false }) });
  return out;
}

export const toggleIn = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

/** a delivery promise like Flipkart's: four days out, skipping Sunday */
export function deliveryBy(now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + 4);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}
