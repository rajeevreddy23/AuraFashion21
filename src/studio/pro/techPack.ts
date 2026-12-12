/**
 * Tech pack generator (the production package from Browzwear / Optitex / Style3D):
 * points of measure graded across sizes with tolerances, bill of materials with fabric metres and weight
 * from the marker, trims and accessories, and construction steps. Exports as CSV.
 */
import { Design, gradeDesign, SIZES, Size, TRIMS, baseSize, buildPieces, offsetPolygon } from '../model';
import { area, round1 } from './geometry';
import { buildMarker, DEFAULT_MARKER } from './marker';
import { seamLengths } from './seams';

export interface POM { code: string; label: string; tol: number; values: Record<Size, number> }
export interface BOMLine { item: string; detail: string; qty: number; unit: string; note?: string }
export interface TechPack { title: string; base: Size; poms: POM[]; bom: BOMLine[]; steps: string[]; fabricWidth: number }

function measures(d: Design) {
  const L = seamLengths(d);
  const p = d.pattern;
  const hemCirc = (d.body.hip + 40) * (1 + p.flare * 5);
  return {
    A: d.body.bust + p.ease * 4,
    B: d.body.waist + p.ease * 4,
    C: d.body.waist + 2,
    D: d.body.shoulder,
    E: p.blouseLength,
    F: p.sleeveLength,
    G: d.body.bicep + 5,
    H: L.frontArmhole + L.backArmhole,
    I: p.neckDepthFront,
    J: p.neckDepthBack,
    K: p.skirtLength,
    M: hemCirc,
  };
}

const POM_DEF: { code: keyof ReturnType<typeof measures>; label: string; tol: number; skirt?: boolean; top?: boolean }[] = [
  { code: 'A', label: 'Blouse chest (garment)', tol: 1, top: true },
  { code: 'B', label: 'Blouse waist (garment)', tol: 1, top: true },
  { code: 'D', label: 'Across shoulder', tol: 0.5, top: true },
  { code: 'E', label: 'Blouse length, HPS to hem', tol: 0.5, top: true },
  { code: 'F', label: 'Sleeve length', tol: 0.5, top: true },
  { code: 'G', label: 'Sleeve bicep (garment)', tol: 0.5, top: true },
  { code: 'H', label: 'Armhole, curved', tol: 0.5, top: true },
  { code: 'I', label: 'Front neck depth', tol: 0.3, top: true },
  { code: 'J', label: 'Back neck depth', tol: 0.3, top: true },
  { code: 'C', label: 'Skirt waistband', tol: 1, skirt: true },
  { code: 'K', label: 'Skirt length', tol: 1, skirt: true },
  { code: 'M', label: 'Hem circumference', tol: 3, skirt: true },
];

