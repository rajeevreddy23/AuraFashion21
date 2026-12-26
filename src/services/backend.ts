/**
 * Client for the Dressmate FastAPI backend in /server (designs, uploads, jobs, wallet, payments, real-dress orders).
 * Every call has a DEMO fallback so the app still runs before the server is deployed.
 * Security model (enforced by the server, not by this file):
 *   - the app never sends a price; the server decides every amount
 *   - each paid action sends ONE Idempotency-Key per user action, so retries / double taps never charge twice
 *   - designs, photos and results are private to their owner; media comes back as short-lived signed links
 */
import { PRODUCTS } from '@/data/mock';
import { Image, Platform } from 'react-native';
import { API_URL, DEMO, http } from './api';
import { newIdempotencyKey } from './security';
import { ensureVerified } from './verify';

const abs = (u: string) => (u.startsWith('/') ? API_URL + u : u);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface PriceList { jobs: Record<string, { label: string; price: number; eta_seconds: number; available: boolean }>; studio_unlock: number }
export type JobKind = 'generate' | 'regenerate' | 'render_photoreal' | 'tryon_quick' | 'tryon_normal' | 'tryon_dual' | 'tryon_design' | 'tryon_hd'
  | 'ai_design' | 'sketch_convert' | 'redesign' | 'design_edit' | 'design_angle' | 'model_shoot' | 'tryon_angle';
export interface Job { id: string; kind: JobKind; status: 'awaiting_payment' | 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'; price: number; eta_seconds: number; error?: string; output_url?: string; output_asset_id?: string; created_at: string }

/** Prices the user sees BEFORE starting a paid operation (mirror of server/app/pricing.py). */
export const DEMO_PRICES: PriceList = {
  jobs: {
    generate: { label: 'Realistic Garment (one view)', price: 15, eta_seconds: 40, available: true },
    regenerate: { label: 'Regenerate a detail', price: 9, eta_seconds: 30, available: true },
    render_photoreal: { label: 'Photoreal 3D Render', price: 15, eta_seconds: 40, available: true },
    tryon_quick: { label: 'Quick Preview Try-On', price: 6, eta_seconds: 20, available: true },
    tryon_normal: { label: 'Standard Try-On', price: 9, eta_seconds: 25, available: true },
    tryon_dual: { label: 'Dual Try-On', price: 17, eta_seconds: 45, available: true },
    tryon_design: { label: 'Design Try-On', price: 19, eta_seconds: 40, available: true },
    tryon_hd: { label: 'Advanced HD Try-On', price: 29, eta_seconds: 60, available: true },
    // AI Fashion Studio
    ai_design: { label: 'AI design from your description', price: 15, eta_seconds: 40, available: true },
    sketch_convert: { label: 'Sketch to dress', price: 15, eta_seconds: 40, available: true },
    redesign: { label: 'Redesign an uploaded photo', price: 15, eta_seconds: 40, available: true },
    design_edit: { label: 'Change one part of a design', price: 9, eta_seconds: 30, available: true },
    design_angle: { label: 'Extra design view', price: 9, eta_seconds: 30, available: true },
    model_shoot: { label: 'Design on an AI model', price: 15, eta_seconds: 40, available: true },
    tryon_angle: { label: 'Extra try-on view', price: 9, eta_seconds: 30, available: true },
  },
  studio_unlock: 299,
};

export const pricesApi = {
  async get(): Promise<PriceList> {
    if (DEMO) return DEMO_PRICES;
    return http<PriceList>('/pricing');
  },
};

/* ------------------------------------------------------------------ designs (private by default) */
export interface ServerDesign { id: string; name: string; garment_type: string; data: unknown; version: number }
export const designsApi = {
  create: (name: string, garment_type: string, data: unknown, key = newIdempotencyKey()) =>
    http<ServerDesign>('/designs', { method: 'POST', body: JSON.stringify({ name, garment_type, data }), headers: { 'Idempotency-Key': key } }),
  update: (id: string, version: number, name: string, garment_type: string, data: unknown) =>
    http<ServerDesign>(`/designs/${id}`, { method: 'PUT', body: JSON.stringify({ name, garment_type, data, version }) }),
  list: () => http<ServerDesign[]>('/designs'),
  get: (id: string) => http<ServerDesign>(`/designs/${id}`),
  remove: (id: string) => http<{ ok: boolean }>(`/designs/${id}`, { method: 'DELETE' }),
};

/* ------------------------------------------------------------------ uploads (multipart, server re-encodes + strips EXIF) */
export async function uploadAsset(kind: 'photo' | 'sketch' | 'garment', src: { uri?: string; base64?: string }, designId?: string): Promise<string> {
  if (DEMO) return src.uri ?? `data:image/png;base64,${src.base64}`;
  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = src.base64 ? await (await fetch(`data:image/png;base64,${src.base64}`)).blob() : await (await fetch(src.uri!)).blob();
    form.append('file', blob, 'upload.png');
  } else {
    form.append('file', { uri: src.uri ?? `data:image/png;base64,${src.base64}`, name: 'upload.jpg', type: 'image/jpeg' } as unknown as Blob);
  }
  const q = `/uploads?kind=${kind}${designId ? `&design_id=${encodeURIComponent(designId)}` : ''}`;
  const r = await http<{ asset_id: string }>(q, { method: 'POST', body: form });
  return r.asset_id;
}

