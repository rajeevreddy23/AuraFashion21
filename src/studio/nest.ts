/**
 * Marker making (auto-nesting): lay every piece to cut — all copies — on a fabric of a given width,
 * as short as possible, and report the marker length and fabric efficiency.
 * Skyline bottom-left packing of each piece's bounding box (with its seam allowance), largest first.
 * Grain lock keeps pieces upright (0°/180°); without it pieces may turn 90° when that saves fabric.
 * Pure functions — unit-tested in tests/studioPhase2.test.ts.
 */
import type { Pt } from './model';
import { area, bbox } from './cad';

export interface NestInput { name: string; poly: Pt[]; cut: number; fabric?: string; /** several outlines placed as one block (an interlocked pair); poly then only gives the block's extent */ parts?: Pt[][] }
export interface Placement { name: string; copy: number; x: number; y: number; w: number; h: number; rot: 0 | 90 | 180; poly: Pt[]; parts: Pt[][] }
export interface Marker { width: number; length: number; efficiency: number; placements: Placement[]; pieceArea: number; tooWide: string[] }

interface Seg { x: number; y: number; w: number }

function rotate(poly: Pt[], rot: 0 | 90 | 180, ref: Pt[] = poly): Pt[] {
  const b = bbox(ref);
  if (rot === 0) return poly.map((q) => ({ x: q.x - b.x0, y: q.y - b.y0 }));
  if (rot === 180) return poly.map((q) => ({ x: b.x1 - q.x, y: b.y1 - q.y }));
  return poly.map((q) => ({ x: b.y1 - q.y, y: q.x - b.x0 })); // 90° clockwise
}

/** lowest position for a w×h box on the skyline: returns {x, y, i} or null when it does not fit */
function findSpot(sky: Seg[], width: number, w: number): { x: number; y: number; i: number } | null {
  let best: { x: number; y: number; i: number } | null = null;
  for (let i = 0; i < sky.length; i++) {
    const x = sky[i].x;
    if (x + w > width + 1e-6) break;
    let y = 0, span = 0, j = i;
    while (span < w - 1e-6 && j < sky.length) { y = Math.max(y, sky[j].y); span += sky[j].w; j++; }
    if (span < w - 1e-6) continue;
    if (!best || y < best.y - 1e-6 || (Math.abs(y - best.y) < 1e-6 && x < best.x)) best = { x, y, i };
  }
  return best;
}

function place(sky: Seg[], x: number, y: number, w: number, h: number): Seg[] {
  const out: Seg[] = [];
  for (const s of sky) {
    const s0 = s.x, s1 = s.x + s.w;
    if (s1 <= x + 1e-6 || s0 >= x + w - 1e-6) { out.push(s); continue; }
    if (s0 < x) out.push({ x: s0, y: s.y, w: x - s0 });
    if (s1 > x + w) out.push({ x: x + w, y: s.y, w: s1 - (x + w) });
  }
  out.push({ x, y: y + h, w });
  out.sort((a, b) => a.x - b.x);
  // merge neighbours at the same height
  const m: Seg[] = [];
  for (const s of out) {
    const last = m[m.length - 1];
    if (last && Math.abs(last.y - s.y) < 1e-6 && Math.abs(last.x + last.w - s.x) < 1e-6) last.w += s.w;
    else m.push({ ...s });
  }
  return m;
}

