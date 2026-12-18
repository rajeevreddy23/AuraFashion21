/**
 * API LAYER — the only place the app talks to the backend.
 *
 * Set EXPO_PUBLIC_API_URL in a .env file (see .env.example) to use your real FastAPI backend.
 * While it is empty, every function runs in DEMO mode with local data so the whole app works.
 *
 * Each function documents the HTTP endpoint it expects, so the backend can be built to match.
 */
import { Platform } from 'react-native';
import type { TryOnMode } from '@/config/pricing';
import { PRODUCTS, Product } from '@/data/mock';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';
export const DEMO = !API_URL;

import { newIdempotencyKey, tokenStore } from './security';
import { appCheckToken } from './firebase';

let authToken: string | null = null;
export const setAuthToken = (t: string | null) => {
  authToken = t;
  if (t) tokenStore.set(t);
  else tokenStore.clear();
};

export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_URL.startsWith('https://') && !/^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)/.test(API_URL)) {
    throw new Error('API must use https');
  }
  const method = (init.method || 'GET').toUpperCase();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  const appCheck = await appCheckToken(); // proves the call comes from the real Dressmate site (when App Check is on)
  try {
    const res = await fetch(API_URL + path, {
      ...init,
      signal: ctrl.signal,
      headers: {
        ...(typeof FormData !== 'undefined' && init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(appCheck ? { 'X-Firebase-AppCheck': appCheck } : {}),
        // every write is idempotent: a double tap or network retry never charges twice
        ...(method !== 'GET' ? { 'Idempotency-Key': newIdempotencyKey() } : {}),
        ...(init.headers || {}),
      },
    });
    if (res.status === 401) { setAuthToken(null); throw new Error('Session expired — please sign in again'); }
    if (!res.ok) {
      // never show raw server errors / stack traces to users
      // short, safe server messages (e.g. "Not enough wallet balance") are shown; anything else is generic
      let detail = '';
      try { const j = await res.json(); if (typeof j?.detail === 'string' && j.detail.length < 80) detail = j.detail; } catch { /* not json */ }
      const msg = res.status === 429 ? 'Too many requests — please wait a minute' : res.status >= 500 ? 'Server busy — please try again' : detail || 'Request failed';
      throw new Error(msg);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ auth */
export const auth = {
  /** POST /auth/otp/send {phone} — Firebase Auth phone OTP on the backend side. */
  async sendOtp(phone: string) {
    if (DEMO) { await wait(500); return { ok: true }; }
    return http<{ ok: boolean }>('/auth/otp/send', { method: 'POST', body: JSON.stringify({ phone }) });
  },
  /** POST /auth/login {id, password|otp, role} → {token, user} */
  /**
   * POST /auth/login {id, password|otp} → {token, user:{name, phone, roles}}
   * Roles come ONLY from the server (Firebase custom claims / DB). The requested view is a hint.
   */
  async login(id: string, secret: string, view: 'shopper' | 'boutique' | 'admin') {
    if (DEMO) {
      await wait(500);
      // Demo grants: boutique view = verified demo boutique; admin only via the staff link.
      const roles: ('shopper' | 'boutique' | 'admin')[] = view === 'admin' ? ['admin'] : view === 'boutique' ? ['shopper', 'boutique'] : ['shopper'];
      return { token: 'demo', user: { name: view === 'boutique' ? 'Shree Boutique Studio' : 'Meera Sengupta', phone: id, roles } };
    }
    // Server: dev mode = phone + OTP; production = Firebase phone sign-in, then POST /auth/firebase {id_token}.
    void view;
    return http<{ token: string; user: { name: string; phone: string; roles: ('shopper' | 'boutique' | 'admin')[] } }>('/auth/login', {
      method: 'POST', body: JSON.stringify({ phone: id.replace(/\D/g, '').slice(-10), otp: secret }),
    });
  },
  /**
   * POST /auth/firebase {id_token} → {token, user}. The server checks the Firebase token and
   * finds or creates the account; roles come from the server only. In DEMO mode (no backend)
   * the Firebase user is signed in locally with the same demo roles as before.
   */
  async firebase(fbUser: { getIdToken: () => Promise<string>; displayName: string | null; email: string | null; phoneNumber: string | null },
    view: 'shopper' | 'boutique' | 'admin') {
    type U = { name: string; phone: string | null; email?: string | null; roles: ('shopper' | 'boutique' | 'admin')[]; mfa?: boolean; mfa_required?: boolean };
    if (DEMO) {
      const roles: U['roles'] = view === 'admin' ? ['admin'] : view === 'boutique' ? ['shopper', 'boutique'] : ['shopper'];
      return { token: 'demo', user: { name: fbUser.displayName || 'Dressmate user', phone: fbUser.phoneNumber, email: fbUser.email, roles } as U };
    }
    const idToken = await fbUser.getIdToken();
    return http<{ token: string; user: U }>('/auth/firebase', { method: 'POST', body: JSON.stringify({ id_token: idToken }) });
  },
  /** POST /auth/logout-all — ends every session of this account on every device. */
  async logoutAll() {
    if (DEMO) return { ok: true };
    return http<{ ok: boolean }>('/auth/logout-all', { method: 'POST' });
  },
  /** POST /auth/logout — revokes the refresh token server-side. */
  async logout() {
    if (DEMO) return { ok: true };
    return http<{ ok: boolean }>('/auth/logout', { method: 'POST' });
  },
};

/* ------------------------------------------------------------------ account deletion */
export type DeletionCheck = {
  can_delete: boolean; blockers: string[];
  will_remove: { images: number; designs: number; custom_orders: number; group_requests: number };
};
export const account = {
  /** GET /me/deletion — what deleting would remove, and anything to finish first. */
  deletionCheck() {
    if (DEMO) return Promise.reject(new Error('NOT CONNECTED: this build has no Dressmate server, so no account data is stored on a server'));
    return http<DeletionCheck>('/me/deletion');
  },
  /** DELETE /me — permanently deletes the signed-in account. The user must type DELETE. */
  deleteMe(confirm: string) {
    if (DEMO) return Promise.reject(new Error('NOT CONNECTED: this build has no Dressmate server'));
    return http<{ deleted: boolean; removed: Record<string, number> }>('/me', { method: 'DELETE', body: JSON.stringify({ confirm }) });
  },
};

/* ------------------------------------------------------------------ catalog */
export const catalog = {
  /** GET /products?category=&q= */
  async list(params: { category?: string; q?: string } = {}): Promise<Product[]> {
    if (DEMO) return PRODUCTS;
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return http<Product[]>(`/products?${qs}`);
  },
  /** POST /boutique/products (multipart in production) */
  async create(p: Omit<Product, 'id'>) {
    if (DEMO) { await wait(600); return { ...p, id: 'p' + Date.now() }; }
    return http<Product>('/boutique/products', { method: 'POST', body: JSON.stringify(p) });
  },
};

/* ------------------------------------------------------------------ uploads */
/**
 * POST /uploads/sign {kind, contentType} → {uploadUrl, fileUrl}
 * Then PUT the file to uploadUrl (S3/R2/GCS signed URL). Photos are auto-deleted by
 * a bucket lifecycle rule + the job finaliser.
 */
export async function uploadImage(uri: string, kind: 'tryon-person' | 'tryon-garment' | 'product'): Promise<string> {
  if (DEMO) return uri;
  const { uploadUrl, fileUrl } = await http<{ uploadUrl: string; fileUrl: string }>('/uploads/sign', {
    method: 'POST', body: JSON.stringify({ kind, contentType: 'image/jpeg' }),
  });
  const blob = await (await fetch(uri)).blob();
  await fetch(uploadUrl, { method: 'PUT', body: blob, headers: { 'Content-Type': 'image/jpeg' } });
  return fileUrl;
}

/* ------------------------------------------------------------------ try-on */
export type JobStatus = 'queued' | 'pose' | 'segment' | 'drape' | 'render' | 'done' | 'failed';
export interface TryOnJob { id: string; status: JobStatus; progress: number; resultUrl?: string; error?: string }

export interface TryOnRequest {
  mode: TryOnMode;
  personUrl: string;
  person2Url?: string;
  garmentUrl?: string; // uploaded / shared dress image
  garmentAssetId?: string; // dress already imported / analysed on the server
  personAssetId?: string; // saved model from the user's own model library
  productId?: string; // catalog dress
  variantId?: string; // which design of that dress
  designId?: string; // studio design (rendered server-side)
  category: string;
  genders?: string[];
}

const demoJobs = new Map<string, { started: number; req: TryOnRequest }>();

export const tryOn = {
  /**
   * POST /tryon/jobs → {id}
   * Backend router picks the provider by mode (admin table), RESERVES the wallet amount,
   * and CHARGES on success / REFUNDS on failure. Input photos are deleted when the job ends.
   */
  async create(req: TryOnRequest, idemKey?: string): Promise<{ id: string }> {
    if (DEMO) {
      const id = 'job_' + Date.now().toString(36);
      demoJobs.set(id, { started: Date.now(), req });
      return { id };
    }
    // Real backend (/server): upload photo + garment as private assets, then POST /jobs.
    const { uploadAsset, jobsApi } = await import('./backend');
    if (!req.garmentAssetId && !req.garmentUrl) throw new Error('Catalog try-on needs the product image service — upload the dress photo instead');
    const person = req.personAssetId ?? (await uploadAsset('photo', { uri: req.personUrl }));
    const person2 = req.person2Url ? await uploadAsset('photo', { uri: req.person2Url }) : undefined;
    const garment = req.garmentAssetId ?? (await uploadAsset('garment', { uri: req.garmentUrl }));
    const kind = ({ quick: 'tryon_quick', normal: 'tryon_normal', dual: 'tryon_dual', design: 'tryon_design', hd: 'tryon_hd', live: 'tryon_normal' } as const)[req.mode];
    const job = await jobsApi.create({ kind, pay_method: 'wallet', person_asset_id: person, person2_asset_id: person2, garment_asset_id: garment, category: 'auto' }, idemKey ?? newIdempotencyKey());
    return { id: job.id };
  },
  /** GET /jobs/:id (server statuses mapped onto the progress screen's stages) */
  async status(id: string): Promise<TryOnJob> {
    if (DEMO) {
      const j = demoJobs.get(id);
      if (!j) return { id, status: 'failed', progress: 0, error: 'Unknown job' };
      const t = (Date.now() - j.started) / 1000;
      const total = j.req.mode === 'design' || j.req.mode === 'hd' ? 9 : j.req.mode === 'dual' ? 8 : 6;
      const progress = Math.min(100, Math.round((t / total) * 100));
      const status: JobStatus = progress >= 100 ? 'done' : progress > 75 ? 'render' : progress > 45 ? 'drape' : progress > 20 ? 'segment' : 'pose';
      // Demo result = the person photo (real API returns the generated image url)
      return { id, status, progress, resultUrl: status === 'done' ? j.req.personUrl : undefined };
    }
    const { jobsApi } = await import('./backend');
    const j = await jobsApi.get(id);
    const map: Record<string, JobStatus> = { queued: 'queued', awaiting_payment: 'queued', running: 'drape', succeeded: 'done', failed: 'failed', cancelled: 'failed' };
    return { id, status: map[j.status], progress: j.status === 'succeeded' ? 100 : j.status === 'running' ? 60 : 10, resultUrl: j.output_url, error: j.error };
  },
  /** POST /tryon/jobs/:id/cancel — backend refunds the reserved amount. */
  async cancel(id: string) {
    if (DEMO) { demoJobs.delete(id); return { ok: true }; }
    await http(`/jobs/${id}/cancel`, { method: 'POST' });
    return { ok: true };
  },
  /** POST /tryon/jobs/:id/save — keep result beyond 24h in the user's private vault. */
  async save(id: string) {
    if (DEMO) return { ok: true };
    return http<{ ok: boolean }>(`/tryon/jobs/${id}/save`, { method: 'POST' });
  },
  /**
   * POST /tryon/import-link {url} → {imageUrl, title}
   * Only works for sites whose terms allow it (Open Graph image). Otherwise ask for a screenshot.
   */
  async importLink(url: string): Promise<{ imageUrl?: string; title: string; allowed: boolean }> {
    if (DEMO) {
      await wait(700);
      const host = (url.match(/https?:\/\/([^/]+)/) || [])[1] || 'link';
      return { allowed: true, title: `Dress from ${host.replace('www.', '')}` };
    }
    return http('/tryon/import-link', { method: 'POST', body: JSON.stringify({ url }) });
  },
};

/* ------------------------------------------------------------------ payments */
export const payments = {
  /**
   * POST /wallet/topup/order {amount} → {orderId, keyId}  (Razorpay order created server-side)
   * Then open Razorpay Checkout (react-native-razorpay on mobile, checkout.js on web) and
   * POST /wallet/topup/verify {orderId, paymentId, signature}. Wallet is credited only after
   * the server verifies the signature / webhook.
   */
  async topUp(amount: number, method: 'upi' | 'card' | 'netbanking'): Promise<{ ok: boolean; message?: string }> {
    if (DEMO) { await wait(900); return { ok: true }; }
    const order = await http<{ orderId: string; keyId: string }>('/wallet/topup/order', { method: 'POST', body: JSON.stringify({ amount, method }) });
    // TODO: open Razorpay checkout with order.orderId / order.keyId and verify.
    return { ok: !!order.orderId, message: Platform.OS };
  },
  /**
   * POST /orders/checkout {items:[{productId, variantId, size, qty}], address}
   * The SERVER looks up every price, stock and shipping rule and returns the payable total.
   * The client never sends an amount — a tampered app cannot change what is charged.
   */
  async checkout(items: { productId: string; variantId: string; size: string; qty: number }[], address: Record<string, string>) {
    if (DEMO) { await wait(1000); return { ok: true, orderId: 'AF-' + Math.floor(9000 + Math.random() * 999) }; }
    return http<{ ok: boolean; orderId: string }>('/orders/checkout', { method: 'POST', body: JSON.stringify({ items, address }) });
  },
  /** POST /custom/requests/:id/bids/:bidId/accept → Razorpay order for the bid amount held in escrow (Route on_hold). */
  async payCustomBid(requestId: string, bidId: string) {
    if (DEMO) { await wait(1000); return { ok: true, orderId: 'AF-' + Math.floor(9100 + Math.random() * 800) }; }
    return http<{ ok: boolean; orderId: string }>(`/custom/requests/${requestId}/bids/${bidId}/accept`, { method: 'POST' });
  },
  /** POST /subscriptions {plan} */
  async subscribe(plan: string) {
    if (DEMO) { await wait(800); return { ok: true }; }
    return http<{ ok: boolean }>('/subscriptions', { method: 'POST', body: JSON.stringify({ plan }) });
  },
};

/* ------------------------------------------------------------------ custom stitching */
export const customRequests = {
  /** POST /custom/requests — design/product ids, budget, deadline; measurements are attached server-side from the vault. */
  async create(r: { title: string; designId?: string; productId?: string; variantId?: string; budget: [number, number]; deadline: string; fabric: string; notes: string }) {
    if (DEMO) { await wait(700); return { ok: true }; }
    return http<{ ok: boolean; id: string }>('/custom-requests', { method: 'POST', body: JSON.stringify(r) });
  },
};

/* ------------------------------------------------------------------ family & group outfits */
export const groups = {
  /**
   * POST /group-requests {occasion, themeId, style, members:[{name, age, outfit}], oneFabric, deadline, notes}
   * One request for the whole group; boutiques quote for all outfits together. Prices are decided server-side.
   */
  async create(r: { occasion: string; themeId: string; style: string; members: { name: string; age: string; outfit: string }[]; oneFabric: boolean; deadline: string; notes: string }) {
    if (DEMO) { await wait(700); return { ok: true, id: 'GRP-' + Date.now().toString(36).toUpperCase() }; }
    const body = { ...r, members: r.members.map(({ name, age, outfit }) => ({ name, age, outfit })) };
    return http<{ ok: boolean; id: string }>('/group-requests', { method: 'POST', body: JSON.stringify(body) });
  },
};

/* ------------------------------------------------------------------ boutique */
export const boutique = {
  /** POST /bids {leadId, breakdown, days, note} */
  async submitQuote(leadId: string, total: number, days: number) {
    if (DEMO) { await wait(700); return { ok: true, leadId, total, days }; }
    return http<{ ok: boolean }>('/bids', { method: 'POST', body: JSON.stringify({ leadId, total, days }) });
  },
  /** POST /payouts/withdraw {amount} (Razorpay Route / payouts on the server) */
  async withdraw(amount: number) {
    if (DEMO) { await wait(900); return { ok: true, amount }; }
    return http<{ ok: boolean }>('/payouts/withdraw', { method: 'POST', body: JSON.stringify({ amount }) });
  },
};

/* ------------------------------------------------------------------ orders / escrow */
export const orders = {
  /** POST /orders/:id/milestones/:key/approve — releases that escrow milestone. */
  async approveMilestone(orderId: string, key: string) {
    if (DEMO) { await wait(600); return { ok: true, orderId, key }; }
    return http<{ ok: boolean }>(`/orders/${orderId}/milestones/${key}/approve`, { method: 'POST' });
  },
  /** POST /orders/:id/disputes {category, details} — freezes the pending milestone. */
  async raiseDispute(orderId: string, category: string, details: string) {
    if (DEMO) { await wait(700); return { ok: true, id: 'DSP-' + Date.now().toString().slice(-6) }; }
    return http<{ ok: boolean; id: string }>(`/orders/${orderId}/disputes`, { method: 'POST', body: JSON.stringify({ category, details }) });
  },
};

/* ------------------------------------------------------------------ admin */
export type AdminStats = {
  tryons_24h: number; ai_jobs_finished_24h: number; success_rate_24h: number | null;
  open_custom_orders: number; users: number; measured_at: string;
};

export const admin = {
  /** GET /admin/stats — real counts from the database. No demo numbers: without a backend this fails with OPS_NOT_CONNECTED. */
  stats() {
    if (DEMO) return Promise.reject(new Error(OPS_NOT_CONNECTED));
    return http<AdminStats>('/admin/stats');
  },
  /** PUT /admin/pricing — admin-editable provider/price/daily-cap table. */
  async savePricing(table: unknown) {
    if (DEMO) { await wait(400); return { ok: true }; }
    return http<{ ok: boolean }>('/admin/pricing', { method: 'PUT', body: JSON.stringify(table) });
  },
};

/* ------------------------------------------------------------------ operations (AURA Autonomous Command Center) */
/**
 * The Command Center only shows what the backend's agents really measured.
 * With no backend configured (DEMO), every call fails with OPS_NOT_CONNECTED and the screens say so.
 * There is deliberately no demo data here: a monitoring screen must never show made-up results.
 */
export const OPS_NOT_CONNECTED = 'NOT CONNECTED: no backend is configured for this build (EXPO_PUBLIC_API_URL is empty)';
export type OpsCheckStatus = 'ok' | 'warn' | 'fail' | 'error' | 'not_connected' | 'not_applicable' | 'skipped';
export type OpsSeverity = 'critical' | 'high' | 'medium' | 'low';
export interface OpsPermission { key: string; group: 'A' | 'B' | 'C'; label: string; on: boolean }
export interface OpsSchedule { type: 'interval' | 'daily' | 'weekly'; minutes?: number; at?: string; day?: number }
export interface OpsAgent {
  id: string; number: number; name: string; description: string; watches: string[];
  enabled: boolean; paused: boolean; schedule: OpsSchedule; schedule_text: string; default_schedule: OpsSchedule; timezone: string;
  permissions: OpsPermission[]; next_run_at: string | null; retry_at: string | null; last_run_at: string | null;
  last_success_at: string | null; last_status: string; consecutive_failures: number; missed_runs: number; verified: boolean;
  open_issues?: number;
}
export interface OpsCheck { name: string; status: OpsCheckStatus; detail: string; metrics?: Record<string, unknown>; service?: string }
export interface OpsRun {
  id: string; agent_id: string; trigger: string; status: string; attempt: number; created_at: string | null;
  started_at: string | null; finished_at: string | null; duration_ms: number | null; summary: string | null; error: string | null;
  counts: Partial<Record<OpsCheckStatus, number>>; checks?: OpsCheck[]; log?: string[];
}
export interface OpsIssue {
  id: string; agent_id: string; service: string; severity: OpsSeverity; title: string; evidence: Record<string, unknown> | null;
  root_cause: string | null; recommendation: string | null; action_taken: string | null; verification: string | null;
  status: 'open' | 'acknowledged' | 'resolved'; correlation_id: string | null; occurrences: number; first_seen: string | null;
  last_seen: string | null; resolved_at: string | null; auto_resolved: boolean;
}
export interface OpsAction {
  id: string; agent_id: string; issue_id: string | null; group: 'A' | 'B' | 'C'; kind: string; description: string; status: string;
  result: string | null; verification: string | null; decided_by: string | null; decided_at: string | null; executed_at: string | null;
  created_at: string | null; can_execute: boolean;
}
export interface OpsOverview {
  now: string; timezone: string; release: string; env: string;
  scheduler: { enabled: boolean; heartbeat_at: string | null; heartbeat_source: string | null; external_tick_at: string | null; tick_seconds: number; always_on: boolean | null; note: string };
  agents: OpsAgent[]; issues: { open: number; by_severity: Record<OpsSeverity, number> };
  pending_approvals: number; ai_paused: boolean;
  alerts: Record<'telegram' | 'webhook' | 'email', boolean>;
  integrations: { name: string; connected: boolean; needs: string }[];
  not_connected_checks: { agent: string; name: string; detail: string }[];
}
export interface OpsAgentDetail { agent: OpsAgent; latest: OpsRun | null; runs: OpsRun[]; issues: OpsIssue[]; actions: OpsAction[] }
export interface OpsReport { id: string; kind: string; period: string; text: string; created_at: string | null }

const opsHttp = <T,>(path: string, init?: RequestInit) => {
  if (DEMO) return Promise.reject(new Error(OPS_NOT_CONNECTED));
  return http<T>('/ops' + path, init);
};
const opsPost = <T,>(path: string, body?: unknown) =>
  opsHttp<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export const ops = {
  overview: () => opsHttp<OpsOverview>('/overview'),
  agent: (id: string) => opsHttp<OpsAgentDetail>(`/agents/${encodeURIComponent(id)}`),
  run: (id: string) => opsHttp<OpsRun>(`/runs/${encodeURIComponent(id)}`),
  issues: (status: 'open' | 'resolved' | 'all' = 'open') => opsHttp<OpsIssue[]>(`/issues?status=${status}`),
  actions: (status = 'pending_approval') => opsHttp<OpsAction[]>(`/actions?status=${encodeURIComponent(status)}`),
  reports: () => opsHttp<OpsReport[]>('/reports'),
  previewReport: () => opsPost<{ text: string }>('/reports/preview'),
  feedback: () => opsHttp<{ id: string; category: string; screen: string; rating: number | null; message: string; urgent: boolean; triaged: boolean; draft_reply: string | null; created_at: string | null }[]>('/feedback'),
  backups: () => opsHttp<{ id: string; size_bytes: number; encrypted: boolean; row_counts: Record<string, number> | null; status: string; verified_at: string | null; restore_tested_at: string | null; restore_result: string | null; created_at: string | null }[]>('/backups'),
  notifications: () => opsHttp<{ id: string; severity: string; subject: string; channels: Record<string, string> | null; created_at: string | null }[]>('/notifications'),
  runNow: (id: string) => opsPost<{ run_id: string; status: string }>(`/agents/${encodeURIComponent(id)}/run`),
  pause: (id: string) => opsPost<{ paused: boolean }>(`/agents/${encodeURIComponent(id)}/pause`),
  resume: (id: string) => opsPost<{ paused: boolean; next_run_at: string | null }>(`/agents/${encodeURIComponent(id)}/resume`),
  setSchedule: (id: string, s: OpsSchedule) =>
    opsHttp<{ schedule: OpsSchedule; schedule_text: string; next_run_at: string | null }>(`/agents/${encodeURIComponent(id)}/schedule`, { method: 'PUT', body: JSON.stringify(s) }),
  setPermission: (id: string, key: string, on: boolean) =>
    opsHttp<{ permissions: Record<string, boolean> }>(`/agents/${encodeURIComponent(id)}/permissions`, { method: 'PUT', body: JSON.stringify({ key, on }) }),
  ack: (issueId: string) => opsPost<{ status: string }>(`/issues/${encodeURIComponent(issueId)}/ack`),
  approve: (actionId: string) => opsPost<OpsAction>(`/actions/${encodeURIComponent(actionId)}/approve`),
  reject: (actionId: string) => opsPost<OpsAction>(`/actions/${encodeURIComponent(actionId)}/reject`),
  resumeAi: () => opsPost<{ ai_paused: boolean }>('/ai/resume'),
  testAlert: () => opsPost<{ channels: Record<string, string> | null }>('/test-alert'),
  /** Signed-in users: in-app feedback or a problem report. Goes to the support agent. */
  sendFeedback: (message: string, category: string, screen = '', rating?: number, ref = '') => {
    if (DEMO) return Promise.reject(new Error('Feedback needs the live service, which is not connected in this build'));
    return http<{ id: string; received: boolean }>('/ops/feedback', { method: 'POST', body: JSON.stringify({ message, category, screen, rating, ...(ref ? { ref } : {}) }) });
  },
};
