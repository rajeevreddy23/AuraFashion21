/**
 * Pattern CAD — free-form pattern pieces drafted by the user (beyond the parametric pieces in model.ts).
 * A piece is a closed outline of points in cm; any edge can be a quadratic curve (control point).
 * Seams join two edges ("sew"), and the length check shows when two sewn edges do not match.
 * Pure functions (no React) — unit-tested in tests/studioPhase2.test.ts.
 */
import type { FabricSlot, Pt } from './model';
import { offsetPolygon } from './model';

export interface CadPoint { x: number; y: number; /** control point of the curve from this point to the next */ c?: { x: number; y: number }; notch?: boolean }
export interface CadLine { a: Pt; b: Pt; kind: 'internal' | 'topstitch' | 'fold' | 'grain' }
export interface CadPiece {
  id: string;
  name: string;
  pts: CadPoint[];
  cut: number; // how many to cut
  mirror?: boolean; // cut as a mirrored pair
  fabric: FabricSlot;
  at: Pt; // position on the drafting board, cm
  grain?: number; // grainline angle in degrees (0 = vertical)
  lines?: CadLine[];
}
export interface CadEdge { piece: string; edge: number }
export interface CadSeam { id: string; a: CadEdge; b: CadEdge; kind?: 'plain' | 'gather' | 'ease' }
export interface CadDoc { pieces: CadPiece[]; seams: CadSeam[] }

export const emptyCad = (): CadDoc => ({ pieces: [], seams: [] });

let seq = 0;
export const cadId = (p = 'pc') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

/* ---------------------------------------------------------------- geometry */
const quadAt = (a: Pt, c: Pt, b: Pt, t: number): Pt => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
});

/** points along one edge (start included, end excluded) */
export function edgePoints(p: CadPiece, i: number, n = 12): Pt[] {
  const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length];
  if (!a.c) return [{ x: a.x, y: a.y }];
  const out: Pt[] = [];
  for (let k = 0; k < n; k++) out.push(quadAt(a, a.c, b, k / n));
  return out;
}

/** the outline as a dense polygon (curves sampled) */
export function outline(p: CadPiece, n = 12): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.pts.length; i++) out.push(...edgePoints(p, i, n));
  return out;
}

export function edgeLength(p: CadPiece, i: number): number {
  const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length];
  if (!a.c) return Math.hypot(b.x - a.x, b.y - a.y);
  let len = 0, prev: Pt = a;
  for (let k = 1; k <= 32; k++) { const q = quadAt(a, a.c, b, k / 32); len += Math.hypot(q.x - prev.x, q.y - prev.y); prev = q; }
  return len;
}

export function area(pts: Pt[]) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a.x * b.y - b.x * a.y; }
  return Math.abs(s) / 2;
}
export const pieceArea = (p: CadPiece) => area(outline(p));
export const perimeter = (p: CadPiece) => p.pts.reduce((s, _q, i) => s + edgeLength(p, i), 0);

export function bbox(pts: Pt[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of pts) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

export function pointInPolygon(q: Pt, poly: Pt[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > q.y) !== (b.y > q.y) && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** distance from q to segment ab, and where along it (0..1) */
export function segDist(q: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / L));
  return { d: Math.hypot(q.x - (a.x + t * dx), q.y - (a.y + t * dy)), t };
}

/** which edge of the piece is nearest to a local point (curves sampled) */
export function nearestEdge(p: CadPiece, q: Pt): { edge: number; d: number; t: number } {
  let best = { edge: 0, d: Infinity, t: 0 };
  for (let i = 0; i < p.pts.length; i++) {
    const pts = [...edgePoints(p, i, 16), p.pts[(i + 1) % p.pts.length]];
    for (let k = 0; k < pts.length - 1; k++) {
      const s = segDist(q, pts[k], pts[k + 1]);
      if (s.d < best.d) best = { edge: i, d: s.d, t: (k + s.t) / (pts.length - 1) };
    }
  }
  return best;
}

