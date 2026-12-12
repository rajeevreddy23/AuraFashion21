/**
 * Read-only 3D share links. The whole design travels inside the link's #fragment (deflate + base64url), so
 * no server stores it and the fragment is never sent to any server: whoever opens the link sees the garment
 * in 3D, and nobody else can list or find it. Large uploaded pictures (custom prints, photos) are left out to
 * keep links short; the viewer falls back to the fabric colours for those.
 * Pure functions, unit-tested in tests/phase6.test.ts.
 */
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { newDesign, type Design } from './model';

/** longest link we hand out; most chat apps and browsers handle far more, this keeps QR codes workable */
export const MAX_SHARE_CHARS = 60000;

const b64url = (u: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s: string) => {
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
};

/** drop big embedded pictures and anything that ties the design to an account */
function slim(v: unknown, depth = 0): unknown {
  if (depth > 12) return undefined;
  if (typeof v === 'string') return v.startsWith('data:') && v.length > 512 ? undefined : v.length > 4000 ? v.slice(0, 4000) : v;
  if (Array.isArray(v)) return v.slice(0, 400).map((x) => slim(x, depth + 1)).filter((x) => x !== undefined);
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (['serverId', 'serverVersion', 'versions', 'ownerId', 'owner'].includes(k)) continue;
      const s = slim(x, depth + 1);
      if (s !== undefined) out[k] = s;
    }
    return out;
  }
  return v;
}

export function encodeShare(d: Design): string {
  const json = JSON.stringify(slim(d));
  const code = b64url(deflateSync(strToU8(json), { level: 9 }));
  if (code.length > MAX_SHARE_CHARS) throw new Error('This design is too large to share as a link');
  return code;
}

export function shareUrl(origin: string, d: Design): string {
  return `${origin.replace(/\/$/, '')}/studio/view#d=${encodeShare(d)}`;
}

const num = (v: unknown, lo: number, hi: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Read a shared design back. The link is untrusted input: every number is clamped to a sane range and the
 * result is laid over a fresh default design, so a damaged or hostile link can only ever show a garment.
 */
export function decodeShare(code: string): Design | null {
  try {
    if (!code || code.length > MAX_SHARE_CHARS * 1.1) return null;
    const raw = inflateSync(unb64url(code));
    if (raw.length > 2_000_000) return null;
    const v = JSON.parse(strFromU8(raw));
    if (!isObj(v)) return null;
    const base = newDesign(typeof v.type === 'string' ? (v.type as Design['type']) : 'lehenga');
    const d: Design = { ...base, ...(v as Partial<Design>) };
    d.id = 'shared-' + Date.now().toString(36);
    d.name = typeof v.name === 'string' ? v.name.slice(0, 120) : base.name;
    d.body = { ...base.body };
    if (isObj(v.body)) for (const k of Object.keys(base.body) as (keyof Design['body'])[]) d.body[k] = num(v.body[k], k === 'height' ? 120 : k === 'heel' ? 0 : 5, 260, base.body[k]);
    d.pattern = { ...base.pattern };
    if (isObj(v.pattern)) {
      for (const [k, x] of Object.entries(v.pattern)) if (typeof x === 'number') (d.pattern as unknown as Record<string, number>)[k] = num(x, 0, 1000, (base.pattern as unknown as Record<string, number>)[k] ?? 0);
      d.pattern.kaliCount = Math.round(num(v.pattern.kaliCount, 2, 64, base.pattern.kaliCount));
      d.pattern.flare = num(v.pattern.flare, 0, 2, base.pattern.flare);
    }
    d.fabrics = { ...base.fabrics };
    if (isObj(v.fabrics)) for (const k of Object.keys(base.fabrics) as (keyof Design['fabrics'])[]) if (isObj(v.fabrics[k])) d.fabrics[k] = { ...base.fabrics[k], ...(v.fabrics[k] as object) };
    d.motifs = Array.isArray(v.motifs) ? (v.motifs as Design['motifs']).slice(0, 200) : [];
    d.hidden = Array.isArray(v.hidden) ? (v.hidden as string[]).filter((x) => typeof x === 'string') : [];
    d.locked = [];
    return d;
  } catch {
    return null;
  }
}
