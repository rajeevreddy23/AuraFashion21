/**
 * Tech pack: everything a factory or boutique needs to make the garment.
 *  - Points of measure (POM) graded across XS–XXL with tolerances
 *  - Bill of materials: fabric consumption per fabric (from the real pattern areas), trims, motifs, notions
 *  - Cost sheet (editable rates) and construction steps
 *  - Exports: printable HTML (save as PDF from the browser / share sheet) and CSV
 * Pure functions; unit-tested in tests/studioPro.test.ts.
 */
import { constructionNotions, constructionOf } from './construction';
import { buildPieces, Design, Fabric, FabricSlot, gradeDesign, baseSize, Pt, SIZES, Size } from './model';
import { pieceArea as cadArea, perimeter as cadPerimeter } from './cad';

/* ---------------------------------------------------------------- geometry */
export function polygonArea(pts: Pt[]) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}
export function perimeter(pts: Pt[]) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    s += Math.hypot(q.x - p.x, q.y - p.y);
  }
  return s;
}

/* ---------------------------------------------------------------- points of measure */
export interface POM { code: string; name: string; how: string; tol: number; values: Record<Size, number> }

const r1 = (n: number) => Math.round(n * 10) / 10;

function measures(d: Design) {
  const p = d.pattern, b = d.body;
  const pieces = buildPieces(d);
  const skirt = pieces.find((x) => x.key === 'skirt');
  const hem = skirt ? Math.abs(skirt.outline[2].x - skirt.outline[skirt.outline.length - 1].x) * p.kaliCount : 0;
  return {
    bust: b.bust + p.ease * 4,
    waist: b.waist + p.ease * 4,
    hip: b.hip + p.ease * 4 + 4,
    shoulder: b.shoulder,
    armhole: ((b.bust / 8) + 5 + p.armholeEase) * 2.05,
    bicep: b.bicep + 5,
    blouseLength: p.blouseLength,
    sleeveLength: p.sleeveLength,
    neckF: p.neckDepthFront,
    neckB: p.neckDepthBack,
    skirtLength: p.skirtLength,
    hem,
    dupattaL: p.dupattaLength,
    dupattaW: p.dupattaWidth,
  };
}

export function pomTable(d: Design): POM[] {
  const base = SIZES.indexOf(baseSize(d));
  const bySize = SIZES.map((s, i) => [s, measures(gradeDesign(d, i - base))] as const);
  const row = (code: string, name: string, how: string, tol: number, key: keyof ReturnType<typeof measures>): POM => ({
    code, name, how, tol, values: Object.fromEntries(bySize.map(([s, m]) => [s, r1(m[key])])) as Record<Size, number>,
  });
  const out: POM[] = [
    row('A', 'Chest / bust (garment)', 'Full circumference 2.5 cm below armhole', 1, 'bust'),
    row('B', 'Waist (garment)', 'Full circumference at natural waist', 1, 'waist'),
    row('C', 'Across shoulder', 'Shoulder point to shoulder point', 0.5, 'shoulder'),
    row('D', 'Armhole', 'Curved, along the seam', 0.5, 'armhole'),
    row('E', 'Bicep', 'Full circumference 2.5 cm below armhole', 0.5, 'bicep'),
    row('F', 'Blouse length', 'HPS to hem', 0.5, 'blouseLength'),
    row('G', 'Sleeve length', 'Shoulder point to cuff', 0.5, 'sleeveLength'),
    row('H', 'Front neck depth', 'HPS line to CF neck', 0.3, 'neckF'),
    row('I', 'Back neck depth', 'HPS line to CB neck', 0.3, 'neckB'),
  ];
  if (d.type !== 'blouse') {
    out.push(row('J', 'Hip (garment)', 'Full circumference 20 cm below waist', 1, 'hip'));
    out.push(row('K', 'Skirt length', 'Waist seam to hem at CF', 1, 'skirtLength'));
    out.push(row('L', 'Hem sweep', 'Full circumference along the hem', 2, 'hem'));
  }
  if (d.type === 'lehenga' || d.type === 'saree') {
    out.push(row('M', d.type === 'saree' ? 'Saree length' : 'Dupatta length', 'End to end', 2, 'dupattaL'));
    out.push(row('N', d.type === 'saree' ? 'Saree width' : 'Dupatta width', 'Selvedge to selvedge', 1, 'dupattaW'));
  }
  return out;
}

/* ---------------------------------------------------------------- bill of materials */
export interface BomLine { section: 'Fabric' | 'Trim' | 'Embellishment' | 'Notion'; item: string; spec: string; qty: number; unit: string; rate: number; placement: string }

