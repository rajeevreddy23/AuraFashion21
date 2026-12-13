/**
 * Dressmate intro (≈7 s, tap skips): a simple, classic film title. Black, silver and white light; no photos.
 *
 *  0.0  black with fine film grain. Two hairlines draw out from the centre and open into a widescreen frame.
 *  0.6  an anamorphic flare (a long horizontal streak of light) glides across the frame and settles at the centre.
 *  1.9  DRESSMATE fades up out of the light: wide-spaced letters drift together and come into focus,
 *       while the camera slowly pushes in.
 *  3.7  a rule draws out under the name and the tagline appears.
 *  4.9  a glint of light runs across the letters.
 *  6.2  the frame opens and the picture fades up into the homepage colour.
 *
 * Pure scene description: scene(t, theme, view, home) returns the SVG element tree for time t on a 360 x 640
 * stage that fitView grows to fill any screen.
 */
export const W = 360;
export const H = 640;
export type IntroTheme = 'classic' | 'genz';
/** the visible area in stage units: always contains the 360 x 640 box, grows to fill wider or taller screens */
export interface View { x: number; y: number; w: number; h: number }
export const fitView = (sw: number, sh: number): View => {
  if (!sw || !sh) return { x: 0, y: 0, w: W, h: H };
  const k = Math.min(sw / W, sh / H);
  const w = sw / k, h = sh / k;
  return { x: -(w - W) / 2, y: -(h - H) / 2, w, h };
};
export interface El { tag: string; props?: Record<string, string | number | undefined>; children?: (El | string)[] }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
/** in for [a,b], out for [c,d] */
const life = (t: number, a: number, b: number, c: number, d: number) => Math.min(ease(seg(t, a, b)), 1 - ease(seg(t, c, d)));
const rand = (i: number) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

interface Look { bg: string; gold: string; light: string; deep: string; tag: string; font: string; sans: string; word: string; size: number; track: number }
const LOOKS: Record<IntroTheme, Look> = {
  classic: { bg: '#000000', gold: '#B9BEC6', light: '#FFFFFF', deep: '#3A3D42', tag: '#AEB3BB', font: 'CormorantGaramond_600SemiBold', sans: 'DMSans_500Medium', word: 'DRESSMATE', size: 33, track: 9 },
  genz: { bg: '#07040C', gold: '#E9C9A0', light: '#FFF2E3', deep: '#5B3A4E', tag: '#F1D9C4', font: 'PlusJakartaSans_800ExtraBold', sans: 'DMSans_500Medium', word: 'dressmate', size: 44, track: 1 },
};
export const TAGLINE = 'DESIGN YOUR STYLE. DEFINE YOUR WORLD.';
/** rough glyph advances (em) so each letter lands in its own slot */
const ADV: Record<IntroTheme, Record<string, number>> = {
  classic: { D: 0.72, R: 0.64, E: 0.6, S: 0.5, M: 0.88, A: 0.68, T: 0.62 },
  genz: { d: 0.62, r: 0.42, e: 0.56, s: 0.46, m: 0.9, a: 0.56, t: 0.4 },
};

// timeline (seconds)
const FRAME = [0.05, 0.9]; // hairlines draw and open into the widescreen frame
const FLARE = [0.6, 2.2]; // the anamorphic streak glides in and settles
const NAME = [1.9, 3.7]; // the name fades up and comes into focus
const RULE = 3.7;
const GLINT = [4.9, 5.7];
const OUT = [6.2, 7.0];
export const DURATION = OUT[1];

const full = (v: View, fill: string, opacity?: number): El => ({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill, opacity: opacity === undefined ? undefined : r2(opacity) } });

/** the widescreen frame: a slightly lifted band between two fine hairlines, like a film gate */
function frame(t: number, v: View, L: Look): El[] {
  const draw = ease(seg(t, FRAME[0], FRAME[0] + 0.5));
  const open = ease(seg(t, FRAME[0] + 0.35, FRAME[1]));
  const close = ease(seg(t, OUT[0], OUT[1]));
  const half = lerp(2, 150, open) + close * v.h * 0.6; // band half-height (stage units)
  const out: El[] = [];
  const top = 320 - half, bot = 320 + half;
  out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(top), width: r1(v.w), height: r1(bot - top), fill: 'url(#band)', opacity: r2(draw) } });
  const w = v.w * draw;
  const lineOp = r2(0.55 * draw * (1 - close));
  for (const y of [top, bot]) out.push({ tag: 'rect', props: { x: r1(180 - w / 2), y: r1(y - 0.25), width: r1(w), height: 0.5, fill: 'url(#lineGlow)', opacity: lineOp } });
  return out;
}