export const assetsApi = {
  url: async (assetId: string) => (DEMO ? assetId : abs((await http<{ url: string }>(`/assets/${assetId}/url`)).url)),
  save: (assetId: string) => (DEMO ? Promise.resolve({ ok: true }) : http<{ ok: boolean }>(`/assets/${assetId}/save`, { method: 'POST' })),
};

/* ------------------------------------------------------------------ jobs (async generation / try-on) */
const demoJobs = new Map<string, { job: Job; start: number; out?: string }>();

export interface JobRequest {
  kind: JobKind;
  pay_method?: 'wallet' | 'razorpay';
  design_id?: string;
  view?: 'front' | 'back' | 'left' | 'right' | 'three_quarter_front' | 'three_quarter_back' | 'closeup';
  fabric?: string;
  /** AI Fashion Studio: the design spec and AI model look (the server cleans both) */
  spec?: Record<string, unknown>;
  model?: Record<string, unknown>;
  /** render_photoreal only: the Render Studio lighting look */
  lighting?: 'studio softbox' | 'e-commerce white' | 'golden hour' | 'runway spot' | 'overcast daylight' | 'editorial dramatic';
  sketch_asset_id?: string;
  source_asset_id?: string;
  region?: string;
  instruction?: string;
  person_asset_id?: string;
  person2_asset_id?: string;
  garment_asset_id?: string;
  category?: string;
}

export const jobsApi = {
  /** idemKey must be created ONCE per user action (button press) and reused on retry. */
  async create(req: JobRequest, idemKey: string): Promise<Job> {
    if (DEMO) {
      const p = DEMO_PRICES.jobs[req.kind];
      const job: Job = { id: 'job_' + Date.now().toString(36), kind: req.kind, status: 'queued', price: p.price, eta_seconds: Math.min(8, p.eta_seconds), created_at: new Date().toISOString() };
      // demo output: the drawing itself (or the garment) — the real server returns a generated image
      demoJobs.set(job.id, { job, start: Date.now(), out: req.sketch_asset_id || req.source_asset_id || req.garment_asset_id });
      return job;
    }
    return http<Job>('/jobs', { method: 'POST', body: JSON.stringify(req), headers: { 'Idempotency-Key': idemKey } });
  },
  async get(id: string): Promise<Job> {
    if (DEMO) {
      const j = demoJobs.get(id);
      if (!j) throw new Error('Not found');
      const t = (Date.now() - j.start) / 1000;
      if (j.job.status === 'cancelled') return j.job;
      const status = t < 1 ? 'queued' : t < j.job.eta_seconds ? 'running' : 'succeeded';
      return { ...j.job, status, output_url: status === 'succeeded' ? j.out : undefined, output_asset_id: status === 'succeeded' ? j.out : undefined };
    }
    return http<Job>(`/jobs/${id}`);
  },
  async cancel(id: string): Promise<Job> {
    if (DEMO) { const j = demoJobs.get(id)!; j.job.status = 'cancelled'; return j.job; }
    return http<Job>(`/jobs/${id}/cancel`, { method: 'POST' });
  },
};

/* ------------------------------------------------------------------ wallet + one-time payments */
export const walletApi = {
  get: () => http<{ balance: number; history: { amount: number; kind: string; note: string; at: string }[] }>('/wallet'),
  payments: () => http<{ id: string; purpose: string; amount: number; status: string; at: string }[]>('/payments'),
};

declare global { interface Window { Razorpay?: new (o: object) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void } } }

function loadCheckoutJs(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser'));
  if (window.Razorpay) return Promise.resolve();
  return new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://checkout.razorpay.com/v1/checkout.js';
    sc.onload = () => res();
    sc.onerror = () => rej(new Error('Payment page could not load'));
    document.body.appendChild(sc);
  });
}

/**
 * One-time checkout: server creates the order (and decides the amount) → Razorpay Checkout → server verifies
 * the signature. A webhook also confirms it, so a closed tab still gets credited. Returns true when paid.
 */
