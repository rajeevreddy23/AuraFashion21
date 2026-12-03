/**
 * Dressmate cinematic intro — pure scene description, two looks:
 *  - classic: black, ivory & champagne-gold couture film
 *  - genz:    deep-violet night, neon silk, sticker-style outfits, bouncy wordmark
 * `scene(t, theme)` returns the SVG element tree for time t (s) on a 360 x 640 portrait stage.
 *
 *  0.0–1.0  black → a soft studio light opens
 *  0.3–1.7  a silk ribbon flows in from the top and twists across the frame
 *  1.6–2.3  the silk folds itself into a dress silhouette
 *  2.2–3.4  a designer's pencil sketches the dress (call-outs: neckline, sleeves, pleats, embroidery, fabric)
 *  3.3–3.9  sketch becomes the finished dress (fill rises from the hem, particles)
 *  3.7–5.8  collections: the boutique's own saree photos (classic: glide up + gold light sweep;
 *           genz: dealt like stickers onto a fanned stack), each with its collection tag
 *  5.6–6.2  the last look turns and settles into the brand mark
 *  5.9–7.0  wordmark, silk wave, tagline letter by letter, light sweep / sparkles
 *  7.0–7.3  fade into the app
 */
export const DURATION = 7.3;
export const W = 360;
export const H = 640;
export type IntroTheme = 'classic' | 'genz';

export interface El { tag: string; props?: Record<string, string | number | undefined>; children?: (El | string)[] }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeBack = (x: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
type Pt = [number, number];

/* ---------------------------------------------------------------- colour helpers */
const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const toHex = (r: number[]) => '#' + r.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, k: number) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => lerp(v, y[i], k))); };
const light = (c: string, k: number) => mix(c, '#FFFFFF', k);
const dark = (c: string, k: number) => mix(c, '#000000', k);

/* ---------------------------------------------------------------- geometry */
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
/** closed symmetric outline from a right-side profile (neck → hem / inner leg) */
const outline = (ctrl: Pt[]): Pt[] => { const R = spline(ctrl, N); return [...R, ...R.map(([x, y]) => [360 - x, y] as Pt).reverse()]; };

const RIGHT_CTRL: Pt[] = [[193, 176], [214, 181], [226, 190], [227, 214], [214, 244], [205, 266], [214, 288], [240, 340], [270, 404], [292, 462]];
const RIGHT = spline(RIGHT_CTRL, N);
const LEFT: Pt[] = RIGHT.map(([x, y]) => [360 - x, y] as Pt);
const FLARE: Pt[] = outline(RIGHT_CTRL);

interface Outfit { tag: string; name: string; shape: Pt[]; colour: string; code: string }
const SAREE: Pt[] = outline([[192, 176], [212, 180], [221, 196], [215, 228], [204, 262], [213, 292], [215, 380], [222, 462]]);
const DRAPE: Pt[] = outline([[192, 176], [214, 181], [225, 200], [222, 220], [204, 236], [236, 300], [270, 380], [292, 462]]);
const GOWN: Pt[] = outline([[190, 182], [226, 186], [222, 206], [206, 250], [214, 300], [208, 372], [232, 430], [264, 462]]);
/** One entry per intro photo (src/data/images.ts INTRO_IMAGES), same order. */
const OUTFITS: Record<IntroTheme, Outfit[]> = {
  classic: [
    { tag: 'HERITAGE', name: 'Royal Zari Silk', shape: FLARE, colour: '#5B1470', code: 'SR-004' },
    { tag: 'FESTIVE', name: 'Emerald Zardozi', shape: SAREE, colour: '#0E5A43', code: 'SR-001' },
    { tag: 'RECEPTION', name: 'Rose Gold Crystal', shape: DRAPE, colour: '#C9937E', code: 'SR-003' },
    { tag: 'PARTY', name: 'Midnight Sequin', shape: GOWN, colour: '#1A1A1A', code: 'SR-002' },
  ],
  genz: [
    { tag: 'PARTY', name: 'lilac ruffle', shape: FLARE, colour: '#C9B6E4', code: 'RF-001' },
    { tag: 'GLAM', name: 'champagne rose', shape: DRAPE, colour: '#E2C28F', code: 'RF-002' },
    { tag: 'BRUNCH', name: 'sky ruffle', shape: SAREE, colour: '#9CB9D6', code: 'RF-004' },
    { tag: 'MINIMAL', name: 'ivory pearl', shape: GOWN, colour: '#F2EADB', code: 'RF-003' },
  ],
};