/** an anamorphic lens flare: a long thin horizontal streak with a soft core, gliding to the centre */
function flare(t: number, v: View, L: Look): El[] {
  const on = life(t, FLARE[0], FLARE[0] + 0.5, OUT[0], OUT[0] + 0.5);
  if (on <= 0) return [];
  const x = lerp(v.x + v.w * 0.08, 180, easeOut(seg(t, FLARE[0], FLARE[1])));
  const breathe = 0.85 + 0.15 * Math.sin(t * 2.1);
  // brighter while the name forms, calmer once it has landed
  const k = on * breathe * (1 - 0.45 * ease(seg(t, NAME[1], NAME[1] + 0.8)));
  const len = v.w * lerp(0.5, 1.3, ease(seg(t, FLARE[0], FLARE[1])));
  return [
    { tag: 'ellipse', props: { cx: r1(x), cy: 320, rx: r1(len * 0.55), ry: 34, fill: 'url(#flare)', opacity: r2(0.35 * k) } },
    { tag: 'rect', props: { x: r1(x - len / 2), y: 319.4, width: r1(len), height: 1.2, fill: 'url(#lineGlow)', opacity: r2(0.9 * k) } },
    { tag: 'rect', props: { x: r1(x - len * 0.3), y: 319.75, width: r1(len * 0.6), height: 0.5, fill: L.light, opacity: r2(0.7 * k) } },
    { tag: 'circle', props: { cx: r1(x), cy: 320, r: 22, fill: 'url(#flare)', opacity: r2(0.6 * k) } },
    // two faint lens ghosts mirrored across the centre, as a real anamorphic lens throws them
    { tag: 'ellipse', props: { cx: r1(360 - x + 40), cy: 320, rx: 16, ry: 5, fill: 'url(#flare)', opacity: r2(0.22 * k) } },
    { tag: 'ellipse', props: { cx: r1(360 - x - 70), cy: 320, rx: 9, ry: 3, fill: 'url(#flare)', opacity: r2(0.18 * k) } },
  ];
}

/** DRESSMATE fades up from the light: wide letters drift together and come into focus; then the rule and tagline */
function brand(t: number, v: View, L: Look, theme: IntroTheme): El[] {
  if (t < NAME[0]) return [];
  const out: El[] = [];
  const cx = 180, cy = 332;
  const word = L.word, n = word.length;
  const fade = 1 - ease(seg(t, OUT[0], OUT[1] - 0.2));
  const q = seg(t, NAME[0], NAME[1]);
  const push = lerp(1.04, 1, easeOut(seg(t, NAME[0], OUT[0]))); // slow camera push-in
  const size = L.size * push;
  const track = lerp(L.track + 8, L.track, easeOut(q)) * push;
  const widths = [...word].map((ch) => (ADV[theme][ch] ?? 0.6) * size);
  const total = widths.reduce((a, b) => a + b, 0) + track * (n - 1);
  let x = cx - total / 2;
  const centres = widths.map((w) => { const c = x + w / 2; x += w + track; return c; });
  const focus = easeOut(seg(t, NAME[0] + 0.3, NAME[1])); // 0 soft → 1 sharp
  for (let i = 0; i < n; i++) {
    // letters arrive from the centre outwards
    const d = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2);
    const op = ease(seg(t, NAME[0] + d * 0.45, NAME[0] + d * 0.45 + 0.9)) * fade;
    if (op <= 0) continue;
    const letter = (dx: number, o: number): El => ({ tag: 'text', props: { x: r1(centres[i] + dx), y: r1(cy), fill: 'url(#name)', fontSize: r1(size), textAnchor: 'middle', fontFamily: L.font, opacity: r2(o) }, children: [word[i]] });
    // out of focus: a soft horizontal smear (two ghosts) that closes in as the lens focuses
    const smear = (1 - focus) * 7;
    if (smear > 0.3) {
      out.push(letter(-smear, op * 0.28));
      out.push(letter(smear, op * 0.28));
    }
    out.push(letter(0, op * lerp(0.55, 1, focus)));
  }
  // the glint: a narrow beam of light crossing the letters
  const g = seg(t, GLINT[0], GLINT[1]);
  if (g > 0 && g < 1) {
    const gx = lerp(cx - total / 2 - 30, cx + total / 2 + 30, ease(g));
    out.push({ tag: 'ellipse', props: { cx: r1(gx), cy: r1(cy - size * 0.32), rx: 14, ry: r1(size * 0.7), fill: 'url(#flare)', opacity: r2(0.45 * Math.sin(Math.PI * g) * fade) } });
  }
  const ul = ease(seg(t, RULE, RULE + 0.6)) * fade;
  if (ul > 0) out.push({ tag: 'rect', props: { x: r1(cx - 70 * ul), y: cy + 20, width: r1(140 * ul), height: 0.6, fill: 'url(#lineGlow)', opacity: r2(0.9 * fade) } });
  const tg = easeOut(seg(t, RULE + 0.35, RULE + 1.1)) * fade;
  if (tg > 0) out.push({ tag: 'text', props: { x: cx, y: r1(cy + 44 + lerp(4, 0, tg)), fill: L.tag, fontSize: 8.5, letterSpacing: r2(lerp(5, 2.6, tg)), textAnchor: 'middle', fontFamily: L.sans, opacity: r2(tg) }, children: [TAGLINE] });
  return out;
}