export async function payOnce(purpose: 'wallet_topup' | 'job' | 'studio_unlock' | 'custom_order' | 'fabric_pickup', itemRef: string, label: string): Promise<boolean> {
  if (!(await ensureVerified())) return false;
  if (DEMO) { await wait(900); return true; }
  const order = await http<{ gateway_order_id: string; amount: number; key_id: string }>('/payments/order', {
    method: 'POST', body: JSON.stringify({ purpose, item_ref: itemRef }), headers: { 'Idempotency-Key': `${purpose}:${itemRef}:${newIdempotencyKey()}` },
  });
  if (Platform.OS !== 'web') {
    // Native checkout needs the react-native-razorpay SDK in a development build (not available in Expo Go).
    throw new Error('Card/UPI checkout on phones needs the Razorpay SDK build — use wallet balance for now');
  }
  await loadCheckoutJs();
  return new Promise((resolve, reject) => {
    const rz = new window.Razorpay!({
      key: order.key_id, order_id: order.gateway_order_id, amount: order.amount, currency: 'INR', name: 'Dressmate', description: label,
      handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        try {
          const v = await http<{ status: string }>('/payments/verify', { method: 'POST', body: JSON.stringify({ gateway_order_id: r.razorpay_order_id, gateway_payment_id: r.razorpay_payment_id, signature: r.razorpay_signature }) });
          resolve(v.status === 'paid');
        } catch (e) { reject(e); }
      },
      modal: { ondismiss: () => resolve(false) },
      theme: { color: '#1A1A1A' },
    });
    rz.on('payment.failed', () => resolve(false));
    rz.open();
  });
}

/* ------------------------------------------------------------------ Create My Real Dress */
export interface Measurements { bust: number; waist: number; hips: number; shoulder: number; length: number; height: number }
export interface RealDressRequest {
  id: string; status: string; boutique_id: string; quote?: number | null; feasible?: boolean | null; ready_by?: string | null;
  boutique_notes?: string; notes?: string; preview_url?: string; design?: { name: string }; created_at: string;
  measurements?: Record<string, number>;
  material?: { status: 'not_set' | 'at_boutique' | 'needed' | 'sent' | 'received'; note: string; method?: 'pickup' | 'self_drop' | null };
}
export const realDressApi = {
  boutiques: async (): Promise<{ id: string; name: string }[]> => (DEMO
    ? [...new Map(PRODUCTS.map((p) => [p.boutiqueId, { id: p.boutiqueId, name: p.boutique }])).values()]
    : http('/boutiques')),
  create: (body: { design_id: string; boutique_id: string; preview_asset_id?: string; measurements: Measurements; notes: string }, key: string) =>
    http<RealDressRequest>('/custom-requests', { method: 'POST', body: JSON.stringify(body), headers: { 'Idempotency-Key': key } }),
  mine: () => http<RealDressRequest[]>('/custom-requests'),
  accept: (id: string) => http<RealDressRequest>(`/custom-requests/${id}/accept`, { method: 'POST' }),
  cancel: (id: string) => http<RealDressRequest>(`/custom-requests/${id}/cancel`, { method: 'POST' }),
  /** customer will drop the fabric at the boutique (courier pickup is paid via payOnce('fabric_pickup', id)) */
  materialSent: (id: string) => http<RealDressRequest>(`/custom-requests/${id}/material-sent`, { method: 'POST', body: JSON.stringify({ method: 'self_drop' }) }),
};

/* ------------------------------------------------------------------ boutique side (only its own orders) */
export const boutiqueOrdersApi = {
  list: () => http<RealDressRequest[]>('/boutique/requests'),
  quote: (id: string, body: { feasible: boolean; amount?: number; ready_by?: string; notes: string }) =>
    http<RealDressRequest>(`/boutique/requests/${id}/quote`, { method: 'POST', body: JSON.stringify(body) }),
  material: (id: string, action: 'have' | 'need' | 'received', note = '') =>
    http<RealDressRequest>(`/boutique/requests/${id}/material`, { method: 'POST', body: JSON.stringify({ action, note }) }),
  status: (id: string, status: 'in_production' | 'trial' | 'delivered') =>
    http<RealDressRequest>(`/boutique/requests/${id}/status?status=${status}`, { method: 'POST' }),
};

/* ------------------------------------------------------------------ dresses shared from outside the app */
export interface DressAnalysis {
  width: number; height: number; quality: 'good' | 'ok' | 'poor'; issues: string[]; tips: string[];
  colours: { hex: string; share: number }[]; detail: 'light' | 'medium' | 'heavy'; plain_background?: number;
  recommended_mode: 'tryon_normal' | 'tryon_hd';
}
export interface ImportedDress { assetId?: string; title: string; site?: string; price?: number | null; currency?: string; imageUrl?: string; analysis?: DressAnalysis; /** why no picture came with the link */ note?: string }

