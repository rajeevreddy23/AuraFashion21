import type { Product } from './mock';
import { rupee } from '../config/pricing';

/** A dress can be in the shop before its price is set. These keep that one rule in one place. */
type Priced = Pick<Product, 'price'>;
export const NO_PRICE = 'Price coming soon';

export const priceText = (p: Priced) => (p.price === undefined ? NO_PRICE : rupee(p.price));

/** Inside a price range. A piece with no price is in no range. */
export const priceWithin = (p: Priced, r: { min?: number; max?: number }) =>
  (r.min === undefined && r.max === undefined) || (p.price !== undefined && p.price >= (r.min ?? 0) && p.price <= (r.max ?? Infinity));

/** Sort by price, with unpriced pieces last in both directions. */
export const byPrice = (dir: 'low' | 'high') => (a: Priced, b: Priced) => {
  if (a.price === undefined || b.price === undefined) return Number(a.price === undefined) - Number(b.price === undefined);
  return dir === 'low' ? a.price - b.price : b.price - a.price;
};

const known = (list: Priced[]) => list.flatMap((p) => p.price ?? []);
/** Lowest price in the list, or undefined when nothing in it has a price. */
export const lowestPrice = (list: Priced[]) => { const k = known(list); return k.length ? Math.min(...k) : undefined; };
export const highestPrice = (list: Priced[]) => { const k = known(list); return k.length ? Math.max(...k) : undefined; };
/** "From ₹1,299", or "Price coming soon" when nothing in the list has a price. */
export const fromText = (list: Priced[]) => { const lo = lowestPrice(list); return lo === undefined ? NO_PRICE : `From ${rupee(lo)}`; };
