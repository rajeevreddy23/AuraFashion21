/**
 * 3D tape measure: girths and lengths read off the simulated garment and the avatar, the way a tailor's
 * tape goes round the outside. A girth is the convex hull of the mesh slice at a height (a tape bridges
 * folds and gathers), so the number is the real outside measurement of the draped garment.
 * Pure functions over vertex arrays (metres in, centimetres out) — unit-tested.
 */
export interface Slice { girth: number; width: number; depth: number; points: number }

type P2 = [number, number];

function hull(pts: P2[]): P2[] {
  if (pts.length < 3) return pts;
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: P2[] = [];
  for (const p of s) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  const upper: P2[] = [];
  for (let i = s.length - 1; i >= 0; i--) { const p = s[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** the girth (cm) of everything in `positions` within ±band metres of height y */
export function sliceGirth(meshes: { positions: Float32Array }[], y: number, band = 0.012): Slice | null {
  const pts: P2[] = [];
  for (const m of meshes) {
    const p = m.positions;
    for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - y) <= band) pts.push([p[i], p[i + 2]]);
  }
  if (pts.length < 3) return null;
  const h = hull(pts);
  let per = 0;
  for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const xs = h.map((q) => q[0]), zs = h.map((q) => q[1]);
  return { girth: Math.round(per * 1000) / 10, width: Math.round((Math.max(...xs) - Math.min(...xs)) * 1000) / 10, depth: Math.round((Math.max(...zs) - Math.min(...zs)) * 1000) / 10, points: pts.length };
}

/** vertical extent (cm) of the meshes: top, bottom and length */
export function verticalExtent(meshes: { positions: Float32Array }[]): { top: number; bottom: number; length: number } | null {
  let lo = Infinity, hi = -Infinity;
  for (const m of meshes) for (let i = 1; i < m.positions.length; i += 3) { lo = Math.min(lo, m.positions[i]); hi = Math.max(hi, m.positions[i]); }
  if (!isFinite(lo)) return null;
  return { top: Math.round(hi * 1000) / 10, bottom: Math.round(lo * 1000) / 10, length: Math.round((hi - lo) * 1000) / 10 };
}