/** rough ₹ / metre by fabric family; the screen lets the user edit every rate */
export function fabricRate(f: Fabric) {
  const n = f.name.toLowerCase();
  if (/kanchi|banaras|banarasi|brocade|varanasi|katan/.test(n)) return 1400;
  if (/velvet/.test(n)) return 900;
  if (/leather/.test(n)) return 2200;
  if (/silk|tissue|satin/.test(n)) return 750;
  if (/lace/.test(n)) return 650;
  if (/wool/.test(n)) return 800;
  if (/organza|net|tulle|chiffon|georgette|crepe/.test(n)) return 320;
  if (/denim|linen/.test(n)) return 380;
  return 180; // cotton, lining, blends
}

export interface Consumption { slot: FabricSlot; fabric: string; sku: string; areaM2: number; metres: number; width: number }

/** fabric metres per slot = (pattern area incl. seam allowance) / usable width × (1 + wastage) */
export function fabricConsumption(d: Design, usableWidthCm = 110, wastage = 0.12): Consumption[] {
  const seam = d.pattern.seam ?? 1.5;
  const pieces = buildPieces(d);
  const area: Record<FabricSlot, number> = { skirt: 0, blouse: 0, dupatta: 0, lining: 0 };
  for (const p of pieces) {
    if (p.key === 'dupatta') {
      if (d.type === 'blouse' || d.type === 'gown') continue;
      area.dupatta += (d.pattern.dupattaLength + 2 * seam) * (d.pattern.dupattaWidth + 2 * seam);
      continue;
    }
    if (p.key === 'skirt' && (d.type === 'blouse' || d.type === 'saree')) continue;
    const a = (polygonArea(p.outline) + perimeter(p.outline) * seam) * p.cut;
    if (p.key === 'skirt') { area.skirt += a; area.lining += a * 0.85; } // can-can/lining follows the skirt, slightly shorter
    else { area.blouse += a; area.lining += a * 0.9; } // blouse is lined
  }
  // free-form Pattern CAD pieces add to their own fabric
  for (const c of d.cad?.pieces ?? []) area[c.fabric] += (cadArea(c) + cadPerimeter(c) * seam) * c.cut * (c.mirror ? 2 : 1);
  return (Object.keys(area) as FabricSlot[]).filter((k) => area[k] > 0).map((k) => {
    // dupatta / saree are bought as a length of the full width
    const dupattaPiece = d.type === 'lehenga' || d.type === 'saree';
    const metres = k === 'dupatta' && dupattaPiece
      ? (d.pattern.dupattaLength + 10) / 100 + (area[k] - (d.pattern.dupattaLength + 2 * seam) * (d.pattern.dupattaWidth + 2 * seam)) / usableWidthCm / 100 * (1 + wastage)
      : (area[k] / usableWidthCm / 100) * (1 + wastage);
    return { slot: k, fabric: d.fabrics[k].name, sku: d.fabrics[k].sku, areaM2: Math.round(area[k]) / 10000, metres: Math.ceil(metres * 20) / 20, width: k === 'dupatta' ? d.pattern.dupattaWidth : usableWidthCm };
  });
}

const TRIM_RATES: Record<string, { rate: number; unit: string; name: string }> = {
  zari: { rate: 60, unit: 'm', name: 'Zari border lace' },
  sequins: { rate: 90, unit: 'm', name: 'Sequin jaal lace' },
  mirror: { rate: 4, unit: 'pc', name: 'Abhla mirror' },
  pearls: { rate: 2, unit: 'pc', name: 'Basra pearl bead' },
  latkan: { rate: 45, unit: 'pc', name: 'Latkan tassel' },
};

