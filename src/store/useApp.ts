import type { Member, OccasionId } from '@/data/groupThemes';
import { create } from 'zustand';
import { TRYON_PRICES, TryOnMode, TryOnPrice, Plan, PLANS, MAX_WALLET_BALANCE, PREMIUM_FREE } from '@/config/pricing';
import { Design, newDesign, Body } from '@/studio/model';
import { PRODUCTS, Product } from '@/data/mock';
import type { MotifPlacement } from '@/studio/motifs';
import { setAuthToken, auth } from '@/services/api';
import { firebaseSignOut } from '@/services/firebase';

export type Role = 'shopper' | 'boutique' | 'admin';

export interface WalletTxn {
  id: string;
  at: number;
  amount: number; // + credit / - debit
  label: string;
  status: 'reserved' | 'charged' | 'refunded' | 'credited';
}

export interface TryOnPhoto { uri: string; sample?: string; modelId?: string /* saved model from the user's library */ }

export interface TryOnSession {
  mode: TryOnMode;
  productId?: string;
  variantId?: string; // which design option of the dress
  designId?: string;
  shared?: { uri?: string; link?: string; category: string; title: string; assetId?: string; site?: string; price?: number | null };
  photo?: TryOnPhoto;
  photo2?: TryOnPhoto; // dual: optional second person photo (if not in one photo)
  personGenders?: ['female' | 'male', 'female' | 'male'];
  consent: { self: boolean; terms: boolean };
  jobId?: string;
  txnId?: string;
  resultUri?: string;
  resultAt?: number;
  savedToVault?: boolean;
}

export interface CartItem { productId: string; variantId: string; size: string; qty: number }

export interface Bid { id: string; boutique: string; rating: number; total: number; days: number; trial: boolean; note: string }
export interface CustomRequest {
  id: string;
  createdAt: number;
  title: string;
  designId?: string;
  productId?: string;
  variantId?: string;
  budget: [number, number];
  deadline: string;
  fabric: 'boutique' | 'own';
  notes: string;
  estimate: number;
  status: 'bidding' | 'accepted';
  bids: Bid[];
  acceptedBidId?: string;
  orderId?: string;
  /** family / group theme order: everyone, one theme, one boutique */
  group?: GroupSpec;
}

export interface GroupSpec {
  occasion: OccasionId;
  themeId: string;
  style: 'match' | 'coordinate';
  members: Member[];
  oneFabric: boolean;
}

interface AppState {
  // auth
  user: { name: string; phone: string; email?: string } | null;
  role: Role; // the view currently shown
  roles: Role[]; // granted by the server (token claims) — never chosen by the user
  login: (name: string, phone: string, roles: Role[], view?: Role) => void;
  switchView: (r: Role) => boolean;
  logout: () => void;

  // usage limits
  usage: { day: string; counts: Partial<Record<TryOnMode, number>>; month: string; designUsed: number; hdUsed: number };
  canStartTryOn: (mode: TryOnMode) => { ok: boolean; reason?: string; coveredByPlan: boolean };
  recordTryOn: (mode: TryOnMode, coveredByPlan: boolean) => void;

  // custom stitching (customer side)
  customRequests: CustomRequest[];
  addCustomRequest: (r: Omit<CustomRequest, 'id' | 'createdAt' | 'status' | 'bids'>) => string;
  acceptBid: (reqId: string, bidId: string, orderId: string) => void;

  // pricing (admin editable)
  prices: Record<TryOnMode, TryOnPrice>;
  setPrice: (mode: TryOnMode, patch: Partial<TryOnPrice>) => void;

  // wallet
  wallet: number;
  txns: WalletTxn[];
  topUp: (amount: number, bonus?: number) => void;
  reserve: (amount: number, label: string) => string; // returns txn id
  settle: (txnId: string, ok: boolean) => void;

  plan: Plan['id'];
  /** One-time Advanced Studio purchase (no subscription needed). */
  studioUnlocked: boolean;
  unlockStudio: () => void;
  setPlan: (p: Plan['id']) => void;

