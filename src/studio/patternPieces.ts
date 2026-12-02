/**
 * Flat pattern pieces (CLO3D-style 2D pattern window).
 * Every garment is broken into the real pieces a tailor would cut: bodice halves, back, sleeves, collar,
 * facings, cuffs, yoke, waistband, skirt kalis / tiers, trouser legs, dupatta.
 * Geometry is in cm (piece-local, origin top-left) and drawn at U px per cm.
 */
import type { GarmentSpec, PartKey, PiecePlace } from '@/sketch/types';
import type { Design } from './model';

export const U = 3.6; // px per cm on screen

export interface PatternPiece {
  id: string;
  label: string;
  group: string; // shown in the piece list
  part: PartKey; // which 2D/3D part this piece belongs to
  kind: 'bodice' | 'back' | 'sleeve' | 'collar' | 'facing' | 'cuff' | 'yoke' | 'waistband' | 'skirt' | 'tier' | 'pants' | 'dupatta';
  w: number; // cm
  h: number; // cm
  d: string; // outline, px
  inner: { d: string; dash?: string }[]; // darts, notches, fold & placket lines, px
  cut: string; // "Cut 1", "Cut 2", "Cut on fold"
  /** skirt panels: x advance when the next panel is laid upside-down to interlock (cm) */
  nest?: number;
}

type Pt = [number, number];
const px = (n: number) => Math.round(n * U * 10) / 10;
const P = ([x, y]: Pt) => `${px(x)},${px(y)}`;

/** Simple path language in cm: points, with 'q' segments [ctrl, end]. */
function path(start: Pt, ...segs: (Pt | { q: Pt; to: Pt } | { c: [Pt, Pt]; to: Pt })[]) {
  let d = `M${P(start)}`;
  for (const s of segs) {
    if (Array.isArray(s)) d += ` L${P(s)}`;
    else if ('q' in s) d += ` Q${P(s.q)} ${P(s.to)}`;
    else d += ` C${P(s.c[0])} ${P(s.c[1])} ${P(s.to)}`;
  }
  return d + ' Z';
}
const line = (a: Pt, b: Pt) => `M${P(a)} L${P(b)}`;
const mirror = (pts: Pt[], w: number): Pt[] => pts.map(([x, y]) => [w - x, y]);

interface Ctx { spec: GarmentSpec; d: Design }

function hasTop(t: GarmentSpec['template']) { return t !== 'trousers' && t !== 'skirt'; }
function skirtKind(t: GarmentSpec['template']) {
  return ['lehenga', 'gown', 'anarkali', 'western', 'skirt', 'coord', 'saree', 'kurti', 'salwar', 'bodycon'].includes(t);
}
function pantsKind(t: GarmentSpec['template']) { return ['salwar', 'trousers', 'coord_pants', 'jumpsuit'].includes(t); }

