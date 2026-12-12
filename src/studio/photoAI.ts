/**
 * Photo engines that run on the phone (no upload, no API cost):
 *   - surfaceFromSwatch: swatch photo → tileable relief map, so a scanned fabric shows its real weave in 3D
 *   - segment:           person or dress photo on a plain background → foreground mask
 *   - bodyFromPhoto:     front (+ optional side) photo + height → body measurements
 *   - patternFromPhoto:  dress photo → silhouette, panel count, lengths and colours for the pattern
 * The server can add an AI vision read on top of patternFromPhoto (POST /ai/pattern-from-photo).
 * All lengths in cm.
 */
import { bytesToB64 } from './tiles';
import type { Body, Design, GarmentType, Pattern } from './model';
import { SIL } from './designAssistant';

export interface Rgba { w: number; h: number; data: Uint8Array | Uint8ClampedArray }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/* ------------------------------------------------------------------ fabric relief */
export const RELIEF_N = 64;

/** wrap-around box blur of an N×N field */
function blurWrap(src: Float32Array, n: number, r: number): Float32Array {
  const tmp = new Float32Array(n * n), out = new Float32Array(n * n), k = 2 * r + 1;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      for (let d = -r; d <= r; d++) s += src[y * n + ((x + d + n) % n)];
      tmp[y * n + x] = s / k;
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      for (let d = -r; d <= r; d++) s += tmp[((y + d + n) % n) * n + x];
      out[y * n + x] = s / k;
    }
  return out;
}

/**
 * Relief (height) map from a swatch photo: centre square → N×N luminance, shading removed (high-pass), seams hidden
 * by cross-fading with a half-tile offset copy, then contrast-stretched to 0..255. Returned as base64 bytes.
 */
export function surfaceFromSwatch(img: Rgba, n = RELIEF_N): { height: string; detail: number } {
  const side = Math.min(img.w, img.h), x0 = Math.floor((img.w - side) / 2), y0 = Math.floor((img.h - side) / 2);
  const f = new Float32Array(n * n);
  const cell = side / n;
  for (let gy = 0; gy < n; gy++)
    for (let gx = 0; gx < n; gx++) {
      let s = 0, c = 0;
      const sx = Math.floor(x0 + gx * cell), sy = Math.floor(y0 + gy * cell), ex = Math.max(sx + 1, Math.floor(x0 + (gx + 1) * cell)), ey = Math.max(sy + 1, Math.floor(y0 + (gy + 1) * cell));
      const step = Math.max(1, Math.floor((ex - sx) / 4));
      for (let y = sy; y < ey; y += step)
        for (let x = sx; x < ex; x += step) {
          const i = (y * img.w + x) * 4;
          s += luma(img.data[i], img.data[i + 1], img.data[i + 2]);
          c++;
        }
      f[gy * n + gx] = c ? s / c : 0;
    }
  // remove lighting gradients and big print shapes: keep the weave-scale detail
  const low = blurWrap(f, n, Math.max(2, Math.round(n / 10)));
  const hp = new Float32Array(n * n);
  for (let i = 0; i < hp.length; i++) hp[i] = f[i] - low[i];
  // hide the tile seam: blend with the half-offset copy, weighted towards the copy near the edges
  const h = n / 2, t = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const ex = Math.abs(x + 0.5 - h) / h, ey = Math.abs(y + 0.5 - h) / h;
      const w = clamp((Math.max(ex, ey) - 0.55) / 0.45, 0, 1);
      t[y * n + x] = hp[y * n + x] * (1 - w) + hp[((y + h) % n) * n + ((x + h) % n)] * w;
    }
  let mean = 0;
  for (const v of t) mean += v;
  mean /= t.length;
  let varc = 0;
  for (const v of t) varc += (v - mean) ** 2;
  const rawSd = Math.sqrt(varc / t.length), sd = rawSd || 1;
  const bytes = new Uint8Array(n * n);
  for (let i = 0; i < t.length; i++) bytes[i] = Math.round(clamp(128 + ((t[i] - mean) / sd) * 48, 0, 255));
  return { height: bytesToB64(bytes), detail: Math.round(clamp(rawSd / 12, 0, 1) * 100) };
}

/* ------------------------------------------------------------------ segmentation */
export interface Mask { w: number; h: number; m: Uint8Array; bg: [number, number, number] }

/** downscale to at most maxSide on the long edge (nearest), keeps aspect */
function shrink(img: Rgba, maxSide: number): Rgba {
  const s = Math.min(1, maxSide / Math.max(img.w, img.h));
  const w = Math.max(1, Math.round(img.w * s)), h = Math.max(1, Math.round(img.h * s));
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const si = (Math.min(img.h - 1, Math.floor(y / s)) * img.w + Math.min(img.w - 1, Math.floor(x / s))) * 4, di = (y * w + x) * 4;
      out[di] = img.data[si]; out[di + 1] = img.data[si + 1]; out[di + 2] = img.data[si + 2]; out[di + 3] = 255;
    }
  return { w, h, data: out };
}