  // try-on
  tryOn: TryOnSession;
  startTryOn: (s: Partial<TryOnSession> & { mode: TryOnMode }) => void;
  patchTryOn: (s: Partial<TryOnSession>) => void;

  // shop
  products: Product[];
  wishlist: string[];
  toggleWish: (id: string) => void;
  cart: CartItem[];
  addToCart: (i: CartItem) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  clearCart: () => void;

  // studio
  designs: Design[];
  activeDesignId: string;
  activeDesign: () => Design;
  updateDesign: (fn: (d: Design) => void, record?: boolean) => void;
  checkpoint: () => void;
  createDesign: (type: Design['type'], name: string, init?: (d: Design) => void) => string;
  addMotif: (m: Omit<MotifPlacement, 'uid'>) => boolean;
  removeMotif: (uid: string) => void;
  setActiveDesign: (id: string) => void;
  undoStack: string[];
  redoStack: string[];
  undo: () => void;
  redo: () => void;

  // measurements vault (shopper)
  measurements: Body;
  setMeasurements: (b: Partial<Body>) => void;

  // boutique uploads
  addProduct: (p: Product) => void;
}

const seedDesigns: Design[] = [
  { ...newDesign('lehenga', 'Royal Peacock Bridal Lehenga'), id: 'd-royal', version: 3 },
  { ...newDesign('saree', 'Emerald Silk Saree'), id: 'd-emerald', updatedAt: Date.now() - 86400e3 },
  { ...newDesign('blouse', 'Ivory Zardozi Blouse'), id: 'd-ivory', updatedAt: Date.now() - 3 * 86400e3 },
  { ...newDesign('gown', 'Sage Festive Gown'), id: 'd-sage', updatedAt: Date.now() - 7 * 86400e3 },
];
seedDesigns[0].motifs = [
  { uid: 'm1', shape: 'paisley', zone: 'skirt-allover', technique: 'zari', sizeCm: 4, spacingCm: 14, color: '#E2C178' },
  { uid: 'm2', shape: 'lotus', zone: 'skirt-border', technique: 'zari', sizeCm: 7, spacingCm: 12, color: '#F3D68A' },
];
seedDesigns[1].fabrics.skirt.color = '#0B5D3F';
seedDesigns[2].fabrics.blouse.color = '#F3EEE2';
seedDesigns[3].fabrics.skirt.color = '#9DB39A';

const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => new Date().toISOString().slice(0, 10);
const month = () => new Date().toISOString().slice(0, 7);
const rolloverUsage = (u: AppState['usage']): AppState['usage'] => {
  let n = u;
  if (n.day !== today()) n = { ...n, day: today(), counts: {} };
  if (n.month !== month()) n = { ...n, month: month(), designUsed: 0, hdUsed: 0 };
  return n;
};