/* ------------------------------------------------------------------ bodice */
function bodice({ spec, d }: Ctx): PatternPiece[] {
  const b = d.body;
  const p = d.pattern;
  const male = d.sex === 'm';
  const L = Math.max(14, p.blouseLength);
  const ease = Math.max(0, p.ease) * 2;
  const W = b.bust / 4 + 1.5 + ease; // half front width at bust
  const wW = Math.min(W, b.waist / 4 + 2.5 + ease);
  const sh = b.shoulder / 2;
  const nw = spec.neckline === 'boat' ? 11 : spec.neckline === 'high' || spec.neckline === 'closed' ? 6.5 : 7.5;
  const nd = Math.min(p.neckDepthFront, L * 0.55);
  const ndB = Math.min(spec.neckline === 'halter' ? 2 : Math.max(2.5, p.neckDepthBack * 0.5), L * 0.5);
  const armD = Math.min(L * 0.62, b.bust / 4 - 1.5);
  const shirt = spec.template === 'shirt';
  const plk = shirt ? 2.5 : 0; // button placket extension
  const hipFlare = L > 45 ? Math.min(10, (b.hip - b.waist) / 4 + 1) : 0;
  const hemW = wW + hipFlare;

  // front half: x=0 centre front (placket edge for shirts)
  const frontPts = (w: number, mirrorX: boolean) => {
    const m = (q: Pt): Pt => (mirrorX ? [w - q[0], q[1]] : q);
    const segs: (Pt | { q: Pt; to: Pt })[] = [];
    // from CF neck
    if (spec.neckline === 'v' || spec.neckline === 'deep_u') segs.push(m([nw + plk, 0]));
    else segs.push({ q: m([plk + nw * (spec.neckline === 'square' ? 1 : 0.9), nd * (spec.neckline === 'square' ? 1 : 0.92)]), to: m([nw + plk, 0]) });
    segs.push(m([sh + plk, 4]));
    segs.push({ q: m([W + plk - 3.5, armD - 6]), to: m([W + plk, armD]) });
    segs.push(m([wW + plk, Math.min(L, 40)]));
    if (L > 40) segs.push(m([hemW + plk, L]));
    segs.push(m([0, L]));
    return path(m([0, nd]), ...segs);
  };
  const fwW = Math.max(W, hemW) + plk + 0.5;
  const dart = (mirrorX: boolean) => {
    if (male || shirt) return [] as { d: string; dash?: string }[];
    const m = (q: Pt): Pt => (mirrorX ? [fwW - q[0], q[1]] : q);
    const apex: Pt = [plk + W * 0.45, armD - 1];
    return [
      { d: `M${P(m([W + plk - 0.4, armD + 5]))} L${P(m(apex))} L${P(m([W + plk - 0.2, armD + 8]))}` },
      { d: `M${P(m([plk + W * 0.45 - 1.2, Math.min(L, 40)]))} L${P(m([plk + W * 0.45, armD + 3]))} L${P(m([plk + W * 0.45 + 1.2, Math.min(L, 40)]))}` },
    ];
  };
  const placket = (mirrorX: boolean) => {
    if (!shirt) return [];
    const x = mirrorX ? fwW - plk : plk;
    const out: { d: string; dash?: string }[] = [{ d: line([x, nd], [x, L]), dash: '6 4' }];
    const r = px(0.6);
    for (let y = nd + 3; y < L - 3; y += 9) out.push({ d: `M${px(x) - r},${px(y)} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`, dash: undefined });
    return out;
  };
  const grain = (w: number) => ({ d: line([w / 2, L * 0.2], [w / 2, L * 0.8]), dash: undefined });
  const lab = spec.template === 'kurti' || spec.template === 'anarkali' ? 'Kurta' : shirt ? 'Shirt' : spec.template === 'crop_top' || spec.template === 'coord' || spec.template === 'coord_pants' ? 'Top' : 'Blouse';

  const out: PatternPiece[] = [
    { id: 'front-r', label: `${lab} front (right)`, group: 'Bodice', part: 'top', kind: 'bodice', w: fwW, h: L, d: frontPts(fwW, false), inner: [...dart(false), ...placket(false), grain(fwW)], cut: 'Cut 1' },
    { id: 'front-l', label: `${lab} front (left)`, group: 'Bodice', part: 'top', kind: 'bodice', w: fwW, h: L, d: frontPts(fwW, true), inner: [...dart(true), ...placket(true), grain(fwW)], cut: 'Cut 1' },
  ];
  // back, cut on fold, drawn full width
  const BW = W - 0.5;
  const half: Pt[] = [[sh, 4 - (shirt ? 1 : 0)], [BW, armD]];
  const bw = 2 * Math.max(BW, hemW) + 1;
  const cx = bw / 2;
  const backD = path(
    [cx - nw, 0],
    { q: [cx, ndB * 1.1], to: [cx + nw, 0] },
    [cx + half[0][0], half[0][1]],
    { q: [cx + BW - 3, armD - 6], to: [cx + BW, armD] },
    [cx + wW, Math.min(L, 40)],
    ...(L > 40 ? [[cx + hemW, L] as Pt] : []),
    ...(L > 40 ? [[cx - hemW, L] as Pt] : []),
    [cx - wW, Math.min(L, 40)],
    [cx - BW, armD],
    { q: [cx - BW + 3, armD - 6], to: [cx - half[0][0], half[0][1]] },
  );
  const backInner: { d: string; dash?: string }[] = [{ d: line([cx, 1], [cx, L - 1]), dash: '10 4 2 4' }];
  if (!male && !shirt) {
    for (const s of [-1, 1]) backInner.push({ d: `M${P([cx + s * BW * 0.45 - 1.2, Math.min(L, 40)])} L${P([cx + s * BW * 0.45, armD - 2])} L${P([cx + s * BW * 0.45 + 1.2, Math.min(L, 40)])}` });
  }
  out.push({ id: 'back', label: `${lab} back`, group: 'Bodice', part: 'top', kind: 'back', w: bw, h: L, d: backD, inner: backInner, cut: 'Cut on fold' });
  // neck facing
  out.push({
    id: 'facing', label: 'Neck facing', group: 'Neck & collar', part: 'collar', kind: 'facing', w: nw * 2 + 8, h: nd + 5,
    d: path([0, 0], [4, 0], { q: [nw + 4, nd * 2], to: [nw * 2 + 4, 0] }, [nw * 2 + 8, 0], { q: [nw + 4, nd * 2 + 9], to: [0, 0] }),
    inner: [], cut: 'Cut 2',
  });
  if (shirt) {
    out.push({ id: 'yoke', label: 'Back yoke', group: 'Bodice', part: 'top', kind: 'yoke', w: b.shoulder + 4, h: 11,
      d: path([0, 4], { q: [(b.shoulder + 4) / 2, -1], to: [b.shoulder + 4, 4] }, [b.shoulder + 4, 11], [0, 11]), inner: [], cut: 'Cut 2' });
  }
  return out;
}

