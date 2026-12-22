/**
 * The shopper's orders and what happened to them. Pure logic, no React: the screens, the bell and the tests share it.
 * Everything shown about an order comes from here, so nothing is ever displayed that did not happen.
 */
import type { GroupSpec } from '@/store/useApp';
import type { Plan } from './planner';
import { parseDay } from './planner';

export type MaterialStatus = 'not_set' | 'at_boutique' | 'needed' | 'sent' | 'received';
export interface Material { status: MaterialStatus; note: string; method?: 'pickup' | 'self_drop' | null }
export type OrderStatus = 'requested' | 'quoted' | 'accepted' | 'paid' | 'in_production' | 'trial' | 'delivered' | 'rejected' | 'cancelled';
export type EventKind = OrderStatus | 'material_at_boutique' | 'material_needed' | 'material_sent' | 'material_received' | 'released' | 'issue' | 'issue_closed';
export interface OrderEvent { at: number; kind: EventKind }
export interface Issue { at: number; category: string; details: string; open: boolean }

export interface CustomOrder {
  id: string;
  source: 'design' | 'bid';
  title: string;
  boutiqueId: string;
  boutiqueName: string;
  customer: string;
  status: OrderStatus;
  quote?: number | null;
  feasible?: boolean | null;
  ready_by?: string | null;
  boutique_notes?: string;
  notes?: string;
  measurements?: Record<string, number>;
  sketchId?: string;
  designId?: string;
  productId?: string;
  variantId?: string;
  budget?: [number, number];
  deadline?: string;
  group?: GroupSpec;
  preference?: 'boutique' | 'own'; // customer's wish; the boutique decides after the quote
  material: Material;
  createdAt: number;
  log?: OrderEvent[];
  /** milestones the customer has approved, by key */
  released?: string[];
  issue?: Issue;
}

export interface BoughtItem { productId: string; variantId: string; title: string; image: string; size: string; qty: number; price: number }
export interface BoughtOrder { id: string; at: number; items: BoughtItem[]; shipping: number; total: number; to: { name: string; line: string; pin: string }; /** placed while payments were not connected: nothing was charged */ test: boolean }

export const STATUS_LABEL: Record<OrderStatus, string> = {
  requested: 'Waiting for a quote', quoted: 'Quote ready', accepted: 'Quote accepted', paid: 'Paid, held in escrow', in_production: 'Being stitched', trial: 'Trial fitting', delivered: 'Delivered', rejected: 'Not possible', cancelled: 'Cancelled',
};
export const isOpen = (s: OrderStatus) => s === 'requested' || s === 'quoted' || s === 'accepted';
export const materialReady = (m: Material) => m.status === 'at_boutique' || m.status === 'received';
/** boutique may set material once the customer has accepted the quote */
export const canSetMaterial = (s: OrderStatus) => s === 'accepted' || s === 'paid' || s === 'in_production';
export const isPaid = (s: OrderStatus) => ['paid', 'in_production', 'trial', 'delivered'].includes(s);

/** Changes an order and writes down what happened, so the tracker and the bell can show it. */
export function changed(o: CustomOrder, p: Partial<CustomOrder>, now = Date.now()): CustomOrder {
  const next = { ...o, ...p, material: { ...o.material, ...p.material } };
  const log = [...(o.log ?? [])];
  if (p.status && p.status !== o.status) log.push({ at: now, kind: p.status });
  if (p.material?.status && p.material.status !== o.material.status && p.material.status !== 'not_set') log.push({ at: now, kind: `material_${p.material.status}` });
  if ((p.released?.length ?? 0) > (o.released?.length ?? 0)) log.push({ at: now, kind: 'released' });
  if (p.issue && p.issue.open !== !!o.issue?.open) log.push({ at: now, kind: p.issue.open ? 'issue' : 'issue_closed' });
  return { ...next, log: log.slice(-60) };
}

export const happenedAt = (o: CustomOrder, kind: EventKind) => o.log?.findLast((e) => e.kind === kind)?.at;

/** How far the boutique has come: each step makes one milestone ready to approve. */
const REACHED: Partial<Record<OrderStatus, number>> = { in_production: 1, trial: 2, delivered: 3 };
export function milestones<K extends string>(o: CustomOrder, list: readonly { key: K; pct: number; label: string }[]) {
  const reached = REACHED[o.status] ?? 0;
  const done = o.released ?? [];
  let open = true;
  return list.map((m, i) => {
    const state = done.includes(m.key) ? 'approved' as const : open && !o.issue?.open && i < reached ? 'ready' as const : 'waiting' as const;
    if (state !== 'approved') open = false; // strictly in order
    return { ...m, amount: Math.round(((o.quote ?? 0) * m.pct) / 100), state };
  });
}

/* ------------------------------------------------------------------ notices */
export interface Notice { id: string; at: number; icon: string; title: string; body: string; href: string }
interface Txn { id: string; at: number; amount: number; label: string; status: string }
const money = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const DAY = 86400e3;

