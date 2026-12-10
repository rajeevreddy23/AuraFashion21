/**
 * 2D pattern exports at true scale: SVG (cm), DXF (AutoCAD R12, mm — opens in CAD, Gerber/Lectra/Optitex
 * importers, laser and plotter software) and PDF (one plotter sheet, 1:1).
 * Each piece has its sew line, a cut line with seam allowance, a grain line and a label with the cut count.
 * Pure functions, unit-tested in tests/export.test.ts.
 */
import { buildPieces, Design, gradedRun, offsetPolygon, Pt } from '../model';

export interface ExportPiece {
  name: string; cut: number; sew: Pt[]; cutLine: Pt[]; grain: [Pt, Pt]; at: Pt; w: number; h: number;
  /** darts and pleat folds */
  marks: { a: Pt; b: Pt; kind: 'dart' | 'pleat' }[];
  /** the graded size run (sew lines), when exporting a graded nest */
  grades?: { size: string; base: boolean; sew: Pt[] }[];
}
export interface PatternSheet { pieces: ExportPiece[]; width: number; height: number; seam: number }

const bbox = (pts: Pt[]) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x0, y0, x1, y1 };
};

/** lay the pieces out on a sheet (cm) — shelf packing, true scale */
export function patternSheet(d: Design, seam = 1.5, sheetWidth = 150, graded = false): PatternSheet {
  const fixDupatta = (key: string, outline: Pt[]) =>
    key === 'dupatta' ? [{ x: 0, y: 0 }, { x: d.pattern.dupattaWidth, y: 0 }, { x: d.pattern.dupattaWidth, y: d.pattern.dupattaLength }, { x: 0, y: d.pattern.dupattaLength }] : outline;
  const run = graded ? gradedRun(d) : null;
  const raw = buildPieces(d).map((p) => ({
    key: p.key,
    // the editor draws the dupatta at ¼ scale; export the real rectangle
    name: p.key === 'dupatta' ? 'Dupatta' : p.label,
    cut: p.cut,
    sew: fixDupatta(p.key, p.outline),
    marks: p.lines ?? [],
    grades: run?.map((g) => ({ size: g.size, base: g.steps === 0, sew: fixDupatta(p.key, g.pieces.find((q) => q.key === p.key)!.outline) })),
  }));
  const GAP = 4;
  let x = GAP, y = GAP, row = 0, maxW = 0;
  const pieces: ExportPiece[] = [];
  for (const r of raw) {
    const cutLine = seam > 0 ? offsetPolygon(r.sew, seam) : r.sew;
    // graded sizes are aligned on the centre of the top edge (the grading reference point)
    const sb0 = bbox(r.sew);
    const ref = { x: (sb0.x0 + sb0.x1) / 2, y: sb0.y0 };
    const grades = r.grades?.map((g) => {
      const gb = bbox(g.sew);
      const dx = ref.x - (gb.x0 + gb.x1) / 2, dy = ref.y - gb.y0;
      return { ...g, sew: g.sew.map((q) => ({ x: q.x + dx, y: q.y + dy })) };
    });
    const b = bbox([...cutLine, ...(grades?.flatMap((g) => g.sew) ?? [])]);
    const w = b.x1 - b.x0, h = b.y1 - b.y0;
    if (x + w > sheetWidth && x > GAP) { x = GAP; y += row + GAP; row = 0; }
    const dx = x - b.x0, dy = y - b.y0;
    const mv = (p: Pt) => ({ x: p.x + dx, y: p.y + dy });
    const sb = bbox(r.sew);
    const cx = (sb.x0 + sb.x1) / 2 + dx;
    pieces.push({
      name: r.name, cut: r.cut, sew: r.sew.map(mv), cutLine: cutLine.map(mv),
      grain: [{ x: cx, y: sb.y0 + dy + (sb.y1 - sb.y0) * 0.2 }, { x: cx, y: sb.y0 + dy + (sb.y1 - sb.y0) * 0.8 }],
      at: { x, y }, w, h,
      marks: r.marks.map((m) => ({ a: mv(m.a), b: mv(m.b), kind: m.kind })),
      grades: grades?.map((g) => ({ ...g, sew: g.sew.map(mv) })),
    });
    x += w + GAP;
    row = Math.max(row, h);
    maxW = Math.max(maxW, x);
  }
  return { pieces, width: Math.max(maxW, sheetWidth), height: y + row + GAP, seam };
}

