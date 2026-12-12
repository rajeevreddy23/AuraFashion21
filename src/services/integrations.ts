/**
 * Pro Studio integrations — the app side. Every AI call goes to OUR backend (src/services/api.ts → http),
 * which holds the provider keys. Nothing here ever contains a key.
 *
 * Order of setup (see docs/API_SETUP.md):
 *   1. EXPO_PUBLIC_API_URL in the app's .env  → the backend (Render) URL
 *   2. FAL_KEY on the backend                 → AI fabric prints, photoreal renders, cut-outs
 *   3. ANTHROPIC_API_KEY or OPENAI_API_KEY     → design assistant
 *   4. MESHY_API_KEY                           → photo to 3D model
 *   5. PROVIDER_MODE=live on the backend       → switches every configured integration on
 *
 * Until then each function answers in demo mode, so every screen keeps working.
 */
import { API_URL, DEMO, http } from './api';
import { applySpec, COLOURS, parseDescription, type DesignSpec } from '@/studio/designAssistant';
import { FABRIC_PRESETS } from '@/studio/model';
import { cleanVision, type VisionRead } from '@/studio/visionRead';

export interface IntegrationStatus { id: 'fal' | 'llm' | 'meshy'; name: string; purpose: string; env: string[]; configured: boolean }
export interface StatusResult { mode: 'mock' | 'live' | 'offline'; backend: boolean; items: IntegrationStatus[] }

/** what the app shows before the backend answers (and in demo mode) */
export const KNOWN_INTEGRATIONS: IntegrationStatus[] = [
  { id: 'fal', name: 'fal.ai', purpose: 'AI fabric prints, photoreal renders, cut-outs, try-on', env: ['FAL_KEY'], configured: false },
  { id: 'llm', name: 'Design assistant (Anthropic or OpenAI-compatible)', purpose: 'Turns a description into a full design spec', env: ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'OPENAI_API_KEY', 'OPENAI_MODEL', 'OPENAI_BASE_URL'], configured: false },
  { id: 'meshy', name: 'Meshy', purpose: 'Photo of an accessory or prop to a 3D model (GLB)', env: ['MESHY_API_KEY'], configured: false },
];

/** GET /integrations/status → which integrations the backend has keys for (booleans only) */
export async function integrationStatus(): Promise<StatusResult> {
  if (DEMO) return { mode: 'offline', backend: false, items: KNOWN_INTEGRATIONS };
  try {
    const r = await http<{ mode: 'mock' | 'live'; items: IntegrationStatus[] }>('/integrations/status');
    return { mode: r.mode, backend: true, items: r.items };
  } catch {
    return { mode: 'offline', backend: false, items: KNOWN_INTEGRATIONS };
  }
}

export interface ImageResult { image: string | null; mock: boolean }

/** POST /ai/texture {prompt, seamless} → {image: data URI} — a new fabric print from words */
export async function aiTexture(prompt: string, seamless = true): Promise<ImageResult> {
  if (DEMO) return { image: null, mock: true };
  return http<ImageResult>('/ai/texture', { method: 'POST', body: JSON.stringify({ prompt, seamless }) });
}

export type RenderScene = 'studio' | 'runway' | 'palace' | 'garden' | 'beach' | 'night';
/** POST /ai/render {image, scene, prompt} → {image} — photoreal photo from a 3D snapshot */
export async function aiRender(image: string, scene: RenderScene, prompt = ''): Promise<ImageResult> {
  if (DEMO) return { image, mock: true };
  return http<ImageResult>('/ai/render', { method: 'POST', body: JSON.stringify({ image, scene, prompt }) });
}

/** POST /ai/cutout {image} → {image} — background removed (fabric scans, references) */
export async function aiCutout(image: string): Promise<ImageResult> {
  if (DEMO) return { image, mock: true };
  return http<ImageResult>('/ai/cutout', { method: 'POST', body: JSON.stringify({ image }) });
}