/* ------------------------------------------------------------------ sleeves */
function sleeves({ spec, d }: Ctx): PatternPiece[] {
  const p = d.pattern;
  const sl = p.sleeveLength;
  if (sl <= 0 || spec.sleeve === 'none') return [];
  const b = d.body;
  const puff = spec.sleeve === 'puff';
  const bell = spec.sleeve === 'bell';
  const capH = puff ? 15 : 11;
  const sw = b.bicep * 1.18 + 3 + (puff ? 10 : 0);
  const full = sl >= 36;
  const hem = bell ? sw * 1.45 : full ? b.bicep * 0.72 + 4 : puff ? sw * 0.7 : sw * 0.94;
  const L = capH + sl;
  const w = Math.max(sw, hem) + 1;
  const cx = w / 2;
  const d0 = path(
    [cx - sw / 2, capH],
    { c: [[cx - sw / 2 + 4, capH - 2], [cx - sw * 0.25, 0]], to: [cx, 0] },
    { c: [[cx + sw * 0.25, 0], [cx + sw / 2 - 4, capH - 2]], to: [cx + sw / 2, capH] },
    [cx + hem / 2, L],
    { q: [cx, L + (bell ? 3 : 1)], to: [cx - hem / 2, L] },
  );
  const pieces: PatternPiece[] = [];
  for (const side of ['l', 'r'] as const) {
    pieces.push({
      id: `sleeve-${side}`, label: `Sleeve (${side === 'l' ? 'left' : 'right'})`, group: 'Sleeves', part: 'sleeves', kind: 'sleeve', w, h: L + 1, d: d0,
      inner: [
        { d: line([cx, capH * 0.6], [cx, L - 3]) },
        { d: `M${P([cx - 0.6, 0])} L${P([cx, 1.2])} L${P([cx + 0.6, 0])}` }, // shoulder notch
        ...(puff ? [{ d: line([cx - sw * 0.3, 2.5], [cx + sw * 0.3, 2.5]), dash: '3 3' }] : []),
      ],
      cut: 'Cut 1',
    });
  }
  if (full && (spec.template === 'shirt' || spec.collar === 'shirt')) {
    for (const side of ['l', 'r'] as const) {
      pieces.push({ id: `cuff-${side}`, label: `Cuff (${side === 'l' ? 'left' : 'right'})`, group: 'Sleeves', part: 'sleeves', kind: 'cuff', w: 26, h: 7,
        d: path([1, 0], [25, 0], { q: [26, 0], to: [26, 1] }, [26, 7], [0, 7], [0, 1], { q: [0, 0], to: [1, 0] }), inner: [{ d: line([0, 3.5], [26, 3.5]), dash: '8 3 2 3' }], cut: 'Cut 2' });
    }
  }
  return pieces;
}

