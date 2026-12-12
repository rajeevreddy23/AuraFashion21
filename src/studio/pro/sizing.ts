/**
 * Size chart and size recommender. Standard women's body chart graded 4 cm per size around M (bust 88),
 * with Indian, UK, US and EU labels, plus the closest size for a body and how well it fits.
 */
import type { Body, Size } from '../model';
import { SIZES } from '../model';

export interface SizeRow { size: Size; IN: number; UK: number; US: number; EU: number; bust: number; waist: number; hip: number }

export const SIZE_CHART: SizeRow[] = SIZES.map((size, i) => {
  const step = i - 2; // M is index 2
  return { size, IN: 34 + i * 2, UK: 6 + i * 2, US: 2 + i * 2, EU: 34 + i * 2, bust: 88 + step * 4, waist: 72 + step * 4, hip: 96 + step * 4 };
});

export interface SizeAdvice { size: Size; score: number; byZone: { zone: 'bust' | 'waist' | 'hip'; diff: number }[]; note: string; alt?: Size }

/** closest size, weighting bust highest for tops and hip for skirts */
export function recommendSize(b: Pick<Body, 'bust' | 'waist' | 'hip'>, focus: 'top' | 'bottom' | 'dress' = 'dress'): SizeAdvice {
  const w = focus === 'top' ? { bust: 0.6, waist: 0.3, hip: 0.1 } : focus === 'bottom' ? { bust: 0.1, waist: 0.4, hip: 0.5 } : { bust: 0.4, waist: 0.3, hip: 0.3 };
  const scored = SIZE_CHART.map((r) => {
    const byZone = (['bust', 'waist', 'hip'] as const).map((zone) => ({ zone, diff: Math.round((b[zone] - r[zone]) * 10) / 10 }));
    const cost = byZone.reduce((s, z) => s + Math.abs(z.diff) * w[z.zone], 0);
    return { r, byZone, cost };
  }).sort((a, c) => a.cost - c.cost);
  const best = scored[0], next = scored[1];
  const score = Math.max(0, Math.min(100, Math.round(100 - best.cost * 6)));
  const big = best.byZone.filter((z) => Math.abs(z.diff) >= 3);
  const note = big.length
    ? `Size ${best.r.size} fits overall; ${big.map((z) => `${z.zone} is ${Math.abs(z.diff)} cm ${z.diff > 0 ? 'bigger' : 'smaller'}`).join(', ')}, so alter there or choose made to measure`
    : `Size ${best.r.size} fits within 3 cm everywhere`;
  return { size: best.r.size, score, byZone: best.byZone, note, alt: next.cost - best.cost < 1.5 ? next.r.size : undefined };
}
