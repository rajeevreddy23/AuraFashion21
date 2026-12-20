/**
 * Client for the AI Fashion Studio services on the server (studio_ai.py), on top of the existing paid-job pipeline:
 * the price is shown before every generation, wallet credit is held when a job starts and refunded by the server if
 * it fails or is cancelled, and one idempotency key per press stops double charges.
 * When an engine is not configured the studio says so and never shows a stand-in image.
 */
import { useEffect, useState } from 'react';
import { DEMO, http } from '@/services/api';
import { designsApi, DEMO_PRICES, JobKind, JobRequest, uploadAsset } from '@/services/backend';
import { startPaidJob } from '@/services/paidJobs';
import { ViewKey } from './catalog';
import { DesignSpec, guard } from './spec';
import { AiDesign, ModelLook, useStudio } from './store';

export type Feature = 'describe' | 'sketch' | 'redesign' | 'edit' | 'angles' | 'model' | 'tryon' | 'tryon_angles' | 'assistant';
export interface StudioStatus { connected: boolean; mode: string; features: Record<Feature, boolean>; prices: Record<string, number> }

export const STUDIO_KINDS = ['ai_design', 'sketch_convert', 'redesign', 'design_edit', 'design_angle', 'model_shoot', 'tryon_angle'] as const;
export type StudioKind = (typeof STUDIO_KINDS)[number];

/** Prices shown before the server answers (mirror of server/app/pricing.py). */
export const STUDIO_PRICES: Record<StudioKind | 'tryon_design' | 'tryon_hd', number> = {
  ai_design: 15, sketch_convert: 15, redesign: 15, design_edit: 9, design_angle: 9, model_shoot: 15, tryon_angle: 9, tryon_design: 19, tryon_hd: 29,
};
export const STUDIO_LABEL: Record<StudioKind | 'tryon_design' | 'tryon_hd', string> = {
  ai_design: 'AI design', sketch_convert: 'Sketch to dress', redesign: 'Redesign', design_edit: 'Change one part', design_angle: 'Extra view',
  model_shoot: 'On an AI model', tryon_angle: 'Extra try-on view', tryon_design: 'Try on your photo', tryon_hd: 'HD try-on',
};

const OFF: Record<Feature, boolean> = { describe: false, sketch: false, redesign: false, edit: false, angles: false, model: false, tryon: false, tryon_angles: false, assistant: false };
let cached: { at: number; s: StudioStatus } | null = null;

export async function studioStatus(force = false): Promise<StudioStatus> {
  if (DEMO) return { connected: false, mode: 'offline', features: OFF, prices: STUDIO_PRICES };
  if (cached && !force && Date.now() - cached.at < 60_000) return cached.s;
  try {
    const r = await http<{ mode: string; features: Partial<Record<Feature, boolean>>; prices: Record<string, number> }>('/studio/status');
    const s = { connected: true, mode: r.mode, features: { ...OFF, ...r.features }, prices: { ...STUDIO_PRICES, ...r.prices } };
    Object.assign(STUDIO_PRICES, r.prices);
    cached = { at: Date.now(), s };
    return s;
  } catch {
    return { connected: false, mode: 'unreachable', features: OFF, prices: STUDIO_PRICES };
  }
}

export function useStudioStatus() {
  const [s, setS] = useState<StudioStatus | null>(cached?.s ?? null);
  useEffect(() => { let on = true; studioStatus().then((x) => on && setS(x)); return () => { on = false; }; }, []);
  return s;
}

/** Plain-words reason a feature can't run yet (shown instead of a fake result). */
export function setupNote(s: StudioStatus | null, f: Feature): string | null {
  if (!s) return null;
  if (s.features[f]) return null;
  if (!s.connected) return DEMO ? 'Needs setup: this site is not connected to the Dressmate server yet, so AI images are off. Your design, sketch and preview still work and are saved on this device.'
    : 'The Dressmate server could not be reached. Try again in a minute.';
  if (f === 'tryon') return 'Needs setup: the photo try-on engine is not connected (FASHN or fal.ai key on the server).';
  if (f === 'assistant') return null;
  return s.mode !== 'live' ? 'Needs setup: the server runs test engines. Switch it to live AI engines (PROVIDER_MODE=live and a fal.ai key) to make real images.'
    : 'Needs setup: the AI image engine is not connected (fal.ai key on the server).';
}

/* ------------------------------------------------------------------ prompt understanding with the server's LLM */
export async function serverUnderstand(text: string, world: DesignSpec['world'], spec?: DesignSpec): Promise<{ spec?: Partial<DesignSpec>; changes?: Partial<DesignSpec>; instruction?: string } | null> {
  if (DEMO) return null;
  try {
    const r = await http<{ mock: boolean; spec?: Partial<DesignSpec>; changes?: Partial<DesignSpec>; instruction?: string }>('/studio/understand', {
      method: 'POST', body: JSON.stringify({ text: text.slice(0, 600), world, spec }),
    });
    return r.mock ? null : r;
  } catch {
    return null; // the on-device reader already gave an answer
  }
}

export async function serverReadReference(assetId: string, world: DesignSpec['world']): Promise<Partial<DesignSpec> | null> {
  if (DEMO) return null;
  try {
    const r = await http<{ mock: boolean; spec?: Partial<DesignSpec> }>('/studio/read-reference', { method: 'POST', body: JSON.stringify({ asset_id: assetId, world }) });
    return r.mock ? null : r.spec ?? null;
  } catch { return null; }
}

/** Only the fields the server gave, trimmed to the shapes the app uses. */
export function mergeSpec(base: DesignSpec, extra?: Partial<DesignSpec> | null): DesignSpec {
  if (!extra) return base;
  const out: DesignSpec = { ...base };
  for (const [k, v] of Object.entries(extra)) {
    if (k === 'world') continue;
    if (Array.isArray(v)) (out as unknown as Record<string, unknown>)[k] = v.filter((x) => typeof x === 'string').slice(0, 12);
    else if (typeof v === 'string' && v.trim()) (out as unknown as Record<string, unknown>)[k] = v.slice(0, 160);
    else if (typeof v === 'boolean') (out as unknown as Record<string, unknown>)[k] = v;
  }
  return guard(out);
}

/* ------------------------------------------------------------------ server design record (private) */
export async function ensureServerDesign(d: AiDesign): Promise<string> {
  if (d.serverId) return d.serverId;
  const s = await designsApi.create(d.name.slice(0, 120) || 'AI design', 'studio_ai', { spec: d.spec, source: d.source, world: d.world });
  useStudio.getState().patch(d.id, { serverId: s.id });
  return s.id;
}

export const sendSpec = (s: DesignSpec) => {
  const { variation, ...rest } = s;
  return variation ? { ...rest, notes: `${rest.notes ? rest.notes + '. ' : ''}fresh variation ${variation}`.slice(-160) } : rest;
};

export interface StartOpts { pay: 'wallet' | 'razorpay'; idemKey: string }

export async function startStudioJob(kind: StudioKind | 'tryon_design' | 'tryon_hd', req: Omit<JobRequest, 'kind' | 'spec' | 'model' | 'view'> & { spec?: DesignSpec; model?: ModelLook; view?: ViewKey }, o: StartOpts) {
  const body = { ...req, kind: kind as JobKind, spec: req.spec ? sendSpec(req.spec) : undefined } as unknown as JobRequest;
  return startPaidJob(body, { label: STUDIO_LABEL[kind], price: STUDIO_PRICES[kind], pay: o.pay, idemKey: o.idemKey });
}

export { uploadAsset, DEMO_PRICES };
