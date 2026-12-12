/**
 * Marker making (cutting-plan nesting, as in Optitex / TUKAcad / Gerber marker tools).
 * Places every piece to cut, for every chosen size, on a roll of fabric of a given width, keeping the
 * grain line along the selvedge, and reports length used, utilisation and fabric cost.
 * Algorithm: first-fit decreasing-height shelf packing on seam-allowance bounding boxes.
 */
import { buildPieces, Design, gradeDesign, offsetPolygon, Piece, Pt, Size, SIZES, baseSize } from '../model';
import { area, bbox, round1 } from './geometry';
import { interlockPair, nest, NestInput } from '../nest';
import { cutLine } from '../cad';

export interface MarkerOptions {
  fabricWidth: number; // cm, usable width between selvedges
  seam: number; // cm seam allowance
  gap: number; // cm between pieces (blade clearance)
  sizes: Size[]; // sizes in this marker (one garment each)
  parts: Piece['key'][]; // which pieces belong on this fabric
  pricePerMetre: number; // ₹
  allowFlip: boolean; // rotate 180° (keeps grain) when the fabric has no nap or one-way print
  /** also cut the Pattern CAD pieces drafted for this design (once per size) */
  cad?: boolean;
}

export interface MarkerItem { id: string; size: Size; key: Piece['key'] | 'cad'; label: string; x: number; y: number; w: number; h: number; outline: Pt[]; flipped: boolean }

export interface MarkerResult {
  items: MarkerItem[];
  length: number; // cm of fabric used
  utilisation: number; // % of used fabric area covered by pieces (with seam allowance)
  metres: number;
  metresPerGarment: number;
  cost: number;
  costPerGarment: number;
  tooWide: string[]; // pieces wider than the fabric
}

export const DEFAULT_MARKER: MarkerOptions = { fabricWidth: 112, seam: 1.5, gap: 0.5, sizes: ['M'], parts: ['front', 'back', 'sleeve', 'skirt'], pricePerMetre: 450, allowFlip: true };

/** real-size outline (the dupatta is drawn at ¼ scale in the editor) */
function realOutline(p: Piece): Pt[] {
  return p.key === 'dupatta' ? p.outline.map((q) => ({ x: q.x * 4, y: q.y * 4 })) : p.outline;
}

function mirrorX(pts: Pt[]): Pt[] {
  const b = bbox(pts);
  return pts.map((q) => ({ x: b.maxX - (q.x - b.minX), y: q.y }));
}