/* ------------------------------------------------------------------ collar */
function collar({ spec, d }: Ctx): PatternPiece[] {
  const neck = d.body.bust * 0.42;
  switch (spec.collar) {
    case 'mandarin':
      return [{ id: 'collar', label: 'Mandarin collar', group: 'Neck & collar', part: 'collar', kind: 'collar', w: neck / 2 + 2, h: 5,
        d: path([0, 1.2], { q: [neck / 4, 0], to: [neck / 2, 0.5] }, { q: [neck / 2 + 2, 0.6], to: [neck / 2 + 1.5, 4] }, { q: [neck / 4, 5], to: [0, 5] }),
        inner: [{ d: line([0, 0], [0, 5]), dash: '10 4 2 4' }], cut: 'Cut 2 on fold' }];
    case 'peter_pan':
      return (['l', 'r'] as const).map((s) => ({ id: `collar-${s}`, label: `Peter Pan collar (${s === 'l' ? 'left' : 'right'})`, group: 'Neck & collar', part: 'collar' as PartKey, kind: 'collar' as const, w: 18, h: 10,
        d: path([0, 0], { q: [9, 4], to: [18, 0] }, { q: [19, 10], to: [8, 10] }, { q: [0, 9], to: [0, 0] }), inner: [], cut: 'Cut 2' }));
    case 'shirt':
      return [
        { id: 'collar', label: 'Shirt collar', group: 'Neck & collar', part: 'collar', kind: 'collar', w: neck / 2 + 5, h: 8,
          d: path([0, 1], { q: [neck / 4, 2], to: [neck / 2, 0] }, [neck / 2 + 5, 8], [0, 8]), inner: [{ d: line([0, 0], [0, 8]), dash: '10 4 2 4' }], cut: 'Cut 2 on fold' },
        { id: 'collar-stand', label: 'Collar stand', group: 'Neck & collar', part: 'collar', kind: 'collar', w: neck / 2 + 3, h: 4,
          d: path([0, 0.8], { q: [neck / 4, 0], to: [neck / 2 + 3, 1.5] }, [neck / 2 + 2, 4], [0, 4]), inner: [], cut: 'Cut 2 on fold' },
      ];
    case 'shawl':
      return [{ id: 'collar', label: 'Shawl collar', group: 'Neck & collar', part: 'collar', kind: 'collar', w: 14, h: 52,
        d: path([0, 0], [6, 0], { q: [14, 26], to: [8, 52] }, [0, 52]), inner: [{ d: line([0, 0], [0, 52]), dash: '10 4 2 4' }], cut: 'Cut 2' }];
    default:
      return [];
  }
}

/* ------------------------------------------------------------------ skirt */
function skirt({ spec, d }: Ctx): PatternPiece[] {
  const p = d.pattern;
  if (p.skirtLength <= 0 || d.hidden.includes('skirt')) return [];
  const b = d.body;
  const L = p.skirtLength;
  const out: PatternPiece[] = [];
  const separate = ['lehenga', 'skirt', 'coord', 'saree'].includes(spec.template);
  if (separate) {
    const wb = b.waist + 6;
    out.push({ id: 'waistband', label: spec.template === 'saree' ? 'Petticoat waistband' : 'Waistband', group: 'Skirt', part: 'bottom', kind: 'waistband', w: wb, h: 8,
      d: path([0, 0], [wb, 0], [wb, 8], [0, 8]), inner: [{ d: line([0, 4], [wb, 4]), dash: '10 4 2 4' }, { d: line([3, 0], [3, 8]) }], cut: 'Cut 1' });
  }
  if (spec.skirt === 'tiered') {
    const t = L / 3;
    const base = b.hip + 10;
    [1, 1.5, 2.2].forEach((m, i) => {
      const w = Math.min(base * m / 2, 140);
      out.push({ id: `tier-${i + 1}`, label: `Tier ${i + 1}`, group: 'Skirt', part: 'bottom', kind: 'tier', w, h: t + 2,
        d: path([0, 0], [w, 0], [w, t + 2], [0, t + 2]), inner: [{ d: line([0, 1.5], [w, 1.5]), dash: '3 3' }], cut: 'Cut 2' });
    });
    return out;
  }
  const n = Math.max(2, Math.min(16, p.kaliCount));
  const waistC = b.waist + 4 + p.ease * 4;
  const hemR = b.hip / (2 * Math.PI) + 8 + p.flare * 42;
  const topW = waistC / n;
  const hemW = (2 * Math.PI * hemR) / n;
  const pleated = spec.skirt === 'pleated';
  const mermaid = spec.skirt === 'mermaid';
  const tw = pleated ? topW * 2.2 : topW;
  const hw = pleated ? Math.max(hemW, tw) : hemW;
  const w = Math.max(tw, hw) + 1;
  const cx = w / 2;
  const kneeY = L * 0.6;
  const kd = mermaid
    ? path([cx - tw / 2, 0], { q: [cx, 0.8], to: [cx + tw / 2, 0] }, [cx + tw * 0.62, L * 0.25], [cx + tw * 0.5, kneeY], [cx + hw / 2, L], { q: [cx, L + 2], to: [cx - hw / 2, L] }, [cx - tw * 0.5, kneeY], [cx - tw * 0.62, L * 0.25])
    : path([cx - tw / 2, 0], { q: [cx, 0.8], to: [cx + tw / 2, 0] }, { q: [cx + (tw / 2 + hw / 2) / 2 + 1, L * 0.5], to: [cx + hw / 2, L] }, { q: [cx, L + 2.5], to: [cx - hw / 2, L] }, { q: [cx - (tw / 2 + hw / 2) / 2 - 1, L * 0.5], to: [cx - tw / 2, 0] });
  const inner: { d: string; dash?: string }[] = [{ d: line([cx, L * 0.15], [cx, L * 0.85]) }];
  if (pleated) for (let i = 1; i < 4; i++) inner.push({ d: line([cx - tw / 2 + (tw * i) / 4, 0], [cx - hw / 2 + (hw * i) / 4, L]), dash: '6 4' });
  const label = spec.template === 'lehenga' ? 'Kali' : spec.template === 'saree' ? 'Petticoat panel' : 'Skirt panel';
  for (let i = 0; i < n; i++) {
    out.push({ id: `kali-${i + 1}`, label: `${label} ${i + 1}`, group: 'Skirt', part: 'bottom', kind: 'skirt', w, h: L + 2.5, d: kd, inner, cut: 'Cut 1', nest: mermaid ? undefined : (tw + hw) / 2 });
  }
  return out;
}