/** POST /ai/image-to-3d {image} → {task_id}; GET /ai/image-to-3d/{id} → {status, progress, glb(base64)} */
export async function imageTo3D(image: string, onProgress?: (pct: number) => void): Promise<{ glb: string | null; mock: boolean }> {
  if (DEMO) return { glb: null, mock: true };
  const start = await http<{ task_id: string; mock: boolean }>('/ai/image-to-3d', { method: 'POST', body: JSON.stringify({ image }) });
  for (let i = 0; i < 90; i++) {
    const s = await http<{ status: string; progress: number; glb: string | null; mock: boolean }>(`/ai/image-to-3d/${encodeURIComponent(start.task_id)}`);
    onProgress?.(s.progress ?? 0);
    if (s.status === 'SUCCEEDED') return { glb: s.glb, mock: s.mock };
    if (s.status === 'FAILED' || s.status === 'CANCELED') throw new Error('The 3D engine could not build this model');
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error('The 3D model is taking too long');
}

/* ------------------------------------------------------------------ design assistant */
const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined => (typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined);
const hexOk = (v: unknown) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

/**
 * The on-device reader always runs first; when the backend has an LLM key, its answer overrides the fields it
 * filled, but only after each value is checked against the app's own lists (nothing unknown gets in).
 */
export async function assistantSpec(text: string): Promise<{ spec: DesignSpec; ai: boolean; notes?: string }> {
  const spec = parseDescription(text);
  if (DEMO) return { spec, ai: false };
  let raw: Record<string, unknown> = {};
  try {
    const r = await http<{ spec: Record<string, unknown>; mock: boolean }>('/ai/assistant', { method: 'POST', body: JSON.stringify({ text }) });
    if (r.mock) return { spec, ai: false };
    raw = r.spec ?? {};
  } catch {
    return { spec, ai: false };
  }
  const from = 'AI';
  const t = pick(raw.type, ['lehenga', 'saree', 'blouse', 'gown'] as const); if (t) spec.type = { value: t, from };
  if (typeof raw.occasion === 'string' && raw.occasion.length < 40) spec.occasion = { value: raw.occasion, from };
  for (const k of ['colour', 'accent'] as const) {
    const c = raw[k] as { name?: unknown; hex?: unknown } | undefined;
    if (c && hexOk(c.hex)) spec[k] = { value: { name: typeof c.name === 'string' ? c.name.slice(0, 24) : COLOURS[0].name, hex: String(c.hex).toUpperCase() }, from };
  }
  const f = typeof raw.fabric === 'string' ? FABRIC_PRESETS.find((x) => x.name.toLowerCase() === (raw.fabric as string).toLowerCase()) : undefined; if (f) spec.fabric = { value: f.name, from };
  const sil = pick(raw.silhouette, ['straight', 'a-line', 'flared', 'ball'] as const); if (sil) spec.silhouette = { value: sil, from };
  const sl = pick(raw.sleeve, ['sleeveless', 'cap', 'elbow', 'full'] as const); if (sl) spec.sleeve = { value: sl, from };
  const nk = pick(raw.neckline, ['high', 'round', 'sweetheart', 'deep'] as const); if (nk) spec.neckline = { value: nk, from };
  const wk = pick(raw.work, ['print', 'resham', 'zari', 'sequin', 'mirror', 'none'] as const); if (wk) spec.work = { value: wk, from };
  const mo = pick(raw.motif, ['butti', 'paisley', 'lotus', 'peacock', 'star', 'leaf'] as const); if (mo) spec.motif = { value: mo, from };
  if (Array.isArray(raw.accessories)) {
    const acc = raw.accessories.map((a) => pick(a, ['necklace', 'waist-chain', 'latkan', 'back-dori', 'buttons'] as const)).filter((a): a is NonNullable<typeof a> => !!a);
    spec.accessories = { value: [...new Set(acc)], from };
  }
  return { spec, ai: true, notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 240) : undefined };
}

export { applySpec, API_URL };
export { cleanVision, type VisionRead } from '@/studio/visionRead';

/* ------------------------------------------------------------------ photo to pattern (vision) */
/** POST /ai/pattern-from-photo {image} → AI vision read of a dress photo, or null in demo / without an LLM key */
export async function visionPattern(image: string): Promise<VisionRead | null> {
  if (DEMO) return null;
  try {
    const r = await http<{ spec: Record<string, unknown>; mock: boolean }>('/ai/pattern-from-photo', { method: 'POST', body: JSON.stringify({ image }) });
    return r.mock ? null : cleanVision(r.spec ?? {});
  } catch {
    return null;
  }
}
