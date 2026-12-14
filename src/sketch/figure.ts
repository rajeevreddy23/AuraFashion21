/**
 * Shaded "3D render" human figure (female / male, front / back) for the 2D studio, product cards and model pickers.
 * Pure data (no React) so it can be drawn by react-native-svg (Figure.tsx) and rendered to a PNG in tests.
 * Coordinates share the 600 x 800 artboard of garment.ts: neck base y=132, shoulders y=150, waist y=322, hips y=410, floor y=778.
 * Light comes from the upper left; every limb uses the same gradient so the whole body is lit consistently.
 */
export type FigureKind = 'female' | 'male';
/** first tone is the studio mannequin finish (matte porcelain), the rest are skin tones */
export const SKIN_TONES = ['#F3D2B8', '#E5B58E', '#C98F63', '#9C6A45', '#6F4730', '#E9E6E2'] as const;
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
/** the head is drawn at 1.16x so proportions read as a ~8-head fashion figure */
export const HEAD_TF = 'translate(300 104) scale(1.16) translate(-300 -104)';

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
  armW: number; thigh: number; legX: number; leg: number;
}
const SPEC: Record<FigureKind, Build> = {
  female: { sh: 86, neck: 28, bust: 72, waist: 56, hip: 84, armW: 1, thigh: 84, legX: 44, leg: 1 },
  male: { sh: 100, neck: 38, bust: 86, waist: 68, hip: 80, armW: 1.26, thigh: 86, legX: 40, leg: 1.12 },
};

/** sections of one arm, shoulder to wrist (side s = -1 left, 1 right) */
function armSecs(b: Build, s: number): [number, number, number][] {
  const w = b.armW, sx = b.sh - 10;
  return [[CX + s * sx, 168, 38 * w], [CX + s * (sx + 7), 212, 33 * w], [CX + s * (sx + 13), 262, 28 * w], [CX + s * (sx + 21), 306, 25 * w], [CX + s * (sx + 26), 330, 27 * w], [CX + s * (sx + 31), 362, 24 * w], [CX + s * (sx + 37), 412, 15 * w]];
}
function legSecs(b: Build, s: number): [number, number, number][] {
  const lx = b.legX, k = b.leg;
  return [[CX + s * lx, 400, b.thigh * 1.02], [CX + s * (lx - 1), 470, b.thigh * 0.92], [CX + s * (lx - 2), 545, b.thigh * 0.7], [CX + s * (lx - 2), 596, 46 * k], [CX + s * (lx - 3), 650, 52 * k], [CX + s * (lx - 4), 700, 34 * k], [CX + s * (lx - 6), 748, 22 * k]];
}

/** Outline of the body (torso, neck, legs, arms) — used to keep the garment's cast shadow on the body. */
export function figureSilhouette(kind: FigureKind): string[] {
  const b = SPEC[kind];
  const out = [torsoD(b), limb([[CX, 96, b.neck], [CX, 116, b.neck + 1], [CX, 140, b.neck + 14]])];
  for (const s of [-1, 1]) out.push(limb(legSecs(b, s)), limb(armSecs(b, s)));
  return out;
}

function torsoD(b: Build) {
  return sym([0, 124], [[[26, 124], [58, 131], [b.sh - 2, 150]], [[b.sh + 6, 160], [b.bust + 8, 190], [b.bust, 232]], [[b.bust - 6, 264], [b.waist, 290], [b.waist, 322]], [[b.waist + 1, 352], [b.hip, 384], [b.hip, 412]], [[b.hip, 444], [54, 474], [0, 482]]]);
}

/**
 * Realistic studio mannequin: sculpted, faceless head, soft key light from the upper left, a core shadow and a
 * cool rim light on the right of every form, contact shadows where limbs meet the body. `only: 'arms'` returns just the
 * forearms and hands, which the canvas draws again in front of skirts so the hands rest over the fabric.
 */