export function buildTechPack(d: Design, fabricWidth = 112): TechPack {
  const base = baseSize(d);
  const bi = SIZES.indexOf(base);
  const hasSkirt = d.type !== 'blouse' && d.pattern.skirtLength > 0;
  const graded = SIZES.map((s, i) => [s, measures(gradeDesign(d, i - bi))] as const);
  const poms: POM[] = POM_DEF.filter((x) => !x.skirt || hasSkirt).map((x) => ({
    code: x.code, label: x.label, tol: x.tol,
    values: Object.fromEntries(graded.map(([s, m]) => [s, round1(m[x.code])])) as Record<Size, number>,
  }));

  const pieces = buildPieces(d);
  const bom: BOMLine[] = [];
  const fabricParts: { part: 'blouse' | 'skirt' | 'dupatta' | 'lining'; keys: ('front' | 'back' | 'sleeve' | 'skirt' | 'dupatta')[] }[] = [
    { part: 'blouse', keys: ['front', 'back', 'sleeve'] },
    ...(hasSkirt ? [{ part: 'skirt' as const, keys: ['skirt' as const] }, { part: 'lining' as const, keys: ['skirt' as const] }] : []),
    ...(d.type !== 'blouse' ? [{ part: 'dupatta' as const, keys: ['dupatta' as const] }] : []),
  ];
  for (const fp of fabricParts) {
    const f = d.fabrics[fp.part];
    const width = fp.part === 'dupatta' ? Math.max(fabricWidth, d.pattern.dupattaWidth + 4) : fabricWidth;
    const m = buildMarker(d, { ...DEFAULT_MARKER, fabricWidth: width, sizes: [base], parts: fp.keys, seam: d.pattern.seam });
    const pieceArea = pieces.filter((p) => fp.keys.includes(p.key)).reduce((s, p) => {
      const out = p.key === 'dupatta' ? p.outline.map((q) => ({ x: q.x * 4, y: q.y * 4 })) : p.outline;
      return s + area(offsetPolygon(out, d.pattern.seam)) * p.cut;
    }, 0);
    const grams = Math.round((pieceArea / 10000) * f.gsm);
    bom.push({ item: `${fp.part[0].toUpperCase()}${fp.part.slice(1)} fabric`, detail: `${f.name} (${f.sku}), ${f.color}, ${width} cm wide`, qty: m.metres, unit: 'm', note: `${m.utilisation}% marker use, about ${grams} g` });
  }
  for (const t of d.trims) {
    const tr = TRIMS.find((x) => x.id === t);
    if (tr) bom.push({ item: 'Trim', detail: tr.name, qty: hasSkirt ? round1(((d.body.hip + 40) * (1 + d.pattern.flare * 5)) / 100 + 0.5) : 1.5, unit: 'm', note: 'hem and border, 0.5 m spare' });
  }
  bom.push({ item: 'Thread', detail: 'Polyester core-spun, matched to blouse', qty: 2, unit: 'cones' });
  bom.push({ item: 'Hooks and eyes', detail: 'Blouse front or back closure', qty: Math.max(6, Math.round(d.pattern.blouseLength / 4)), unit: 'pairs' });
  if (hasSkirt) bom.push({ item: 'Closure', detail: 'Concealed zip 18 cm or drawstring with latkans', qty: 1, unit: 'pc' });
  for (const a of d.accessories ?? []) bom.push({ item: 'Accessory', detail: `${a.kind} in ${a.metal}, bead ${a.bead} mm`, qty: a.size, unit: a.kind === 'buttons' ? 'pcs' : 'cm' });
  for (const m of d.motifs) bom.push({ item: 'Embellishment', detail: `${m.technique} ${m.shape} motif on ${m.zone}, ${m.sizeCm} cm every ${m.spacingCm} cm`, qty: 1, unit: 'zone' });

  const steps = [
    'Cut all pieces on grain as per the marker; transfer notches, darts and pleat marks.',
    'Stay-stitch necklines and armholes 0.6 cm from the edge.',
    ...(d.pattern.dartIntake !== 0 ? [`Sew front waist darts (${d.pattern.dartIntake ?? 2.4} cm intake, ${d.pattern.dartLength ?? 9} cm long); press toward centre.`] : []),
    'Join shoulder seams, easing the back into the front; press open.',
    'Set sleeves: match cap notch to shoulder seam and ease the cap evenly.',
    'Close side and sleeve seams in one pass; finish seam allowances (overlock or Hong Kong finish).',
    'Face or bind the neckline; under-stitch the facing.',
    'Attach hooks and eyes; hem the sleeves and blouse.',
    ...(hasSkirt ? [
      `Join ${d.pattern.kaliCount} kalis; ${d.pattern.pleats ? `fold ${d.pattern.pleats} box pleats per panel and stitch down 12 cm; ` : ''}attach lining at the waist.`,
      'Attach waistband with zip or drawstring channel; hang 24 h before hemming.',
      'Level and hem; attach border trim.',
    ] : []),
    ...(d.motifs.length ? ['Embellish motif zones before final assembly where possible.'] : []),
    'Final press, measure against the POM table within tolerance, and tag.',
  ];
  return { title: d.name, base, poms, bom, steps, fabricWidth };
}

const csvCell = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function techPackCSV(tp: TechPack): string {
  const rows: (string | number)[][] = [];
  rows.push([`Tech pack: ${tp.title}`, `Base size ${tp.base}`]);
  rows.push([]);
  rows.push(['POINTS OF MEASURE (cm)']);
  rows.push(['Code', 'Point of measure', 'Tol +/-', ...SIZES]);
  for (const p of tp.poms) rows.push([p.code, p.label, p.tol, ...SIZES.map((s) => p.values[s])]);
  rows.push([]);
  rows.push(['BILL OF MATERIALS']);
  rows.push(['Item', 'Detail', 'Qty', 'Unit', 'Note']);
  for (const b of tp.bom) rows.push([b.item, b.detail, b.qty, b.unit, b.note ?? '']);
  rows.push([]);
  rows.push(['CONSTRUCTION']);
  tp.steps.forEach((s, i) => rows.push([i + 1, s]));
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}