/* ---------------------------------------------------------------- editing */
export function insertPoint(p: CadPiece, edge: number, t: number): CadPiece {
  const a = p.pts[edge], b = p.pts[(edge + 1) % p.pts.length];
  const q = a.c ? quadAt(a, a.c, b, t) : { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  const pts = p.pts.map((x) => ({ ...x }));
  // splitting a curve: keep both halves curved (de Casteljau)
  let newPt: CadPoint = { x: q.x, y: q.y };
  if (a.c) {
    const c1 = { x: a.x + (a.c.x - a.x) * t, y: a.y + (a.c.y - a.y) * t };
    const c2 = { x: a.c.x + (b.x - a.c.x) * t, y: a.c.y + (b.y - a.c.y) * t };
    pts[edge] = { ...pts[edge], c: c1 };
    newPt = { x: q.x, y: q.y, c: c2 };
  }
  pts.splice(edge + 1, 0, newPt);
  return { ...p, pts };
}

export function removePoint(p: CadPiece, i: number): CadPiece | null {
  if (p.pts.length <= 3) return null;
  const pts = p.pts.filter((_x, k) => k !== i);
  return { ...p, pts };
}

/** make an edge a curve (control at the bulged midpoint) or straight again */
export function toggleCurve(p: CadPiece, edge: number, bulge = 0.18): CadPiece {
  const pts = p.pts.map((x) => ({ ...x }));
  const a = pts[edge], b = pts[(edge + 1) % pts.length];
  if (a.c) { delete a.c; return { ...p, pts }; }
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  // bulge outward: away from the centroid
  const cen = bbox(p.pts);
  const cx = (cen.x0 + cen.x1) / 2, cy = (cen.y0 + cen.y1) / 2;
  let nx = -(b.y - a.y) / (L || 1), ny = (b.x - a.x) / (L || 1);
  if ((mx + nx - cx) ** 2 + (my + ny - cy) ** 2 < (mx - cx) ** 2 + (my - cy) ** 2) { nx = -nx; ny = -ny; }
  a.c = { x: mx + nx * L * bulge, y: my + ny * L * bulge };
  return { ...p, pts };
}

/** mirror a piece about its vertical centre line (left ↔ right half) */
export function mirrorPiece(p: CadPiece): CadPiece {
  const b = bbox(p.pts);
  const fx = (x: number) => b.x0 + b.x1 - x;
  const n = p.pts.length;
  // reversing the order keeps the outline's winding; curve controls move to the new edge owner
  const pts: CadPoint[] = [];
  for (let k = 0; k < n; k++) {
    const src = p.pts[(n - k) % n];
    const prev = p.pts[(n - k - 1 + n) % n];
    pts.push({ x: fx(src.x), y: src.y, notch: src.notch, c: prev.c ? { x: fx(prev.c.x), y: prev.c.y } : undefined });
  }
  return { ...p, id: cadId(), name: `${p.name} (mirror)`, pts, lines: p.lines?.map((l) => ({ ...l, a: { x: fx(l.a.x), y: l.a.y }, b: { x: fx(l.b.x), y: l.b.y } })) };
}

/** scale a piece about its top-left so an edge becomes a target length (e.g. match a sewn edge) */
export function scalePiece(p: CadPiece, sx: number, sy = sx): CadPiece {
  const s = (q: { x: number; y: number }) => ({ x: q.x * sx, y: q.y * sy });
  return { ...p, pts: p.pts.map((q) => ({ ...q, ...s(q), c: q.c ? s(q.c) : undefined })), lines: p.lines?.map((l) => ({ ...l, a: s(l.a), b: s(l.b) })) };
}

/* ---------------------------------------------------------------- seams */
export interface SeamCheck { seam: CadSeam; la: number; lb: number; diff: number; ok: boolean; note: string }

/** sewn edges should match (plain), or one may be longer by design (gather ≤ 3×, ease ≤ 4%) */
export function checkSeam(doc: CadDoc, s: CadSeam): SeamCheck | null {
  const pa = doc.pieces.find((p) => p.id === s.a.piece), pb = doc.pieces.find((p) => p.id === s.b.piece);
  if (!pa || !pb || s.a.edge >= pa.pts.length || s.b.edge >= pb.pts.length) return null;
  const la = edgeLength(pa, s.a.edge), lb = edgeLength(pb, s.b.edge);
  const diff = Math.round((la - lb) * 10) / 10;
  const long = Math.max(la, lb), short = Math.min(la, lb) || 1;
  const kind = s.kind ?? 'plain';
  let ok: boolean, note: string;
  if (kind === 'gather') { ok = long / short <= 3 && long / short >= 1.2; note = ok ? `Gather ratio ${(long / short).toFixed(2)}×` : 'Gather needs 1.2–3× fullness'; }
  else if (kind === 'ease') { ok = (long - short) / short <= 0.04; note = ok ? `Ease ${(long - short).toFixed(1)} cm` : 'Too much ease (max 4%)'; }
  else { ok = Math.abs(diff) <= 0.3; note = ok ? 'Lengths match' : `Off by ${Math.abs(diff).toFixed(1)} cm`; }
  return { seam: s, la: Math.round(la * 10) / 10, lb: Math.round(lb * 10) / 10, diff, ok, note };
}

export function addSeam(doc: CadDoc, a: CadEdge, b: CadEdge, kind: CadSeam['kind'] = 'plain'): CadDoc {
  if (a.piece === b.piece && a.edge === b.edge) return doc;
  const same = (x: CadEdge, y: CadEdge) => x.piece === y.piece && x.edge === y.edge;
  const seams = doc.seams.filter((s) => !(same(s.a, a) || same(s.b, a) || same(s.a, b) || same(s.b, b)));
  return { ...doc, seams: [...seams, { id: cadId('sm'), a, b, kind }] };
}

/** edges no seam uses — the hems, necklines and openings a tailor must finish */
export function openEdges(doc: CadDoc, pieceId: string): number[] {
  const p = doc.pieces.find((x) => x.id === pieceId);
  if (!p) return [];
  const used = new Set(doc.seams.flatMap((s) => [s.a, s.b]).filter((e) => e.piece === pieceId).map((e) => e.edge));
  return p.pts.map((_q, i) => i).filter((i) => !used.has(i));
}

/** after a point is inserted/removed, seams on that piece must be re-indexed (or dropped when their edge disappears) */
export function reindexSeams(doc: CadDoc, pieceId: string, change: { insertedAfter?: number; removed?: number }): CadSeam[] {
  const fix = (e: CadEdge): CadEdge | null => {
    if (e.piece !== pieceId) return e;
    if (change.insertedAfter !== undefined) return e.edge > change.insertedAfter ? { ...e, edge: e.edge + 1 } : e;
    if (change.removed !== undefined) {
      const n = doc.pieces.find((p) => p.id === pieceId)?.pts.length ?? 0;
      const prev = (change.removed - 1 + n) % n;
      if (e.edge === change.removed || e.edge === prev) return null; // both edges at the removed point merge
      return e.edge > change.removed ? { ...e, edge: e.edge - 1 } : e;
    }
    return e;
  };
  return doc.seams.flatMap((s) => { const a = fix(s.a), b = fix(s.b); return a && b ? [{ ...s, a, b }] : []; });
}

/* ---------------------------------------------------------------- templates */
const rect = (w: number, h: number): CadPoint[] => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];

