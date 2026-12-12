/**
 * AAMA / ASTM D6673 DXF: the pattern-interchange format factory cutting systems (Gerber AccuMark, Lectra,
 * Optitex, TUKAcad, Audaces) import. Each pattern piece is a BLOCK with the standard layers:
 *   1  cut line (piece boundary)      14 sew line
 *   7  grain line                     8  internal lines (darts, pleat folds)
 *   4  notches                        and TEXT annotations for piece name, size, quantity, material.
 * The blocks are then INSERTed side by side so the file also opens in a general CAD viewer.
 * Units are millimetres ($INSUNITS 4, $MEASUREMENT 1); y points up, as DXF expects.
 * Pure function, unit-tested in tests/phase6.test.ts.
 */
import type { Pt } from '../model';
import type { ExportPiece, PatternSheet } from './pattern';

export interface AamaOptions {
  style: string;
  /** base size label written on every piece, e.g. 'M' */
  size: string;
  /** write every graded size as its own block (pieces exported with grades) */
  graded?: boolean;
  material?: string;
}

const f3 = (n: number) => (Math.round(n * 1000) / 1000).toString();
const ascii = (s: string) => s.replace(/[^\x20-\x7E]/g, '').trim() || 'Piece';
const blockName = (s: string) => ascii(s).replace(/[^A-Za-z0-9_-]+/g, '_').toUpperCase();

/** notch positions: the ends of each sew-line edge where two seams meet (corners sharper than 30°) */
export function notchPoints(sew: Pt[]): Pt[] {
  const out: Pt[] = [];
  const n = sew.length;
  for (let i = 0; i < n; i++) {
    const a = sew[(i - 1 + n) % n], b = sew[i], c = sew[(i + 1) % n];
    const ux = a.x - b.x, uy = a.y - b.y, vx = c.x - b.x, vy = c.y - b.y;
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
    if (lu < 1e-6 || lv < 1e-6) continue;
    const cos = (ux * vx + uy * vy) / (lu * lv);
    if (cos > -0.866) out.push(b); // turn of more than 30° from straight
  }
  return out;
}

