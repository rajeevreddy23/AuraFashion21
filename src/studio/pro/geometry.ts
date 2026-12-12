import type { Pt } from '../model';

/** length of an open polyline */
export function polyLen(pts: Pt[]): number {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return s;
}

/** the vertices from index a to index b (inclusive), walking forward round a closed outline */
export function span(outline: Pt[], a: number, b: number): Pt[] {
  const n = outline.length;
  const out: Pt[] = [];
  for (let i = a; ; i = (i + 1) % n) {
    out.push(outline[i]);
    if (i === b) break;
    if (out.length > n) break;
  }
  return out;
}

/** length along a closed outline from vertex a to vertex b */
export const spanLen = (outline: Pt[], a: number, b: number) => polyLen(span(outline, a, b));

/** absolute area of a closed polygon (shoelace), cm² */
export function area(pts: Pt[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

export function bbox(pts: Pt[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

export const round1 = (v: number) => Math.round(v * 10) / 10;
