/**
 * Studio engines — one place where every external AI/API the design studio can use is listed and called.
 *
 * Live engines run on the server (keys never reach the app); the app asks GET /engines which are switched on.
 * Planned engines have a slot reserved here and in docs/STUDIO_PRO.md with the request/response contract,
 * so a provider can be plugged in without touching the screens.
 */
import { DEMO, http } from './api';
import { designsApi, JobRequest, uploadAsset } from './backend';
import { startPaidJob } from './paidJobs';
import type { Design } from '@/studio/model';
import { liveSnapshot } from '@/studio/export/live';

export type EngineState = 'live' | 'demo' | 'off' | 'planned' | 'device';
export interface Engine {
  slot: string;
  label: string;
  what: string;
  env: string[];
  state: EngineState;
  providers: string[];
  usedBy: string;
}

/** engines the app knows about; server status is merged in by engineStatus() */
export const ENGINES: Omit<Engine, 'state' | 'providers'>[] = [
  { slot: 'tryon_design', label: 'Design try-on (FASHN)', what: 'Your studio design on a real photo', env: ['FASHN_API_KEY', 'FAL_KEY'], usedBy: 'Try-On → Design' },
  { slot: 'tryon_advanced', label: 'HD try-on (FASHN quality)', what: 'Highest quality try-on', env: ['FASHN_API_KEY', 'FAL_KEY'], usedBy: 'Try-On → HD' },
  { slot: 'tryon_standard', label: 'Standard try-on', what: 'Any dress photo on your photo', env: ['FAL_KEY'], usedBy: 'Try-On → Standard / Dual' },
  { slot: 'tryon_budget', label: 'Quick try-on (budget API)', what: 'Cheapest preview try-on — plug any provider by URL', env: ['BUDGET_TRYON_URL', 'BUDGET_TRYON_KEY', 'BUDGET_TRYON_COST_USD'], usedBy: 'Try-On → Quick' },
  { slot: 'garment_generation', label: 'Sketch → realistic garment', what: 'Turns a 2D drawing into a photo', env: ['FAL_KEY'], usedBy: '2D Studio → Make it real' },
  { slot: 'garment_edit', label: 'Edit a detail', what: 'Change one area of a generated garment', env: ['FAL_KEY'], usedBy: '2D Studio → Regenerate' },
  { slot: 'photoreal_render', label: '3D render → photo', what: 'Makes a Render Studio shot photorealistic', env: ['FAL_KEY'], usedBy: 'Render Studio' },
  { slot: 'fabric_digitize', label: 'Fabric digitiser (relief map)', what: 'Swatch photo → seamless weave relief that drives the 3D surface', env: [], usedBy: 'Fabric Scan (runs on the phone, free)' },
  { slot: 'pattern_from_photo', label: 'Photo → pattern', what: 'Dress photo → skirt shape, panels, lengths, colours; AI vision adds sleeve and neckline', env: ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY'], usedBy: 'Photo tools → Photo to pattern' },
  { slot: 'avatar_from_photo', label: 'Photo → body measurements', what: 'Front (+ side) photo and height → bust, waist, hip, shoulder', env: [], usedBy: 'Photo tools → Body from photo (runs on the phone, photos never leave it)' },
];

/** engines that run on the phone itself: always on, no key, no cost */
const DEVICE_SLOTS = new Set(['fabric_digitize', 'pattern_from_photo', 'avatar_from_photo']);
const SERVER_SLOTS = new Set(['tryon_design', 'tryon_advanced', 'tryon_standard', 'tryon_budget', 'garment_generation', 'garment_edit', 'photoreal_render']);

interface ServerEngine { slot: string; live: boolean; available: boolean; configured: string[]; providers: string[] }

export async function engineStatus(): Promise<{ mode: 'demo' | 'mock' | 'live'; engines: Engine[] }> {
  if (DEMO) {
    return { mode: 'demo', engines: ENGINES.map((e) => ({ ...e, state: DEVICE_SLOTS.has(e.slot) ? 'device' : SERVER_SLOTS.has(e.slot) ? 'demo' : 'planned', providers: [] })) };
  }
  const r = await http<{ mode: 'mock' | 'live'; engines: ServerEngine[] }>('/engines');
  const by = new Map(r.engines.map((e) => [e.slot, e]));
  return {
    mode: r.mode,
    engines: ENGINES.map((e) => {
      const s = by.get(e.slot);
      if (DEVICE_SLOTS.has(e.slot)) return { ...e, state: 'device' as const, providers: ['on-device'] };
      if (!s) return { ...e, state: 'planned' as const, providers: [] };
      const state: EngineState = r.mode !== 'live' ? 'demo' : s.live ? 'live' : 'off';
      return { ...e, state, providers: s.configured };
    }),
  };
}

/** keeps a private server copy of a 3D studio design (paid renders need a design the caller owns) */
export async function ensureServerDesign(d: Design): Promise<{ id: string; version: number }> {
  if (DEMO) return { id: d.serverId ?? `demo-${d.id}`, version: 1 };
  const data = { views: {}, studio3d: { ...d, serverId: undefined, serverVersion: undefined } };
  if (d.serverId) {
    try {
      const r = await designsApi.update(d.serverId, d.serverVersion ?? 1, d.name.slice(0, 120), d.type, data);
      return { id: r.id, version: r.version };
    } catch { /* stale version or deleted on the server: make a fresh copy */ }
  }
  const r = await designsApi.create(d.name.slice(0, 120) || 'Studio design', d.type, data);
  return { id: r.id, version: r.version };
}

export type RenderLighting = NonNullable<JobRequest['lighting']>;

/** Render Studio → photoreal render. Captures the current 3D view, uploads it privately and starts a paid job. */
export async function startPhotorealRender(d: Design, opts: { lighting: RenderLighting; view: 'front' | 'back'; price: number; pay: 'wallet' | 'razorpay'; idemKey: string; onServer?: (id: string, version: number) => void }) {
  const png = await liveSnapshot('png');
  const server = await ensureServerDesign(d);
  opts.onServer?.(server.id, server.version);
  const asset = await uploadAsset('sketch', { base64: png }, server.id);
  return startPaidJob(
    { kind: 'render_photoreal', design_id: server.id, sketch_asset_id: asset, view: opts.view, fabric: d.fabrics.skirt.name.slice(0, 40), lighting: opts.lighting },
    { label: 'Photoreal 3D render', price: opts.price, pay: opts.pay, idemKey: opts.idemKey },
  );
}
