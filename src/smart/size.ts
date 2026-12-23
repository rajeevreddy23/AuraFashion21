/** Size finder: compares saved body measurements (cm) with the size guide (inches). Pure and unit-tested. */
export const SIZE_CHART: { size: string; bust: number; waist: number; length: number }[] = [
  { size: 'XS', bust: 32, waist: 26, length: 41 }, { size: 'S', bust: 34, waist: 28, length: 42 }, { size: 'M', bust: 36, waist: 30, length: 42 },
  { size: 'L', bust: 38, waist: 32, length: 43 }, { size: 'XL', bust: 40, waist: 34, length: 43 }, { size: 'XXL', bust: 42, waist: 36, length: 44 },
];
export interface SizeAdvice { size: string | null; kind: 'fit' | 'free' | 'custom'; note: string }
/** The app starts everyone on the same sample body. Until those numbers change, nobody has measured anything. */
export const measured = (b: { bust: number; waist: number }) => !(b.bust === 88 && b.waist === 72);
/** Half an inch of ease is still comfortable in woven ethnic wear. */
const EASE = 0.5;

export function adviseSize(body: { bust: number; waist: number }, offered: string[]): SizeAdvice {
  const free = offered.find((s) => /^free/i.test(s));
  if (free) return { size: free, kind: 'free', note: offered.includes('Custom') ? 'One size drapes to fit. Pick Custom to have the blouse stitched to you.' : 'One size, drapes to fit.' };
  const custom = offered.includes('Custom');
  if (!(body.bust > 0) || !(body.waist > 0)) return { size: null, kind: 'custom', note: 'Add your bust and waist in Account to get a size.' };
  const bust = body.bust / 2.54, waist = body.waist / 2.54;
  const i = SIZE_CHART.findIndex((r) => r.bust + EASE >= bust && r.waist + EASE >= waist);
  const need = i < 0 ? null : SIZE_CHART.slice(i).find((r) => offered.includes(r.size));
  if (!need) return { size: custom ? 'Custom' : null, kind: 'custom', note: custom ? 'You are between or beyond the standard sizes. Custom is cut to your measurements.' : 'This piece does not come in your size. Ask a boutique to stitch it for you.' };
  if (need.size !== SIZE_CHART[i].size) return { size: need.size, kind: 'fit', note: `${SIZE_CHART[i].size} is not offered here. ${need.size} is the next size up and can be taken in.` };
  const byBust = SIZE_CHART.findIndex((r) => r.bust + EASE >= bust), byWaist = SIZE_CHART.findIndex((r) => r.waist + EASE >= waist);
  const note = byBust === byWaist ? 'Bust and waist both match this size.' : byBust > byWaist ? 'Chosen for your bust. The waist can be taken in.' : 'Chosen for your waist. The bust will sit a little easy.';
  return { size: need.size, kind: 'fit', note };
}
