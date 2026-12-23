/**
 * The orders on this account: custom stitching (shared by the customer and boutique screens) and pieces bought in the shop.
 * Without a server they live on this device, saved per account by store/useShop. With one, custom orders come from
 * GET /custom-requests (customer) and GET /boutique/requests (boutique).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { DEMO } from './api';
import { boutiqueOrdersApi, RealDressRequest, realDressApi } from './backend';
import { BoughtOrder, changed, CustomOrder, Material, materialReady, OrderStatus } from '@/smart/orders';

export * from '@/smart/orders';

/** Shown wherever an order or payment is made while no payment server is connected. */
export const TEST_MODE = DEMO;

export const newRequestId = () => 'REQ-' + Date.now().toString(36).toUpperCase();
export const newOrderId = () => 'DM-' + Date.now().toString(36).toUpperCase();

interface Store {
  list: CustomOrder[];
  bought: BoughtOrder[];
  add: (o: CustomOrder) => void;
  patch: (id: string, p: Partial<CustomOrder>) => void;
  setMaterial: (id: string, m: Partial<Material>) => void;
  addBought: (o: BoughtOrder) => void;
}

export const useCustomOrders = create<Store>((set, get) => ({
  list: [],
  bought: [],
  add: (o) => set((s) => ({ list: [{ ...o, log: o.log ?? [{ at: o.createdAt, kind: o.status }] }, ...s.list.filter((x) => x.id !== o.id)] })),
  patch: (id, p) => set((s) => ({ list: s.list.map((x) => (x.id === id ? changed(x, p) : x)) })),
  setMaterial: (id, m) => { const o = get().list.find((x) => x.id === id); if (o) get().patch(id, { material: { ...o.material, ...m } }); },
  addBought: (o) => set((s) => ({ bought: [o, ...s.bought] })),
}));

const fromServer = (r: RealDressRequest, names: Map<string, string>): CustomOrder => ({
  id: r.id, source: 'design', title: r.design?.name ?? 'Custom design', boutiqueId: r.boutique_id, boutiqueName: names.get(r.boutique_id) ?? 'Boutique', customer: 'Customer',
  status: r.status as OrderStatus, quote: r.quote, feasible: r.feasible, ready_by: r.ready_by, boutique_notes: r.boutique_notes, notes: r.notes, measurements: r.measurements,
  material: r.material ?? { status: 'not_set', note: '' }, createdAt: Date.parse(r.created_at) || 0,
});

/** Custom orders for the signed-in customer or boutique, from the server when there is one. */
export function useOrderList(side: 'customer' | 'boutique') {
  const local = useCustomOrders((s) => s.list);
  const [live, setLive] = useState<CustomOrder[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>(DEMO ? 'ready' : 'loading');
  const refresh = useCallback(async () => {
    if (DEMO) return;
    try {
      const [rows, shops] = await Promise.all([side === 'boutique' ? boutiqueOrdersApi.list() : realDressApi.mine(), realDressApi.boutiques().catch(() => [])]);
      const names = new Map(shops.map((b) => [b.id, b.name]));
      setLive(rows.map((r) => fromServer(r, names)));
      setState('ready');
    } catch { setState('failed'); }
  }, [side]);
  useEffect(() => { refresh(); }, [refresh]);
  // requests open to any boutique (and group requests) are kept here until one answers
  const list = useMemo(() => (DEMO ? local : side === 'customer' ? [...local.filter((o) => !live.some((x) => x.id === o.id)), ...live] : live), [local, live, side]);
  return { list, state, refresh };
}

const NEXT: Partial<Record<OrderStatus, 'in_production' | 'trial' | 'delivered'>> = { paid: 'in_production', in_production: 'trial', trial: 'delivered' };
export const nextStep = (s: OrderStatus) => NEXT[s];
/** Boutique moves an order to its next stage. Throws a message to show when it cannot. */
export async function moveOn(o: { id: string; status: OrderStatus; material: Material }) {
  const step = NEXT[o.status];
  if (!step) return;
  if (step === 'in_production' && !materialReady(o.material)) throw new Error('Material must be available before stitching starts');
  if (DEMO) useCustomOrders.getState().patch(o.id, { status: step });
  else await boutiqueOrdersApi.status(o.id, step);
}
/** Boutique answers a request with a price and a date, or says it cannot be made. */
export async function sendQuote(id: string, q: { feasible: false; notes: string } | { feasible: true; amount: number; ready_by: string; notes: string }, boutique: string) {
  if (!DEMO) { await boutiqueOrdersApi.quote(id, q); return; }
  const cur = useCustomOrders.getState().list.find((o) => o.id === id);
  const who = cur?.boutiqueName ? null : { boutiqueName: boutique }; // an open request gets the name of the boutique that answers it
  useCustomOrders.getState().patch(id, q.feasible ? { ...who, status: 'quoted', feasible: true, quote: q.amount, ready_by: q.ready_by, boutique_notes: q.notes } : { ...who, status: 'rejected', feasible: false, boutique_notes: q.notes });
}