export const CAD_TEMPLATES: { id: string; label: string; make: () => Omit<CadPiece, 'id' | 'at'> }[] = [
  { id: 'rect', label: 'Rectangle 40×60', make: () => ({ name: 'Panel', pts: rect(40, 60), cut: 1, fabric: 'skirt' }) },
  { id: 'kali', label: 'Kali panel', make: () => ({ name: 'Kali', pts: [{ x: 18, y: 0 }, { x: 30, y: 0 }, { x: 48, y: 100, c: { x: 24, y: 104 } }, { x: 0, y: 100 }], cut: 8, fabric: 'skirt' }) },
  { id: 'circle-q', label: 'Quarter circle skirt', make: () => {
    // waist radius r = waist/2π (72 cm waist), length 90 cm; one quarter, cut 4
    const r = 72 / (2 * Math.PI), R = r + 90, k = 0.5523;
    return { name: 'Circle skirt ¼', pts: [{ x: r, y: 0 }, { x: R, y: 0, c: { x: R, y: R * k * 1.8 } }, { x: 0, y: R }, { x: 0, y: r, c: { x: r * k * 1.8, y: r } }], cut: 4, fabric: 'skirt' };
  } },
  { id: 'yoke', label: 'Waist yoke', make: () => ({ name: 'Yoke', pts: [{ x: 0, y: 0, c: { x: 20, y: -3 } }, { x: 40, y: 0 }, { x: 42, y: 12, c: { x: 21, y: 9 } }, { x: -2, y: 12 }], cut: 2, fabric: 'skirt' }) },
  { id: 'cuff', label: 'Sleeve cuff', make: () => ({ name: 'Cuff', pts: rect(26, 8), cut: 2, fabric: 'blouse', lines: [{ a: { x: 0, y: 4 }, b: { x: 26, y: 4 }, kind: 'fold' }] }) },
  { id: 'collar', label: 'Mandarin collar', make: () => ({ name: 'Collar band', pts: [{ x: 0, y: 4, c: { x: 20, y: 0 } }, { x: 40, y: 4 }, { x: 40, y: 7 }, { x: 0, y: 7, c: { x: 20, y: 4 } }], cut: 2, fabric: 'blouse' }) },
  { id: 'pocket', label: 'Patch pocket', make: () => ({ name: 'Pocket', pts: [{ x: 0, y: 0 }, { x: 16, y: 0 }, { x: 16, y: 15 }, { x: 8, y: 18 }, { x: 0, y: 15 }], cut: 2, fabric: 'blouse', lines: [{ a: { x: 0, y: 3 }, b: { x: 16, y: 3 }, kind: 'fold' }, { a: { x: 1, y: 4 }, b: { x: 15, y: 4 }, kind: 'topstitch' }] }) },
  { id: 'ruffle', label: 'Ruffle strip', make: () => ({ name: 'Ruffle', pts: rect(150, 12), cut: 2, fabric: 'dupatta' }) },
  { id: 'peplum', label: 'Peplum (half circle)', make: () => ({ name: 'Peplum', pts: [{ x: 0, y: 0, c: { x: 25, y: 14 } }, { x: 50, y: 0 }, { x: 62, y: 18, c: { x: 25, y: 44 } }, { x: -12, y: 18 }], cut: 2, fabric: 'blouse' }) },
  { id: 'facing', label: 'Neck facing', make: () => ({ name: 'Neck facing', pts: [{ x: 0, y: 0 }, { x: 7, y: 0, c: { x: 8, y: 14 } }, { x: 18, y: 18 }, { x: 18, y: 23 }, { x: 0, y: 23 }], cut: 1, fabric: 'lining' }) },
];