/* ------------------------------------------------------------------ trousers */
function pants({ spec, d }: Ctx): PatternPiece[] {
  if (!d.pants || d.pants === 'none') return [];
  const b = d.body;
  const style = d.pants;
  const L = spec.patternAdj?.pantsLen ?? Math.round(b.height * 0.6);
  const crotch = Math.round(b.hip / 4);
  const salwar = style === 'salwar';
  const out: PatternPiece[] = [];
  for (const back of [false, true]) {
    const hipW = salwar ? b.hip / 2.6 + 8 : b.hip / 4 + (back ? 3 : 1);
    const ext = back ? 9 : 4.5;
    const hem = style === 'palazzo' ? hipW + 8 : style === 'churidar' ? 13 : salwar ? 17 : hipW * 0.72;
    const w = ext + Math.max(hipW, hem) + 2;
    const mid = ext + hipW / 2;
    const dd = path(
      [ext + (back ? 2 : 0), back ? -2 : 0],
      [ext + hipW, 0],
      { q: [ext + hipW + 1.2, crotch * 0.6], to: [ext + hipW + 0.5, crotch] },
      [mid + hem / 2, L],
      [mid - hem / 2, L],
      [0.5, crotch],
      { q: [ext, crotch - 1], to: [ext, crotch - 8] },
    );
    for (const side of ['l', 'r'] as const) {
      out.push({
        id: `pant-${back ? 'b' : 'f'}${side}`, label: `Trouser ${back ? 'back' : 'front'} (${side === 'l' ? 'left' : 'right'})`, group: 'Trousers', part: 'bottom', kind: 'pants',
        w, h: L + 2, d: dd,
        inner: [{ d: line([mid, crotch * 0.6], [mid, L - 5]) }, ...(salwar ? [] : [{ d: `M${P([mid - 1, 0])} L${P([mid, 10])} L${P([mid + 1, 0])}` }]), { d: line([0, crotch + 3], [w, crotch + 3]), dash: '3 4' }],
        cut: 'Cut 1',
      });
    }
  }
  if (!out.length) return out;
  if (!skirtKind(spec.template) || spec.template === 'salwar') {
    const wb = b.waist + 6;
    out.unshift({ id: 'pant-waistband', label: 'Trouser waistband', group: 'Trousers', part: 'bottom', kind: 'waistband', w: wb, h: 8,
      d: path([0, 0], [wb, 0], [wb, 8], [0, 8]), inner: [{ d: line([0, 4], [wb, 4]), dash: '10 4 2 4' }], cut: 'Cut 1' });
  }
  return out;
}

