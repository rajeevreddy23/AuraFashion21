/**
 * Size-run fit sessions: put every graded size of the garment on any body and read the ease at each
 * fit point (garment minus body circumference), with a verdict and a recommended size.
 * Pure functions, unit-tested in tests/studioPro.test.ts.
 */
import { Body, Design, gradeDesign, baseSize, SIZES, Size } from './model';

export type Verdict = 'tight' | 'snug' | 'good' | 'loose' | 'very loose';
export interface FitCell { point: string; garment: number; body: number; ease: number; verdict: Verdict }
export interface FitRow { size: Size; cells: FitCell[]; score: number }

/** ease ranges (cm) per point for a fitted Indian blouse + flared skirt */
const RANGES: Record<string, { snug: number; good: number; loose: number }> = {
  Bust: { snug: 2, good: 7, loose: 12 },
  Waist: { snug: 1.5, good: 6, loose: 10 },
  Hip: { snug: 3, good: 14, loose: 40 },
  Bicep: { snug: 2, good: 6, loose: 10 },
  Shoulder: { snug: -0.5, good: 1.5, loose: 3 },
};

export function verdictFor(point: string, ease: number): Verdict {
  const r = RANGES[point] ?? RANGES.Bust;
  if (ease < 0) return 'tight';
  if (ease < r.snug) return 'snug';
  if (ease <= r.good) return 'good';
  if (ease <= r.loose) return 'loose';
  return 'very loose';
}

export const VERDICT_COLOR: Record<Verdict, string> = { tight: '#D64545', snug: '#E3A33B', good: '#3E9C5A', loose: '#4C86C6', 'very loose': '#7B5EA7' };

function garmentCirc(d: Design) {
  const p = d.pattern, b = d.body;
  return { Bust: b.bust + p.ease * 4 + 2, Waist: b.waist + p.ease * 4 + 1, Hip: b.hip + p.ease * 4 + 4 + p.flare * 8, Bicep: b.bicep + 5, Shoulder: b.shoulder };
}

/** fit of one garment size on one body */
export function fitOn(garment: Design, body: Body): FitCell[] {
  const g = garmentCirc(garment);
  const points: (keyof typeof g)[] = garment.type === 'blouse' || garment.type === 'saree' ? ['Bust', 'Waist', 'Bicep', 'Shoulder'] : ['Bust', 'Waist', 'Hip', 'Bicep', 'Shoulder'];
  const bodyOf = { Bust: body.bust, Waist: body.waist, Hip: body.hip, Bicep: body.bicep, Shoulder: body.shoulder };
  return points.map((pt) => {
    const ease = Math.round((g[pt] - bodyOf[pt]) * 10) / 10;
    return { point: pt, garment: Math.round(g[pt] * 10) / 10, body: bodyOf[pt], ease, verdict: verdictFor(pt, ease) };
  });
}

const SCORE: Record<Verdict, number> = { tight: 0, snug: 75, good: 100, loose: 70, 'very loose': 35 };

/** every size of the garment on the given body (default: the design's own body) */
export function sizeRun(d: Design, body: Body = d.body): FitRow[] {
  const base = SIZES.indexOf(baseSize(d));
  return SIZES.map((size, i) => {
    const cells = fitOn(gradeDesign(d, i - base), body);
    // a single tight point ruins the fit, so it weighs more than a loose one
    const score = Math.round(cells.reduce((s, c) => s + SCORE[c.verdict], 0) / cells.length - (cells.some((c) => c.verdict === 'tight') ? 25 : 0));
    return { size, cells, score: Math.max(0, score) };
  });
}

export function recommendSize(rows: FitRow[]): Size {
  return rows.reduce((best, r) => (r.score > best.score ? r : best), rows[0]).size;
}

/** body of a standard size (graded from the design's base body) — for "garment size M on body size L" checks */
export function bodyOfSize(d: Design, size: Size): Body {
  const steps = SIZES.indexOf(size) - SIZES.indexOf(baseSize(d));
  return gradeDesign(d, steps).body;
}