export function newPiece(templateId: string, at: Pt): CadPiece {
  const t = CAD_TEMPLATES.find((x) => x.id === templateId) ?? CAD_TEMPLATES[0];
  return { ...t.make(), id: cadId(), at };
}

/* ---------------------------------------------------------------- export bridge */
/** seam allowance cut line for a piece (sampled curves) */
export const cutLine = (p: CadPiece, seam: number) => (seam > 0 ? offsetPolygon(outline(p), seam) : outline(p));

/** CAD pieces laid out on a sheet for the SVG / DXF / PDF exporters (true scale, cm) */
export function cadSheet(doc: CadDoc, seam = 1.5, sheetWidth = 150): import('./export/pattern').PatternSheet {
  const GAP = 4;
  let x = GAP, y = GAP, row = 0, maxW = 0;
  const pieces: import('./export/pattern').ExportPiece[] = [];
  for (const p of doc.pieces) {
    const sew = outline(p);
    const cut = cutLine(p, seam);
    const b = bbox(cut);
    if (x + b.w > sheetWidth && x > GAP) { x = GAP; y += row + GAP; row = 0; }
    const dx = x - b.x0, dy = y - b.y0;
    const mv = (q: Pt) => ({ x: q.x + dx, y: q.y + dy });
    const sb = bbox(sew);
    const cx = (sb.x0 + sb.x1) / 2 + dx;
    pieces.push({
      name: p.name, cut: p.cut * (p.mirror ? 2 : 1), sew: sew.map(mv), cutLine: cut.map(mv),
      grain: [{ x: cx, y: sb.y0 + dy + sb.h * 0.2 }, { x: cx, y: sb.y0 + dy + sb.h * 0.8 }],
      at: { x, y }, w: b.w, h: b.h,
      marks: (p.lines ?? []).filter((l) => l.kind === 'fold').map((l) => ({ a: mv(l.a), b: mv(l.b), kind: 'pleat' as const })),
    });
    x += b.w + GAP;
    row = Math.max(row, b.h);
    maxW = Math.max(maxW, x);
  }
  return { pieces, width: Math.max(maxW, sheetWidth), height: y + row + GAP, seam };
}