/* sketch strokes (drawn on the first look) */
const STROKES: Pt[][] = [
  [...RIGHT],
  [...LEFT],
  spline([[167, 176], [174, 192], [180, 199], [186, 192], [193, 176]], 14),
  spline([[214, 181], [236, 192], [252, 214], [240, 222], [227, 214]], 14),
  spline([[146, 181], [124, 192], [108, 214], [120, 222], [133, 214]], 14),
  spline([[155, 266], [168, 271], [180, 272], [192, 271], [205, 266]], 12),
  spline([[176, 272], [170, 340], [160, 400], [150, 458]], 12),
  spline([[186, 272], [192, 340], [200, 400], [210, 460]], 12),
  spline([[165, 270], [150, 340], [128, 400], [108, 456]], 12),
  spline([[196, 270], [212, 340], [234, 400], [254, 458]], 12),
];
const HEM_ZIG: Pt[] = Array.from({ length: 29 }, (_, i) => [74 + (i / 28) * 212, 452 - Math.sin((i / 28) * Math.PI) * 4 + (i % 2 ? -3 : 3)] as Pt);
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

/* silk ribbon */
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

/* ---------------------------------------------------------------- themes */
interface Look {
  bgA: string; bgB: string; glow: string; silk: string[]; sheen: string;
  ink: string; inkW: number; pencil: string; pencilCap: string;
  sticker: boolean; word: string; wordFont: string; wordSize: number; adv: number[];
  wordFill: string; wordShadow?: string; tagColour: string; tagFont: string; wave: string[];
  labelFont: string; chips: string[];
}
const LOOKS: Record<IntroTheme, Look> = {
  classic: {
    bgA: '#050505', bgB: '#0B0907', glow: '#F4E6CC', silk: ['#FBF4E6', '#D8B878', '#F3E2BF', '#B08A4A', '#EAD3A3'], sheen: '#FFF8EA',
    ink: '#F7EFE0', inkW: 1.2, pencil: '#1C1A17', pencilCap: '#D8B878',
    sticker: false, word: 'DRESSMATE', wordFont: 'CormorantGaramond_600SemiBold', wordSize: 34, adv: Array(9).fill(30),
    wordFill: 'url(#sweep)', tagColour: '#E6D6B8', tagFont: 'DMSans_400Regular', wave: ['#D8B878', '#D8B878', '#D8B878'],
    labelFont: 'DMSans_500Medium', chips: ['#D8B878'],
  },
  genz: {
    bgA: '#14082A', bgB: '#2A0C48', glow: '#FF7BC2', silk: ['#FF8FC8', '#FF4FA3', '#B98CFF', '#7FF5D2', '#FFE27A'], sheen: '#FFFFFF',
    ink: '#FFFFFF', inkW: 2, pencil: '#FF4FA3', pencilCap: '#FFE27A',
    sticker: true, word: 'dressmate', wordFont: 'PlusJakartaSans_800ExtraBold', wordSize: 46, adv: [29, 20, 26, 23, 23, 40, 26, 18, 26],
    wordFill: '#FFFFFF', wordShadow: '#FF4FA3', tagColour: '#FFE27A', tagFont: 'DMSans_600SemiBold', wave: ['#FF4FA3', '#B98CFF', '#7FF5D2'],
    labelFont: 'PlusJakartaSans_800ExtraBold', chips: ['#FFE27A', '#7FF5D2', '#FF8FC8', '#B98CFF', '#FFFFFF'],
  },
};

const CALLOUTS: { text: string; at: Pt; anchor: Pt; t0: number }[] = [
  { text: 'NECKLINE', at: [290, 168], anchor: [190, 186], t0: 2.45 },
  { text: 'SLEEVES', at: [62, 214], anchor: [116, 214], t0: 2.65 },
  { text: 'PLEATS', at: [298, 330], anchor: [222, 330], t0: 2.85 },
  { text: 'EMBROIDERY', at: [70, 498], anchor: [100, 452], t0: 3.05 },
  { text: 'FABRIC', at: [292, 498], anchor: [256, 440], t0: 3.25 },
];
const rand = (i: number, s: number) => { const a = Math.sin(i * s) * 43758.5453; return a - Math.floor(a); };
const PARTICLES = Array.from({ length: 18 }, (_, i) => ({ x: 80 + rand(i + 1, 12.9898) * 200, y: 280 + rand(i + 1, 78.233) * 190, d: 0.6 + rand(i + 1, 3.1) * 0.6, s: 0.8 + rand(i + 1, 12.9898) * 1.2, delay: rand(i + 1, 5.7) * 0.5 }));
const SPARKS = Array.from({ length: 9 }, (_, i) => ({ x: 40 + rand(i + 1, 9.1) * 280, y: 360 + rand(i + 1, 4.4) * 140, s: 5 + rand(i + 1, 2.2) * 7, t: 6.3 + rand(i + 1, 7.7) * 0.6 }));
const star = (x: number, y: number, s: number) => `M${r1(x)},${r1(y - s)} Q${r1(x + s * 0.18)},${r1(y - s * 0.18)} ${r1(x + s)},${r1(y)} Q${r1(x + s * 0.18)},${r1(y + s * 0.18)} ${r1(x)},${r1(y + s)} Q${r1(x - s * 0.18)},${r1(y + s * 0.18)} ${r1(x - s)},${r1(y)} Q${r1(x - s * 0.18)},${r1(y - s * 0.18)} ${r1(x)},${r1(y - s)} Z`;