export const useApp = create<AppState>((set, get) => ({
  user: null,
  role: 'shopper',
  roles: ['shopper'],
  login: (name, phone, roles, view) => set({ user: { name, phone }, roles, role: view && roles.includes(view) ? view : roles[0] }),
  switchView: (r) => {
    if (!get().roles.includes(r)) return false;
    set({ role: r });
    return true;
  },
  logout: () => { auth.logout().catch(() => {}); firebaseSignOut(); setAuthToken(null); set({ user: null, roles: ['shopper'], role: 'shopper', studioUnlocked: false, plan: 'free', cart: [], tryOn: { mode: 'normal', consent: { self: false, terms: false } } }); },

  usage: { day: today(), counts: {}, month: month(), designUsed: 0, hdUsed: 0 },
  canStartTryOn: (mode) => {
    const s = get();
    const u = rolloverUsage(s.usage);
    const used = u.counts[mode] ?? 0;
    const cap = s.prices[mode].dailyCap;
    if (used >= cap) return { ok: false, reason: `Daily limit reached (${cap} ${s.prices[mode].label} per day)`, coveredByPlan: false };
    const plan = PLANS.find((p) => p.id === s.plan)!;
    const covered = (mode === 'design' && u.designUsed < plan.includedDesignTryOns) || (mode === 'hd' && u.hdUsed < plan.includedHd);
    if (!covered && s.wallet < s.prices[mode].price) return { ok: true, reason: 'low-balance', coveredByPlan: false };
    return { ok: true, coveredByPlan: covered };
  },
  recordTryOn: (mode, covered) =>
    set((s) => {
      const u = rolloverUsage(s.usage);
      return {
        usage: {
          ...u,
          counts: { ...u.counts, [mode]: (u.counts[mode] ?? 0) + 1 },
          designUsed: u.designUsed + (covered && mode === 'design' ? 1 : 0),
          hdUsed: u.hdUsed + (covered && mode === 'hd' ? 1 : 0),
        },
      };
    }),

  customRequests: [],
  addCustomRequest: (r) => {
    const id = 'REQ-' + Date.now().toString(36).toUpperCase();
    // Demo bids so the flow can be tested; the server fills these from real boutiques.
    const mid = (r.budget[0] + r.budget[1]) / 2;
    const bids: Bid[] = [
      { id: id + '-1', boutique: 'Shree Boutique Studio', rating: 4.9, total: Math.round(mid * 0.96 / 50) * 50, days: 14, trial: true, note: 'Includes 1 trial + 2 alterations' },
      { id: id + '-2', boutique: 'Ananya Atelier', rating: 4.8, total: Math.round(r.budget[0] * 1.02 / 50) * 50, days: 18, trial: true, note: 'Hand zardozi, own karigars' },
      { id: id + '-3', boutique: 'Kavya Drapes', rating: 4.6, total: Math.round(r.budget[1] * 0.99 / 50) * 50, days: 10, trial: false, note: 'Express delivery' },
    ];
    set((s) => ({ customRequests: [{ ...r, id, createdAt: Date.now(), status: 'bidding', bids }, ...s.customRequests] }));
    return id;
  },
  acceptBid: (reqId, bidId, orderId) =>
    set((s) => ({ customRequests: s.customRequests.map((r) => (r.id === reqId ? { ...r, status: 'accepted', acceptedBidId: bidId, orderId } : r)) })),

  prices: JSON.parse(JSON.stringify(TRYON_PRICES)),
  setPrice: (mode, patch) => set((s) => ({ prices: { ...s.prices, [mode]: { ...s.prices[mode], ...patch } } })),

  // New users start at ₹0. Real money is only added by a verified top-up.
  wallet: 0,
  txns: [],
  topUp: (amount, bonus = 0) =>
    set((s) => ({
      wallet: Math.min(MAX_WALLET_BALANCE, s.wallet + amount + bonus),
      txns: [{ id: uid(), at: Date.now(), amount: amount + bonus, label: bonus ? `Top-up ₹${amount} + ₹${bonus} bonus` : `Top-up ₹${amount}`, status: 'credited' }, ...s.txns],
    })),
  reserve: (amount, label) => {
    if (amount > get().wallet) throw new Error('Not enough wallet balance');
    const id = uid();
    set((s) => ({ wallet: s.wallet - amount, txns: [{ id, at: Date.now(), amount: -amount, label, status: 'reserved' }, ...s.txns] }));
    return id;
  },
  settle: (txnId, ok) =>
    set((s) => {
      const t = s.txns.find((x) => x.id === txnId);
      if (!t || t.status !== 'reserved') return s;
      return {
        wallet: ok ? s.wallet : s.wallet - t.amount,
        txns: s.txns.map((x) => (x.id === txnId ? { ...x, status: ok ? 'charged' : 'refunded' } : x)),
      };
    }),

  plan: 'free',
  studioUnlocked: false,
  unlockStudio: () => set({ studioUnlocked: true }),
  setPlan: (plan) => set({ plan }),

  tryOn: { mode: 'normal', consent: { self: false, terms: false } },
  startTryOn: (s) => set({ tryOn: { consent: { self: false, terms: false }, ...s } }),
  patchTryOn: (s) => set((st) => ({ tryOn: { ...st.tryOn, ...s } })),

  products: PRODUCTS,
  wishlist: [],
  toggleWish: (id) => set((s) => ({ wishlist: s.wishlist.includes(id) ? s.wishlist.filter((x) => x !== id) : [...s.wishlist, id] })),
  cart: [],
  addToCart: (i) =>
    set((s) => {
      const ex = s.cart.find((c) => c.productId === i.productId && c.size === i.size && c.variantId === i.variantId);
      if (ex) return { cart: s.cart.map((c) => (c === ex ? { ...c, qty: c.qty + i.qty } : c)) };
      return { cart: [...s.cart, i] };
    }),
  removeFromCart: (id, variantId) => set((s) => ({ cart: s.cart.filter((c) => !(c.productId === id && (!variantId || c.variantId === variantId))) })),
  clearCart: () => set({ cart: [] }),

  designs: seedDesigns,
  activeDesignId: 'd-royal',
  activeDesign: () => get().designs.find((d) => d.id === get().activeDesignId) ?? get().designs[0],
  updateDesign: (fn, record = true) =>
    set((s) => {
      const cur = s.designs.find((d) => d.id === s.activeDesignId)!;
      const snapshot = JSON.stringify(cur);
      const next: Design = JSON.parse(snapshot);
      fn(next);
      next.updatedAt = Date.now();
      return {
        designs: s.designs.map((d) => (d.id === next.id ? next : d)),
        ...(record ? { undoStack: [...s.undoStack.slice(-40), snapshot], redoStack: [] } : {}),
      };
    }),
  checkpoint: () =>
    set((s) => {
      const cur = s.designs.find((d) => d.id === s.activeDesignId)!;
      return { undoStack: [...s.undoStack.slice(-40), JSON.stringify(cur)], redoStack: [] };
    }),
  createDesign: (type, name, init) => {
    const s0 = get();
    const max = (PREMIUM_FREE ? 500 : PLANS.find((p) => p.id === s0.plan)!.maxDesigns) + 4; // +4 demo seeds
    if (s0.designs.length >= max) return '';
    const d = newDesign(type, name);
    init?.(d);
    set((s) => ({ designs: [d, ...s.designs], activeDesignId: d.id, undoStack: [], redoStack: [] }));
    return d.id;
  },
  setActiveDesign: (id) => set({ activeDesignId: id, undoStack: [], redoStack: [] }),
  addMotif: (m) => {
    const s = get();
    const d = s.activeDesign();
    if (!PREMIUM_FREE && s.plan === 'free' && d.motifs.length >= 3) return false;
    s.updateDesign((x) => { x.motifs = [...x.motifs, { ...m, uid: uid() }]; });
    return true;
  },
  removeMotif: (uidToRemove) => get().updateDesign((x) => { x.motifs = x.motifs.filter((m) => m.uid !== uidToRemove); }),
  undoStack: [],
  redoStack: [],
  undo: () =>
    set((s) => {
      const prev = s.undoStack[s.undoStack.length - 1];
      if (!prev) return s;
      const cur = s.designs.find((d) => d.id === s.activeDesignId)!;
      const restored: Design = JSON.parse(prev);
      return {
        designs: s.designs.map((d) => (d.id === restored.id ? restored : d)),
        undoStack: s.undoStack.slice(0, -1),
        redoStack: [...s.redoStack, JSON.stringify(cur)],
      };
    }),
  redo: () =>
    set((s) => {
      const nxt = s.redoStack[s.redoStack.length - 1];
      if (!nxt) return s;
      const cur = s.designs.find((d) => d.id === s.activeDesignId)!;
      const restored: Design = JSON.parse(nxt);
      return {
        designs: s.designs.map((d) => (d.id === restored.id ? restored : d)),
        redoStack: s.redoStack.slice(0, -1),
        undoStack: [...s.undoStack, JSON.stringify(cur)],
      };
    }),

  measurements: { height: 165, bust: 88, underbust: 74, waist: 72, hip: 98, shoulder: 38, armLength: 42, bicep: 26, heel: 8.9 },
  setMeasurements: (b) => set((s) => ({ measurements: { ...s.measurements, ...b } })),

  addProduct: (p) => set((s) => ({ products: [p, ...s.products] })),
}));

export const useProduct = (id?: string) => useApp((s) => s.products.find((p) => p.id === id));