export function nest(items: NestInput[], width: number, opts: { gap?: number; grainLock?: boolean; allow180?: boolean } = {}): Marker {
  const gap = opts.gap ?? 1;
  const grainLock = opts.grainLock ?? true;
  const allow180 = opts.allow180 ?? true;
  const seen = new Map<string, number>();
  const copies = items.flatMap((it) => Array.from({ length: Math.max(1, Math.round(it.cut)) }, (_v, k) => ({ it, copy: k + 1 })));
  copies.sort((a, b) => {
    const A = bbox(a.it.poly), B = bbox(b.it.poly);
    return B.h * B.w - A.h * A.w || B.h - A.h;
  });
  let sky: Seg[] = [{ x: 0, y: 0, w: width }];
  const placements: Placement[] = [];
  const tooWide: string[] = [];
  for (const { it, copy } of copies) {
    // alternate copies of the same piece upside-down (interlocking kalis use less fabric, still on grain);
    // a one-way print or napped fabric (allow180 = false) keeps every piece the same way up
    const k = (seen.get(it.name) ?? 0) + 1;
    seen.set(it.name, k);
    const up: 0 | 180 = allow180 && k % 2 === 0 ? 180 : 0;
    const options: (0 | 90 | 180)[] = grainLock ? [up] : [up, 90];
    void copy;
    let best: { x: number; y: number; rot: 0 | 90 | 180; w: number; h: number } | null = null;
    for (const rot of options) {
      const b = bbox(rotate(it.poly, rot));
      const w = b.w + gap, h = b.h + gap;
      const s = findSpot(sky, width, w);
      if (s && (!best || s.y + h < best.y + best.h - 1e-6)) best = { x: s.x, y: s.y, rot, w, h };
    }
    if (!best) { tooWide.push(it.name); continue; }
    sky = place(sky, best.x, best.y, best.w, best.h);
    const mv = (q: Pt) => ({ x: q.x + best!.x + gap / 2, y: q.y + best!.y + gap / 2 });
    const poly = rotate(it.poly, best.rot).map(mv);
    const parts = (it.parts ?? [it.poly]).map((pp) => rotate(pp, best!.rot, it.poly).map(mv));
    placements.push({ name: it.name, copy, x: best.x, y: best.y, w: best.w, h: best.h, rot: best.rot, poly, parts });
  }
  const length = placements.reduce((m, p) => Math.max(m, p.y + p.h), 0);
  const pieceArea = placements.reduce((s, p) => s + p.parts.reduce((a, pp) => a + area(pp), 0), 0);
  return { width, length, efficiency: length ? pieceArea / (width * length) : 0, placements, pieceArea, tooWide };
}

/** left/right extent of a polygon on the horizontal line y (null when the line misses it) */
function rowExtent(poly: Pt[], y: number): [number, number] | null {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a.y <= y && b.y >= y) || (b.y <= y && a.y >= y)) {
      const x = a.y === b.y ? Math.min(a.x, b.x) : a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
      const x2 = a.y === b.y ? Math.max(a.x, b.x) : x;
      lo = Math.min(lo, x); hi = Math.max(hi, x2);
    }
  }
  return lo <= hi ? [lo, hi] : null;
}

/**
 * Interlock a piece with a copy of itself turned 180° (head-to-tail, still on grain): slides the turned copy
 * as close as it goes without touching. Tapered pieces (kalis, gores, sleeves) save a lot of fabric this way.
 * Returns both outlines, normalised to the pair's top-left, and the pair's width.
 */
export function interlockPair(poly: Pt[], gap = 0.5): { parts: [Pt[], Pt[]]; w: number; h: number; saving: number } {
  const b = bbox(poly);
  const A = poly.map((q) => ({ x: q.x - b.x0, y: q.y - b.y0 }));
  const B = poly.map((q) => ({ x: b.x1 - q.x, y: b.y1 - q.y }));
  let dx = 0;
  const n = 48;
  for (let k = 0; k <= n; k++) {
    const y = (b.h * k) / n;
    const ea = rowExtent(A, y), eb = rowExtent(B, y);
    if (ea && eb) dx = Math.max(dx, ea[1] - eb[0] + gap);
  }
  dx = Math.min(dx, b.w + gap);
  const Bs = B.map((q) => ({ x: q.x + dx, y: q.y }));
  const w = Math.max(b.w, dx + b.w);
  return { parts: [A, Bs], w, h: b.h, saving: 1 - w / (2 * b.w + gap) };
}