const CUSTOMER: Partial<Record<EventKind, (o: CustomOrder) => [string, string, string]>> = {
  quoted: (o) => ['request_quote', 'You have a quote', `${o.boutiqueName} quoted ${money(o.quote ?? 0)} for ${o.title}.`],
  rejected: (o) => ['info', 'The boutique cannot make this one', o.boutique_notes || o.title],
  paid: (o) => ['lock', 'Payment held in escrow', `${money(o.quote ?? 0)} for ${o.title}.`],
  material_needed: (o) => ['inventory_2', 'The boutique needs your fabric', o.material.note || o.title],
  material_received: (o) => ['inventory_2', 'Your fabric arrived', `${o.boutiqueName} has it.`],
  in_production: (o) => ['content_cut', 'Stitching has started', o.title],
  trial: (o) => ['checkroom', 'Ready for a trial fitting', o.title],
  delivered: (o) => ['local_shipping', 'Marked as delivered', `Check ${o.title} and approve the last payment.`],
};

/** Everything that happened to this shopper, newest first. */
export function noticesFor(d: { custom: CustomOrder[]; bought: BoughtOrder[]; txns: Txn[]; tryOnAt?: number; plan?: Plan }, now = Date.now()): Notice[] {
  const out: Notice[] = [];
  for (const o of d.custom) for (const e of o.log ?? []) {
    const n = CUSTOMER[e.kind]?.(o);
    if (n) out.push({ id: `${o.id}-${e.kind}-${e.at}`, at: e.at, icon: n[0], title: n[1], body: n[2], href: isPaid(o.status) ? `/orders/${o.id}` : `/custom/bids?id=${o.id}` });
  }
  for (const b of d.bought) out.push({ id: b.id, at: b.at, icon: 'shopping_bag', title: b.test ? 'Test order saved' : 'Order placed', body: `${b.items[0]?.title ?? 'Order'}${b.items.length > 1 ? ` and ${b.items.length - 1} more` : ''}, ${money(b.total)}.`, href: `/orders/${b.id}` });
  for (const t of d.txns) {
    if (t.status === 'refunded') out.push({ id: t.id, at: t.at, icon: 'account_balance_wallet', title: 'Money back in your wallet', body: `${money(Math.abs(t.amount))}: ${t.label}.`, href: '/wallet' });
    if (t.status === 'credited') out.push({ id: t.id, at: t.at, icon: 'account_balance_wallet', title: 'Wallet topped up', body: t.label, href: '/wallet' });
  }
  if (d.tryOnAt) out.push({ id: `tryon-${d.tryOnAt}`, at: d.tryOnAt, icon: 'auto_awesome', title: 'Your try-on is ready', body: 'Save it to keep it longer than 24 hours.', href: '/tryon/result' });
  for (const e of d.plan?.events ?? []) {
    const day = parseDay(e.date)?.getTime();
    if (!day) continue;
    const at = day - 7 * DAY;
    if (now >= at && now < day + DAY) out.push({ id: `plan-${e.id}`, at, icon: 'event', title: `${e.name} is coming up`, body: e.productId ? 'Your outfit is chosen. Check that it fits in time.' : 'You have not chosen an outfit yet.', href: '/planner' });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 60);
}

/** What a boutique has to act on. */
export function boutiqueNotices(list: CustomOrder[]): Notice[] {
  const out: Notice[] = [];
  for (const o of list) {
    if (o.status === 'requested') out.push({ id: `${o.id}-new`, at: o.createdAt, icon: 'gavel', title: 'New stitching request', body: o.title, href: '/boutique/leads' });
    for (const e of o.log ?? []) {
      if (e.kind === 'paid') out.push({ id: `${o.id}-paid`, at: e.at, icon: 'lock', title: 'Quote accepted and paid', body: o.title, href: '/boutique/orders' });
      if (e.kind === 'material_sent') out.push({ id: `${o.id}-sent`, at: e.at, icon: 'inventory_2', title: 'Fabric is on its way to you', body: o.title, href: '/boutique/orders' });
      if (e.kind === 'issue') out.push({ id: `${o.id}-issue-${e.at}`, at: e.at, icon: 'flag', title: 'The customer reported a problem', body: o.issue?.category ?? o.title, href: '/boutique/orders' });
      if (e.kind === 'released') out.push({ id: `${o.id}-rel-${e.at}`, at: e.at, icon: 'payments', title: 'A stage was approved', body: o.title, href: '/boutique/payouts' });
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, 60);
}

/** 2027-01-05 as people read it */
export const niceDay = (s?: string | null) => (s && parseDay(s)?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })) || s || '';