/**
 * Foreground on a plain backdrop: the backdrop colour is the median of the border pixels, each pixel's colour
 * distance to it is thresholded with Otsu's method, and only the largest connected blob is kept (holes filled).
 */
export function segment(src: Rgba, maxSide = 200): Mask {
  const img = shrink(src, maxSide), { w, h, data } = img;
  const border: number[][] = [];
  const push = (x: number, y: number) => { const i = (y * w + x) * 4; border.push([data[i], data[i + 1], data[i + 2]]); };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  const med = (k: number) => border.map((p) => p[k]).sort((a, b) => a - b)[border.length >> 1];
  const bg: [number, number, number] = [med(0), med(1), med(2)];
  const dist = new Float32Array(w * h);
  const hist = new Array(256).fill(0);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    const d = Math.min(255, Math.hypot(data[i] - bg[0], data[i + 1] - bg[1], data[i + 2] - bg[2]));
    dist[p] = d;
    hist[Math.floor(d)]++;
  }
  // Otsu
  const total = w * h;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, thr = 30;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sB += i * hist[i];
    const mB = sB / wB, mF = (sum - sB) / wF, between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; thr = i; }
  }
  thr = Math.max(18, thr);
  const fg = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) fg[p] = dist[p] > thr ? 1 : 0;
  // largest connected component (4-neighbour)
  const label = new Int32Array(w * h).fill(-1);
  let bestLab = -1, bestSize = 0, lab = 0;
  const stack: number[] = [];
  for (let p = 0; p < w * h; p++) {
    if (!fg[p] || label[p] >= 0) continue;
    let size = 0;
    stack.push(p);
    label[p] = lab;
    while (stack.length) {
      const q = stack.pop()!;
      size++;
      const x = q % w, y = (q / w) | 0;
      const nb = [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, y > 0 ? q - w : -1, y < h - 1 ? q + w : -1];
      for (const r of nb) if (r >= 0 && fg[r] && label[r] < 0) { label[r] = lab; stack.push(r); }
    }
    if (size > bestSize) { bestSize = size; bestLab = lab; }
    lab++;
  }
  const m = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) m[p] = label[p] === bestLab ? 1 : 0;
  // fill holes: background not reachable from the border becomes foreground
  const outside = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const x = p % w, y = (p / w) | 0;
    if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && !m[p]) { outside[p] = 1; stack.push(p); }
  }
  while (stack.length) {
    const q = stack.pop()!;
    const x = q % w, y = (q / w) | 0;
    const nb = [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, y > 0 ? q - w : -1, y < h - 1 ? q + w : -1];
    for (const r of nb) if (r >= 0 && !m[r] && !outside[r]) { outside[r] = 1; stack.push(r); }
  }
  for (let p = 0; p < w * h; p++) if (!outside[p]) m[p] = 1;
  return { w, h, m, bg };
}

/** rows that contain foreground: first and last */
export function verticalSpan(mk: Mask): { top: number; bottom: number } | null {
  let top = -1, bottom = -1;
  for (let y = 0; y < mk.h; y++) {
    let any = false;
    for (let x = 0; x < mk.w && !any; x++) any = mk.m[y * mk.w + x] === 1;
    if (any) { if (top < 0) top = y; bottom = y; }
  }
  return top < 0 ? null : { top, bottom };
}

/** horizontal run of foreground on row y that contains column cx (or the nearest run); width in px */
export function runAt(mk: Mask, y: number, cx: number): { l: number; r: number; w: number } | null {
  const row = Math.round(clamp(y, 0, mk.h - 1)) * mk.w;
  const runs: { l: number; r: number }[] = [];
  let l = -1;
  for (let x = 0; x <= mk.w; x++) {
    const on = x < mk.w && mk.m[row + x] === 1;
    if (on && l < 0) l = x;
    if (!on && l >= 0) { runs.push({ l, r: x - 1 }); l = -1; }
  }
  if (!runs.length) return null;
  const hit = runs.find((r) => r.l <= cx && r.r >= cx) ?? runs.reduce((a, b) => (Math.abs((a.l + a.r) / 2 - cx) < Math.abs((b.l + b.r) / 2 - cx) ? a : b));
  return { ...hit, w: hit.r - hit.l + 1 };
}

function centreColumn(mk: Mask, y0: number, y1: number) {
  const xs: number[] = [];
  for (let y = Math.round(y0); y <= Math.round(y1); y++)
    for (let x = 0; x < mk.w; x++) if (mk.m[y * mk.w + x]) xs.push(x);
  xs.sort((a, b) => a - b);
  return xs.length ? xs[xs.length >> 1] : mk.w / 2;
}

