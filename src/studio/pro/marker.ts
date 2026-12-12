/**
 * Marker making (cutting-plan nesting, as in Optitex / TUKAcad / Gerber marker tools).
 * Places every piece to cut, for every chosen size, on a roll of fabric of a given width, keeping the
 * grain line along the selvedge, and reports length used, utilisation and fabric cost.
 * Algorithm: first-fit decreasing-height shelf packing on seam-allowance bounding boxes.
 */
import { buildPieces, Design, gradeDesign, offsetPolygon, Piece, Pt, Size, SIZES, baseSize } from '../model';
import { area, bbox, round1 } from './geometry';

export interface MarkerOptions {
  fabricWidth: number; // cm, usable width between selvedges
  seam: number; // cm seam allowance
  gap: number; // cm between pieces (blade clearance)
  sizes: Size[]; // sizes in this marker (one garment each)
  parts: Piece['key'][]; // which pieces belong on this fabric
  pricePerMetre: number; // ₹
  allowFlip: boolean; // rotate 180° (keeps grain) when the fabric has no nap or one-way print
}

export interface MarkerItem { id: string; size: Size; key: Piece['key']; label: string; x: number; y: number; w: number; h: number; outline: Pt[]; flipped: boolean }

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
  todo.sort((a, b) => b.h - a.h || b.w - a.w);

  const W = opts.fabricWidth;
  const shelves: { y: number; h: number; x: number }[] = [];
  const items: MarkerItem[] = [];
  const tooWide: string[] = [];
  let used = 0;
  for (const t of todo) {
    if (t.w > W) { tooWide.push(`${t.label} (${t.size})`); continue; }
    let shelf = shelves.find((s) => s.x + t.w <= W + 1e-6 && t.h <= s.h + 1e-6);
    if (!shelf) {
      const y = shelves.length ? shelves[shelves.length - 1].y + shelves[shelves.length - 1].h + opts.gap : 0;
      shelf = { y, h: t.h, x: 0 };
      shelves.push(shelf);
    }
    // alternate 180° turns on a shelf so tapered pieces sit head-to-tail (only when the fabric allows it)
    const flipped = opts.allowFlip && items.filter((i) => i.y === shelf!.y).length % 2 === 1;
    const outline = flipped ? t.outline.map((q) => ({ x: t.w - q.x, y: t.h - q.y })) : t.outline;
    items.push({ id: t.id, size: t.size, key: t.key, label: t.label, x: shelf.x, y: shelf.y, w: t.w, h: t.h, outline, flipped });
    shelf.x += t.w + opts.gap;
    used += t.a;
  }
  const length = shelves.length ? shelves[shelves.length - 1].y + shelves[shelves.length - 1].h : 0;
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
    return `<polygon points="${pts}" fill="${c}22" stroke="${c}" stroke-width="0.15"/><text x="${(i.x + i.w / 2).toFixed(1)}" y="${(i.y + i.h / 2).toFixed(1)}" font-size="2.4" text-anchor="middle" fill="${c}">${i.size} ${i.key}</text>`;
  }).join('');
  const esc = title.replace(/[<>&"]/g, '');
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="${width}cm" height="${r.length}cm" viewBox="0 0 ${width} ${r.length}"><title>${esc} marker</title><rect width="${width}" height="${r.length}" fill="none" stroke="#999" stroke-width="0.2"/>${shapes}</svg>`;
}
