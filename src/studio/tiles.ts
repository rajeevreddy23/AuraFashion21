/**
 * Image "tiles" — small design images (a heritage border, or a boutique's own upload) that can be
 * placed on a dress exactly like a built-in motif.
 *
 * A tile is a tiny JPEG (≤ 96 px on its longest side, a few KB) stored inside the motif placement,
 * so a design stays self-contained: it saves, syncs and renders in 2D (SVG image) and 3D (the same
 * pixels are sampled into the fabric texture) without any file lookups.
 *
 * This file is pure JavaScript (no React Native / Expo imports) so it runs on Android, iOS, web and in tests.
 */
import { Buffer as BufferPolyfill } from 'buffer';
import { decode, encode } from 'jpeg-js';

// jpeg-js writes its output through Buffer; Hermes (React Native) has none, so provide the npm polyfill.
const g = globalThis as { Buffer?: unknown };
if (typeof g.Buffer === 'undefined') g.Buffer = BufferPolyfill;

export interface Tile {
  /** base64 JPEG (no "data:" prefix) */
  jpg: string;
  w: number;
  h: number;
  /** shown in the layer list */
  name: string;
}

export const MAX_TILE_SIDE = 96;
const JPEG_QUALITY = 82;

/* ------------------------------------------------------------------ base64 */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INV: Record<string, number> = {};
for (let i = 0; i < B64.length; i++) B64_INV[B64[i]] = i;

export function bytesToB64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return out;
}

export function b64ToBytes(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = (B64_INV[clean[i]] << 18) | (B64_INV[clean[i + 1]] << 12) | ((B64_INV[clean[i + 2]] ?? 0) << 6) | (B64_INV[clean[i + 3]] ?? 0);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (i + 2 < clean.length && o < out.length) out[o++] = (n >> 8) & 255;
    if (i + 3 < clean.length && o < out.length) out[o++] = n & 255;
  }
  return out;
}

/* ------------------------------------------------------------------ building a tile */
interface Rgba { w: number; h: number; data: Uint8Array }

/**
 * Museum and phone photos usually have a plain backdrop. If the four corners agree on one colour, crop
 * to the part that differs from it; if the pattern fills the frame (corners disagree) leave it alone.
 */
export function autoCrop(img: Rgba): Rgba {
  const { w, h, data } = img;
  if (w < 12 || h < 12) return img;
  const at = (x: number, y: number) => (y * w + x) * 4;
  const patch = (x0: number, y0: number) => {
    let r = 0, gg = 0, b = 0;
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const i = at(x0 + x, y0 + y); r += data[i]; gg += data[i + 1]; b += data[i + 2]; }
    return [r / 9, gg / 9, b / 9];
  };
  const corners = [patch(0, 0), patch(w - 3, 0), patch(0, h - 3), patch(w - 3, h - 3)];
  const bg = [0, 1, 2].map((k) => corners.reduce((s, c) => s + c[k], 0) / 4);
  const spread = Math.max(...corners.map((c) => Math.max(Math.abs(c[0] - bg[0]), Math.abs(c[1] - bg[1]), Math.abs(c[2] - bg[2]))));
  if (spread > 30) return img; // corners differ → pattern fills the frame

  const THR = 40;
  const isInk = (x: number, y: number) => {
    const i = at(x, y);
    return Math.max(Math.abs(data[i] - bg[0]), Math.abs(data[i + 1] - bg[1]), Math.abs(data[i + 2] - bg[2])) > THR;
  };
  const rowInk = new Array<number>(h).fill(0), colInk = new Array<number>(w).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isInk(x, y)) { rowInk[y]++; colInk[x]++; }
  const minRow = Math.max(2, w * 0.02), minCol = Math.max(2, h * 0.02);
  let y0 = 0, y1 = h - 1, x0 = 0, x1 = w - 1;
  while (y0 < y1 && rowInk[y0] < minRow) y0++;
  while (y1 > y0 && rowInk[y1] < minRow) y1--;
  while (x0 < x1 && colInk[x0] < minCol) x0++;
  while (x1 > x0 && colInk[x1] < minCol) x1--;
  // no padding: any sliver of backdrop would show up as a pale line on the dress
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  if (cw < 8 || ch < 8 || cw * ch < w * h * 0.04 || cw * ch > w * h * 0.94) return img; // nothing sensible to crop
  const out = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) out.set(data.subarray(at(x0, y0 + y), at(x0, y0 + y) + cw * 4), y * cw * 4);
  return { w: cw, h: ch, data: out };
}