/** Rough on-device check used in DEMO (the server does the full check from the real pixels). */
function demoAnalysis(w?: number | null, h?: number | null): DressAnalysis {
  const short = Math.min(w ?? 1000, h ?? 1400);
  const issues = short < 512 ? ['Low resolution'] : [];
  return {
    width: w ?? 0, height: h ?? 0, quality: issues.length ? 'ok' : 'good', issues,
    tips: issues.length ? ['Use a larger image (at least 512 px on the short side)'] : ['Plain background or the catalogue image works best'],
    colours: [], detail: 'medium', recommended_mode: 'tryon_normal',
  };
}

export const garmentsApi = {
  /** POST /garments/import-link — server fetches the product page safely and keeps the image privately for 24 h */
  async importLink(url: string): Promise<ImportedDress> {
    if (DEMO) {
      // no Dressmate server yet: the site's own link reader (api/link-preview.mjs) reads what the store publishes
      const host = (url.match(/https?:\/\/([^/]+)/) || [])[1]?.replace('www.', '') ?? 'link';
      const base = Platform.OS === 'web' ? '' : 'https://aura-fashion-hazel.vercel.app';
      try {
        const res = await fetch(`${base}/api/link-preview?url=${encodeURIComponent(url)}`);
        const r = (await res.json()) as { ok?: boolean; title?: string; image?: string; price?: number | null; currency?: string | null; site?: string; reason?: string | null; error?: string };
        if (!res.ok) throw new Error(r.error || 'Could not open that link');
        const inr = r.currency ? r.currency === 'INR' : true;
        let analysis: DressAnalysis | undefined;
        if (r.image) {
          const size = await new Promise<{ w: number; h: number } | null>((ok) => Image.getSize(r.image!, (w, h) => ok({ w, h }), () => ok(null)));
          analysis = demoAnalysis(size?.w, size?.h);
        }
        return { title: r.title || `Dress from ${r.site || host}`, site: r.site || host, price: inr ? r.price ?? null : null, currency: r.currency ?? undefined, imageUrl: r.image || undefined, analysis, note: r.reason ?? undefined };
      } catch (e) {
        if (e instanceof Error && /https|link/i.test(e.message)) throw e;
        return { title: `Dress from ${host}`, site: host, price: null, note: 'Could not read that page just now. Add a screenshot of the dress instead.' };
      }
    }
    const r = await http<{ asset_id: string; title: string; price: number | null; currency: string; site: string; image_url: string; analysis: DressAnalysis }>(
      '/garments/import-link', { method: 'POST', body: JSON.stringify({ url }) });
    return { assetId: r.asset_id, title: r.title, site: r.site, price: r.price, currency: r.currency, imageUrl: abs(r.image_url), analysis: r.analysis };
  },
  /** Screenshot / gallery image → private garment asset + free analysis */
  async uploadScreenshot(uri: string, meta?: { width?: number | null; height?: number | null }): Promise<ImportedDress> {
    if (DEMO) { await wait(500); return { title: '', analysis: demoAnalysis(meta?.width, meta?.height) }; }
    const form = new FormData();
    if (Platform.OS === 'web') form.append('file', await (await fetch(uri)).blob(), 'dress.jpg');
    else form.append('file', { uri, name: 'dress.jpg', type: 'image/jpeg' } as unknown as Blob);
    const r = await http<{ asset_id: string; analysis: DressAnalysis }>('/uploads?kind=garment', { method: 'POST', body: form });
    return { assetId: r.asset_id, title: '', analysis: r.analysis };
  },
};

/* ------------------------------------------------------------------ model library (boutiques + paying members) */
export interface SavedModel { id: string; label: string; url: string }
export const modelsApi = {
  list: () => http<{ can_add: boolean; limit: number; models: SavedModel[] }>('/models'),
  async add(uri: string, label: string, consent: boolean): Promise<SavedModel> {
    const form = new FormData();
    if (Platform.OS === 'web') form.append('file', await (await fetch(uri)).blob(), 'model.jpg');
    else form.append('file', { uri, name: 'model.jpg', type: 'image/jpeg' } as unknown as Blob);
    form.append('label', label);
    form.append('consent', String(consent));
    return http<SavedModel>('/models', { method: 'POST', body: form });
  },
  remove: (id: string) => http<{ ok: boolean }>(`/models/${id}`, { method: 'DELETE' }),
};
