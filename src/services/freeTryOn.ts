/**
 * Free try-on (for a few days): the website's own /api/tryon route calls Google's Gemini image model.
 * The API key stays on Vercel. Photos are shrunk here, sent once, and not stored anywhere.
 * Wallet and pricing code is untouched, so paid try-on can come back by turning this off.
 */
import { Image, Platform } from 'react-native';
import { IMAGES } from '@/data/images';

export type FreeState = 'checking' | 'ready' | 'warming' | 'off';
export interface FreeInfo { state: FreeState; invite: boolean; cap: number }

const ON_WEB = Platform.OS === 'web' && typeof window !== 'undefined';
const INVITE_KEY = 'dressmate-tryon-invite';

/** Keep an invite code from a shared link (?invite=CODE) on this device. */
export function rememberInvite() {
  if (!ON_WEB) return;
  testEngine();
  try {
    const code = new URLSearchParams(window.location.search).get('invite');
    if (code && /^[\w-]{3,40}$/.test(code)) window.localStorage.setItem(INVITE_KEY, code);
  } catch { /* private mode */ }
}
const invite = () => { try { return ON_WEB ? window.localStorage.getItem(INVITE_KEY) ?? '' : ''; } catch { return ''; } };

let info: Promise<FreeInfo> | null = null;
export function freeInfo(): Promise<FreeInfo> {
  if (!ON_WEB) return Promise.resolve({ state: 'off', invite: false, cap: 0 });
  rememberInvite();
  info ??= fetch('/api/tryon', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j: { ready?: boolean; invite?: boolean; cap?: number }) => ({ state: (j.ready ? 'ready' : 'warming') as FreeState, invite: !!j.invite, cap: j.cap ?? 0 }))
    .catch(() => ({ state: 'off' as FreeState, invite: false, cap: 0 }));
  return info;
}
export const resetFreeInfo = () => { info = null; };
export const hasInvite = () => !!invite();

/** Any image reference the app uses (url, IMAGES key, require() asset) to a URL the browser can load. */
export function toUrl(src: unknown): string | undefined {
  if (!src) return undefined;
  if (typeof src === 'string') return /^(https?:|data:|blob:|\/)/.test(src) ? src : src in IMAGES ? toUrl((IMAGES as Record<string, unknown>)[src]) : undefined;
  if (Array.isArray(src)) return toUrl(src[0]);
  if (typeof src === 'number') {
    // A bundled image (require): find its file the same way react-native-web's Image does.
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const reg = require('react-native-web/dist/modules/AssetRegistry') as { getAssetByID: (n: number) => { uri?: string; httpServerLocation: string; name: string; type: string; scales?: number[] } | undefined };
      const a = reg.getAssetByID(src);
      if (a?.uri) return a.uri;
      if (a) {
        const scale = a.scales?.[0] ?? 1;
        return `${a.httpServerLocation}/${a.name}${scale !== 1 ? `@${scale}x` : ''}.${a.type}`;
      }
    } catch { /* fall through */ }
    const r = (Image as unknown as { resolveAssetSource?: (n: number) => { uri?: string } }).resolveAssetSource?.(src);
    return r?.uri;
  }
  if (typeof src === 'object') {
    const o = src as { uri?: unknown; default?: unknown };
    if (typeof o.uri === 'string') return o.uri;
    if (o.default) return toUrl(o.default);
  }
  return undefined;
}

/** Load an image and re-encode it as a JPEG no larger than `max` px on its long side. */
/** The person photo as a 768x1024 portrait (3:4), cropped around the top so head and body stay in frame, no padding. */
function portrait(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    if (!/^(data:|blob:)/.test(url)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      const W = 768, H = 1024;
      const iw = img.naturalWidth, ih = img.naturalHeight;
      let sw = iw, sh = Math.round(iw * 4 / 3);
      if (sh > ih) { sh = ih; sw = Math.round(ih * 3 / 4); }
      const sx = Math.round((iw - sw) / 2);
      const sy = Math.round(Math.min(ih - sh, (ih - sh) * 0.2));
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      if (!ctx) return reject(new Error('Could not read the photo'));
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
      try { resolve(c.toDataURL('image/jpeg', 0.92)); } catch { reject(new Error('Could not read the photo')); }
    };
    img.onerror = () => reject(new Error('Could not load the picture'));
    img.src = url;
  });
}