/** Box-filter downscale so the longest side is at most `max`. */
export function downscale(img: Rgba, max = MAX_TILE_SIDE): Rgba {
  const k = Math.min(1, max / Math.max(img.w, img.h));
  if (k === 1) return img;
  const nw = Math.max(2, Math.round(img.w * k)), nh = Math.max(2, Math.round(img.h * k));
  const out = new Uint8Array(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const sy0 = Math.floor((y * img.h) / nh), sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * img.h) / nh));
    for (let x = 0; x < nw; x++) {
      const sx0 = Math.floor((x * img.w) / nw), sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * img.w) / nw));
      let r = 0, gg = 0, b = 0, n = 0;
      for (let sy = sy0; sy < sy1; sy++) for (let sx = sx0; sx < sx1; sx++) { const i = (sy * img.w + sx) * 4; r += img.data[i]; gg += img.data[i + 1]; b += img.data[i + 2]; n++; }
      const o = (y * nw + x) * 4;
      out[o] = r / n; out[o + 1] = gg / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return { w: nw, h: nh, data: out };
}

/** JPEG bytes (any size) → cropped, shrunk, re-encoded tile. Re-encoding also drops EXIF/GPS. */
export function buildTileFromJpeg(bytes: Uint8Array, name: string): Tile {
  const dec = decode(bytes, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 40 });
  const small = downscale(autoCrop({ w: dec.width, h: dec.height, data: dec.data as Uint8Array }));
  const enc = encode({ data: small.data, width: small.w, height: small.h }, JPEG_QUALITY);
  return { jpg: bytesToB64(enc.data as Uint8Array), w: small.w, h: small.h, name: name.slice(0, 60) };
}

/* ------------------------------------------------------------------ using a tile */
export interface DecodedTile { w: number; h: number; data: Uint8Array }
const decoded = new Map<string, DecodedTile | null>();

/** Decode (once) the tile's pixels for the 3D texture. Returns null if the data is damaged. */
export function decodeTile(t: Tile): DecodedTile | null {
  if (decoded.has(t.jpg)) return decoded.get(t.jpg)!;
  let out: DecodedTile | null = null;
  try {
    const d = decode(b64ToBytes(t.jpg), { useTArray: true, formatAsRGBA: true });
    out = { w: d.width, h: d.height, data: d.data as Uint8Array };
  } catch { /* damaged tile: the motif is simply skipped */ }
  decoded.set(t.jpg, out);
  return out;
}

/**
 * Colour of the tile at (dx, dy), where the whole picture spans −1..1 in both directions (dy up).
 * Outside the picture → null (the fabric shows through).
 */
export function sampleTile(t: DecodedTile, dx: number, dy: number): [number, number, number] | null {
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return null;
  const fx = ((dx + 1) / 2) * (t.w - 1), fy = ((1 - dy) / 2) * (t.h - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(t.w - 1, x0 + 1), y1 = Math.min(t.h - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const px = (x: number, y: number, k: number) => t.data[(y * t.w + x) * 4 + k];
  const ch = (k: number) => (px(x0, y0, k) * (1 - tx) + px(x1, y0, k) * tx) * (1 - ty) + (px(x0, y1, k) * (1 - tx) + px(x1, y1, k) * tx) * ty;
  return [ch(0), ch(1), ch(2)];
}

/** Real size of a placed tile: `height` is what the user sets (the border's thickness); width follows the picture. */
export function tileDims(t: Pick<Tile, 'w' | 'h'>, height: number) {
  return { w: (height * t.w) / t.h, h: height };
}

/** Scale a tile to fit inside a square of `longest` (for thumbnails). */
export function fitBox(t: Pick<Tile, 'w' | 'h'>, longest: number) {
  const a = t.w / t.h;
  return a >= 1 ? { w: longest, h: longest / a } : { w: longest * a, h: longest };
}