export function bom(d: Design): BomLine[] {
  const lines: BomLine[] = [];
  for (const c of fabricConsumption(d)) {
    const f = d.fabrics[c.slot];
    lines.push({ section: 'Fabric', item: `${f.name} (${f.sku})`, spec: `${f.gsm} gsm · ${c.width} cm wide · ${f.color}`, qty: c.metres, unit: 'm', rate: fabricRate(f), placement: c.slot });
  }
  const hemM = (pomTable(d).find((p) => p.code === 'L')?.values[baseSize(d)] ?? 0) / 100;
  for (const t of d.trims) {
    const r = TRIM_RATES[t];
    if (!r) continue;
    const qty = r.unit === 'm' ? Math.ceil((hemM + (d.type === 'lehenga' ? d.pattern.dupattaLength / 100 * 2 : 0) + 1) * 10) / 10 : t === 'latkan' ? 4 : 120;
    lines.push({ section: 'Trim', item: r.name, spec: t === 'zari' ? `Colour ${d.fabrics.skirt.zari}` : '', qty, unit: r.unit, rate: r.rate, placement: r.unit === 'm' ? 'Hem / dupatta border' : 'As placed' });
  }
  const byTech = new Map<string, number>();
  for (const m of d.motifs) {
    const key = m.at ? `${m.technique} (single)` : `${m.technique} ${m.zone}`;
    byTech.set(key, (byTech.get(key) ?? 0) + 1);
  }
  for (const [tech, n] of byTech) lines.push({ section: 'Embellishment', item: `Motif — ${tech}`, spec: 'See motif placement view', qty: n, unit: 'placement', rate: 35, placement: 'As placed' });
  for (const a of d.accessories ?? []) lines.push({ section: 'Trim', item: `${a.kind[0].toUpperCase()}${a.kind.slice(1)}`, spec: `${a.metal}${a.kind === 'buttons' ? ` · ${a.size} pcs` : ` · ${a.size} cm`}`, qty: 1, unit: 'set', rate: a.kind === 'buttons' ? 60 : 250, placement: a.kind });
  const seamM = buildPieces(d).reduce((s, p) => s + (p.key === 'dupatta' ? 0 : perimeter(p.outline) * p.cut), 0) / 100;
  lines.push({ section: 'Notion', item: 'Polyester thread (matching)', spec: 'Tex 27, 2 cones', qty: Math.ceil(seamM * 4), unit: 'm', rate: 0.05, placement: 'All seams (≈4 m thread per m of seam)' });
  const cons = constructionOf(d);
  const p = d.pattern, b = d.body;
  const edges = { neck: 36 + (p.neckDepthFront + p.neckDepthBack) * 0.8, hem: b.waist + p.ease, sleeveHem: p.sleeveLength > 0 ? b.bicep * 1.12 + p.armholeEase : 0, opening: Math.max(10, p.blouseLength - p.neckDepthBack) };
  if (d.type !== 'saree' && cons.zip.kind !== 'invisible' && cons.zip.kind !== 'metal') lines.push({ section: 'Notion', item: 'Blouse hooks & eyes', spec: 'Size 2, nickel-free', qty: Math.max(6, Math.round(edges.opening / 3)), unit: 'pair', rate: 3, placement: `Centre ${cons.zip.where} opening` });
  for (const n of constructionNotions(cons, edges)) lines.push({ section: 'Notion', ...n });
  if (d.type === 'lehenga' || d.type === 'gown') {
    lines.push({ section: 'Notion', item: 'Invisible zip', spec: '22 cm', qty: 1, unit: 'pc', rate: 25, placement: 'Skirt side seam' });
    lines.push({ section: 'Notion', item: 'Can-can net', spec: 'Stiff, 2 layers', qty: Math.ceil(hemM * 2), unit: 'm', rate: 70, placement: 'Inside skirt hem' });
    lines.push({ section: 'Notion', item: 'Drawstring dori + latkan', spec: '1.2 m', qty: 1, unit: 'pc', rate: 40, placement: 'Waistband' });
  }
  return lines;
}

/* ---------------------------------------------------------------- cost & construction */
export interface CostSheet { materials: number; labour: number; embellishLabour: number; overhead: number; total: number; suggestedRetail: number }

export function costSheet(lines: BomLine[], d: Design, labourPerHour = 180, marginPct = 55): CostSheet {
  const materials = Math.round(lines.reduce((s, l) => s + l.qty * l.rate, 0));
  const hours = { lehenga: 14, gown: 12, saree: 3, blouse: 6 }[d.type] + d.pattern.kaliCount * 0.2 + (d.pattern.pleats ?? 0) * 0.5;
  const labour = Math.round(hours * labourPerHour);
  const embellishLabour = Math.round(d.motifs.length * 20 + (d.fabrics.skirt.embellishDensity / 100) * 1500);
  const overhead = Math.round((materials + labour + embellishLabour) * 0.1);
  const total = materials + labour + embellishLabour + overhead;
  // suggested retail keeps the margin after 18% GST
  const suggestedRetail = Math.ceil((total / (1 - marginPct / 100)) * 1.18 / 50) * 50;
  return { materials, labour, embellishLabour, overhead, total, suggestedRetail };
}

