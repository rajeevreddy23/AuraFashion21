/** Checks the shopper's saved data before it is used: it lives in storage the page can edit, so nothing in it is trusted. */
import type { Taste } from './taste';
import type { Plan, PlanEvent } from './planner';
import { parseDay } from './planner';

export interface CartLine { productId: string; variantId: string; size: string; qty: number }
export interface Saved { cart: CartLine[]; wishlist: string[]; recent: string[]; searches: string[]; compare: string[]; taste: Taste; plan: Plan }

const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const ids = (v: unknown, cap: number, max = 80) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => str(x, max)))].slice(0, cap) : []);
const KINDS = ['wedding', 'haldi', 'mehendi', 'sangeet', 'reception', 'festive', 'party', 'daily', 'office', 'festival', 'gym', 'date'];

export function cleanSaved(json: string | null): Saved {
  let raw: unknown = null;
  if (json && json.length < 400_000) try { raw = JSON.parse(json); } catch { /* start empty */ }
  const d = obj(raw), t = obj(d.taste), p = obj(d.plan);
  const cart = (Array.isArray(d.cart) ? d.cart : []).map(obj).filter((c) => str(c.productId, 80) && str(c.variantId, 80) && str(c.size, 20) && Number.isInteger(c.qty) && (c.qty as number) > 0 && (c.qty as number) <= 10)
    .slice(0, 50).map((c) => ({ productId: c.productId, variantId: c.variantId, size: c.size, qty: c.qty }) as CartLine);
  const events = (Array.isArray(p.events) ? p.events : []).map(obj).filter((e) => str(e.id, 80) && str(e.name, 40) && KINDS.includes(e.kind as string) && str(e.date, 10) && !!parseDay(e.date))
    .slice(0, 20).map((e) => ({ id: e.id, name: e.name, kind: e.kind, date: e.date, ...(str(e.productId, 80) ? { productId: e.productId } : null) }) as PlanEvent);
  const budget = typeof p.budget === 'number' && Number.isFinite(p.budget) && p.budget >= 0 && p.budget <= 1e8 ? Math.round(p.budget) : 0;
  return {
    cart, wishlist: ids(d.wishlist, 300), recent: ids(d.recent, 24), searches: ids(d.searches, 8, 60), compare: ids(d.compare, 3),
    taste: { likes: ids(t.likes, 200), passes: ids(t.passes, 300) }, plan: { title: str(p.title, 60) ? p.title : '', budget, events },
  };
}

/** Browsing done before signing in joins the account's own data. */
export function mergeSaved(own: Saved, guest: Saved): Saved {
  const both = (a: string[], b: string[], n: number) => [...new Set([...a, ...b])].slice(0, n);
  const has = (c: CartLine) => own.cart.some((x) => x.productId === c.productId && x.variantId === c.variantId && x.size === c.size);
  return {
    cart: [...own.cart, ...guest.cart.filter((c) => !has(c))], wishlist: both(guest.wishlist, own.wishlist, 300), recent: both(guest.recent, own.recent, 24), searches: both(guest.searches, own.searches, 8),
    compare: guest.compare.length ? guest.compare : own.compare, taste: { likes: both(own.taste.likes, guest.taste.likes, 200), passes: both(own.taste.passes, guest.taste.passes, 300) }, plan: own.plan.events.length ? own.plan : guest.plan,
  };
}