/* ------------------------------------------------------------------ body from photo */
/** Ramanujan's ellipse perimeter from full width and depth */
export const ellipseGirth = (width: number, depth: number) => {
  const a = width / 2, b = depth / 2, h = ((a - b) / (a + b)) ** 2;
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
};

/** typical depth ÷ front width of the torso at each level (used when there is no side photo) */
export const DEPTH_RATIO = { bust: 0.78, underbust: 0.74, waist: 0.72, hip: 0.72 } as const;
/** where each level sits, as a fraction of standing height measured from the top of the head */
export const LEVELS = { shoulder: [0.16, 0.2], bust: [0.255, 0.3], underbust: [0.31, 0.34], waist: [0.35, 0.42], hip: [0.47, 0.55] } as const;

export interface BodyEstimate {
  body: Partial<Body>;
  /** width in cm of the silhouette at each level, front (and side when given) */
  widths: Record<'shoulder' | 'bust' | 'underbust' | 'waist' | 'hip', { front: number; side?: number }>;
  confidence: 'good' | 'rough';
  warnings: string[];
}

/**
 * Measurements from a front photo (A-pose, arms away from the body, fitted clothes, plain backdrop, whole body in the
 * frame) and the person's height. A side photo gives the real body depth; without it a typical depth ratio is used.
 */
export function bodyFromPhoto(front: Mask, heightCm: number, side?: Mask): BodyEstimate | null {
  const span = verticalSpan(front);
  if (!span || span.bottom - span.top < front.h * 0.4) return null;
  const px = span.bottom - span.top + 1;
  const cmPerPx = heightCm / px;
  const cx = centreColumn(front, span.top + px * 0.25, span.top + px * 0.5);
  const sideSpan = side ? verticalSpan(side) : null;
  const sidePx = sideSpan ? sideSpan.bottom - sideSpan.top + 1 : 0;
  const sideCx = side && sideSpan ? centreColumn(side, sideSpan.top + sidePx * 0.25, sideSpan.top + sidePx * 0.5) : 0;
  const widthAt = (mk: Mask, top: number, len: number, c: number, frac: number) => (runAt(mk, top + len * frac, c)?.w ?? 0);
  const scan = (lv: keyof typeof LEVELS, pickMax: boolean) => {
    const [a, b] = LEVELS[lv];
    let best = pickMax ? -1 : Infinity, bestF = a;
    for (let f = a; f <= b + 1e-9; f += 0.005) {
      const w = widthAt(front, span.top, px, cx, f);
      if (w > 0 && (pickMax ? w > best : w < best)) { best = w; bestF = f; }
    }
    const frontCm = (best > 0 && isFinite(best) ? best : 0) * cmPerPx;
    const sideCm = side && sideSpan ? widthAt(side, sideSpan.top, sidePx, sideCx, bestF) * (heightCm / sidePx) : undefined;
    return { front: frontCm, side: sideCm };
  };
  const widths = {
    shoulder: scan('shoulder', true),
    bust: scan('bust', true),
    underbust: scan('underbust', false),
    waist: scan('waist', false),
    hip: scan('hip', true),
  };
  const warnings: string[] = [];
  const girth = (k: keyof typeof DEPTH_RATIO) => {
    const w = widths[k];
    const depth = w.side && w.side > 5 ? w.side : w.front * DEPTH_RATIO[k];
    return Math.round(ellipseGirth(w.front, depth));
  };
  const body: Partial<Body> = {
    height: Math.round(heightCm),
    bust: clamp(girth('bust'), 60, 160),
    underbust: clamp(girth('underbust'), 55, 150),
    waist: clamp(girth('waist'), 45, 160),
    hip: clamp(girth('hip'), 65, 170),
    shoulder: clamp(Math.round(widths.shoulder.front * 0.9), 28, 60),
  };
  if (widths.shoulder.front > widths.hip.front * 1.6) warnings.push('Arms seem to touch the body: stand with arms slightly away (A-pose).');
  if (body.waist! > body.bust! + 12) warnings.push('Waist came out larger than bust: loose clothes or a busy background can cause this.');
  if (front.h > 0 && (span.top < 2 || span.bottom > front.h - 3)) warnings.push('Keep a little space above the head and below the feet.');
  if (!side) warnings.push('Add a side photo for real body depth (more accurate bust and hip).');
  const confidence = warnings.filter((w) => !w.startsWith('Add a side')).length ? 'rough' : 'good';
  return { body, widths, confidence, warnings };
}

/* ------------------------------------------------------------------ pattern from photo */
export interface PatternRead {
  type: GarmentType;
  silhouette: keyof typeof SIL;
  hemToWaist: number; // hem width ÷ waist width
  pattern: Partial<Pattern>;
  colors: { top: string; bottom: string; border?: string };
  notes: string[];
}