/** fine film grain and a few drifting specks of dust in the light */
function grain(t: number, v: View, L: Look): El[] {
  const out: El[] = [];
  const frameNo = Math.floor(t * 24); // grain changes at film rate, 24 frames a second
  const pres = 1 - ease(seg(t, OUT[0], OUT[1]));
  for (let i = 0; i < 70; i++) {
    const a = rand(i * 7 + frameNo * 131), b = rand(i * 13 + frameNo * 71), c = rand(i + frameNo * 17);
    out.push({ tag: 'rect', props: { x: r1(v.x + a * v.w), y: r1(v.y + b * v.h), width: 0.7, height: 0.7, fill: c > 0.5 ? '#FFFFFF' : '#808080', opacity: r2((0.05 + 0.1 * c) * pres) } });
  }
  for (let i = 0; i < 14; i++) {
    const s1 = rand(i + 500), s2 = rand(i + 600), s3 = rand(i + 700);
    const y = 320 + (s2 - 0.5) * 260 - t * (4 + s3 * 6);
    const x = v.x + s1 * v.w + Math.sin(t * 0.7 + i) * 6;
    const op = 0.35 * life(t, 0.8, 2, OUT[0], OUT[1]) * (0.4 + 0.6 * Math.sin(t * 1.5 + i * 2) ** 2);
    if (op > 0.03) out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(y), r: r2(0.5 + s3 * 0.8), fill: L.light, opacity: r2(op) } });
  }
  return out;
}

export function scene(t: number, theme: IntroTheme, v: View, home = '#FFFFFF'): El[] {
  const L = LOOKS[theme];
  const sweep = ease(seg(t, GLINT[0], GLINT[1]));
  const sx = lerp(20, 340, sweep);
  const defs: El = { tag: 'defs', children: [
    { tag: 'linearGradient', props: { id: 'name', x1: r1(sx - 80), y1: 300, x2: r1(sx + 80), y2: 336, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold } },
    ] },
    { tag: 'radialGradient', props: { id: 'flare' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.light, stopOpacity: 0.9 } }, { tag: 'stop', props: { offset: 0.4, stopColor: L.gold, stopOpacity: 0.3 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'lineGlow', x1: 0, y1: 0, x2: 1, y2: 0 }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold, stopOpacity: 0 } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light, stopOpacity: 1 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'radialGradient', props: { id: 'band', cx: 180, cy: 320, r: r1(Math.max(v.w, 300) * 0.75), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.deep, stopOpacity: 0.8 } }, { tag: 'stop', props: { offset: 1, stopColor: L.bg, stopOpacity: 1 } },
    ] },
    { tag: 'radialGradient', props: { id: 'vig', cx: r1(v.x + v.w / 2), cy: 320, r: r1(Math.hypot(v.w, v.h) * 0.6), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0.45, stopColor: '#000000', stopOpacity: 0 } }, { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.75 } },
    ] },
  ] };
  const out: El[] = [
    defs,
    full(v, L.bg),
    ...frame(t, v, L),
    ...flare(t, v, L),
    full(v, 'url(#vig)'),
    ...brand(t, v, L, theme),
    ...grain(t, v, L),
  ];
  // hand-off: the picture fades up into the homepage colour from the centre of the light
  const b = seg(t, OUT[0] + 0.25, OUT[1]);
  if (b > 0) out.push(full(v, home, ease(b)));
  return out;
}
