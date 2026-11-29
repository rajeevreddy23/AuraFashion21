/**
 * Custom-dress orders shared by the customer screens and the boutique screens.
 * DEMO: kept in memory here so you can switch between the customer and boutique logins and see updates.
 * LIVE: the same fields come from the server (GET /custom-requests, GET /boutique/requests).
 */
import { create } from 'zustand';

export type MaterialStatus = 'not_set' | 'at_boutique' | 'needed' | 'sent' | 'received';
export interface Material { status: MaterialStatus; note: string; method?: 'pickup' | 'self_drop' | null }

export type OrderStatus = 'requested' | 'quoted' | 'accepted' | 'paid' | 'in_production' | 'trial' | 'delivered' | 'rejected' | 'cancelled';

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
  preference?: 'boutique' | 'own'; // customer's wish; the boutique decides after the quote
  material: Material;
  createdAt: number;
}

/** material is usable for stitching */
export const materialReady = (m: Material) => m.status === 'at_boutique' || m.status === 'received';
/** boutique may set material once the customer has accepted the quote */
export const canSetMaterial = (s: OrderStatus) => s === 'accepted' || s === 'paid' || s === 'in_production';

interface Store {
  list: CustomOrder[];
  add: (o: CustomOrder) => void;
  patch: (id: string, p: Partial<CustomOrder>) => void;
  setMaterial: (id: string, m: Partial<Material>) => void;
}

export const useCustomOrders = create<Store>((set) => ({
  list: [
    // seeded demo order for the escrow tracker (orders/AF-8942)
    {
      id: 'AF-8942', source: 'bid', title: 'Royal Zari Bridal Lehenga', boutiqueId: 'b1', boutiqueName: 'Shree Boutique Studio', customer: 'Meera Sengupta',
      status: 'paid', quote: 13500, feasible: true, ready_by: '2027-01-12', preference: 'own',
      material: { status: 'needed', note: '3.5 m Banarasi silk for the skirt + 1 m lining', method: null }, createdAt: Date.now() - 86400e3 * 3,
    },
  ],
  add: (o) => set((s) => ({ list: [o, ...s.list.filter((x) => x.id !== o.id)] })),
  patch: (id, p) => set((s) => ({ list: s.list.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
  setMaterial: (id, m) => set((s) => ({ list: s.list.map((x) => (x.id === id ? { ...x, material: { ...x.material, ...m } } : x)) })),
}));