const TAG = 'Imagine It. Sketch It. Wear It.';
const CARD = { x: 94, y: 92, w: 172, h: 400 };
/** when photo i arrives */
const photoIn = (i: number) => (i === 0 ? 3.75 : 4.0 + (i - 1) * 0.55);
/** 0..1 visibility of the real photo for look i (Gen-Z keeps dealt cards on the stack) */
const photoAlpha = (t: number, i: number, n: number, stack = false) => {
  const inT = photoIn(i);
  const outT = stack || i === n - 1 ? 5.5 : 4.0 + i * 0.55;
  return seg(t, inT, inT + 0.3) * (1 - seg(t, outT, outT + 0.3));
};
/** start of the morph into look i (i ≥ 1) */
const LOOK_T = [3.3, 4.0, 4.55, 5.1];
const MORPH = 0.32;

export type PhotoSrc = string | number;

export function scene(t: number, theme: IntroTheme = 'classic', photos: PhotoSrc[] = []): El[] {
  const L = LOOKS[theme];
  const looks = OUTFITS[theme];
  const z = L.sticker;
  const out: El[] = [];

  // current look (shape + colour)
  let shape = looks[0].shape;
  let colour = looks[0].colour;
  let lookIdx = 0;
  for (let i = 1; i < looks.length; i++) {
    const k = ease(seg(t, LOOK_T[i], LOOK_T[i] + MORPH));
    if (k <= 0) break;
    shape = shape.map((p, j) => [lerp(p[0], looks[i].shape[j][0], k), lerp(p[1], looks[i].shape[j][1], k)] as Pt);
    colour = mix(colour, looks[i].colour, k);
    if (k > 0.5) lookIdx = i;
  }

  // ---------- defs
  const sweepX = lerp(-140, 520, ease(seg(t, 6.45, 7.0)));
  const shimmer = Math.sin(t * 1.6) * 60;
  const stops = (c: string[]): El[] => c.map((s, i) => ({ tag: 'stop', props: { offset: r2(i / (c.length - 1)), stopColor: s } }));
  out.push({ tag: 'defs', children: [
    { tag: 'linearGradient', props: { id: 'bg', x1: 0, y1: 0, x2: 0, y2: 640, gradientUnits: 'userSpaceOnUse' }, children: stops([L.bgA, L.bgB, L.bgA]) },
    { tag: 'radialGradient', props: { id: 'light', cx: 180, cy: 300, r: 300, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.glow, stopOpacity: z ? 0.42 : 0.55 } },
      { tag: 'stop', props: { offset: 0.45, stopColor: z ? '#7A3CFF' : '#8C6E46', stopOpacity: z ? 0.22 : 0.16 } },
      { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'silk', x1: 60 + shimmer, y1: 0, x2: 300 + shimmer, y2: 640, gradientUnits: 'userSpaceOnUse' }, children: stops(L.silk) },
    { tag: 'linearGradient', props: { id: 'dress', x1: 120, y1: 170, x2: 250, y2: 470, gradientUnits: 'userSpaceOnUse' }, children: stops(z ? [light(colour, 0.18), colour, colour, dark(colour, 0.12)] : [light(colour, 0.6), colour, light(colour, 0.3), dark(colour, 0.35)]) },
    { tag: 'linearGradient', props: { id: 'fold', x1: 0, y1: 0, x2: 360, y2: 0, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#000000', stopOpacity: z ? 0.12 : 0.3 } },
      { tag: 'stop', props: { offset: 0.42, stopColor: '#000000', stopOpacity: 0 } },
      { tag: 'stop', props: { offset: 0.6, stopColor: '#FFFFFF', stopOpacity: z ? 0.28 : 0.2 } },
      { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: z ? 0.12 : 0.32 } },
    ] },
    { tag: 'linearGradient', props: { id: 'sweep', x1: sweepX - 70, y1: 0, x2: sweepX + 70, y2: 0, gradientUnits: 'userSpaceOnUse' }, children: stops(['#F7EFE0', '#FFFFFF', '#FFF6DE', '#F7EFE0']) },
    { tag: 'linearGradient', props: { id: 'wave', x1: 0, y1: 0, x2: 360, y2: 0, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.wave[0], stopOpacity: 0 } },
      { tag: 'stop', props: { offset: 0.3, stopColor: L.wave[0], stopOpacity: 0.6 } },
      { tag: 'stop', props: { offset: 0.65, stopColor: L.wave[1], stopOpacity: 0.6 } },
      { tag: 'stop', props: { offset: 1, stopColor: L.wave[2], stopOpacity: 0 } },
    ] },
      { tag: 'clipPath', props: { id: 'rise' }, children: [{ tag: 'rect', props: { x: 0, y: lerp(470, 160, ease(seg(t, 3.3, 3.9))), width: 360, height: 640 } }] },
  ] });

  // ---------- stage
  out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: 'url(#bg)' } });
  const lightA = easeOut(seg(t, 0.1, 1.1)) * (1 - 0.4 * seg(t, 5.8, 6.4));
  out.push({ tag: 'circle', props: { cx: 180, cy: 300, r: lerp(40, 300, easeOut(seg(t, 0, 1.2))), fill: 'url(#light)', opacity: r2(lightA) } });
  if (z) {
    // soft neon spotlights drifting in the background
    for (let i = 0; i < 3; i++) {
      const a = seg(t, 0.2 + i * 0.2, 1.4 + i * 0.2) * (1 - seg(t, 6.9, 7.3));
      out.push({ tag: 'circle', props: { cx: r1(60 + i * 120 + Math.sin(t * 0.9 + i) * 30), cy: r1(120 + i * 170 + Math.cos(t * 0.7 + i) * 20), r: 80, fill: ['#FF4FA3', '#7A3CFF', '#3EE0B0'][i], opacity: r2(a * 0.12) } });
    }
  }

  // ---------- silk ribbon → silhouette
  const morph = ease(seg(t, 1.6, 2.3));
  if (t > 0.3 && t < 3.8) {
    const head = lerp(0, 0.86, easeOut(seg(t, 0.3, 1.7)));
    const rib = ribbon(t, head);
    const sh = morph > 0 ? rib.map((p, i) => [lerp(p[0], FLARE[i][0], morph), lerp(p[1], FLARE[i][1], morph)] as Pt) : rib;
    const fade = morph >= 1 ? lerp(1, 0.14, seg(t, 2.3, 2.6)) * (1 - seg(t, 3.4, 3.8)) : 1;
    out.push({ tag: 'path', props: { d: closed(sh), fill: 'url(#silk)', opacity: r2(fade) } });
    if (morph < 1) out.push({ tag: 'polyline', props: { points: pts(sh.slice(0, N)), fill: 'none', stroke: L.sheen, strokeWidth: 1.1, strokeOpacity: r2((1 - morph) * 0.7) } });
  }

  // ---------- the dress / looks
  const turn = ease(seg(t, 5.6, 6.2));
  const sx = Math.cos(turn * Math.PI * 2) * (1 - turn) + turn;
  const k = lerp(1, 0.3, turn);
  const ty = lerp(0, 12, turn);
  const dressTf = `translate(180 ${r1(318 + ty)}) scale(${r2(sx * k)} ${r2(k)}) translate(-180 -318)`;
  const dress: El[] = [];
  if (t >= 3.3) {
    const detail = 1 - seg(t, 3.95, 4.15);
    const fill: El[] = [];
    if (z) fill.push({ tag: 'path', props: { d: closed(shape), fill: '#0B0B0B', transform: 'translate(6 6)' } });
    fill.push({ tag: 'path', props: { d: closed(shape), fill: 'url(#dress)' } });
    fill.push({ tag: 'path', props: { d: closed(shape), fill: 'url(#fold)' } });
    if (detail > 0) {
      const dc = z ? '#0B0B0B' : '#8A6630';
      fill.push({ tag: 'g', props: { opacity: r2(detail) }, children: [
        ...STROKES.slice(6, 10).map((p): El => ({ tag: 'polyline', props: { points: pts(p), fill: 'none', stroke: dc, strokeWidth: 1.2, strokeOpacity: 0.45 } })),
        { tag: 'polyline', props: { points: pts(HEM_ZIG), fill: 'none', stroke: dc, strokeWidth: 1.4 } },
      ] });
    }
    if (z) fill.push({ tag: 'path', props: { d: closed(shape), fill: 'none', stroke: '#0B0B0B', strokeWidth: 2.6, strokeLinejoin: 'round' } });
    dress.push({ tag: 'g', props: { clipPath: 'url(#rise)' }, children: fill });
  }

  // ---------- pencil sketch
  const sk = seg(t, 2.2, 3.4);
  const sketchFade = 1 - seg(t, 3.6, 4.0);
  let tip: Pt | null = null;
  if (sk > 0 && sketchFade > 0) {
    let left = sk * TOTAL;
    STROKES.forEach((p, i) => {
      if (left <= 0) return;
      const k2 = clamp(left / LENS[i]);
      left -= LENS[i];
      const part = partial(p, k2);
      if (k2 < 1) tip = part.tip;
      dress.push({ tag: 'polyline', props: { points: pts(part.pts), fill: 'none', stroke: L.ink, strokeWidth: i < 2 ? L.inkW + 0.3 : L.inkW, strokeOpacity: r2(sketchFade * 0.9), strokeLinecap: 'round', strokeLinejoin: 'round' } });
    });
  }
  const realA = photos.length ? Math.max(...photos.map((_, i) => photoAlpha(t, i, photos.length, z))) : 0;
  out.push({ tag: 'g', props: { transform: dressTf, opacity: r2(1 - realA) }, children: dress });

  // ---------- sketch → reality: the boutique's own photos, one per collection look
  const rx = z ? 20 : 3;
  const dealt = photos.map((_, i) => t >= photoIn(i));
  photos.forEach((href, i) => {
    const a = photoAlpha(t, i, photos.length, z);
    if (a <= 0) return;
    const start = photoIn(i);
    const land = easeOut(seg(t, start, start + 0.45));
    const zoom = lerp(1.14, 1, easeOut(seg(t, start, start + 1.4)));   // slow push-in
    const zw = CARD.w * zoom, zh = CARD.h * zoom;
    const cid = `card${i}`;
    const kids: El[] = [];
    const defs: El[] = [{ tag: 'clipPath', props: { id: cid }, children: [{ tag: 'rect', props: { x: CARD.x, y: CARD.y, width: CARD.w, height: CARD.h, rx } }] }];
    let tf: string;
    if (z) {
      // dealt like stickers: newest on top, older cards fan out behind it
      const behind = dealt.filter((d, j) => d && j > i).length;
      const rot = [-4, 5, -3, 4][i % 4] - behind * 4;
      const fx = lerp(150, 0, land) - behind * 14, fy = lerp(70, 0, land) + behind * 8;
      tf = `translate(${r1(fx)} ${r1(fy)}) rotate(${r1(lerp(18, rot, land))} 180 292) translate(180 292) scale(${r2(1 - behind * 0.05)}) translate(-180 -292)`;
      kids.push({ tag: 'rect', props: { x: CARD.x + 7, y: CARD.y + 7, width: CARD.w, height: CARD.h, rx, fill: '#0B0B0B' } });
    } else {
      // glides up into place inside a gold frame
      tf = `translate(0 ${r1(lerp(36, 0, land))})`;
      const g = '#D8B878', o = 8, c = 16;
      for (const [cx, cy, dx, dy] of [[CARD.x - o, CARD.y - o, 1, 1], [CARD.x + CARD.w + o, CARD.y - o, -1, 1], [CARD.x - o, CARD.y + CARD.h + o, 1, -1], [CARD.x + CARD.w + o, CARD.y + CARD.h + o, -1, -1]]) {
        kids.push({ tag: 'polyline', props: { points: pts([[cx, cy + dy * c], [cx, cy], [cx + dx * c, cy]]), fill: 'none', stroke: g, strokeWidth: 1, strokeOpacity: 0.85 } });
      }
    }
    kids.push({ tag: 'rect', props: { x: CARD.x, y: CARD.y, width: CARD.w, height: CARD.h, rx, fill: z ? '#2A0C48' : '#14110C' } });
    kids.push({ tag: 'image', props: { href: href as string, x: r1(180 - zw / 2), y: r1(CARD.y), width: r1(zw), height: r1(zh), preserveAspectRatio: 'xMidYMin slice', clipPath: `url(#${cid})` } });
    // soft shade at the foot of the card, with the boutique and design code
    defs.push({ tag: 'linearGradient', props: { id: `scrim${i}`, x1: 0, y1: CARD.y + CARD.h - 90, x2: 0, y2: CARD.y + CARD.h, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#000000', stopOpacity: 0 } },
      { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.62 } },
    ] });
    kids.push({ tag: 'rect', props: { x: CARD.x, y: CARD.y + CARD.h - 90, width: CARD.w, height: 90, fill: `url(#scrim${i})`, clipPath: `url(#${cid})` } });
    kids.push({ tag: 'text', props: { x: CARD.x + 12, y: CARD.y + CARD.h - 14, fill: '#FFFFFF', fontSize: 7.5, letterSpacing: 2, fontFamily: z ? L.labelFont : 'DMSans_500Medium', opacity: 0.9 }, children: [`AURA\u00A0STUDIOS\u00A0\u00B7\u00A0${looks[i]?.code ?? ''}`] });
    // a light sweep across the fabric as the card lands (classic)
    const sw = seg(t, start + 0.15, start + 0.85);
    if (!z && sw > 0 && sw < 1) {
      const sx2 = lerp(CARD.x - 80, CARD.x + CARD.w + 80, ease(sw));
      defs.push({ tag: 'linearGradient', props: { id: `shine${i}`, x1: sx2 - 40, y1: CARD.y, x2: sx2 + 40, y2: CARD.y + 60, gradientUnits: 'userSpaceOnUse' }, children: [
        { tag: 'stop', props: { offset: 0, stopColor: '#FFF6DE', stopOpacity: 0 } },
        { tag: 'stop', props: { offset: 0.5, stopColor: '#FFF6DE', stopOpacity: 0.32 } },
        { tag: 'stop', props: { offset: 1, stopColor: '#FFF6DE', stopOpacity: 0 } },
      ] });
      kids.push({ tag: 'rect', props: { x: CARD.x, y: CARD.y, width: CARD.w, height: CARD.h, fill: `url(#shine${i})`, clipPath: `url(#${cid})` } });
    }
    kids.push({ tag: 'rect', props: { x: CARD.x, y: CARD.y, width: CARD.w, height: CARD.h, rx, fill: 'none', stroke: z ? '#0B0B0B' : '#F7EFE0', strokeWidth: z ? 3 : 0.5, strokeOpacity: z ? 1 : 0.35 } });
    // Gen-Z: sticker on the newest card
    const top = z && !dealt.some((d, j) => d && j > i);
    if (top) {
      const pop = easeBack(seg(t, start + 0.25, start + 0.5));
      if (pop > 0) kids.push({ tag: 'g', props: { transform: `translate(${CARD.x + CARD.w - 6} ${CARD.y + 18}) rotate(12) scale(${r2(Math.max(0.01, pop))})` }, children: [
        { tag: 'rect', props: { x: -30, y: -11, width: 60, height: 22, rx: 11, fill: L.chips[i % L.chips.length], stroke: '#0B0B0B', strokeWidth: 2 } },
        { tag: 'text', props: { x: 0, y: 3.5, fill: '#0B0B0B', fontSize: 9, textAnchor: 'middle', fontFamily: L.labelFont }, children: ['NEW\u00A0DROP'] },
      ] });
    }
    out.push({ tag: 'g', props: { opacity: r2(a), transform: tf }, children: [{ tag: 'defs', children: defs }, ...kids] });
  });

  const pencilA = sk > 0 && sk < 1 ? 1 : sk >= 1 ? 1 - seg(t, 3.4, 3.7) : 0;
  if (pencilA > 0) {
    const last = STROKES[STROKES.length - 1];
    const [px, py] = tip ?? last[last.length - 1];
    out.push({ tag: 'g', props: { transform: `translate(${r1(px)} ${r1(py)}) rotate(-38)`, opacity: r2(pencilA) }, children: [
      { tag: 'path', props: { d: 'M0,0 L-3.2,-11 L3.2,-11 Z', fill: '#E9D7B4' } },
      { tag: 'path', props: { d: 'M0,0 L-1,-3.4 L1,-3.4 Z', fill: '#2A2A2A' } },
      { tag: 'rect', props: { x: -3.2, y: -88, width: 6.4, height: 77, fill: L.pencil, stroke: z ? '#0B0B0B' : undefined, strokeWidth: z ? 1 : undefined } },
      { tag: 'rect', props: { x: -3.4, y: -96, width: 6.8, height: 8, fill: L.pencilCap } },
    ] });
  }

  // design call-outs while sketching (Gen-Z only: Classic stays calm and uncluttered)
  if (z) CALLOUTS.forEach((c, i) => {
    const a = seg(t, c.t0, c.t0 + 0.2) * (1 - seg(t, c.t0 + 0.55, c.t0 + 0.75));
    if (a <= 0) return;
    if (z) {
      const w = c.text.length * 7.2 + 16;
      const pop = easeBack(seg(t, c.t0, c.t0 + 0.25));
      out.push({ tag: 'g', props: { opacity: r2(a), transform: `translate(${c.at[0]} ${c.at[1]}) rotate(${i % 2 ? 6 : -6}) scale(${r2(pop)})` }, children: [
        { tag: 'rect', props: { x: -w / 2 + 3, y: -8, width: w, height: 20, rx: 10, fill: '#0B0B0B' } },
        { tag: 'rect', props: { x: -w / 2, y: -11, width: w, height: 20, rx: 10, fill: L.chips[i % L.chips.length], stroke: '#0B0B0B', strokeWidth: 1.6 } },
        { tag: 'text', props: { x: 0, y: 3.2, fill: '#0B0B0B', fontSize: 9, letterSpacing: 0.8, textAnchor: 'middle', fontFamily: L.labelFont }, children: [c.text] },
      ] });
    } else {
      out.push({ tag: 'g', props: { opacity: r2(a) }, children: [
        { tag: 'polyline', props: { points: pts([c.anchor, [lerp(c.anchor[0], c.at[0], 0.7), c.at[1] - 4], [c.at[0], c.at[1] - 4]]), fill: 'none', stroke: L.chips[0], strokeWidth: 0.6 } },
        { tag: 'circle', props: { cx: c.anchor[0], cy: c.anchor[1], r: 2, fill: L.chips[0] } },
        { tag: 'text', props: { x: c.at[0], y: c.at[1] + 8, fill: '#F7EFE0', fontSize: 8.5, letterSpacing: 2.2, textAnchor: 'middle', fontFamily: L.labelFont }, children: [c.text] },
      ] });
    }
  });

  // collection tag for each look
  looks.forEach((lk, i) => {
    const start = i === 0 ? 3.75 : LOOK_T[i] + MORPH - 0.05;
    const endT = i < looks.length - 1 ? LOOK_T[i + 1] : 5.6;
    const a = seg(t, start, start + 0.15) * (1 - seg(t, endT - 0.05, endT + 0.1));
    if (a <= 0) return;
    if (z) {
      const label = `${lk.tag} · ${lk.name}`;
      const w = label.length * 7.4 + 28;
      const pop = easeBack(seg(t, start, start + 0.28));
      out.push({ tag: 'g', props: { opacity: r2(a), transform: `translate(180 528) rotate(${i % 2 ? 3 : -3}) scale(${r2(pop)})` }, children: [
        { tag: 'rect', props: { x: -w / 2 + 4, y: -11, width: w, height: 30, rx: 15, fill: '#0B0B0B' } },
        { tag: 'rect', props: { x: -w / 2, y: -15, width: w, height: 30, rx: 15, fill: L.chips[(i + 1) % L.chips.length], stroke: '#0B0B0B', strokeWidth: 2 } },
        { tag: 'text', props: { x: 0, y: 4.5, fill: '#0B0B0B', fontSize: 12, textAnchor: 'middle', fontFamily: L.labelFont }, children: [label] },
      ] });
    } else {
      const rise = lerp(8, 0, easeOut(seg(t, start, start + 0.25)));
      out.push({ tag: 'g', props: { opacity: r2(a), transform: `translate(0 ${r1(rise)})` }, children: [
        { tag: 'text', props: { x: 180, y: 520, fill: '#D8B878', fontSize: 8.5, letterSpacing: 4, textAnchor: 'middle', fontFamily: 'DMSans_500Medium' }, children: [`${lk.tag} COLLECTION`] },
        { tag: 'text', props: { x: 180, y: 544, fill: '#F7EFE0', fontSize: 22, textAnchor: 'middle', fontFamily: 'CormorantGaramond_500Medium_Italic' }, children: [lk.name] },
        { tag: 'polyline', props: { points: pts([[150, 554], [210, 554]]), stroke: '#D8B878', strokeWidth: 0.6, fill: 'none' } },
      ] });
    }
  });
  // collection counter dots
  const dotsA = seg(t, 3.7, 3.9) * (1 - seg(t, 5.5, 5.7));
  if (dotsA > 0) {
    looks.forEach((_, i) => {
      const on = i === lookIdx;
      out.push({ tag: 'circle', props: { cx: 180 + (i - 1.5) * 12, cy: 574, r: on ? 3.2 : 2, fill: z ? '#FFFFFF' : '#D8B878', opacity: r2(dotsA * (on ? 1 : 0.4)) } });
    });
  }

  // particles while the dress forms
  for (const p of PARTICLES) {
    const pt = seg(t, 3.3 + p.delay, 3.3 + p.delay + p.d);
    if (pt <= 0 || pt >= 1) continue;
    const x = r1(p.x + Math.sin(pt * 3 + p.x) * 6), y = r1(p.y - pt * 60), op = r2(Math.sin(pt * Math.PI) * 0.75);
    out.push(z ? { tag: 'path', props: { d: star(x, y, p.s * 2.4), fill: L.chips[Math.floor(p.x) % L.chips.length], opacity: op } } : { tag: 'circle', props: { cx: x, cy: y, r: p.s, fill: '#F2DCA8', opacity: op } });
  }

  // ---------- brand
  const waveA = seg(t, 5.9, 6.5);
  if (waveA > 0) {
    for (let j = 0; j < 2; j++) {
      const wp: Pt[] = [];
      for (let i = 0; i <= 36; i++) wp.push([(i / 36) * 360, 398 + j * 10 + Math.sin((i / 36) * Math.PI * 2 + t * 1.8 + j * 1.3) * (10 - j * 3)]);
      const bottom: Pt[] = wp.map(([x, y]) => [x, y + (z ? 22 : 16) - j * 6] as Pt).reverse();
      out.push({ tag: 'path', props: { d: closed([...wp, ...bottom]), fill: 'url(#wave)', opacity: r2(waveA * ((z ? 0.6 : 0.42) - j * 0.16)) } });
    }
  }
  const markA = seg(t, 6.0, 6.35);
  if (markA > 0) {
    out.push({ tag: 'g', props: { transform: 'translate(204 372) rotate(-38)', opacity: r2(markA) }, children: [
      { tag: 'path', props: { d: 'M0,0 L-2,-7 L2,-7 Z', fill: z ? '#FFFFFF' : '#F7EFE0' } },
      { tag: 'rect', props: { x: -2, y: -58, width: 4, height: 51, fill: z ? L.pencil : '#F7EFE0', stroke: z ? '#0B0B0B' : undefined, strokeWidth: z ? 0.8 : undefined } },
      { tag: 'rect', props: { x: -2.1, y: -63, width: 4.2, height: 5, fill: L.pencilCap } },
    ] });
  }
  const totalW = L.adv.reduce((a, b) => a + b, 0);
  let cursor = 180 - totalW / 2;
  L.word.split('').forEach((ch, i) => {
    const x = cursor + L.adv[i] / 2;
    cursor += L.adv[i];
    const start = 5.95 + i * 0.07;
    const a = easeOut(seg(t, start, start + (z ? 0.3 : 0.45)));
    if (a <= 0) return;
    const s = z ? Math.max(0.01, easeBack(seg(t, start, start + 0.38))) : lerp(0.86, 1, a);
    const dy = z ? lerp(-26, 0, easeBack(seg(t, start, start + 0.38))) : 0;
    const y = z ? 426 : 418;
    if (z && L.wordShadow) {
      out.push({ tag: 'text', props: { x: 0, y: 0, transform: `translate(${r1(x + 3)} ${r1(y + dy + 3)}) scale(${r2(s)})`, fill: L.wordShadow, fontSize: L.wordSize, textAnchor: 'middle', fontFamily: L.wordFont, opacity: r2(a) }, children: [ch] });
    }
    out.push({ tag: 'text', props: { x: 0, y: 0, transform: `translate(${r1(x)} ${r1(y + dy)}) scale(${r2(s)})`, fill: L.wordFill, fontSize: L.wordSize, textAnchor: 'middle', fontFamily: L.wordFont, opacity: r2(a) }, children: [ch] });
  });
  const ln = ease(seg(t, 6.4, 6.8));
  if (ln > 0 && !z) out.push({ tag: 'polyline', props: { points: pts([[180 - 70 * ln, 436], [180 + 70 * ln, 436]]), stroke: '#D8B878', strokeWidth: 0.7, fill: 'none' } });
  const shown = seg(t, 6.35, 6.95) * TAG.length;
  if (shown > 0) {
    out.push({ tag: 'text', props: { x: 180, y: z ? 468 : 462, fontSize: z ? 12.5 : 11.5, letterSpacing: z ? 0.6 : 1.6, textAnchor: 'middle', fill: L.tagColour, fontFamily: L.tagFont },
      children: TAG.split('').map((c, i): El => ({ tag: 'tspan', props: { fillOpacity: r2(clamp(shown - i)) }, children: [c === ' ' ? ' ' : c] })) });
  }
  if (z) {
    for (const s of SPARKS) {
      const a = seg(t, s.t, s.t + 0.15) * (1 - seg(t, s.t + 0.25, s.t + 0.45));
      if (a <= 0) continue;
      out.push({ tag: 'path', props: { d: star(s.x, s.y, s.s * Math.max(0.01, easeBack(seg(t, s.t, s.t + 0.2)))), fill: '#FFFFFF', opacity: r2(a) } });
    }
  }

  // ---------- exit
  const exit = seg(t, 7.0, 7.3);
  if (exit > 0) out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: L.bgA, opacity: r2(exit) } });
  return out;
}
