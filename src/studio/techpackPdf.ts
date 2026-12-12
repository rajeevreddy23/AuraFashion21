/**
 * Tech pack as a printable, multi-page PDF (A4 landscape): header, views (JPEG stills from the 3D stage),
 * colour & fabric, graded points of measure, bill of materials, cost sheet and construction steps.
 * Written by hand (no PDF library): Helvetica text, ruled tables, JPEG images passed through as DCT streams.
 * Pure function, unit-tested in tests/phase6.test.ts.
 */
import { SIZES, type FabricSlot } from './model';
import type { TechPack } from './techpack';

export interface PdfImage { label: string; jpeg: Uint8Array }

const W = 842, H = 595, M = 32; // A4 landscape in points, margin
const ascii = (s: unknown) => String(s).replace(/₹/g, 'Rs ').replace(/[–—]/g, '-').replace(/[^\x20-\x7E]/g, '').replace(/([()\\])/g, '\\$1');
const f2 = (n: number) => (Math.round(n * 100) / 100).toString();
/** Helvetica average glyph width ≈ 0.5 em; enough to truncate cells so text stays in its column */
const fit = (s: string, width: number, size: number) => {
  const max = Math.max(1, Math.floor(width / (size * 0.5)));
  return s.length > max ? s.slice(0, Math.max(1, max - 1)) + '.' : s;
};

/** width and height of a baseline/progressive JPEG from its SOF marker */
export function jpegSize(b: Uint8Array): { w: number; h: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    const len = (b[i + 2] << 8) | b[i + 3];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] };
    i += 2 + len;
  }
  return null;
}

class Pages {
  pages: string[][] = [[]];
  y = H - M;
  get ops() { return this.pages[this.pages.length - 1]; }
  newPage() { this.pages.push([]); this.y = H - M; }
  need(h: number) { if (this.y - h < M + 14) this.newPage(); }
  text(x: number, y: number, s: string, size = 9, bold = false, rgb = '0.11 0.1 0.1') {
    this.ops.push(`${rgb} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf ${f2(x)} ${f2(y)} Td (${ascii(s)}) Tj ET`);
  }
  heading(s: string) {
    this.need(40);
    this.y -= 22;
    this.text(M, this.y, s.toUpperCase(), 10, true, '0.54 0.42 0.21');
    this.ops.push(`0.9 0.87 0.83 RG 0.6 w ${M} ${f2(this.y - 4)} m ${W - M} ${f2(this.y - 4)} l S`);
    this.y -= 12;
  }
  /** a ruled table; cols are relative widths; header row repeats on a new page */
  table(head: string[], rows: string[][], cols: number[], numeric: boolean[] = []) {
    const total = cols.reduce((s, c) => s + c, 0);
    const ws = cols.map((c) => (c / total) * (W - 2 * M));
    const rowH = 15;
    const drawRow = (cells: string[], bold: boolean, fill: boolean) => {
      this.need(rowH);
      const y = this.y;
      if (fill) this.ops.push(`0.97 0.95 0.93 rg ${M} ${f2(y - rowH)} ${f2(W - 2 * M)} ${rowH} re f`);
      this.ops.push(`0.9 0.87 0.83 RG 0.4 w ${M} ${f2(y - rowH)} ${f2(W - 2 * M)} ${rowH} re S`);
      let x = M;
      cells.forEach((c, i) => {
        const s = fit(ascii(c).replace(/\\([()\\])/g, '$1'), ws[i] - 8, 8);
        const tx = numeric[i] ? x + ws[i] - 4 - s.length * 4 : x + 4;
        this.text(tx, y - rowH + 4.5, s, 8, bold);
        x += ws[i];
      });
      this.y -= rowH;
    };
    drawRow(head, true, true);
    for (const r of rows) {
      if (this.y - rowH < M + 14) { this.newPage(); drawRow(head, true, true); }
      drawRow(r, false, false);
    }
  }
}

