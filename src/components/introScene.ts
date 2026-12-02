/**
 * Dressmate cinematic intro — pure scene description.
 * `scene(t)` returns the SVG element tree for time t (seconds) on a 360 x 640 portrait stage.
 * The React component renders it with react-native-svg; tools can render it to images for review.
 *
 *  0.0–1.0  black → a soft studio light opens in the centre
 *  0.4–2.1  a silk ribbon flows in from the top and twists across the frame
 *  2.0–2.8  the silk folds itself into a dress silhouette
 *  2.6–4.0  a designer's pencil sketches the dress stroke by stroke (neckline, sleeves, pleats, embroidery)
 *  3.9–4.7  sketch turns into the finished dress: silk fill rises from the hem, fine gold particles
 *  4.6–5.3  the dress turns and settles into the brand mark (dress + pencil)
 *  5.0–5.9  DRESSMATE letters fade and scale in, silk wave behind
 *  5.6–6.5  tagline types in letter by letter, light sweep across the name
 *  6.6–7.0  fade out to the app
 */
export const DURATION = 7.0;
export const W = 360;
export const H = 640;

export interface El { tag: string; props?: Record<string, string | number | undefined>; children?: (El | string)[] }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const r1 = (n: number) => Math.round(n * 10) / 10;
type Pt = [number, number];

/** Catmull-Rom spline through control points, sampled to n points */
function spline(ctrl: Pt[], n: number): Pt[] {
  const out: Pt[] = [];
  const segs = ctrl.length - 1;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * segs;
    const k = Math.min(segs - 1, Math.floor(u));
    const t = u - k;
    const p0 = ctrl[Math.max(0, k - 1)], p1 = ctrl[k], p2 = ctrl[k + 1], p3 = ctrl[Math.min(ctrl.length - 1, k + 2)];
    const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
  }
  return out;
}

const N = 44;
/* dress silhouette (right side, top → hem); left side is mirrored */
const RIGHT: Pt[] = spline([[193, 176], [214, 181], [226, 190], [227, 214], [214, 244], [205, 266], [214, 288], [240, 340], [270, 404], [292, 462]], N);
const LEFT: Pt[] = RIGHT.map(([x, y]) => [360 - x, y] as Pt);
const SILHOUETTE: Pt[] = [...RIGHT, ...[...LEFT].reverse()];

