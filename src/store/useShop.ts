/**
 * The shopper's own data that has to survive a reload: bag, wishlist, recently viewed, searches, compare list,
 * style taste, the occasion plan, orders and measurements. Kept on the device, one bucket per account, so two people sharing a
 * computer never see each other's. (Bag and wishlist themselves live in useApp; this file saves and restores them.)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { DEFAULT_BODY, useApp } from '@/store/useApp';
import { useCustomOrders } from '@/services/customOrders';
import type { Body } from '@/studio/model';
import { cleanSaved, mergeSaved, Saved } from '@/smart/saved';
import { EMPTY_TASTE, Taste } from '@/smart/taste';
import { EMPTY_PLAN, Plan } from '@/smart/planner';

interface ShopState {
  recent: string[];
  searches: string[];
  compare: string[];
  taste: Taste;
  plan: Plan;
  /** when the notifications were last opened */
  readAt: number;
  markRead: () => void;
  /** stories opened since the app started */
  seen: string[];
  view: (id: string) => void;
  searched: (q: string) => void;
  clearSearches: () => void;
  /** false when three pieces are already being compared */
  toggleCompare: (id: string) => boolean;
  clearCompare: () => void;
  judge: (id: string, like: boolean) => void;
  unjudge: (id: string) => void;
  resetTaste: () => void;
  setPlan: (fn: (p: Plan) => Plan) => void;
  markSeen: (id: string) => void;
}

export const useShop = create<ShopState>((set, get) => ({
  recent: [], searches: [], compare: [], taste: EMPTY_TASTE, plan: EMPTY_PLAN, readAt: 0, seen: [],
  markRead: () => set({ readAt: Date.now() }),
  view: (id) => set((s) => (s.recent[0] === id ? s : { recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 24) })),
  searched: (q) => { const t = q.trim().slice(0, 60); if (t.length > 1) set((s) => ({ searches: [t, ...s.searches.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8) })); },
  clearSearches: () => set({ searches: [] }),
  toggleCompare: (id) => {
    const c = get().compare;
    if (c.includes(id)) { set({ compare: c.filter((x) => x !== id) }); return true; }
    if (c.length >= 3) return false;
    set({ compare: [...c, id] });
    return true;
  },
  clearCompare: () => set({ compare: [] }),
  judge: (id, like) => set(({ taste: t }) => ({ taste: like ? { likes: [id, ...t.likes.filter((x) => x !== id)], passes: t.passes.filter((x) => x !== id) } : { likes: t.likes.filter((x) => x !== id), passes: [id, ...t.passes.filter((x) => x !== id)] } })),
  unjudge: (id) => set(({ taste: t }) => ({ taste: { likes: t.likes.filter((x) => x !== id), passes: t.passes.filter((x) => x !== id) } })),
  resetTaste: () => set({ taste: EMPTY_TASTE }),
  setPlan: (fn) => set((s) => ({ plan: fn(s.plan) })),
  markSeen: (id) => set((s) => (s.seen.includes(id) ? s : { seen: [...s.seen, id] })),
}));

/** A short, unreadable bucket name, so no email or phone number is written into storage. */
function bucket(): string {
  const u = useApp.getState().user;
  const who = u ? u.email || u.phone || u.name : '';
  if (!who) return 'dm.shop.v1.guest';
  let a = 0x811c9dc5, b = 5381;
  for (const c of who.toLowerCase()) { a = Math.imul(a ^ c.charCodeAt(0), 0x01000193); b = (Math.imul(b, 33) + c.charCodeAt(0)) | 0; }
  return `dm.shop.v1.${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}
const GUEST = 'dm.shop.v1.guest';

function snapshot(): Saved {
  const a = useApp.getState(), s = useShop.getState(), o = useCustomOrders.getState();
  const own = (Object.keys(DEFAULT_BODY) as (keyof Body)[]).some((k) => a.measurements[k] !== DEFAULT_BODY[k]);
  return { cart: a.cart, wishlist: a.wishlist, recent: s.recent, searches: s.searches, compare: s.compare, taste: s.taste, plan: s.plan, custom: o.list, bought: o.bought, body: own ? { ...a.measurements } : null, readAt: s.readAt };
}
function apply(d: Saved) {
  const known = new Set(useApp.getState().products.map((p) => p.id)); // a piece no longer sold drops out quietly
  const keep = (ids: string[]) => ids.filter((id) => known.has(id));
  useApp.setState({ cart: d.cart.filter((c) => known.has(c.productId)), wishlist: keep(d.wishlist), measurements: { ...DEFAULT_BODY, ...d.body } });
  useCustomOrders.setState({ list: d.custom, bought: d.bought });
  useShop.setState({ readAt: d.readAt, recent: keep(d.recent), searches: d.searches, compare: keep(d.compare), taste: { likes: keep(d.taste.likes), passes: keep(d.taste.passes) }, plan: { ...d.plan, events: d.plan.events.map((e) => (e.productId && !known.has(e.productId) ? { ...e, productId: undefined } : e)) } });
}

let started = false;
let key = GUEST;
let loading = false;
let timer: ReturnType<typeof setTimeout> | null = null;

async function load(next: string, carry: Saved | null) {
  key = next;
  loading = true;
  try {
    const own = cleanSaved(await AsyncStorage.getItem(next));
    if (key !== next) return; // the account changed again while this was loading
    apply(carry ? mergeSaved(own, carry) : own);
    if (carry && next !== GUEST) AsyncStorage.removeItem(GUEST).catch(() => {});
  } catch { /* storage blocked: keep working in memory */ } finally { if (key === next) loading = false; }
  save();
}
function save() {
  if (loading) return;
  if (timer) clearTimeout(timer);
  const at = key;
  const json = JSON.stringify(snapshot());
  timer = setTimeout(() => { AsyncStorage.setItem(at, json).catch(() => {}); }, 250);
}

/** Deletes everything kept for this account on this device. */
export function forgetMe() {
  if (timer) { clearTimeout(timer); timer = null; }
  apply(cleanSaved(null));
  save();
}

/** Call once, after a theme switch has put its session back. */
export async function startShopPersistence() {
  if (started) return;
  started = true;
  const now = snapshot();
  await load(bucket(), now.cart.length || now.wishlist.length || now.custom.length || now.bought.length ? now : null);
  useApp.subscribe((s, prev) => {
    if (s.user !== prev.user) {
      const next = bucket();
      if (next === key) return;
      // signing in brings along what was picked as a guest; signing out starts clean
      const carry = !prev.user && s.user ? snapshot() : null;
      if (timer) { clearTimeout(timer); timer = null; }
      load(next, carry);
      return;
    }
    if (s.cart !== prev.cart || s.wishlist !== prev.wishlist || s.measurements !== prev.measurements) save();
  });
  useCustomOrders.subscribe(save);
  useShop.subscribe((s, prev) => { if (s.seen === prev.seen) save(); });
}