const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase();

/** median colour of the foreground between two fractions of the figure's height */
function bandColor(img: Rgba, mk: Mask, top: number, len: number, f0: number, f1: number): { hex: string; rgb: [number, number, number] } | null {
  const sx = img.w / mk.w, sy = img.h / mk.h, rs: number[] = [], gs: number[] = [], bs: number[] = [];
  for (let y = Math.round(top + len * f0); y <= Math.round(top + len * f1); y++)
    for (let x = 0; x < mk.w; x++) {
      if (!mk.m[y * mk.w + x]) continue;
      const i = (Math.min(img.h - 1, Math.floor(y * sy)) * img.w + Math.min(img.w - 1, Math.floor(x * sx))) * 4;
      rs.push(img.data[i]); gs.push(img.data[i + 1]); bs.push(img.data[i + 2]);
    }
  if (!rs.length) return null;
  const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1];
  const rgb: [number, number, number] = [med(rs), med(gs), med(bs)];
  return { hex: hex(...rgb), rgb };
}
const cdist = (a: [number, number, number], b: [number, number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * Reads a dress photo (on a model, mannequin or flat, plain backdrop). `fullFigure` = the photo shows a whole person,
 * so lengths can be scaled from the design's body height.
 */
export function patternFromPhoto(img: Rgba, mk: Mask, d: Pick<Design, 'type' | 'body' | 'pattern'>, fullFigure = true): PatternRead | null {
  const span = verticalSpan(mk);
  if (!span || span.bottom - span.top < mk.h * 0.3) return null;
  const len = span.bottom - span.top + 1;
  const cx = centreColumn(mk, span.top + len * 0.2, span.top + len * 0.5);
  const prof: number[] = [];
  for (let i = 0; i <= 100; i++) prof.push(runAt(mk, span.top + (len * i) / 100, cx)?.w ?? 0);
  // waist = narrowest row in the upper half below the shoulders, hem = widest row in the lowest 15 %
  const lo = fullFigure ? 30 : 10, hi = fullFigure ? 50 : 45;
  let waistI = lo;
  for (let i = lo; i <= hi; i++) if (prof[i] > 0 && (prof[waistI] === 0 || prof[i] < prof[waistI])) waistI = i;
  let hemI = 85;
  for (let i = 85; i <= 100; i++) if (prof[i] >= prof[hemI]) hemI = i;
  const waistW = Math.max(1, prof[waistI]), hemW = prof[hemI];
  const ratio = hemW / waistW;
  const silhouette: keyof typeof SIL = ratio < 1.35 ? 'straight' : ratio < 2 ? 'a-line' : ratio < 2.8 ? 'flared' : 'ball';
  const top = bandColor(img, mk, span.top, len, Math.max(0, waistI / 100 - 0.12), Math.max(0, waistI / 100 - 0.03));
  const bottom = bandColor(img, mk, span.top, len, Math.min(1, waistI / 100 + 0.1), 0.85);
  const hemBand = bandColor(img, mk, span.top, len, 0.97, 1);
  if (!top || !bottom) return null;
  const twoPiece = cdist(top.rgb, bottom.rgb) > 60;
  const type: GarmentType = silhouette === 'straight' && !twoPiece ? 'gown' : twoPiece || d.type === 'lehenga' ? 'lehenga' : d.type === 'saree' ? 'saree' : 'gown';
  const notes: string[] = [];
  const pattern: Partial<Pattern> = { flare: SIL[silhouette].flare, kaliCount: SIL[silhouette].kalis };
  if (fullFigure) {
    const cmPerRow = d.body.height / 100; // the profile has 100 rows over the full figure
    pattern.skirtLength = Math.round(clamp((hemI - waistI) * cmPerRow, 30, 130));
    if (twoPiece) pattern.blouseLength = Math.round(clamp((waistI - 18) * cmPerRow * 0.9, 25, 50));
    notes.push(`Lengths scaled from your avatar height (${d.body.height} cm).`);
  } else notes.push('Lengths kept: the photo is not a whole figure, so there is no scale.');
  notes.push(`Hem is ${ratio.toFixed(1)}× the waist width → ${silhouette} skirt, ${SIL[silhouette].kalis} panels.`);
  if (twoPiece) notes.push('Top and skirt are different colours → blouse + skirt.');
  const border = hemBand && cdist(hemBand.rgb, bottom.rgb) > 50 ? hemBand.hex : undefined;
  if (border) notes.push('A contrast border was found at the hem.');
  return { type, silhouette, hemToWaist: Math.round(ratio * 100) / 100, pattern, colors: { top: top.hex, bottom: bottom.hex, border }, notes };
}