/* sketch strokes, in drawing order */
const STROKES: Pt[][] = [
  [...RIGHT],
  [...LEFT],
  spline([[167, 176], [174, 192], [180, 199], [186, 192], [193, 176]], 14), // neckline
  spline([[214, 181], [236, 192], [252, 214], [240, 222], [227, 214]], 14), // right sleeve
  spline([[146, 181], [124, 192], [108, 214], [120, 222], [133, 214]], 14), // left sleeve
  spline([[155, 266], [168, 271], [180, 272], [192, 271], [205, 266]], 12), // waist seam
  spline([[176, 272], [170, 340], [160, 400], [150, 458]], 12), // pleats
  spline([[186, 272], [192, 340], [200, 400], [210, 460]], 12),
  spline([[165, 270], [150, 340], [128, 400], [108, 456]], 12),
  spline([[196, 270], [212, 340], [234, 400], [254, 458]], 12),
];
const HEM_ZIG: Pt[] = (() => {
  const pts: Pt[] = [];
  for (let i = 0; i <= 28; i++) {
    const x = 74 + (i / 28) * 212;
    const y = 452 - Math.sin((i / 28) * Math.PI) * 4 + (i % 2 ? -3 : 3);
    pts.push([x, y]);
  }
  return pts;
})();
STROKES.push(HEM_ZIG);
const lenOf = (p: Pt[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
const LENS = STROKES.map(lenOf);
const TOTAL = LENS.reduce((a, b) => a + b, 0);

function partial(p: Pt[], k: number): { pts: Pt[]; tip: Pt } {
  if (k >= 1) return { pts: p, tip: p[p.length - 1] };
  let left = k * lenOf(p);
  const out: Pt[] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (left >= d) { out.push(p[i]); left -= d; continue; }
    const f = d ? left / d : 0;
    const tip: Pt = [lerp(p[i - 1][0], p[i][0], f), lerp(p[i - 1][1], p[i][1], f)];
    out.push(tip);
    return { pts: out, tip };
  }
  return { pts: out, tip: out[out.length - 1] };
}
const pts = (p: Pt[]) => p.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');
const closed = (p: Pt[]) => `M${pts(p).replace(/ /g, ' L')} Z`;

/* silk ribbon centreline */
const RIBBON_PATH: Pt[] = spline([[60, -140], [250, -10], [300, 120], [120, 230], [110, 330], [250, 420], [230, 560], [150, 760]], 160);
function ribbon(t: number, head: number): Pt[] {
  const span = 0.42;
  const top: Pt[] = [];
  const bot: Pt[] = [];
  for (let i = 0; i < N; i++) {
    const s = head - span + (i / (N - 1)) * span;
    const idx = clamp(s) * (RIBBON_PATH.length - 1);
    const k = Math.min(RIBBON_PATH.length - 2, Math.floor(idx));
    const f = idx - k;
    const a = RIBBON_PATH[k], b = RIBBON_PATH[k + 1];
    const c: Pt = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    const taper = Math.sin((i / (N - 1)) * Math.PI) * 0.85 + 0.15;
    const w = 34 * taper * (0.3 + 0.7 * Math.abs(Math.sin(s * 9 + t * 2.2)));
    top.push([c[0] + nx * w, c[1] + ny * w]);
    bot.push([c[0] - nx * w, c[1] - ny * w]);
  }
  return [...top, ...bot.reverse()];
}

const LABELS: { text: string; at: Pt; anchor: Pt; t0: number }[] = [
  { text: 'NECKLINE', at: [286, 168], anchor: [190, 186], t0: 2.95 },
  { text: 'SLEEVES', at: [60, 214], anchor: [116, 214], t0: 3.2 },
  { text: 'PLEATS', at: [296, 330], anchor: [222, 330], t0: 3.45 },
  { text: 'EMBROIDERY', at: [64, 494], anchor: [100, 452], t0: 3.7 },
  { text: 'FABRIC', at: [292, 494], anchor: [256, 440], t0: 3.95 },
];

const PARTICLES = Array.from({ length: 16 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const r = a - Math.floor(a);
  const b = Math.sin(i * 78.233) * 12543.123;
  const q = b - Math.floor(b);
  return { x: 90 + r * 180, y: 300 + q * 170, d: 0.6 + q * 0.6, s: 0.8 + r * 1.1, delay: r * 0.5 };
});

const WORD = 'DRESSMATE';
const TAG = 'Imagine It. Sketch It. Wear It.';
const IVORY = '#F7EFE0';
const CHAMP = '#D8B878';
const GOLD = '#B08A4A';

export function scene(t: number): El[] {
  const out: El[] = [];
  // ---------- defs
  const sweepX = lerp(-140, 520, ease(seg(t, 5.95, 6.6)));
  const shimmer = Math.sin(t * 1.6) * 60;
  out.push({ tag: 'defs', children: [
    { tag: 'radialGradient', props: { id: 'light', cx: 180, cy: 300, r: 300, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#F4E6CC', stopOpacity: 0.55 } },
      { tag: 'stop', props: { offset: 0.45, stopColor: '#8C6E46', stopOpacity: 0.16 } },
      { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'silk', x1: 60 + shimmer, y1: 0, x2: 300 + shimmer, y2: 640, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#FBF4E6' } },
      { tag: 'stop', props: { offset: 0.28, stopColor: CHAMP } },
      { tag: 'stop', props: { offset: 0.5, stopColor: '#F3E2BF' } },
      { tag: 'stop', props: { offset: 0.72, stopColor: GOLD } },
      { tag: 'stop', props: { offset: 1, stopColor: '#EAD3A3' } },
    ] },
    { tag: 'linearGradient', props: { id: 'dress', x1: 120, y1: 170, x2: 250, y2: 470, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#F8F0E1' } },
      { tag: 'stop', props: { offset: 0.35, stopColor: '#E4C995' } },
      { tag: 'stop', props: { offset: 0.62, stopColor: '#F3E4C4' } },
      { tag: 'stop', props: { offset: 1, stopColor: '#A9823F' } },
    ] },
    { tag: 'linearGradient', props: { id: 'fold', x1: 0, y1: 0, x2: 360, y2: 0, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#000000', stopOpacity: 0.28 } },
      { tag: 'stop', props: { offset: 0.42, stopColor: '#000000', stopOpacity: 0 } },
      { tag: 'stop', props: { offset: 0.62, stopColor: '#FFFFFF', stopOpacity: 0.18 } },
      { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.32 } },
    ] },
    { tag: 'linearGradient', props: { id: 'sweep', x1: sweepX - 70, y1: 0, x2: sweepX + 70, y2: 0, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: IVORY } },
      { tag: 'stop', props: { offset: 0.5, stopColor: '#FFFFFF' } },
      { tag: 'stop', props: { offset: 0.56, stopColor: '#FFF6DE' } },
      { tag: 'stop', props: { offset: 1, stopColor: IVORY } },
    ] },
    { tag: 'linearGradient', props: { id: 'wave', x1: 0, y1: 0, x2: 360, y2: 0, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: CHAMP, stopOpacity: 0 } },
      { tag: 'stop', props: { offset: 0.5, stopColor: CHAMP, stopOpacity: 0.55 } },
      { tag: 'stop', props: { offset: 1, stopColor: CHAMP, stopOpacity: 0 } },
    ] },
    { tag: 'clipPath', props: { id: 'rise' }, children: [
      { tag: 'rect', props: { x: 0, y: lerp(470, 160, ease(seg(t, 3.9, 4.7))), width: 360, height: 640 } },
    ] },
  ] });

  // ---------- stage
  out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: '#050505' } });
  const lightA = easeOut(seg(t, 0.1, 1.1)) * (1 - 0.45 * seg(t, 4.8, 5.6));
  out.push({ tag: 'circle', props: { cx: 180, cy: 300, r: lerp(40, 300, easeOut(seg(t, 0, 1.2))), fill: 'url(#light)', opacity: r1(lightA * 100) / 100 } });

  // ---------- silk ribbon → silhouette
  const morph = ease(seg(t, 2.0, 2.8));
  if (t > 0.4 && t < 4.8) {
    const head = lerp(0, 0.86, easeOut(seg(t, 0.4, 2.1)));
    const rib = ribbon(t, head);
    const shape = morph > 0 ? rib.map((p, i) => [lerp(p[0], SILHOUETTE[i][0], morph), lerp(p[1], SILHOUETTE[i][1], morph)] as Pt) : rib;
    const fade = morph >= 1 ? lerp(1, 0.14, seg(t, 2.8, 3.2)) * (1 - seg(t, 4.3, 4.8)) : 1;
    out.push({ tag: 'path', props: { d: closed(shape), fill: 'url(#silk)', opacity: r1(fade * 100) / 100 } });
    if (morph < 1) {
      const edge = shape.slice(0, N);
      out.push({ tag: 'polyline', props: { points: pts(edge), fill: 'none', stroke: '#FFF8EA', strokeWidth: 1.1, strokeOpacity: r1((1 - morph) * 70) / 100 } });
    }
  }

  // ---------- finished dress (fill rises from hem)
  const finished = seg(t, 3.9, 4.7);
  const turn = ease(seg(t, 4.6, 5.3));
  const mark = turn; // 0 = full dress, 1 = brand mark size
  const sx = Math.cos(turn * Math.PI * 2) * (1 - mark) + mark; // one full turn while shrinking
  const k = lerp(1, 0.3, mark);
  const ty = lerp(0, 12, mark);
  const dressTf = `translate(180 ${r1(318 + ty)}) scale(${r1(sx * k * 1000) / 1000} ${r1(k * 1000) / 1000}) translate(-180 -318)`;
  const dress: (El | string)[] = [];
  if (finished > 0) {
    dress.push({ tag: 'g', props: { clipPath: 'url(#rise)' }, children: [
      { tag: 'path', props: { d: closed(SILHOUETTE), fill: 'url(#dress)' } },
      { tag: 'path', props: { d: closed(SILHOUETTE), fill: 'url(#fold)' } },
      ...STROKES.slice(6, 10).map((p) => ({ tag: 'polyline', props: { points: pts(p), fill: 'none', stroke: '#8A6630', strokeWidth: 1.2, strokeOpacity: 0.45 } })),
      { tag: 'polyline', props: { points: pts(HEM_ZIG), fill: 'none', stroke: '#8A6630', strokeWidth: 1.4 } },
      { tag: 'path', props: { d: closed([...STROKES[2]]), fill: 'none', stroke: '#8A6630', strokeWidth: 1 } },
    ] });
  }

  // ---------- pencil sketch
  const sk = seg(t, 2.6, 4.0);
  const sketchFade = 1 - seg(t, 4.3, 4.9) * 0.85;
  let tip: Pt | null = null;
  if (sk > 0) {
    let left = sk * TOTAL;
    STROKES.forEach((p, i) => {
      if (left <= 0) return;
      const k2 = clamp(left / LENS[i]);
      left -= LENS[i];
      const part = partial(p, k2);
      if (k2 < 1) tip = part.tip;
      dress.push({ tag: 'polyline', props: { points: pts(part.pts), fill: 'none', stroke: IVORY, strokeWidth: i < 2 ? 1.5 : 1.1, strokeOpacity: r1(sketchFade * 90) / 100, strokeLinecap: 'round', strokeLinejoin: 'round' } });
    });
  }
  out.push({ tag: 'g', props: { transform: dressTf }, children: dress });

  // pencil follows the stroke tip
  const pencilA = sk > 0 && sk < 1 ? 1 : sk >= 1 ? 1 - seg(t, 4.0, 4.3) : 0;
  if (pencilA > 0) {
    const [px, py] = tip ?? STROKES[STROKES.length - 1][STROKES[STROKES.length - 1].length - 1];
    out.push({ tag: 'g', props: { transform: `translate(${r1(px)} ${r1(py)}) rotate(-38)`, opacity: r1(pencilA * 100) / 100 }, children: [
      { tag: 'path', props: { d: 'M0,0 L-3.2,-11 L3.2,-11 Z', fill: '#E9D7B4' } },
      { tag: 'path', props: { d: 'M0,0 L-1,-3.4 L1,-3.4 Z', fill: '#2A2A2A' } },
      { tag: 'rect', props: { x: -3.2, y: -88, width: 6.4, height: 77, fill: '#1C1A17' } },
      { tag: 'rect', props: { x: -3.2, y: -88, width: 2, height: 77, fill: '#3A352E' } },
      { tag: 'rect', props: { x: -3.4, y: -96, width: 6.8, height: 8, fill: CHAMP } },
    ] });
  }

  // design element call-outs
  for (const l of LABELS) {
    const a = seg(t, l.t0, l.t0 + 0.25) * (1 - seg(t, l.t0 + 0.75, l.t0 + 1.0));
    if (a <= 0) continue;
    const op = r1(a * 100) / 100;
    out.push({ tag: 'g', props: { opacity: op }, children: [
      { tag: 'polyline', props: { points: pts([l.anchor, [lerp(l.anchor[0], l.at[0], 0.7), l.at[1] - 4], [l.at[0], l.at[1] - 4]]), fill: 'none', stroke: CHAMP, strokeWidth: 0.6 } },
      { tag: 'circle', props: { cx: l.anchor[0], cy: l.anchor[1], r: 2, fill: CHAMP } },
      { tag: 'text', props: { x: l.at[0], y: l.at[1] + 8, fill: IVORY, fontSize: 8.5, letterSpacing: 2.2, textAnchor: 'middle', fontFamily: 'DMSans_500Medium' }, children: [l.text] },
    ] });
  }

  // fine gold particles during the transformation
  for (const p of PARTICLES) {
    const pt = seg(t, 3.9 + p.delay, 3.9 + p.delay + p.d);
    if (pt <= 0 || pt >= 1) continue;
    out.push({ tag: 'circle', props: { cx: r1(p.x + Math.sin(pt * 3 + p.x) * 6), cy: r1(p.y - pt * 60), r: p.s, fill: '#F2DCA8', opacity: r1(Math.sin(pt * Math.PI) * 70) / 100 } });
  }

  // ---------- brand
  const waveA = seg(t, 4.9, 5.6);
  if (waveA > 0) {
    for (let j = 0; j < 2; j++) {
      const wp: Pt[] = [];
      for (let i = 0; i <= 36; i++) {
        const x = (i / 36) * 360;
        wp.push([x, 398 + j * 10 + Math.sin(i / 36 * Math.PI * 2 + t * 1.8 + j * 1.3) * (10 - j * 3)]);
      }
      const bottom: Pt[] = wp.map(([x, y]) => [x, y + 16 - j * 6] as Pt).reverse();
      out.push({ tag: 'path', props: { d: closed([...wp, ...bottom]), fill: 'url(#wave)', opacity: r1(waveA * (0.42 - j * 0.16) * 100) / 100 } });
    }
  }
  // pencil in the mark, crossing the small dress
  const markA = seg(t, 5.0, 5.4);
  if (markA > 0) {
    out.push({ tag: 'g', props: { transform: 'translate(204 372) rotate(-38)', opacity: r1(markA * 100) / 100 }, children: [
      { tag: 'path', props: { d: 'M0,0 L-2,-7 L2,-7 Z', fill: IVORY } },
      { tag: 'rect', props: { x: -2, y: -58, width: 4, height: 51, fill: IVORY } },
      { tag: 'rect', props: { x: -2.1, y: -63, width: 4.2, height: 5, fill: CHAMP } },
    ] });
  }
  const adv = 30;
  WORD.split('').forEach((ch, i) => {
    const a = easeOut(seg(t, 5.0 + i * 0.07, 5.45 + i * 0.07));
    if (a <= 0) return;
    const s = lerp(0.86, 1, a);
    const x = 180 + (i - (WORD.length - 1) / 2) * adv;
    out.push({ tag: 'text', props: {
      x: 0, y: 0, transform: `translate(${r1(x)} 418) scale(${r1(s * 1000) / 1000})`,
      fill: 'url(#sweep)', fontSize: 34, textAnchor: 'middle', fontFamily: 'CormorantGaramond_600SemiBold', opacity: r1(a * 100) / 100,
    }, children: [ch] });
  });
  // hairline under the name
  const ln = ease(seg(t, 5.5, 6.0));
  if (ln > 0) out.push({ tag: 'polyline', props: { points: pts([[180 - 70 * ln, 436], [180 + 70 * ln, 436]]), stroke: CHAMP, strokeWidth: 0.7, fill: 'none' } });
  // tagline letter by letter (all glyphs present so the line never shifts)
  const shown = seg(t, 5.6, 6.45) * TAG.length;
  if (shown > 0) {
    out.push({ tag: 'text', props: { x: 180, y: 462, fontSize: 11.5, letterSpacing: 1.6, textAnchor: 'middle', fill: '#E6D6B8', fontFamily: 'DMSans_400Regular' },
      children: TAG.split('').map((c) => ({ tag: 'tspan', props: { fillOpacity: 0 }, children: [c === ' ' ? '\u00A0' : c] })).map((sp, i) => ({ ...sp, props: { fillOpacity: r1(clamp(shown - i) * 100) / 100 } })) });
  }

  // ---------- exit
  const exit = seg(t, 6.6, 7.0);
  if (exit > 0) out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: '#050505', opacity: r1(exit * 100) / 100 } });
  return out;
}
