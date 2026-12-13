import { Body, Design } from './model';
import { fitOn, FitCell } from './fitRun';

/** Full-outfit fit check: every piece on one body, plus how the pieces work together (length, colour, weight). */
export interface PieceFit { design: Design; cells: FitCell[]; score: number; length?: { label: string; gapCm: number; ok: boolean } }
export interface OutfitNote { ok: boolean; title: string; text: string }
export interface OutfitFit { pieces: PieceFit[]; notes: OutfitNote[]; score: number }

const PT: Record<string, number> = { tight: 0, snug: 75, good: 100, loose: 70, 'very loose': 35 };

export function hsl(hex: string) {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
  if (!dd) return { h: 0, s: 0, l };
  const s = dd / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

/** hem gap above the floor (cm, + = above floor) for a skirt/gown/saree on this body */
export function hemGap(d: Design, body: Body) {
  const waistToFloor = body.height * 0.6 + (body.heel ?? 0);
  return Math.round((waistToFloor - d.pattern.skirtLength) * 10) / 10;
}

export function outfitFit(pieces: Design[], body: Body): OutfitFit {
  const out: PieceFit[] = pieces.map((d) => {
    const cells = fitOn(d, body);
    let score = cells.reduce((s, c) => s + PT[c.verdict], 0) / Math.max(1, cells.length) - (cells.some((c) => c.verdict === 'tight') ? 25 : 0);
    let length: PieceFit['length'];
    if (d.type !== 'blouse') {
      const gap = hemGap(d, body);
      const ok = gap >= -1 && gap <= 8;
      length = { gapCm: gap, ok, label: gap < -1 ? `Drags ${Math.abs(gap).toFixed(0)} cm on the floor` : gap <= 2 ? 'Floor length' : gap <= 8 ? 'Ankle length' : `Ends ${gap.toFixed(0)} cm above the floor` };
      if (!ok) score -= 10;
    }
    return { design: d, cells, score: Math.max(0, Math.round(score)), length };
  });

  const notes: OutfitNote[] = [];
  // colours: main colour of each piece (blouse colour for blouses, skirt colour otherwise)
  const main = pieces.map((d) => (d.type === 'blouse' ? d.fabrics.blouse.color : d.fabrics.skirt.color));
  if (pieces.length >= 2) {
    const hs = main.map(hsl);
    let worst = 0;
    for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
      if (hs[i].s < 0.15 || hs[j].s < 0.15) continue; // neutrals go with anything
      const dh = Math.min(Math.abs(hs[i].h - hs[j].h), 360 - Math.abs(hs[i].h - hs[j].h));
      // clashes: hues that are neither close (analogous) nor near-opposite (complementary)
      const clash = dh > 40 && dh < 140 ? 1 - Math.abs(dh - 90) / 50 : 0;
      worst = Math.max(worst, clash);
    }
    notes.push(worst > 0.4
      ? { ok: false, title: 'Colours fight a little', text: 'Two pieces sit at an awkward distance on the colour wheel. Move one closer, or make one a neutral or its opposite colour.' }
      : { ok: true, title: 'Colours work together', text: 'The pieces are close, opposite or neutral on the colour wheel, so they read as one look.' });
    const ls = hs.map((x) => x.l);
    if (Math.max(...ls) - Math.min(...ls) < 0.08 && hs.every((x) => x.s > 0.2)) notes.push({ ok: false, title: 'Low contrast', text: 'All pieces are the same lightness. A lighter or darker piece gives the outfit shape in photos.' });
  }
  // weight: a heavy drape over a light top pulls the shoulder
  const tops = pieces.filter((d) => d.type === 'blouse' || d.type === 'lehenga');
  const drape = pieces.find((d) => d.type === 'lehenga' || d.type === 'saree');
  if (drape && tops.length) {
    const dg = drape.fabrics.dupatta.gsm, tg = Math.min(...tops.map((t) => t.fabrics.blouse.gsm));
    notes.push(dg > tg * 1.6
      ? { ok: false, title: 'Heavy drape on a light top', text: `The ${drape.type === 'saree' ? 'pallu' : 'dupatta'} (${dg} gsm) is much heavier than the blouse (${tg} gsm). Pin it at the shoulder or choose a lighter drape.` }
      : { ok: true, title: 'Drape and top balance', text: 'The drape is not heavier than the top can hold.' });
  }
  const tightAny = out.some((p) => p.cells.some((c) => c.verdict === 'tight'));
  if (tightAny) notes.push({ ok: false, title: 'Something is tight', text: 'At least one fit point has less room than the body. Add ease or go up a size for that piece.' });

  const base = out.reduce((s, p) => s + p.score, 0) / Math.max(1, out.length);
  const pen = notes.filter((n) => !n.ok).length * 6;
  return { pieces: out, notes, score: Math.max(0, Math.round(base - pen)) };
}
