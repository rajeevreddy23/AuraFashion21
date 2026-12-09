/**
 * Dressmate intro — luxury logo film (≈5 s). Pure scene description: scene(t, theme) returns the SVG
 * element tree for time t (s) on a 360 x 640 portrait stage. Rendered every frame by CinematicIntro. No photos.
 *
 *  0.0–5.0  gold dust drifts up and twinkles; soft light rays turn slowly; a gentle camera push-in
 *  0.3–1.4  a thread runs across the stage, a needle-spark leading it
 *  0.9–1.7  a crest draws above: two fine lines grow out of a diamond
 *  1.1–2.4  the letters rise in one by one while the spacing tightens (classic luxury reveal)
 *  2.1–2.7  the thread tightens into an underline
 *  2.4–3.3  a bright shine sweeps across the metallic letters
 *  2.8–3.4  tagline fades in
 *  4.3–5.0  warm glow, then fade into the app
 */
export const DURATION = 5.0;
export const W = 360;
export const H = 640;
export type IntroTheme = 'classic' | 'genz';
export type PhotoSrc = string | number;
export interface El { tag: string; props?: Record<string, string | number | undefined>; children?: (El | string)[] }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeBack = (x: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** deterministic 0..1 noise, so every frame (and every device) draws the same dust */
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

interface Look {
  bg: string; bg2: string; thread: string; glow: string; sub: string;
  metal: [string, string, string]; // base, mid, highlight of the lettering
  dust: string[]; word: string; font: string; size: number; spacingFrom: number; spacing: number; shadow?: string;
  tagFont: string; tagSize: number; tagSpacing: number;
}
const LOOKS: Record<IntroTheme, Look> = {
  classic: {
    bg: '#050404', bg2: '#1A1210', thread: '#D8B878', glow: '#F4E2BE', sub: '#D8B878',
    metal: ['#B8893E', '#EBCB8B', '#FFF7E0'], dust: ['#F4DFA8', '#D8B878', '#FFF3D1'],
    word: 'DRESSMATE', font: 'CormorantGaramond_600SemiBold', size: 40, spacingFrom: 16, spacing: 6,
    tagFont: 'DMSans_500Medium', tagSize: 10.5, tagSpacing: 2.2,
  },
  genz: {
    bg: '#12072A', bg2: '#2E0D4E', thread: '#FF4FA3', glow: '#FF7BC2', sub: '#FFE27A',
    metal: ['#FFFFFF', '#FFE3F1', '#FFE27A'], dust: ['#FF8FC8', '#FFE27A', '#7FF5D2', '#B98CFF', '#FFFFFF'],
    word: 'dressmate', font: 'PlusJakartaSans_800ExtraBold', size: 48, spacingFrom: 8, spacing: -1.5, shadow: '#FF4FA3',
    tagFont: 'DMSans_600SemiBold', tagSize: 13, tagSpacing: 0.4,
  },
};
const TAG = 'Imagine It. Sketch It. Wear It.';
const CY = 330; // baseline of the word
const CX = 180;

/** four-point sparkle */
const star = (x: number, y: number, s: number, fill: string, opacity: number): El => ({
  tag: 'path',
  props: {
    d: `M${r1(x)} ${r1(y - s)} Q${r1(x + s * 0.18)} ${r1(y - s * 0.18)} ${r1(x + s)} ${r1(y)} Q${r1(x + s * 0.18)} ${r1(y + s * 0.18)} ${r1(x)} ${r1(y + s)} Q${r1(x - s * 0.18)} ${r1(y + s * 0.18)} ${r1(x - s)} ${r1(y)} Q${r1(x - s * 0.18)} ${r1(y - s * 0.18)} ${r1(x)} ${r1(y - s)} Z`,
    fill, opacity: r2(opacity),
  },
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function scene(t: number, theme: IntroTheme = 'classic', _photos: PhotoSrc[] = []): El[] {
  const L = LOOKS[theme];
  const z = theme === 'genz';
  const fadeOut = 1 - seg(t, 4.4, 5.0);
  const letters = L.word.split('');
  const approxW = letters.length * L.size * (z ? 0.6 : 0.68);

  // shine: a bright band that sweeps across the lettering once
  const sweep = ease(seg(t, 2.4, 3.3));
  const sx = lerp(CX - approxW, CX + approxW, sweep);
  const defs: El[] = [
    { tag: 'radialGradient', props: { id: 'bg', cx: CX, cy: CY - 20, r: 460, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.bg2 } }, { tag: 'stop', props: { offset: 1, stopColor: L.bg } },
    ] },
    { tag: 'radialGradient', props: { id: 'glow', cx: CX, cy: CY - 14, r: 190, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.glow, stopOpacity: z ? 0.36 : 0.26 } }, { tag: 'stop', props: { offset: 1, stopColor: L.glow, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'ray', x1: CX, y1: CY - 250, x2: CX, y2: CY - 14, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.glow, stopOpacity: 0 } }, { tag: 'stop', props: { offset: 0.55, stopColor: L.glow, stopOpacity: 0.35 } },
      { tag: 'stop', props: { offset: 1, stopColor: L.glow, stopOpacity: 0.9 } },
    ] },
    { tag: 'linearGradient', props: { id: 'metal', x1: r1(sx - 70), y1: CY - 40, x2: r1(sx + 70), y2: CY + 10, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.metal[0] } },
      { tag: 'stop', props: { offset: 0.38, stopColor: L.metal[1] } },
      { tag: 'stop', props: { offset: 0.5, stopColor: L.metal[2] } },
      { tag: 'stop', props: { offset: 0.62, stopColor: L.metal[1] } },
      { tag: 'stop', props: { offset: 1, stopColor: L.metal[0] } },
    ] },
  ];
  const stage: El[] = [];

  // ---------- light rays: a slow, faint sunburst behind the name
  const rayA = ease(seg(t, 0.6, 2.2)) * fadeOut * (z ? 0.26 : 0.2);
  if (rayA > 0) {
    const rot = t * 5;
    const rays: El[] = [];
    for (let i = 0; i < 32; i++) {
      const ang = (i / 32) * 360;
      rays.push({ tag: 'polygon', props: { points: `${CX - 0.8},${CY - 14} ${CX + 0.8},${CY - 14} ${CX + 5},${CY - 250} ${CX - 5},${CY - 250}`, fill: 'url(#ray)', transform: `rotate(${r1(ang + rot)} ${CX} ${CY - 14})` } });
    }
    stage.push({ tag: 'g', props: { opacity: r2(rayA) }, children: rays });
  }
  stage.push({ tag: 'circle', props: { cx: CX, cy: CY - 14, r: 190, fill: 'url(#glow)', opacity: r2(ease(seg(t, 0.8, 2.4)) * fadeOut) } });

  // ---------- gold dust: drifts upward and twinkles
  for (let i = 0; i < 46; i++) {
    const x0 = rnd(i, 1) * W, speed = 18 + rnd(i, 2) * 34, size = 0.6 + rnd(i, 3) * (z ? 2.2 : 1.6);
    const y = (H + 40 - ((rnd(i, 4) * H + t * speed) % (H + 80)));
    const x = x0 + Math.sin(t * (0.6 + rnd(i, 5)) + i) * 8;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.4 + rnd(i, 6) * 2) + i));
    const a = seg(t, 0.1 + rnd(i, 7) * 0.8, 0.6 + rnd(i, 7) * 0.8) * tw * fadeOut * (z ? 0.9 : 0.75);
    if (a <= 0.02) continue;
    const c = L.dust[i % L.dust.length];
    stage.push(i % 7 === 0 ? star(x, y, size * 2.4, c, a) : { tag: 'circle', props: { cx: r1(x), cy: r1(y), r: r2(size), fill: c, opacity: r2(a) } });
  }

  // ---------- crest: two fine lines grow out of a diamond, above the name
  const crest = ease(seg(t, 0.9, 1.7));
  if (crest > 0) {
    const cy = CY - L.size - 30;
    const d = 6 * Math.max(0.01, easeBack(seg(t, 0.9, 1.3)));
    stage.push({ tag: 'g', props: { opacity: r2(fadeOut) }, children: [
      { tag: 'polygon', props: { points: `${CX},${r1(cy - d)} ${r1(CX + d)},${cy} ${CX},${r1(cy + d)} ${r1(CX - d)},${cy}`, fill: 'none', stroke: L.thread, strokeWidth: z ? 1.8 : 1 } },
      { tag: 'circle', props: { cx: CX, cy, r: r2(d * 0.28), fill: L.thread } },
      { tag: 'polyline', props: { points: `${r1(CX - 12)},${cy} ${r1(CX - 12 - 48 * crest)},${cy}`, stroke: L.thread, strokeWidth: z ? 1.6 : 0.8, fill: 'none' } },
      { tag: 'polyline', props: { points: `${r1(CX + 12)},${cy} ${r1(CX + 12 + 48 * crest)},${cy}`, stroke: L.thread, strokeWidth: z ? 1.6 : 0.8, fill: 'none' } },
      ...(crest > 0.6 ? [star(CX - 66 * crest, cy, 2.6, L.thread, seg(crest, 0.6, 1)), star(CX + 66 * crest, cy, 2.6, L.thread, seg(crest, 0.6, 1))] : []),
    ] });
  }

  // ---------- thread: runs across, then tightens into the underline
  const run = ease(seg(t, 0.3, 1.4));
  const tight = ease(seg(t, 2.1, 2.7));
  const ly = lerp(CY + 4, CY + 22, tight);
  const half = lerp(W / 2 + 10, approxW * 0.34, tight);
  const xa = CX - half;
  const xb = lerp(CX - half, CX + half, run);
  if (run > 0) {
    stage.push({ tag: 'polyline', props: { points: `${r1(xa)},${r1(ly)} ${r1(xb)},${r1(ly)}`, stroke: L.thread, strokeWidth: z ? 2.2 : 1, strokeLinecap: 'round', fill: 'none', opacity: r2(fadeOut) } });
    if (run < 1) stage.push(star(xb, ly, z ? 7 : 6, L.glow, 0.95));
    if (tight > 0) {
      stage.push(star(xa - 8, ly, 3.5 * tight, L.thread, tight * fadeOut));
      stage.push(star(CX + half + 8, ly, 3.5 * tight, L.thread, tight * fadeOut));
    }
  }

  // ---------- the name: letters rise in one by one while the spacing tightens; metallic fill with a sweeping shine.
  // One text run (natural letter widths); each letter is a tspan with its own opacity, dy offsets cancel out.
  const offs = letters.map((_, i) => {
    const k = seg(t, 1.1 + i * 0.09, 1.6 + i * 0.09);
    return { a: easeOut(k) * fadeOut, dy: z ? lerp(22, 0, Math.max(0, easeBack(k))) : lerp(16, 0, easeOut(k)) };
  });
  if (offs.some((o) => o.a > 0)) {
    const spacing = lerp(L.spacingFrom, L.spacing, ease(seg(t, 1.1, 2.6)));
    const runText = (dx: number, fill: string): El => ({
      tag: 'text', props: { x: CX + dx, y: CY + dx, fill, fontSize: L.size, letterSpacing: r2(spacing), textAnchor: 'middle', fontFamily: L.font },
      children: letters.map((ch, i) => ({ tag: 'tspan', props: { dy: r1(offs[i].dy - (i ? offs[i - 1].dy : 0)), fillOpacity: r2(offs[i].a) }, children: [ch] })),
    });
    if (L.shadow) stage.push(runText(3, L.shadow));
    stage.push(runText(0, 'url(#metal)'));
  }
  // a star glints at the top of the shine
  if (sweep > 0 && sweep < 1) stage.push(star(sx, CY - L.size * 0.7, 9 * Math.sin(Math.PI * sweep), '#FFFFFF', 0.95));

  // ---------- tagline
  const tg = easeOut(seg(t, 2.8, 3.4)) * fadeOut;
  if (tg > 0) stage.push({ tag: 'text', props: { x: CX, y: r1(CY + 56 + lerp(6, 0, tg)), fill: L.sub, fontSize: L.tagSize, letterSpacing: L.tagSpacing, textAnchor: 'middle', fontFamily: L.tagFont, opacity: r2(tg) }, children: [z ? TAG : TAG.toUpperCase()] });

  // ---------- gentle camera push-in over the whole film
  const zoom = lerp(1.06, 1, easeOut(seg(t, 0, 4.4)));
  const out: El[] = [
    { tag: 'defs', children: defs },
    { tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: 'url(#bg)' } },
    { tag: 'g', props: { transform: `translate(${CX} ${CY}) scale(${r2(zoom * 1000) / 1000}) translate(${-CX} ${-CY})` }, children: stage },
  ];
  // ---------- exit: a warm glow swells, then fades into the app
  const warm = Math.sin(Math.PI * seg(t, 4.2, 4.8)) * 0.18;
  if (warm > 0) out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: L.glow, opacity: r2(warm) } });
  const exit = seg(t, 4.55, 5.0);
  if (exit > 0) out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: L.bg, opacity: r2(exit) } });
  return out;
}