export function toAAMA(sheet: PatternSheet, o: AamaOptions): string {
  const out: string[] = [];
  const g = (code: number, v: string | number) => out.push(String(code), typeof v === 'number' ? f3(v) : v);

  // one block per piece (and per graded size when asked)
  interface Blk { name: string; piece: ExportPiece; size: string; sew: Pt[] }
  const blocks: Blk[] = [];
  const used = new Set<string>();
  for (const p of sheet.pieces) {
    const runs = o.graded && p.grades?.length ? p.grades.map((q) => ({ size: q.size, sew: q.sew })) : [{ size: o.size, sew: p.sew }];
    for (const r of runs) {
      let name = `${blockName(p.name)}_${blockName(r.size)}`;
      for (let k = 2; used.has(name); k++) name = `${blockName(p.name)}_${blockName(r.size)}_${k}`;
      used.add(name);
      blocks.push({ name, piece: p, size: r.size, sew: r.sew });
    }
  }

  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$INSUNITS'); g(70, '4');
  g(9, '$MEASUREMENT'); g(70, '1');
  g(0, 'ENDSEC');

  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, '6');
  for (const [name, color] of [['1', 7], ['4', 3], ['7', 5], ['8', 1], ['14', 2], ['15', 6]] as [string, number][]) {
    g(0, 'LAYER'); g(2, name); g(70, '0'); g(62, String(color)); g(6, 'CONTINUOUS');
  }
  g(0, 'ENDTAB'); g(0, 'ENDSEC');

  g(0, 'SECTION'); g(2, 'BLOCKS');
  const placed: { name: string; x: number }[] = [];
  let cursor = 0;
  for (const b of blocks) {
    const p = b.piece;
    // block-local millimetres: origin at the lower-left of the cut line, y up
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of [...p.cutLine, ...b.sew]) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const mm = (q: Pt): [number, number] => [(q.x - x0) * 10, (y1 - q.y) * 10];
    const cutLine = b.sew === p.sew ? p.cutLine : offsetLike(p, b.sew);
    g(0, 'BLOCK'); g(8, '1'); g(2, b.name); g(70, '0'); g(10, 0); g(20, 0); g(30, 0); g(3, b.name);
    const poly = (pts: Pt[], layer: string) => {
      g(0, 'POLYLINE'); g(8, layer); g(66, '1'); g(70, '1'); g(10, 0); g(20, 0); g(30, 0);
      for (const q of pts) { const [x, y] = mm(q); g(0, 'VERTEX'); g(8, layer); g(10, x); g(20, y); g(30, 0); }
      g(0, 'SEQEND'); g(8, layer);
    };
    const line = (a: Pt, c: Pt, layer: string) => {
      const [ax, ay] = mm(a), [cx, cy] = mm(c);
      g(0, 'LINE'); g(8, layer); g(10, ax); g(20, ay); g(30, 0); g(11, cx); g(21, cy); g(31, 0);
    };
    const text = (s: string, i: number) => {
      const [tx, ty] = mm({ x: (x0 + x1) / 2 - (x1 - x0) * 0.3, y: (y0 + y1) / 2 - 3 + i * 1.6 });
      g(0, 'TEXT'); g(8, '1'); g(10, tx); g(20, ty); g(30, 0); g(40, 8); g(1, ascii(s));
    };
    poly(cutLine, '1');
    poly(b.sew, '14');
    line(p.grain[0], p.grain[1], '7');
    for (const m of p.marks) line(m.a, m.b, '8');
    // notches: a short slit (3 mm) into the seam allowance at each corner of the sew line
    for (const q of notchPoints(b.sew)) {
      const c = closest(cutLine, q);
      const dx = c.x - q.x, dy = c.y - q.y, len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      const k = Math.min(0.3, len) / len;
      line(q, { x: q.x + dx * k, y: q.y + dy * k }, '4');
    }
    text(`Piece Name: ${p.name}`, 0);
    text(`Size: ${b.size}`, 1);
    text(`Quantity: ${p.cut}`, 2);
    text(`Material: ${o.material ?? 'Self'}`, 3);
    text(`Style Name: ${o.style}`, 4);
    text(`Annotation: seam ${sheet.seam} cm`, 5);
    g(0, 'ENDBLK'); g(8, '1');
    placed.push({ name: b.name, x: cursor });
    cursor += (x1 - x0) * 10 + 40;
  }
  g(0, 'ENDSEC');

  g(0, 'SECTION'); g(2, 'ENTITIES');
  for (const p of placed) { g(0, 'INSERT'); g(8, '1'); g(2, p.name); g(10, p.x); g(20, 0); g(30, 0); }
  g(0, 'ENDSEC'); g(0, 'EOF');
  return out.join('\n') + '\n';
}

function closest(poly: Pt[], q: Pt): Pt {
  let best = poly[0], bd = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ex = b.x - a.x, ey = b.y - a.y;
    const ee = ex * ex + ey * ey || 1e-12;
    const t = Math.max(0, Math.min(1, ((q.x - a.x) * ex + (q.y - a.y) * ey) / ee));
    const c = { x: a.x + ex * t, y: a.y + ey * t };
    const d = (c.x - q.x) ** 2 + (c.y - q.y) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

/** cut line for a graded size: move the base cut line by the same amount the sew line grew (bbox based) */
function offsetLike(p: ExportPiece, sew: Pt[]): Pt[] {
  const bb = (pts: Pt[]) => pts.reduce((b, q) => ({ x0: Math.min(b.x0, q.x), y0: Math.min(b.y0, q.y), x1: Math.max(b.x1, q.x), y1: Math.max(b.y1, q.y) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  const a = bb(p.sew), b = bb(sew), c = bb(p.cutLine);
  const pad = { l: a.x0 - c.x0, r: c.x1 - a.x1, t: a.y0 - c.y0, btm: c.y1 - a.y1 };
  const sx = (b.x1 - b.x0 + pad.l + pad.r) / (c.x1 - c.x0 || 1), sy = (b.y1 - b.y0 + pad.t + pad.btm) / (c.y1 - c.y0 || 1);
  return p.cutLine.map((q) => ({ x: b.x0 - pad.l + (q.x - c.x0) * sx, y: b.y0 - pad.t + (q.y - c.y0) * sy }));
}