export function ago(at: number, now = Date.now()) {
  const m = Math.max(0, Math.floor((now - at) / 60e3));
  return m < 1 ? 'Now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : m < 10080 ? `${Math.floor(m / 1440)} d` : new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/* ------------------------------------------------------------------ reading saved orders back (storage is not trusted) */
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const num = (v: unknown, max = 1e8): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const STATUSES = ['requested', 'quoted', 'accepted', 'paid', 'in_production', 'trial', 'delivered', 'rejected', 'cancelled'];
const MATERIALS = ['not_set', 'at_boutique', 'needed', 'sent', 'received'];
const KINDS = [...STATUSES, 'material_at_boutique', 'material_needed', 'material_sent', 'material_received', 'released', 'issue', 'issue_closed'];
const TIME = 1e14;

export function cleanCustom(v: unknown): CustomOrder[] {
  return arr(v).map(obj).flatMap((o): CustomOrder[] => {
    const m = obj(o.material), g = obj(o.group), i = obj(o.issue);
    if (!str(o.id, 40) || !o.id || !str(o.title, 120) || !str(o.boutiqueId, 80) || !str(o.boutiqueName, 80) || !STATUSES.includes(o.status as string) || !MATERIALS.includes(m.status as string) || !num(o.createdAt, TIME)) return [];
    const text = (k: string, max: number) => (str(o[k], max) && o[k] ? { [k]: o[k] } : null);
    const budget = arr(o.budget);
    const group = str(g.occasion, 40) && str(g.themeId, 40) && (g.style === 'match' || g.style === 'coordinate') && arr(g.members).length > 0 && arr(g.members).length <= 30
      && arr(g.members).map(obj).every((x) => str(x.id, 60) && str(x.name, 60) && str(x.age, 20) && str(x.outfit, 40)) ? { group: { occasion: g.occasion, themeId: g.themeId, style: g.style, members: g.members, oneFabric: !!g.oneFabric } as GroupSpec } : null;
    return [{
      id: o.id, title: o.title, boutiqueId: o.boutiqueId, boutiqueName: o.boutiqueName, customer: str(o.customer, 80) ? o.customer : '', source: o.source === 'design' ? 'design' : 'bid', status: o.status as OrderStatus, createdAt: o.createdAt,
      ...(num(o.quote) ? { quote: o.quote } : null), ...(typeof o.feasible === 'boolean' ? { feasible: o.feasible } : null),
      ...text('ready_by', 10), ...text('boutique_notes', 500), ...text('notes', 1000), ...text('sketchId', 80), ...text('designId', 80), ...text('productId', 80), ...text('variantId', 80), ...text('deadline', 30),
      ...(o.measurements ? { measurements: Object.fromEntries(Object.entries(obj(o.measurements)).filter(([k, x]) => k.length <= 20 && num(x, 400)).slice(0, 20)) as Record<string, number> } : null),
      ...(budget.length === 2 && num(budget[0]) && num(budget[1]) ? { budget: [budget[0], budget[1]] as [number, number] } : null),
      ...group, ...(o.preference === 'own' || o.preference === 'boutique' ? { preference: o.preference } : null),
      material: { status: m.status as MaterialStatus, note: str(m.note, 300) ? m.note : '', method: m.method === 'pickup' || m.method === 'self_drop' ? m.method : null },
      log: arr(o.log).map(obj).filter((e) => num(e.at, TIME) && KINDS.includes(e.kind as string)).slice(-60).map((e) => ({ at: e.at, kind: e.kind }) as OrderEvent),
      released: arr(o.released).filter((x): x is string => str(x, 20)).slice(0, 5),
      ...(num(i.at, TIME) && str(i.category, 80) && str(i.details, 1000) ? { issue: { at: i.at, category: i.category, details: i.details, open: !!i.open } } : null),
    }];
  }).slice(0, 60);
}

export function cleanBought(v: unknown): BoughtOrder[] {
  return arr(v).map(obj).flatMap((o): BoughtOrder[] => {
    const to = obj(o.to);
    const items = arr(o.items).map(obj).filter((x) => str(x.productId, 80) && str(x.variantId, 80) && str(x.title, 120) && str(x.image, 300) && str(x.size, 20) && num(x.qty, 50) && num(x.price))
      .slice(0, 50).map((x) => ({ productId: x.productId, variantId: x.variantId, title: x.title, image: x.image, size: x.size, qty: x.qty, price: x.price }) as BoughtItem);
    if (!str(o.id, 40) || !o.id || !num(o.at, TIME) || !items.length || !num(o.total) || !num(o.shipping)) return [];
    return [{ id: o.id, at: o.at, items, shipping: o.shipping, total: o.total, test: o.test !== false, to: { name: str(to.name, 80) ? to.name : '', line: str(to.line, 250) ? to.line : '', pin: str(to.pin, 10) ? to.pin : '' } }];
  }).slice(0, 60);
}

/** What a boutique has been paid and what is still held for it, after the platform fee. */
export function earnings(list: CustomOrder[], stages: readonly { key: string; pct: number; label: string }[], feePct: number) {
  let released = 0, held = 0;
  for (const o of list) if (isPaid(o.status)) for (const m of milestones(o, stages)) {
    const net = m.amount - Math.round((m.amount * feePct) / 100);
    if (m.state === 'approved') released += net; else held += net;
  }
  return { released, held };
}