function shrink(url: string, max = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    if (!/^(data:|blob:)/.test(url)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * s));
      c.height = Math.max(1, Math.round(img.naturalHeight * s));
      const ctx = c.getContext('2d');
      if (!ctx) return reject(new Error('Could not read the photo'));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      try { resolve(c.toDataURL('image/jpeg', 0.86)); } catch { reject(new Error('Could not read the dress picture')); }
    };
    img.onerror = () => reject(new Error('Could not load the picture'));
    img.src = url;
  });
}

export class FreeTryOnError extends Error { constructor(public code: string, message: string) { super(message); } }

/** One free try-on. Resolves with the result image (data URL). */
/** For testing engines: ?engine=ootd or ?engine=idm on any page, kept for this tab. */
function testEngine(): string | undefined {
  try {
    const q = new URLSearchParams(window.location.search).get('engine');
    if (q) sessionStorage.setItem('dressmate-tryon-engine', q);
    return sessionStorage.getItem('dressmate-tryon-engine') || undefined;
  } catch { return undefined; }
}

export async function runFreeTryOn(personSrc: unknown, garmentSrc: unknown, category: string, sample?: string): Promise<string> {
  const p = toUrl(personSrc);
  const g = toUrl(garmentSrc);
  if (!p) throw new FreeTryOnError('bad', 'Choose your photo first');
  if (!g) throw new FreeTryOnError('bad', 'This dress has no picture to try on yet');
  const [person, garment] = await Promise.all([portrait(p), shrink(g)]);
  const res = await fetch('/api/tryon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ person, garment, category, invite: invite(), sample: sample?.toLowerCase(), engine: testEngine() }),
  });
  const j = (await res.json().catch(() => ({}))) as { image?: string; error?: string; message?: string };
  if (!res.ok || !j.image) throw new FreeTryOnError(j.error ?? 'failed', j.message ?? 'The try-on could not be made. Please try again.');
  return j.image;
}

/* ------------------------------------------------------------------ try in the shopper's own Gemini */

export const GEMINI_WEB = 'https://gemini.google.com/app';

/** The words a shopper pastes into Gemini with their two pictures. */
export function geminiPrompt(category: string) {
  return [
    `Virtual try-on: the first picture is me, the second is a ${category || 'dress'}.`,
    'Make one realistic photo of me wearing exactly this outfit.',
    'Keep my face, skin tone, hair, body shape, pose and background the same.',
    'Copy the outfit faithfully: same design, colours, print, fabric, embroidery, neckline, sleeves and length.',
    'If it is a saree, drape it properly with pleats and pallu.',
  ].join(' ');
}

async function toFile(src: unknown, name: string): Promise<File> {
  const url = toUrl(src);
  if (!url) throw new FreeTryOnError('bad', name === 'me.jpg' ? 'Choose your photo first' : 'This dress has no picture yet');
  const data = await shrink(url, 1280);
  // Decode here rather than fetch(data:), which the site's security policy blocks.
  const bin = atob(data.slice(data.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: 'image/jpeg' });
  return new File([blob], name, { type: 'image/jpeg' });
}

export type GeminiHandoff = 'shared' | 'downloaded' | 'cancelled';

/**
 * Hands the shopper's photo and the dress picture to their own Gemini.
 * Phones: the share sheet (pick Gemini) with both pictures and the prompt.
 * Computers: copies the prompt, saves both pictures and opens gemini.google.com in a new tab.
 * Nothing is sent to Dressmate's server; Google's own app makes the picture.
 */
export async function openInGemini(personSrc: unknown, garmentSrc: unknown, category: string): Promise<GeminiHandoff> {
  if (!ON_WEB) throw new FreeTryOnError('bad', 'Open Dressmate in your browser to use this');
  const prompt = geminiPrompt(category);
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  // Start the copy now, while the tap still counts as the shopper's own action.
  const copied = nav.clipboard?.writeText(prompt).then(() => true, () => false) ?? Promise.resolve(false);
  if (touch && nav.share && nav.canShare) {
    const files = await Promise.all([toFile(personSrc, 'me.jpg'), toFile(garmentSrc, 'outfit.jpg')]);
    if (nav.canShare({ files })) {
      try {
        await nav.share({ files, text: prompt, title: 'Dressmate try-on' });
        return 'shared';
      } catch (e) {
        if ((e as Error).name === 'AbortError') return 'cancelled';
        // fall through to downloads if the phone would not share files
      }
    }
  }
  const tab = window.open(GEMINI_WEB, '_blank');
  if (tab) tab.opener = null;
  const files = await Promise.all([toFile(personSrc, 'me.jpg'), toFile(garmentSrc, 'outfit.jpg')]);
  for (const f of files) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = `dressmate-${f.name}`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  await copied;
  if (!tab) window.location.assign(GEMINI_WEB);
  return 'downloaded';
}
