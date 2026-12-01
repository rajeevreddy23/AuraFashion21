/**
 * Shaded "3D render" human figure (female / male, front / back) for the 2D studio, product cards and model pickers.
 * Pure data (no React) so it can be drawn by react-native-svg (Figure.tsx) and rendered to a PNG in tests.
 * Coordinates share the 600 x 800 artboard of garment.ts: neck base y=132, shoulders y=150, waist y=322, hips y=410, floor y=778.
 * Light comes from the upper left; every limb uses the same gradient so the whole body is lit consistently.
 */
export type FigureKind = 'female' | 'male';
export const SKIN_TONES = ['#F3D2B8', '#E5B58E', '#C98F63', '#9C6A45', '#6F4730'] as const;
export const DEFAULT_SKIN = '#E5B58E';

export interface GradDef {
  id: string;
  kind: 'linear' | 'radial';
  /** 'box' = relative to the shape's own bounding box, 'user' = artboard units */
  units: 'box' | 'user';
  x1?: number; y1?: number; x2?: number; y2?: number;
  cx?: number; cy?: number; r?: number;
  stops: [offset: number, color: string, opacity?: number][];
}
export interface FigPath { d: string; fill: string; stroke?: string; sw?: number; opacity?: number; tf?: string }
/** the head is drawn at 1.26x so proportions read as a ~8.5-head fashion figure */
export const HEAD_TF = 'translate(300 104) scale(1.26) translate(-300 -104)';

const CX = 300;
const f = (n: number) => Math.round(n * 10) / 10;
type P = [number, number];

/** mix a #rrggbb colour toward white (amt > 0) or black (amt < 0) */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const t = amt >= 0 ? 255 : 0;
    return Math.max(0, Math.min(255, Math.round(c + (t - c) * Math.abs(amt))));
  });
  return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('');
}

/** Closed shape that is symmetric about the centre line. `start` and the last point of `segs` sit on the centre (dx = 0). */
function sym(start: P, segs: [P, P, P][]): string {
  const X = (s: number, dx: number) => f(CX + s * dx);
  let d = `M ${X(1, start[0])} ${f(start[1])}`;
  for (const [c1, c2, p] of segs) d += ` C ${X(1, c1[0])} ${f(c1[1])} ${X(1, c2[0])} ${f(c2[1])} ${X(1, p[0])} ${f(p[1])}`;
  for (let i = segs.length - 1; i >= 0; i--) {
    const S = i === 0 ? start : segs[i - 1][2];
    const [c1, c2] = segs[i];
    d += ` C ${X(-1, c2[0])} ${f(c2[1])} ${X(-1, c1[0])} ${f(c1[1])} ${X(-1, S[0])} ${f(S[1])}`;
  }
  return d + ' Z';
}