export function constructionSteps(d: Design): string[] {
  const s: string[] = [];
  s.push('Pre-shrink cotton lining; steam silks with a press cloth. Check grain on every piece before cutting.');
  s.push(`Cut all pieces with ${d.pattern.seam} cm seam allowance; transfer darts, notches and pleat lines with chalk.`);
  if (d.type !== 'saree') {
    s.push(`Blouse: stitch front darts (${(d.pattern.dartIntake ?? 2.4).toFixed(1)} cm intake, ${(d.pattern.dartLength ?? 9).toFixed(0)} cm long), join shoulders, set sleeves, attach lining and finish neck with a facing.`);
    s.push('Fit check on the form: bust ease and armhole; adjust side seams before final stitching. Add hooks at the opening.');
  }
  if (d.type === 'lehenga' || d.type === 'gown') {
    s.push(`Skirt: join ${d.pattern.kaliCount} kali panels${d.pattern.pleats ? `, fold ${d.pattern.pleats} box pleat(s) per panel and stitch 12 cm down` : ''}; leave a 22 cm side opening for the zip.`);
    s.push('Attach can-can between skirt and lining at the hem; finish the hem with the border lace.');
    s.push('Attach the waistband with the drawstring channel; add dori and latkans.');
  }
  if (d.type === 'lehenga') s.push(`Dupatta: hem ${d.pattern.dupattaLength} × ${d.pattern.dupattaWidth} cm, attach borders and corner latkans.`);
  if (d.type === 'saree') s.push(`Saree: finish ${d.pattern.dupattaLength} cm length, fall on the inner hem, pico on the pallu edge.`);
  if (d.motifs.length) s.push(`Embellishment: place ${d.motifs.length} motif(s) per the placement sheet before final assembly where possible.`);
  s.push('Final press, thread trimming, QC against the points-of-measure table (within tolerance).');
  return s;
}