export function techPackPDF(t: TechPack, images: PdfImage[] = []): Uint8Array {
  const d = t.design;
  const pg = new Pages();
  pg.y -= 20;
  pg.text(M, pg.y, d.name, 20, true);
  pg.y -= 18;
  pg.text(M, pg.y, `Style: ${d.type}    Version: ${d.version}    Base size: ${t.base}    Date: ${new Date(d.updatedAt).toISOString().slice(0, 10)}`, 9, false, '0.35 0.33 0.3');

  // views: up to three stills side by side
  const imgs = images.map((im) => ({ ...im, size: jpegSize(im.jpeg) })).filter((im) => im.size).slice(0, 3) as (PdfImage & { size: { w: number; h: number } })[];
  if (imgs.length) {
    pg.heading('Views');
    const boxH = 230;
    pg.need(boxH + 14);
    let x = M;
    imgs.forEach((im, i) => {
      const h = boxH, w = (im.size.w / im.size.h) * h;
      pg.ops.push(`q ${f2(w)} 0 0 ${f2(h)} ${f2(x)} ${f2(pg.y - h)} cm /Im${i + 1} Do Q`);
      pg.text(x, pg.y - h - 11, im.label, 8, false, '0.4 0.4 0.4');
      x += w + 14;
    });
    pg.y -= boxH + 16;
  }

  pg.heading('Colour & fabric');
  pg.table(['Part', 'Fabric', 'SKU', 'Colour', 'GSM', 'Stretch warp/weft', 'Work'],
    (['skirt', 'blouse', 'dupatta', 'lining'] as FabricSlot[]).map((k) => { const f = d.fabrics[k]; return [k, f.name, f.sku, f.color, String(f.gsm), `${f.warpStretch}% / ${f.weftStretch}%`, f.embroidery]; }),
    [1, 2.2, 1.4, 1, 0.7, 1.3, 1.2], [false, false, false, false, true, false, false]);
  if (d.colorways?.length) {
    pg.heading('Colorways');
    pg.table(['Name', 'Skirt', 'Blouse', 'Dupatta', 'Lining', 'Zari'], d.colorways.map((c) => [c.name, c.colors.skirt, c.colors.blouse, c.colors.dupatta, c.colors.lining, c.zari]), [2, 1, 1, 1, 1, 1]);
  }

  pg.heading('Points of measure (cm)');
  pg.table(['Code', 'Point', 'How to measure', 'Tol +/-', ...SIZES.map((s) => (s === t.base ? `${s}*` : s))],
    t.poms.map((p) => [p.code, p.name, p.how, String(p.tol), ...SIZES.map((s) => String(p.values[s]))]),
    [0.6, 2, 3.4, 0.7, ...SIZES.map(() => 0.6)], [false, false, false, true, ...SIZES.map(() => true)]);

  pg.heading('Bill of materials');
  pg.table(['Section', 'Item', 'Spec', 'Qty', 'Unit', 'Rate Rs', 'Amount Rs', 'Placement'],
    t.lines.map((l) => [l.section, l.item, l.spec, String(l.qty), l.unit, String(l.rate), String(Math.round(l.qty * l.rate)), l.placement]),
    [1.1, 2, 2.6, 0.6, 0.6, 0.8, 0.9, 2], [false, false, false, true, false, true, true, false]);

  pg.heading('Cost sheet (Rs)');
  pg.table(['Item', 'Amount'], [
    ['Materials', String(t.cost.materials)], ['Stitching labour', String(t.cost.labour)], ['Embellishment labour', String(t.cost.embellishLabour)],
    ['Overhead (10%)', String(t.cost.overhead)], ['Total cost', String(t.cost.total)], ['Suggested retail incl. GST', String(t.cost.suggestedRetail)],
  ], [3, 1], [false, true]);

  pg.heading('Construction');
  t.steps.forEach((s, i) => {
    const words = ascii(`${i + 1}. ${s}`).replace(/\\([()\\])/g, '$1').split(' ');
    let line = '';
    const max = Math.floor((W - 2 * M) / 4.6);
    const flush = () => { pg.need(12); pg.y -= 12; pg.text(M, pg.y, line, 9); line = ''; };
    for (const w of words) { if ((line + ' ' + w).length > max) flush(); line = line ? `${line} ${w}` : w; }
    if (line) flush();
  });
  pg.need(24);
  pg.y -= 22;
  pg.text(M, pg.y, 'Generated by Dressmate Studio. Rates are estimates; confirm with your supplier.', 8, false, '0.55 0.55 0.55');

  // page numbers
  pg.pages.forEach((ops, i) => ops.push(`0.55 0.55 0.55 rg BT /F1 8 Tf ${W - M - 60} ${M - 14} Td (Page ${i + 1} of ${pg.pages.length}) Tj ET`));

  // ---- assemble: 1 catalog, 2 pages, 3 F1, 4 F2, then images, then (page, content) pairs, then info
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  const push = (b: Uint8Array) => { parts.push(b); len += b.length; };
  const str = (s: string) => push(enc.encode(s));
  str('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'.replace(/[^\x00-\x7f]/g, '~'));
  const nImg = imgs.length;
  const firstPage = 5 + nImg;
  const pageIds = pg.pages.map((_, i) => firstPage + i * 2);
  const infoId = firstPage + pg.pages.length * 2;
  const obj = (id: number, body: string | (() => void)) => {
    offsets[id] = len;
    str(`${id} 0 obj\n`);
    if (typeof body === 'string') str(body); else body();
    str('\nendobj\n');
  };
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${pageIds.map((p) => `${p} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  imgs.forEach((im, i) => obj(5 + i, () => {
    str(`<< /Type /XObject /Subtype /Image /Width ${im.size.w} /Height ${im.size.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.jpeg.length} >>\nstream\n`);
    push(im.jpeg);
    str('\nendstream');
  }));
  const xobj = nImg ? `/XObject << ${imgs.map((_, i) => `/Im${i + 1} ${5 + i} 0 R`).join(' ')} >>` : '';
  pg.pages.forEach((ops, i) => {
    const content = ops.join('\n');
    obj(pageIds[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> ${xobj} >> /Contents ${pageIds[i] + 1} 0 R >>`);
    obj(pageIds[i] + 1, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  obj(infoId, `<< /Title (${ascii(d.name)} tech pack) /Producer (Dressmate Studio) >>`);
  const xref = len;
  const count = infoId + 1;
  let x = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) x += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  str(x + `trailer\n<< /Size ${count} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const outBytes = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { outBytes.set(p, o); o += p.length; }
  return outBytes;
}