export function buildMarker(d: Design, opts: MarkerOptions): MarkerResult {
  const base = SIZES.indexOf(baseSize(d));
  type Todo = { id: string; size: Size; key: Piece['key']; label: string; outline: Pt[]; w: number; h: number; a: number };
  const todo: Todo[] = [];
  for (const size of opts.sizes) {
    const pieces = buildPieces(gradeDesign(d, SIZES.indexOf(size) - base)).filter((p) => opts.parts.includes(p.key));
    for (const p of pieces) {
      const raw = offsetPolygon(realOutline(p), opts.seam);
      for (let c = 0; c < p.cut; c++) {
        // cut-2 pieces are a mirrored pair (left and right)
        const pts = c % 2 === 1 ? mirrorX(raw) : raw;
        const b = bbox(pts);
        const norm = pts.map((q) => ({ x: q.x - b.minX, y: q.y - b.minY }));
        todo.push({ id: `${size}-${p.key}-${c}`, size, key: p.key, label: p.label, outline: norm, w: b.w, h: b.h, a: area(norm) });
      }
    }
  }
  type Todo2 = { id: string; size: Size; key: Piece['key'] | 'cad'; label: string; outline: Pt[]; a: number };
  const all: Todo2[] = [...todo];
  if (opts.cad) {
    for (const size of opts.sizes) {
      for (const cp of d.cad?.pieces ?? []) {
        const raw = cutLine(cp, opts.seam);
        const n = cp.cut * (cp.mirror ? 2 : 1);
        for (let c = 0; c < n; c++) {
          const pts = cp.mirror && c % 2 === 1 ? mirrorX(raw) : raw;
          all.push({ id: `${size}-cad-${cp.id}-${c}`, size, key: 'cad', label: cp.name, outline: pts, a: area(pts) });
        }
      }
    }
  }
  // skyline bottom-left packing. When the fabric allows 180° turns, two copies of the same piece are
  // interlocked head-to-tail first (tapered kalis and sleeves nest into each other), then packed as one block.
  const W = opts.fabricWidth;
  const byId = new Map(all.map((t) => [t.id, t]));
  const groups = new Map<string, Todo2[]>();
  for (const t of all) { const g = `${t.size}|${t.key}|${t.label}|${t.outline.length}`; groups.set(g, [...(groups.get(g) ?? []), t]); }
  const inputs: (NestInput & { ids: string[]; flips: boolean[] })[] = [];
  for (const list of groups.values()) {
    let i = 0;
    if (opts.allowFlip) {
      const pair = interlockPair(list[0].outline, opts.gap);
      if (pair.saving > 0.04 && pair.w + opts.gap <= W) {
        for (; i + 1 < list.length; i += 2) {
          const ext = [{ x: 0, y: 0 }, { x: pair.w, y: 0 }, { x: pair.w, y: pair.h }, { x: 0, y: pair.h }];
          inputs.push({ name: list[i].id, poly: ext, parts: pair.parts, cut: 1, ids: [list[i].id, list[i + 1].id], flips: [false, true] });
        }
      }
    }
    for (; i < list.length; i++) inputs.push({ name: list[i].id, poly: list[i].outline, cut: 1, ids: [list[i].id], flips: [false] });
  }
  const meta = new Map(inputs.map((x) => [x.name, x]));
  const m = nest(inputs, W, { gap: opts.gap, grainLock: true, allow180: false });
  const items: MarkerItem[] = [];
  let used = 0;
  for (const p of m.placements) {
    const mt = meta.get(p.name)!;
    p.parts.forEach((pts, j) => {
      const t = byId.get(mt.ids[j])!;
      const b = bbox(pts);
      items.push({ id: t.id, size: t.size, key: t.key, label: t.label, x: b.minX, y: b.minY, w: b.w, h: b.h, outline: pts.map((q) => ({ x: q.x - b.minX, y: q.y - b.minY })), flipped: mt.flips[j] });
      used += t.a;
    });
  }
  const tooWide = m.tooWide.map((id) => { const t = byId.get(id)!; return `${t.label} (${t.size})`; });
  const length = m.length;
  const metres = Math.ceil((length / 100) * 20) / 20; // round up to 5 cm
  const garments = Math.max(1, opts.sizes.length);
  return {
    items,
    length: round1(length),
    utilisation: length ? round1((used / (length * W)) * 100) : 0,
    metres,
    metresPerGarment: Math.round((metres / garments) * 100) / 100,
    cost: Math.round(metres * opts.pricePerMetre),
    costPerGarment: Math.round((metres * opts.pricePerMetre) / garments),
    tooWide,
  };
}

/** marker as an SVG drawing in cm (for printing or the cutting room) */
export function markerSVG(r: MarkerResult, width: number, title: string): string {
  const pal = ['#9E1B32', '#0F5E6B', '#B08A3E', '#0B5D3F', '#6A1B4D', '#3E4A6B'];
  const sizes = [...new Set(r.items.map((i) => i.size))];
  const shapes = r.items.map((i) => {
    const c = pal[sizes.indexOf(i.size) % pal.length];
    const pts = i.outline.map((q) => `${(q.x + i.x).toFixed(2)},${(q.y + i.y).toFixed(2)}`).join(' ');
    return `<polygon points="${pts}" fill="${c}22" stroke="${c}" stroke-width="0.15"/><text x="${(i.x + i.w / 2).toFixed(1)}" y="${(i.y + i.h / 2).toFixed(1)}" font-size="2.4" text-anchor="middle" fill="${c}">${i.size} ${i.key === 'cad' ? i.label.replace(/[<>&"]/g, '') : i.key}</text>`;
  }).join('');
  const esc = title.replace(/[<>&"]/g, '');
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="${width}cm" height="${r.length}cm" viewBox="0 0 ${width} ${r.length}"><title>${esc} marker</title><rect width="${width}" height="${r.length}" fill="none" stroke="#999" stroke-width="0.2"/>${shapes}</svg>`;
}