/* ---------------------------------------------------------------- exports */
const esc = (v: unknown) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const csvCell = (v: unknown) => {
  const t = String(v);
  // guard against spreadsheet formula injection
  const safe = /^[=+\-@]/.test(t) && !/^-?\d/.test(t) ? `'${t}` : t;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export interface TechPack { design: Design; base: Size; poms: POM[]; lines: BomLine[]; cost: CostSheet; steps: string[] }

export function buildTechPack(d: Design, opts: { labourPerHour?: number; marginPct?: number; rates?: Record<number, number> } = {}): TechPack {
  const lines = bom(d).map((l, i) => (opts.rates?.[i] !== undefined ? { ...l, rate: opts.rates[i] } : l));
  return { design: d, base: baseSize(d), poms: pomTable(d), lines, cost: costSheet(lines, d, opts.labourPerHour, opts.marginPct), steps: constructionSteps(d) };
}

export function techPackCSV(t: TechPack): string {
  const rows: unknown[][] = [];
  rows.push(['Tech pack', t.design.name], ['Style type', t.design.type], ['Base size', t.base], []);
  rows.push(['POINTS OF MEASURE (cm)'], ['Code', 'Point', 'How to measure', 'Tol ±', ...SIZES]);
  for (const p of t.poms) rows.push([p.code, p.name, p.how, p.tol, ...SIZES.map((s) => p.values[s])]);
  rows.push([], ['BILL OF MATERIALS'], ['Section', 'Item', 'Spec', 'Qty', 'Unit', 'Rate ₹', 'Amount ₹', 'Placement']);
  for (const l of t.lines) rows.push([l.section, l.item, l.spec, l.qty, l.unit, l.rate, Math.round(l.qty * l.rate), l.placement]);
  rows.push([], ['COST'], ['Materials', t.cost.materials], ['Labour', t.cost.labour], ['Embellishment labour', t.cost.embellishLabour], ['Overhead', t.cost.overhead], ['Total cost', t.cost.total], ['Suggested retail (incl. GST)', t.cost.suggestedRetail]);
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

export function techPackHTML(t: TechPack, images: { label: string; dataUrl: string }[] = []): string {
  const d = t.design;
  const sw = (c: string) => `<span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${esc(c)};border:1px solid #0002;vertical-align:middle"></span>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(d.name)} — Tech pack</title>
<style>
body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#1d1b19;margin:28px;font-size:12px}
h1{font-family:Georgia,serif;font-weight:500;margin:0;font-size:26px} h2{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#8a6a35;margin:26px 0 8px;border-bottom:1px solid #e6dfd3;padding-bottom:4px}
table{border-collapse:collapse;width:100%} th,td{border:1px solid #e6dfd3;padding:5px 6px;text-align:left;vertical-align:top} th{background:#f7f3ec;font-weight:600}
td.n{text-align:right;font-variant-numeric:tabular-nums} .base{background:#fff4dc;font-weight:600} .meta td{border:none;padding:2px 12px 2px 0}
.imgs{display:flex;gap:12px;flex-wrap:wrap} .imgs figure{margin:0} .imgs img{height:260px;border:1px solid #e6dfd3;border-radius:6px} figcaption{color:#666;margin-top:4px}
@media print{body{margin:12mm} h2{break-after:avoid} table{break-inside:auto} tr{break-inside:avoid}}
</style></head><body>
<h1>${esc(d.name)}</h1>
<table class="meta"><tr><td>Style</td><td><b>${esc(d.type)}</b></td><td>Version</td><td>${esc(d.version)}</td><td>Base size</td><td><b>${t.base}</b></td><td>Date</td><td>${new Date(d.updatedAt).toISOString().slice(0, 10)}</td></tr></table>
${images.length ? `<h2>Views</h2><div class="imgs">${images.map((i) => `<figure><img src="${esc(i.dataUrl)}"/><figcaption>${esc(i.label)}</figcaption></figure>`).join('')}</div>` : ''}
<h2>Colour & fabric</h2><table><tr><th>Part</th><th>Fabric</th><th>Colour</th><th>GSM</th><th>Stretch warp/weft</th><th>Work</th></tr>
${(['skirt', 'blouse', 'dupatta', 'lining'] as FabricSlot[]).map((k) => { const f = d.fabrics[k]; return `<tr><td>${k}</td><td>${esc(f.name)} <small>${esc(f.sku)}</small></td><td>${sw(f.color)} ${esc(f.color)}</td><td class="n">${f.gsm}</td><td class="n">${f.warpStretch}% / ${f.weftStretch}%</td><td>${esc(f.embroidery)}${f.embroidery !== 'none' ? ` ${sw(f.zari)}` : ''}</td></tr>`; }).join('')}
</table>
${d.colorways?.length ? `<h2>Colorways</h2><table><tr><th>Name</th><th>Skirt</th><th>Blouse</th><th>Dupatta</th><th>Lining</th><th>Zari</th></tr>${d.colorways.map((c) => `<tr><td>${esc(c.name)}</td>${(['skirt', 'blouse', 'dupatta', 'lining'] as FabricSlot[]).map((k) => `<td>${sw(c.colors[k])} ${esc(c.colors[k])}</td>`).join('')}<td>${sw(c.zari)} ${esc(c.zari)}</td></tr>`).join('')}</table>` : ''}
<h2>Points of measure (cm)</h2><table><tr><th>Code</th><th>Point</th><th>How to measure</th><th>Tol ±</th>${SIZES.map((s) => `<th class="${s === t.base ? 'base' : ''}">${s}</th>`).join('')}</tr>
${t.poms.map((p) => `<tr><td>${p.code}</td><td>${esc(p.name)}</td><td>${esc(p.how)}</td><td class="n">${p.tol}</td>${SIZES.map((s) => `<td class="n ${s === t.base ? 'base' : ''}">${p.values[s]}</td>`).join('')}</tr>`).join('')}
</table>
<h2>Bill of materials</h2><table><tr><th>Section</th><th>Item</th><th>Spec</th><th>Qty</th><th>Unit</th><th>Rate ₹</th><th>Amount ₹</th><th>Placement</th></tr>
${t.lines.map((l) => `<tr><td>${l.section}</td><td>${esc(l.item)}</td><td>${esc(l.spec)}</td><td class="n">${l.qty}</td><td>${l.unit}</td><td class="n">${l.rate}</td><td class="n">${Math.round(l.qty * l.rate)}</td><td>${esc(l.placement)}</td></tr>`).join('')}
</table>
<h2>Cost sheet (₹)</h2><table>
<tr><td>Materials</td><td class="n">${t.cost.materials}</td></tr><tr><td>Stitching labour</td><td class="n">${t.cost.labour}</td></tr>
<tr><td>Embellishment labour</td><td class="n">${t.cost.embellishLabour}</td></tr><tr><td>Overhead (10%)</td><td class="n">${t.cost.overhead}</td></tr>
<tr><th>Total cost</th><th class="n">${t.cost.total}</th></tr><tr><td>Suggested retail incl. GST</td><td class="n">${t.cost.suggestedRetail}</td></tr></table>
<h2>Construction</h2><ol>${t.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
<p style="color:#888;margin-top:24px">Generated by Dressmate Studio. Rates are estimates — confirm with your supplier.</p>
</body></html>`;
}
