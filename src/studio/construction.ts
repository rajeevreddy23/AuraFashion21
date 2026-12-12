/**
 * Construction details shown on the 3D garment and costed in the tech pack: topstitching, piping, zips and
 * hooks. Geometry helpers here are pure (no three.js) so they can be tested; Garment3D turns them into meshes.
 * Lengths in cm unless a name says otherwise; 3D positions in metres.
 */
import type { Design } from './model';

export type ZipKind = 'none' | 'invisible' | 'metal' | 'hooks';
export type Opening = 'back' | 'front' | 'side';

export interface Construction {
  topstitch: { on: boolean; rows: 1 | 2; color: string; offsetCm: number; stitchMm: number; neck: boolean; hem: boolean; sleeve: boolean };
  piping: { on: boolean; color: string; sizeMm: number; neck: boolean; hem: boolean; sleeve: boolean };
  zip: { kind: ZipKind; where: Opening; color: string };
}

export const DEFAULT_CONSTRUCTION: Construction = {
  topstitch: { on: false, rows: 1, color: '#E9D8A6', offsetCm: 0.6, stitchMm: 3, neck: true, hem: true, sleeve: true },
  piping: { on: false, color: '#C9A227', sizeMm: 4, neck: true, hem: false, sleeve: true },
  zip: { kind: 'hooks', where: 'back', color: '#B08D57' },
};

export const constructionOf = (d: Pick<Design, 'construction'>): Construction => ({
  topstitch: { ...DEFAULT_CONSTRUCTION.topstitch, ...(d.construction?.topstitch ?? {}) },
  piping: { ...DEFAULT_CONSTRUCTION.piping, ...(d.construction?.piping ?? {}) },
  zip: { ...DEFAULT_CONSTRUCTION.zip, ...(d.construction?.zip ?? {}) },
});

export const OPENING_ANGLE: Record<Opening, number> = { front: 0, side: Math.PI / 2, back: Math.PI };

/** radius of a lathe profile [[r, y], …] (y increasing or not) at height y, by linear interpolation */
export function radiusAt(profile: [number, number][], y: number): number {
  const pts = [...profile].sort((a, b) => a[1] - b[1]);
  if (y <= pts[0][1]) return pts[0][0];
  if (y >= pts[pts.length - 1][1]) return pts[pts.length - 1][0];
  for (let i = 1; i < pts.length; i++) {
    const [r0, y0] = pts[i - 1], [r1, y1] = pts[i];
    if (y <= y1) return r0 + ((y - y0) / Math.max(1e-9, y1 - y0)) * (r1 - r0);
  }
  return pts[pts.length - 1][0];
}

/** a lathe vertex at angle phi (three.js LatheGeometry: x = r·sin φ, z = r·cos φ; φ = 0 faces the front) */
export const onLathe = (r: number, y: number, phi: number): [number, number, number] => [r * Math.sin(phi), y, r * Math.cos(phi)];

export interface Dash { p: [number, number, number]; rotY: number }

/** stitch dashes round a ring of radius r at height y: one dash per 2 × stitch length (dash + gap) */
export function ringDashes(r: number, y: number, stitchMm: number, out = 0.0015): Dash[] {
  const circ = 2 * Math.PI * r;
  const n = Math.max(12, Math.min(600, Math.round(circ / ((stitchMm / 1000) * 2))));
  const res: Dash[] = [];
  for (let i = 0; i < n; i++) {
    const phi = (i / n) * 2 * Math.PI;
    res.push({ p: onLathe(r + out, y, phi), rotY: phi + Math.PI / 2 });
  }
  return res;
}

/** a path straight down the garment at angle phi, from y0 to y1, sitting `out` metres off the surface */
export function openingPath(profile: [number, number][], phi: number, y0: number, y1: number, out = 0.002, steps = 24): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const y = y0 + ((y1 - y0) * i) / steps;
    pts.push(onLathe(radiusAt(profile, y) + out, y, phi));
  }
  return pts;
}

/** points every `stepM` metres along a polyline (for zip teeth and hooks) */
export function along(path: [number, number, number][], stepM: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  let carry = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    let t = carry;
    while (t <= seg) {
      const f = seg ? t / seg : 0;
      out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
      t += stepM;
    }
    carry = t - seg;
  }
  return out;
}

export const pathLength = (path: [number, number, number][]) => path.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - path[i][0], b[1] - path[i][1], b[2] - path[i][2]), 0);

/* ---------------------------------------------------------------- costing */
export interface NotionLine { item: string; spec: string; qty: number; unit: string; rate: number; placement: string }

/** extra notions for the tech pack, from the construction settings and the garment's real edge lengths (cm) */
export function constructionNotions(c: Construction, edges: { neck: number; hem: number; sleeveHem: number; opening: number }): NotionLine[] {
  const lines: NotionLine[] = [];
  const pick = (o: { neck: boolean; hem: boolean; sleeve: boolean }) => (o.neck ? edges.neck : 0) + (o.hem ? edges.hem : 0) + (o.sleeve ? edges.sleeveHem * 2 : 0);
  if (c.piping.on) {
    const cm = pick(c.piping);
    if (cm > 0) lines.push({ item: `Piping cord ${c.piping.sizeMm} mm, bias-covered`, spec: c.piping.color, qty: Math.ceil((cm * 1.1) / 10) / 10, unit: 'm', rate: 18, placement: ['neck', 'hem', 'sleeve'].filter((k) => c.piping[k as 'neck']).join(', ') });
  }
  if (c.topstitch.on) {
    const cm = pick(c.topstitch) * c.topstitch.rows;
    if (cm > 0) lines.push({ item: 'Topstitch thread (heavy, Tex 70)', spec: `${c.topstitch.color} · ${c.topstitch.stitchMm} mm stitch · ${c.topstitch.rows} row${c.topstitch.rows > 1 ? 's' : ''}`, qty: Math.ceil((cm / 100) * 3.5), unit: 'm', rate: 0.12, placement: `${c.topstitch.offsetCm} cm from edge` });
  }
  const zipCm = Math.max(10, Math.ceil(edges.opening / 2) * 2);
  if (c.zip.kind === 'invisible') lines.push({ item: 'Invisible zip (blouse)', spec: `${zipCm} cm · ${c.zip.color}`, qty: 1, unit: 'pc', rate: 22, placement: `Centre ${c.zip.where}` });
  if (c.zip.kind === 'metal') lines.push({ item: 'Metal-teeth zip (blouse)', spec: `${zipCm} cm · antique brass`, qty: 1, unit: 'pc', rate: 45, placement: `Centre ${c.zip.where}` });
  return lines;
}