/* ------------------------------------------------------------------ dupatta / saree */
function drape({ spec, d }: Ctx): PatternPiece[] {
  if (spec.template === 'saree') {
    const L = d.pattern.dupattaLength;
    return [{ id: 'saree', label: 'Saree drape (pallu at end)', group: 'Dupatta', part: 'dupatta', kind: 'dupatta', w: 112, h: L,
      d: path([0, 0], [112, 0], [112, L], [0, L]),
      inner: [{ d: line([0, L - 90], [112, L - 90]), dash: '8 4' }, { d: line([4, 0], [4, L]), dash: '3 3' }, { d: line([108, 0], [108, L]), dash: '3 3' }], cut: 'Cut 1' }];
  }
  if (!spec.dupatta || d.hidden.includes('dupatta')) return [];
  const L = d.pattern.dupattaLength;
  return [{ id: 'dupatta', label: 'Dupatta', group: 'Dupatta', part: 'dupatta', kind: 'dupatta', w: 110, h: L,
    d: path([0, 0], [110, 0], [110, L], [0, L]), inner: [{ d: line([0, 8], [110, 8]), dash: '3 3' }, { d: line([0, L - 8], [110, L - 8]), dash: '3 3' }], cut: 'Cut 1' }];
}

/** All pieces of the garment, in tailoring order. */
export function buildPieces(spec: GarmentSpec, d: Design): PatternPiece[] {
  const ctx = { spec, d };
  const top = hasTop(spec.template) && !d.hidden.includes('blouse');
  const all = [
    ...(top ? bodice(ctx) : []),
    ...(top ? sleeves(ctx) : []),
    ...(top ? collar(ctx) : []),
    ...(skirtKind(spec.template) ? skirt(ctx) : []),
    ...(pantsKind(spec.template) ? pants(ctx) : []),
    ...drape(ctx),
  ];
  const hidden = new Set(spec.pieceHidden ?? []);
  return all.filter((p) => !hidden.has(p.id));
}

export interface Placed { piece: PatternPiece; x: number; y: number; r: PiecePlace['r']; bw: number; bh: number }

/** Shelf-pack pieces on a sheet `width` cm wide (the fabric width). Saved placements win. */
export function layoutPieces(pieces: PatternPiece[], width: number, saved?: Record<string, PiecePlace>): { placed: Placed[]; length: number } {
  const GAP = 3;
  let x = GAP;
  let y = GAP;
  let row = 0;
  let prev: Placed | null = null; // previous auto-placed piece in this row
  const placed: Placed[] = [];
  for (const piece of pieces) {
    const s = saved?.[piece.id];
    if (s) {
      const rot = s.r === 90 || s.r === 270;
      placed.push({ piece, x: s.x, y: s.y, r: s.r, bw: rot ? piece.h : piece.w, bh: rot ? piece.w : piece.h });
      continue;
    }
    let r: PiecePlace['r'] = piece.w > width - 2 * GAP ? 90 : 0;
    let px0 = x;
    // interlock same-size skirt panels: every other one upside-down, shifted under its neighbour's slope
    if (prev && piece.nest && prev.piece.nest === piece.nest && prev.r !== 90 && prev.piece.h === piece.h) {
      r = prev.r === 0 ? 180 : 0;
      px0 = prev.x + piece.nest + GAP;
    }
    const bw = r === 90 ? piece.h : piece.w;
    const bh = r === 90 ? piece.w : piece.h;
    if (px0 + bw > width - GAP && px0 > GAP) {
      x = GAP;
      y += row + GAP;
      row = 0;
      px0 = x;
      r = piece.w > width - 2 * GAP ? 90 : 0;
    }
    const pl: Placed = { piece, x: px0, y, r, bw: r === 90 ? piece.h : piece.w, bh: r === 90 ? piece.w : piece.h };
    placed.push(pl);
    prev = pl;
    x = px0 + pl.bw + GAP;
    row = Math.max(row, pl.bh);
  }
  const length = placed.reduce((m, p) => Math.max(m, p.y + p.bh), 0) + GAP;
  return { placed, length };
}

/** SVG transform for a placed piece (sheet px). */
export function placeTf(p: Placed) {
  const { x, y, r, piece } = p;
  const w = piece.w;
  const h = piece.h;
  if (r === 90) return `translate(${px(x + h)} ${px(y)}) rotate(90)`;
  if (r === 180) return `translate(${px(x + w)} ${px(y + h)}) rotate(180)`;
  if (r === 270) return `translate(${px(x)} ${px(y + w)}) rotate(270)`;
  return `translate(${px(x)} ${px(y)})`;
}

/** sheet cm → piece-local cm */
export function toLocal(p: Placed, sx: number, sy: number): Pt {
  const { x, y, r, piece } = p;
  const w = piece.w;
  const h = piece.h;
  if (r === 90) return [sy - y, h - (sx - x)];
  if (r === 180) return [w - (sx - x), h - (sy - y)];
  if (r === 270) return [w - (sy - y), sx - x];
  return [sx - x, sy - y];
}

export const cmToPx = px;