export function buildFigure(kind: FigureKind, skin: string, back: boolean, id: string, only?: 'arms'): { grads: GradDef[]; paths: FigPath[] } {
  const b = SPEC[kind];
  const male = kind === 'male';
  const g = (n: string) => `url(#${id}-${n})`;
  const dark = shade(skin, -0.62);
  const grads: GradDef[] = [
    /* each limb is a cylinder: lit on the left, core shadow at ~80 %, bounce light on the far edge */
    { id: `${id}-cyl`, kind: 'linear', units: 'box', x1: 0, y1: 0, x2: 1, y2: 0.08, stops: [[0, shade(skin, 0.02)], [0.18, shade(skin, 0.2)], [0.4, shade(skin, 0.12)], [0.64, skin], [0.84, shade(skin, -0.38)], [0.95, shade(skin, -0.28)], [1, shade(skin, -0.16)]] },
    { id: `${id}-body`, kind: 'linear', units: 'user', x1: 206, y1: 0, x2: 394, y2: 30, stops: [[0, shade(skin, 0.04)], [0.2, shade(skin, 0.2)], [0.45, shade(skin, 0.12)], [0.7, shade(skin, -0.06)], [0.88, shade(skin, -0.34)], [0.97, shade(skin, -0.26)], [1, shade(skin, -0.18)]] },
    { id: `${id}-head`, kind: 'radial', units: 'user', cx: 290, cy: 56, r: 52, stops: [[0, shade(skin, 0.26)], [0.45, shade(skin, 0.08)], [0.78, shade(skin, -0.14)], [1, shade(skin, -0.32)]] },
    { id: `${id}-spec`, kind: 'radial', units: 'box', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#FFFFFF', 0.62], [0.45, '#FFFFFF', 0.22], [1, '#FFFFFF', 0]] },
    { id: `${id}-hl`, kind: 'radial', units: 'box', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#FFFFFF', 0.3], [1, '#FFFFFF', 0]] },
    { id: `${id}-sd`, kind: 'radial', units: 'box', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, dark, 0.42], [0.6, dark, 0.16], [1, dark, 0]] },
    { id: `${id}-rimR`, kind: 'linear', units: 'box', x1: 0, y1: 0, x2: 1, y2: 0, stops: [[0, '#DCE6F2', 0], [0.9, '#DCE6F2', 0], [0.97, '#DCE6F2', 0.4], [1, '#DCE6F2', 0]] },
    { id: `${id}-fall`, kind: 'linear', units: 'user', x1: 0, y1: 120, x2: 0, y2: 780, stops: [[0, '#FFFFFF', 0.06], [0.45, '#000000', 0], [1, '#000000', 0.16]] },
    { id: `${id}-gnd`, kind: 'radial', units: 'box', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#000000', 0.3], [0.5, '#000000', 0.12], [1, '#000000', 0]] },
  ];
  const cyl = g('cyl'), bodyF = g('body'), hl = g('hl'), sd = g('sd'), sp = g('spec'), rim = g('rimR');
  const paths: FigPath[] = [];
  let curTf: string | undefined;
  const add = (d: string, fill: string, extra: Partial<FigPath> = {}) => paths.push({ d, fill, ...(curTf ? { tf: curTf } : null), ...extra });
  const line = (d: string, op: number, sw = 1.4, col = dark) => add(d, 'none', { stroke: col, sw, opacity: op });

  const hand = (s: number) => {
    const w = b.armW, hx = b.sh - 10 + 37;
    const wr: [number, number] = [CX + s * hx, 412];
    /* palm, fingers (slightly cupped toward the thigh), thumb */
    add(limb([[wr[0], wr[1], 16 * w], [wr[0] + s * 2, 428, 22 * w], [wr[0] + s * 2, 442, 21 * w]]), cyl);
    add(limb([[wr[0] + s * 2, 440, 20 * w], [wr[0] + s * 1, 458, 17 * w], [wr[0] - s * 1, 474, 11 * w]]), cyl);
    add(limb([[wr[0] - s * 7, 424, 9 * w], [wr[0] - s * 11, 440, 7.5 * w], [wr[0] - s * 11, 452, 6 * w]]), cyl);
    for (const k of [-4, 1, 6]) line(`M ${f(wr[0] + s * k * w)} ${446} Q ${f(wr[0] + s * (k * w - 0.5))} ${458} ${f(wr[0] + s * (k * w - 1.5))} ${468}`, 0.18, 1);
    add(ell(wr[0] - s * 3, 432, 5, 9), hl, { opacity: 0.8 });
  };
  const arm = (s: number, fromY: number) => {
    const all = armSecs(b, s).filter(([, y]) => y >= fromY - 50);
    add(limb(all), cyl);
    add(limb(all), rim);
    const sx = b.sh - 10;
    if (fromY < 200) {
      add(ell(CX + s * (sx + 2), 184, 13, 17), sp, { opacity: 0.9 });
      add(ell(CX + s * (sx + 8), 236, 7, 26), hl);
    }
    /* elbow crease and forearm sheen */
    add(ell(CX + s * (sx + 22), 312, 10, 7), sd, { opacity: 0.55 });
    add(ell(CX + s * (sx + 27), 360, 5, 24), sp, { opacity: 0.55 });
    hand(s);
  };

  if (only === 'arms') {
    for (const s of [-1, 1]) arm(s, 300);
    return { grads, paths };
  }

  /* floor contact shadow */
  add(ell(CX, 782, 120, 10), g('gnd'));
  add(ell(CX, 780, 70, 5), g('gnd'));

  /* legs (behind the torso so the hips stay smooth) */
  for (const s of [-1, 1]) {
    const lx = b.legX, k = b.leg;
    add(limb(legSecs(b, s)), bodyF);
    add(limb(legSecs(b, s)), rim);
    /* feet: female on demi-pointe, male flat and slightly turned out */
    if (male) add(limb([[CX + s * (lx - 6), 744, 24 * k], [CX + s * (lx - 2), 764, 28 * k], [CX + s * (lx + 6), 778, 20 * k]]), cyl);
    else add(limb([[CX + s * (lx - 6), 744, 21], [CX + s * (lx - 5), 762, 22], [CX + s * (lx - 3), 776, 14]]), cyl);
    add(ell(CX + s * (lx - 6), 742, 6, 5), sd, { opacity: 0.6 });
    /* kneecap, shin and thigh highlights, knee hollow */
    add(ell(CX + s * (lx - 5), 598, 12, 16), sp, { opacity: 0.75 });
    add(ell(CX + s * (lx - 4), 622, 14, 6), sd, { opacity: 0.45 });
    add(ell(CX + s * (lx - 8), 668, 6, 36), sp, { opacity: 0.5 });
    add(ell(CX + s * (lx - 14), 490, 12, 58), sp, { opacity: 0.45 });
    add(ell(CX + s * (lx + 8), 708, 6, 18), sd, { opacity: 0.35 });
  }
  /* inner-thigh occlusion */
  add(ell(CX, 512, 6, 52), sd, { opacity: 0.85 });

  /* torso */
  add(torsoD(b), bodyF);
  add(torsoD(b), rim);
  /* side planes, waist and hip */
  for (const s of [-1, 1]) {
    add(ell(CX + s * (b.waist - 4), 300, 12, 60), sd, { opacity: s > 0 ? 0.75 : 0.3 });
    add(ell(CX + s * (b.hip - 26), 404, 18, 30), s < 0 ? sp : sd, { opacity: s < 0 ? 0.5 : 0.3 });
    /* armpit occlusion */
    add(ell(CX + s * (b.bust - 2), 204, 9, 22), sd, { opacity: 0.7 });
  }
  if (male) {
    for (const s of [-1, 1]) {
      add(ell(CX + s * 36, 214, 34, 26), s < 0 ? sp : hl, { opacity: s < 0 ? 0.55 : 0.35 });
      add(ell(CX + s * 38, 246, 30, 7), sd, { opacity: 0.4 });
    }
    add(ell(CX, 300, 26, 46), hl, { opacity: 0.45 });
    line(`M ${CX} 168 L ${CX} 244`, 0.06, 2);
  } else {
    for (const s of [-1, 1]) {
      /* bust: highlight on the upper plane, soft shadow under */
      add(ell(CX + s * 34, 228, 27, 24), s < 0 ? sp : hl, { opacity: s < 0 ? 0.6 : 0.4 });
      add(ell(CX + s * 34, 258, 26, 8), sd, { opacity: s < 0 ? 0.35 : 0.55 });
    }
    line(`M ${CX} 160 Q ${CX - 1} 200 ${CX} 232`, 0.05, 2);
    add(ell(CX - 14, 316, 22, 36), hl, { opacity: 0.55 });
    add(ell(CX, 346, 2.2, 3.2), sd, { opacity: 0.9 });
  }
  /* collarbones and the notch at the neck */
  for (const s of [-1, 1]) {
    line(`M ${CX + s * 10} 140 Q ${CX + s * 38} 134 ${CX + s * (b.sh - 16)} 146`, 0.22, 1.6);
    add(ell(CX + s * 36, 132, 20, 4), sp, { opacity: s < 0 ? 0.5 : 0.2 });
  }
  add(ell(CX, 142, 6, 4), sd, { opacity: 0.6 });

  /* neck */
  const neck = limb([[CX, 96, b.neck], [CX, 116, b.neck + 1], [CX, 140, b.neck + 14]]);
  add(neck, cyl);
  add(neck, rim);
  add(ell(CX, 104, b.neck * 0.72, 9), sd, { opacity: 0.85 });
  add(ell(CX - 5, 122, 4, 12), hl, { opacity: 0.7 });

  /* arms */
  for (const s of [-1, 1]) arm(s, 0);


  /* head: a smooth sculpted mannequin head with no painted features */
  curTf = HEAD_TF;
  const headD = male
    ? sym([0, 30], [[[19, 30], [27, 44], [26, 64]], [[26, 80], [23, 91], [16, 98]], [[11, 103], [5, 104], [0, 104]]])
    : sym([0, 31], [[[18, 31], [25, 45], [24, 63]], [[24, 78], [20, 89], [13, 96]], [[9, 100], [4, 102], [0, 102]]]);
  for (const s of [-1, 1]) add(ell(CX + s * 24.5, 70, 3.6, 8), g('head'));
  add(headD, g('head'));
  add(headD, rim);
  if (!back) {
    /* the sculpt: brow plane, soft eye hollows, nose ridge, cheek and jaw planes */
    for (const s of [-1, 1]) {
      add(ell(CX + s * 10, 70, 10, 6.5), sd, { opacity: s < 0 ? 0.2 : 0.3 });
      add(ell(CX + s * 14, 82, 7, 6), s < 0 ? hl : sd, { opacity: s < 0 ? 0.6 : 0.3 });
    }
    add(ell(CX - 0.5, 74, 2.6, 9), sp, { opacity: 0.7 });
    add(ell(CX + 1.5, 85, 4, 2), sd, { opacity: 0.55 });
    add(ell(CX, 92, 6, 1.8), sd, { opacity: 0.3 });
    add(ell(CX, 98, 6, 3), hl, { opacity: 0.6 });
  }
  add(ell(CX + 14, 92, 9, 10), sd, { opacity: 0.4 });
  add(ell(CX - 9, 46, 12, 9), sp, { opacity: 0.9 });
  add(ell(CX - 16, 64, 4, 9), hl, { opacity: 0.6 });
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