/** Tapered limb through sections [x, y, width] with soft joints and round ends. */
function limb(secs: [number, number, number][]): string {
  const L: P[] = [], R: P[] = [];
  secs.forEach(([x, y, w], i) => {
    const a = secs[Math.max(0, i - 1)], b = secs[Math.min(secs.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    L.push([x - dy * (w / 2), y + dx * (w / 2)]);
    R.push([x + dy * (w / 2), y - dx * (w / 2)]);
  });
  const run = (pts: P[]) => {
    let s = '';
    for (let i = 1; i < pts.length - 1; i++) s += ` Q ${f(pts[i][0])} ${f(pts[i][1])} ${f((pts[i][0] + pts[i + 1][0]) / 2)} ${f((pts[i][1] + pts[i + 1][1]) / 2)}`;
    const l = pts[pts.length - 1];
    return s + ` L ${f(l[0])} ${f(l[1])}`;
  };
  const r0 = secs[0][2] / 2, r1 = secs[secs.length - 1][2] / 2;
  let d = `M ${f(L[0][0])} ${f(L[0][1])}` + run(L);
  d += ` A ${f(r1)} ${f(r1)} 0 0 0 ${f(R[R.length - 1][0])} ${f(R[R.length - 1][1])}`;
  d += run([...R].reverse());
  d += ` A ${f(r0)} ${f(r0)} 0 0 0 ${f(L[0][0])} ${f(L[0][1])} Z`;
  return d;
}

const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M ${f(cx - rx)} ${f(cy)} a ${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0 a ${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0 Z`;

interface Build {
  sh: number; neck: number; bust: number; waist: number; hip: number;
  armW: number; thigh: number; legX: number; leg: number; hair: 'long' | 'short';
}
const SPEC: Record<FigureKind, Build> = {
  female: { sh: 88, neck: 22, bust: 74, waist: 54, hip: 88, armW: 1, thigh: 84, legX: 44, leg: 1, hair: 'long' },
  male: { sh: 100, neck: 30, bust: 86, waist: 66, hip: 80, armW: 1.28, thigh: 88, legX: 40, leg: 1.12, hair: 'short' },
};

export function buildFigure(kind: FigureKind, skin: string, back: boolean, id: string): { grads: GradDef[]; paths: FigPath[] } {
  const b = SPEC[kind];
  const male = kind === 'male';
  const g = (n: string) => `url(#${id}-${n})`;
  const hairBase = '#2A1710';
  const grads: GradDef[] = [
    { id: `${id}-skin`, kind: 'linear', units: 'box', x1: 0, y1: 0, x2: 1, y2: 0.15, stops: [[0, shade(skin, 0.1)], [0.35, shade(skin, 0.17)], [0.7, skin], [1, shade(skin, -0.3)]] },
    { id: `${id}-body`, kind: 'linear', units: 'user', x1: 205, y1: 0, x2: 395, y2: 40, stops: [[0, shade(skin, 0.14)], [0.38, shade(skin, 0.16)], [0.68, skin], [1, shade(skin, -0.28)]] },
    { id: `${id}-rim`, kind: 'linear', units: 'box', x1: 0, y1: 0, x2: 1, y2: 0, stops: [[0, '#2A1308', 0.12], [0.24, '#2A1308', 0], [0.68, '#2A1308', 0], [1, '#2A1308', 0.2]] },
    { id: `${id}-face`, kind: 'radial', units: 'user', cx: 292, cy: 64, r: 56, stops: [[0, shade(skin, 0.2)], [0.55, skin], [1, shade(skin, -0.26)]] },
    { id: `${id}-hair`, kind: 'linear', units: 'box', x1: 0, y1: 0, x2: 1, y2: 1, stops: [[0, '#5A3A2A'], [0.35, hairBase], [1, '#0F0806']] },
    { id: `${id}-hl`, kind: 'radial', units: 'box', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#FFFFFF', 0.34], [1, '#FFFFFF', 0]] },
    { id: `${id}-sd`, kind: 'radial', units: 'box', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#2A1308', 0.4], [1, '#2A1308', 0]] },
    { id: `${id}-gnd`, kind: 'radial', units: 'box', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#000000', 0.26], [1, '#000000', 0]] },
  ];
  const skinF = g('skin'), bodyF = g('body'), rim = g('rim'), hl = g('hl'), sd = g('sd');
  const line = shade(skin, -0.38);
  const paths: FigPath[] = [];
  let curTf: string | undefined;
  const add = (d: string, fill: string, extra: Partial<FigPath> = {}) => paths.push({ d, fill, ...(curTf ? { tf: curTf } : null), ...extra });

  /* ground shadow */
  add(ell(CX, 781, 118, 11), g('gnd'));

  /* long hair behind the body */
  if (b.hair === 'long') {
    add(sym([0, 34], [[[26, 30], [40, 52], [41, 84]], [[42, 124], [48, 176], [43, 220]], [[40, 240], [20, 248], [0, 244]]]), g('hair'), { tf: HEAD_TF });
  }

  /* torso first, then legs (same body-wide gradient, so there is no seam at the hips) */
  /* torso */
  add(sym([0, 126], [[[22, 126], [62, 134], [b.sh, 150]], [[b.sh + 4, 162], [b.bust + 8, 192], [b.bust, 232]], [[b.bust - 6, 262], [b.waist, 290], [b.waist, 322]], [[b.waist, 352], [b.hip, 385], [b.hip, 412]], [[b.hip, 442], [52, 474], [0, 480]]]), bodyF);
  for (const s of [-1, 1]) {
    const lx = b.legX, k = b.leg;
    const legSecs: [number, number, number][] = [[CX + s * lx, 400, b.thigh * 1.02], [CX + s * (lx - 1), 505, b.thigh * 0.86], [CX + s * (lx - 2), 590, 52 * k], [CX + s * (lx - 3), 642, 54 * k], [CX + s * (lx - 5), 700, 36 * k], [CX + s * (lx - 6), 746, 23 * k]];
    add(limb(legSecs), bodyF);
    add(limb([[CX + s * (lx - 6), 744, 23 * k], [CX + s * (lx - 5), 764, 25 * k], [CX + s * (lx + 1), 780, 15 * k]]), bodyF);
    add(limb([[CX + s * (lx - 1), 505, b.thigh * 0.86], [CX + s * (lx - 2), 590, 52 * k], [CX + s * (lx - 3), 642, 54 * k], [CX + s * (lx - 5), 700, 36 * k], [CX + s * (lx - 6), 746, 23 * k]]), rim);
    add(ell(CX + s * (lx - 3), 600, 14, 20), hl);
    add(ell(CX + s * (lx - 2), 650, 10, 34), hl);
    add(ell(CX + s * (lx - 12), 515, 14, 62), hl, { opacity: 0.7 });
  }
  add(ell(CX, 500, 3.5, 42), sd, { opacity: 0.8 });
  if (male) {
    add(ell(CX - 36, 232, 34, 22), hl);
    add(ell(CX + 36, 232, 34, 22), hl, { opacity: 0.4 });
    add(ell(CX, 300, 28, 50), hl, { opacity: 0.4 });
  } else {
    add(ell(CX - 33, 236, 26, 22), hl);
    add(ell(CX + 33, 236, 26, 22), hl, { opacity: 0.55 });
    add(ell(CX, 270, 10, 18), sd, { opacity: 0.35 });
    add(ell(CX - 20, 356, 26, 34), hl, { opacity: 0.55 });
  }
  /* collarbones */
  add(`M ${CX - 14} 138 Q ${CX - 40} 134 ${CX - b.sh + 14} 148 M ${CX + 14} 138 Q ${CX + 40} 134 ${CX + b.sh - 14} 148`, 'none', { stroke: line, sw: 1.4, opacity: 0.35 });

  /* neck */
  add(limb([[CX, 92, b.neck], [CX, 114, b.neck + 1], [CX, 138, b.neck + 12]]), bodyF);
  add(limb([[CX, 92, b.neck], [CX, 114, b.neck + 1], [CX, 138, b.neck + 12]]), rim);
  add(ell(CX, 106, b.neck * 0.8, 9), sd, { opacity: 0.95 });

  /* arms: upper arm, forearm, hand, thumb */
  for (const s of [-1, 1]) {
    const w = b.armW;
    const sx = b.sh - 5;
    add(limb([[CX + s * sx, 164, 34 * w], [CX + s * (sx + 9), 235, 33 * w], [CX + s * (sx + 22), 306, 26 * w], [CX + s * (sx + 28), 345, 27 * w], [CX + s * (sx + 38), 412, 16 * w]]), skinF);
    const hx = sx + 40;
    add(limb([[CX + s * hx, 412, 17 * w], [CX + s * (hx + 2), 432, 23 * w], [CX + s * (hx + 5), 462, 10 * w]]), skinF);
    add(limb([[CX + s * (hx - 8), 428, 9 * w], [CX + s * (hx - 12), 450, 6 * w]]), skinF);
    add(ell(CX + s * (sx + 4), 188, 14, 14), hl);
    add(ell(CX + s * (sx + 2), 250, 9, 30), hl, { opacity: 0.6 });
    add(ell(CX + s * (sx + 28), 366, 7, 28), hl, { opacity: 0.55 });
    add(ell(CX + s * (sx + 22), 304, 12, 14), sd, { opacity: 0.25 });
  }

  /* head (everything from here on is scaled with the head) */
  curTf = HEAD_TF;
  const faceD = male
    ? sym([0, 36], [[[16, 36], [25, 46], [25, 64]], [[25, 80], [23, 91], [17, 97]], [[12, 102], [6, 103], [0, 103]]])
    : sym([0, 38], [[[15, 38], [23, 48], [23, 63]], [[23, 77], [20, 88], [14, 95]], [[10, 99], [5, 101], [0, 101]]]);
  for (const s of [-1, 1]) add(ell(CX + s * 24.5, 70, 4.5, 9), g('face'), { tf: HEAD_TF });
  add(faceD, g('face'), { tf: HEAD_TF });
  add(ell(CX - 8, 56, 14, 10), hl, { opacity: 0.55, tf: HEAD_TF });

  if (!back) {
    /* face details */
    const eyeY = male ? 67 : 68;
    for (const s of [-1, 1]) {
      add(`M ${CX + s * 5} ${eyeY} Q ${CX + s * 10} ${eyeY - 3.5} ${CX + s * 15} ${eyeY} Q ${CX + s * 10} ${eyeY + 3} ${CX + s * 5} ${eyeY} Z`, '#2B1B16', { opacity: 0.88 });
      add(`M ${CX + s * 4} ${eyeY - 6} Q ${CX + s * 10} ${eyeY - 9.5} ${CX + s * 16} ${eyeY - 6}`, 'none', { stroke: hairBase, sw: male ? 2.2 : 1.5, opacity: 0.85 });
    }
    add(`M ${CX} ${eyeY + 3} Q ${CX - 3} ${eyeY + 13} ${CX - 1} ${eyeY + 15} Q ${CX + 2} ${eyeY + 17} ${CX + 4} ${eyeY + 14}`, 'none', { stroke: line, sw: 1.3, opacity: 0.45 });
    add(`M ${CX - 8} 90 Q ${CX} ${male ? 87 : 86} ${CX + 8} 90 Q ${CX} ${male ? 94 : 95} ${CX - 8} 90 Z`, male ? '#A5645A' : '#B65A6E', { opacity: male ? 0.7 : 0.9 });
    if (!male) for (const s of [-1, 1]) add(ell(CX + s * 14, 82, 7, 5), '#E0707F', { opacity: 0.16 });
  }

  /* hair on the head */
  if (back) {
    add(sym([0, 33], [[[24, 33], [30, 50], [29, 70]], [[29, 90], [22, 101], [0, 104]]]), g('hair'));
  } else if (male) {
    add(sym([0, 33], [[[22, 33], [30, 46], [28, 64]], [[27, 56], [14, 49], [0, 51]]]), g('hair'));
  } else {
    add(sym([0, 33], [[[22, 33], [31, 48], [29, 78]], [[28, 62], [16, 49], [0, 52]]]), g('hair'));
  }
  add(`M ${CX - 14} 40 Q ${CX - 4} 36 ${CX + 10} 40`, 'none', { stroke: '#FFFFFF', sw: 2.4, opacity: 0.22 });
  return { grads, paths };
}

/** Plain SVG text of a figure (used by the render test and as a static fallback). */
export function figureSvgString(kind: FigureKind, skin = DEFAULT_SKIN, back = false, width = 300): string {
  const { grads, paths } = buildFigure(kind, skin, back, 'f');
  const defs = grads.map((g) => {
    const units = g.units === 'box' ? 'objectBoundingBox' : 'userSpaceOnUse';
    const stops = g.stops.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${op ?? 1}"/>`).join('');
    return g.kind === 'linear'
      ? `<linearGradient id="${g.id}" gradientUnits="${units}" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}">${stops}</linearGradient>`
      : `<radialGradient id="${g.id}" gradientUnits="${units}" cx="${g.cx}" cy="${g.cy}" r="${g.r}">${stops}</radialGradient>`;
  }).join('');
  const body = paths.map((p) => `<path d="${p.d}" fill="${p.fill}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.sw ?? 1}" stroke-linecap="round"` : ''}${p.opacity != null ? ` opacity="${p.opacity}"` : ''}${p.tf ? ` transform="${p.tf}"` : ''}/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width * 4 / 3}" viewBox="0 0 600 800"><rect width="600" height="800" fill="#F6F1EC"/><defs>${defs}</defs>${body}</svg>`;
}