const f2 = (n: number) => (Math.round(n * 100) / 100).toString();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function toSVG(sheet: PatternSheet, title: string): string {
  const poly = (pts: Pt[]) => pts.map((p) => `${f2(p.x)},${f2(p.y)}`).join(' ');
  const parts = sheet.pieces.map((p) => {
    const lx = p.at.x + p.w / 2, ly = p.at.y + p.h / 2;
    return [
      `<g id="${esc(p.name.replace(/\s+/g, '_'))}">`,
      `<polygon class="cut" points="${poly(p.cutLine)}"/>`,
      `<polygon class="sew" points="${poly(p.sew)}"/>`,
      ...p.marks.map((m) => `<line class="${m.kind}" x1="${f2(m.a.x)}" y1="${f2(m.a.y)}" x2="${f2(m.b.x)}" y2="${f2(m.b.y)}"/>`),
      ...(p.grades ?? []).filter((g) => !g.base).map((g) => `<polygon class="grade" data-size="${g.size}" points="${poly(g.sew)}"><title>${g.size}</title></polygon>`),
      `<line class="grain" x1="${f2(p.grain[0].x)}" y1="${f2(p.grain[0].y)}" x2="${f2(p.grain[1].x)}" y2="${f2(p.grain[1].y)}" marker-end="url(#arrow)" marker-start="url(#arrow)"/>`,
      `<text x="${f2(lx)}" y="${f2(ly)}" class="label">${esc(p.name)}</text>`,
      `<text x="${f2(lx)}" y="${f2(ly + 2.2)}" class="sub">Cut ${p.cut} • seam ${sheet.seam} cm</text>`,
      '</g>',
    ].join('');
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f2(sheet.width)}cm" height="${f2(sheet.height)}cm" viewBox="0 0 ${f2(sheet.width)} ${f2(sheet.height)}">
<title>${esc(title)} — pattern (1:1, units cm)</title>
<defs><marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#333"/></marker></defs>
<style>.cut{fill:none;stroke:#111;stroke-width:0.08}.sew{fill:none;stroke:#9E1B32;stroke-width:0.05;stroke-dasharray:0.6 0.4}.grain{stroke:#333;stroke-width:0.05}.dart{stroke:#9E1B32;stroke-width:0.06}.pleat{stroke:#5B3FD6;stroke-width:0.06;stroke-dasharray:0.8 0.3 0.2 0.3}.grade{fill:none;stroke:#2563EB;stroke-width:0.04}.label{font:1.6px sans-serif;text-anchor:middle;fill:#111}.sub{font:1.1px sans-serif;text-anchor:middle;fill:#555}</style>
<rect x="0" y="0" width="100%" height="100%" fill="#fff"/>
<rect x="0" y="0" width="10" height="10" fill="none" stroke="#2C7" stroke-width="0.05"/><text x="5" y="11.6" class="sub">10 cm test square</text>
${parts.join('\n')}
</svg>
`;
}

/** AutoCAD R12 ASCII DXF in millimetres; layers CUT, SEW, GRAIN, TEXT. Y is flipped (DXF y points up). */
export function toDXF(sheet: PatternSheet): string {
  const H = sheet.height * 10;
  const mm = (p: Pt): [number, number] => [p.x * 10, H - p.y * 10];
  const out: string[] = [];
  const g = (code: number, v: string | number) => out.push(String(code), typeof v === 'number' ? f2(v) : v);
  g(0, 'SECTION'); g(2, 'HEADER');
  g(9, '$ACADVER'); g(1, 'AC1009');
  g(9, '$INSUNITS'); g(70, '4'); // millimetres
  g(9, '$EXTMIN'); g(10, 0); g(20, 0);
  g(9, '$EXTMAX'); g(10, sheet.width * 10); g(20, H);
  g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'TABLES');
  g(0, 'TABLE'); g(2, 'LTYPE'); g(70, '2');
  g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, '0'); g(3, 'Solid line'); g(72, '65'); g(73, '0'); g(40, 0);
  g(0, 'LTYPE'); g(2, 'DASHED'); g(70, '0'); g(3, 'Dashed __ __ __'); g(72, '65'); g(73, '2'); g(40, 9); g(49, 6); g(49, -3);
  g(0, 'ENDTAB');
  const sizes = [...new Set(sheet.pieces.flatMap((p) => (p.grades ?? []).filter((q) => !q.base).map((q) => q.size)))];
  const layers: [string, number][] = [['CUT', 7], ['SEW', 1], ['GRAIN', 3], ['TEXT', 5], ['DART', 1], ['PLEAT', 6], ...sizes.map((z, i) => [`SIZE_${z}`, 140 + i * 10] as [string, number])];
  g(0, 'TABLE'); g(2, 'LAYER'); g(70, String(layers.length));
  for (const [name, color] of layers) {
    g(0, 'LAYER'); g(2, name); g(70, '0'); g(62, String(color)); g(6, name === 'SEW' ? 'DASHED' : 'CONTINUOUS');
  }
  g(0, 'ENDTAB'); g(0, 'ENDSEC');
  g(0, 'SECTION'); g(2, 'ENTITIES');
  const polyline = (pts: Pt[], layer: string) => {
    g(0, 'POLYLINE'); g(8, layer); g(66, '1'); g(70, '1'); g(10, 0); g(20, 0); g(30, 0);
    for (const p of pts) { const [x, y] = mm(p); g(0, 'VERTEX'); g(8, layer); g(10, x); g(20, y); g(30, 0); }
    g(0, 'SEQEND'); g(8, layer);
  };
  for (const p of sheet.pieces) {
    polyline(p.cutLine, 'CUT');
    polyline(p.sew, 'SEW');
    for (const q of p.grades ?? []) if (!q.base) polyline(q.sew, `SIZE_${q.size}`);
    for (const m of p.marks) {
      const [ax2, ay2] = mm(m.a), [bx2, by2] = mm(m.b);
      g(0, 'LINE'); g(8, m.kind === 'dart' ? 'DART' : 'PLEAT'); g(10, ax2); g(20, ay2); g(30, 0); g(11, bx2); g(21, by2); g(31, 0);
    }
    const [ax, ay] = mm(p.grain[0]), [bx, by] = mm(p.grain[1]);
    g(0, 'LINE'); g(8, 'GRAIN'); g(10, ax); g(20, ay); g(30, 0); g(11, bx); g(21, by); g(31, 0);
    const [tx, ty] = mm({ x: p.at.x + p.w / 2, y: p.at.y + p.h / 2 });
    g(0, 'TEXT'); g(8, 'TEXT'); g(10, tx); g(20, ty); g(30, 0); g(40, 12); g(1, `${p.name} - CUT ${p.cut}`.replace(/[^\x20-\x7E]/g, ''));
  }
  g(0, 'ENDSEC'); g(0, 'EOF');
  return out.join('\n') + '\n';
}

/** single-page PDF at 1:1 (1 cm = 28.3465 pt) with vector outlines; byte offsets in the xref are exact */
export function toPDF(sheet: PatternSheet, title: string): Uint8Array {
  const PT = 72 / 2.54;
  const W = sheet.width * PT, H = sheet.height * PT;
  const xy = (p: Pt) => `${f2(p.x * PT)} ${f2(H - p.y * PT)}`;
  const ascii = (s: string) => s.replace(/[^\x20-\x7E]/g, '').replace(/([()\\])/g, '\\$1');
  const ops: string[] = ['0.75 w 0 0 0 RG'];
  const path = (pts: Pt[]) => pts.map((p, i) => `${xy(p)} ${i ? 'l' : 'm'}`).join(' ') + ' h S';
  for (const p of sheet.pieces) {
    ops.push('[] 0 d 0.8 w 0 0 0 RG', path(p.cutLine));
    ops.push('[4 3] 0 d 0.5 w 0.62 0.1 0.2 RG', path(p.sew));
    ops.push('[] 0 d 0.5 w 0.2 0.2 0.2 RG', `${xy(p.grain[0])} m ${xy(p.grain[1])} l S`);
    for (const m of p.marks) ops.push(m.kind === 'dart' ? '[] 0 d 0.6 w 0.62 0.1 0.2 RG' : '[6 2 1 2] 0 d 0.6 w 0.36 0.25 0.84 RG', `${xy(m.a)} m ${xy(m.b)} l S`);
    for (const q of p.grades ?? []) if (!q.base) ops.push('[] 0 d 0.35 w 0.15 0.39 0.92 RG', path(q.sew));
    const c = { x: p.at.x + p.w / 2, y: p.at.y + p.h / 2 };
    ops.push(`BT /F1 12 Tf ${xy({ x: c.x - p.name.length * 0.11, y: c.y })} Td (${ascii(p.name)}) Tj ET`);
    ops.push(`BT /F1 8 Tf ${xy({ x: c.x - 3, y: c.y + 0.6 })} Td (Cut ${p.cut} - seam ${sheet.seam} cm) Tj ET`);
  }
  // 10 cm test square to check the print scale
  ops.push('[] 0 d 0.5 w 0.1 0.6 0.3 RG', path([{ x: 0.5, y: 0.5 }, { x: 10.5, y: 0.5 }, { x: 10.5, y: 10.5 }, { x: 0.5, y: 10.5 }]));
  ops.push(`BT /F1 8 Tf ${xy({ x: 1, y: 11.3 })} Td (10 cm test square - ${ascii(title)}) Tj ET`);
  const stream = ops.join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f2(W)} ${f2(H)}] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Title (${ascii(title)} pattern) /Producer (Dressmate Studio) >>`,
  ];
  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objs.forEach((o, i) => { offsets.push(body.length); body += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // everything above is ASCII, so string length == byte length
  const bytes = new Uint8Array(body.length);
  for (let i = 0; i < body.length; i++) bytes[i] = body.charCodeAt(i) & 0xff;
  return bytes;
}
