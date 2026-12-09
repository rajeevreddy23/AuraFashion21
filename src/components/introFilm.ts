/**
 * Dressmate intro — logo only (≈4.5 s). Pure scene description: scene(t, theme) returns the SVG element
 * tree for time t (s) on a 360 x 640 portrait stage. Rendered every frame by CinematicIntro. No photos.
 *
 *  0.3–1.4  a thread runs across the stage, a needle-spark leading it
 *  1.1–2.3  the letters rise in, one by one, above the thread
 *  2.1–2.7  the thread tightens into an underline; a sparkle glints across the word
 *  2.6–3.2  tagline fades in
 *  3.9–4.5  fade into the app
 */
export const DURATION = 4.5;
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

interface Look {
  bg: string; bg2: string; thread: string; glow: string; text: string; sub: string;
  word: string; font: string; size: number; spacing: number; advance: number; shadow?: string; tagFont: string; tagSize: number; tagSpacing: number;
}
const LOOKS: Record<IntroTheme, Look> = {
  classic: {
    bg: '#070506', bg2: '#16100F', thread: '#D8B878', glow: '#F4E6CC', text: '#F7EFE0', sub: '#D8B878',
    word: 'DRESSMATE', font: 'CormorantGaramond_600SemiBold', size: 40, spacing: 6, advance: 0.64,
    tagFont: 'DMSans_500Medium', tagSize: 10.5, tagSpacing: 2,
  },
  genz: {
    bg: '#14082A', bg2: '#2A0C48', thread: '#FF4FA3', glow: '#FF7BC2', text: '#FFFFFF', sub: '#FFE27A',
    word: 'dressmate', font: 'PlusJakartaSans_800ExtraBold', size: 48, spacing: -1.5, advance: 0.6, shadow: '#FF4FA3',
    tagFont: 'DMSans_600SemiBold', tagSize: 13, tagSpacing: 0.4,
  },
};
const TAG = 'Imagine It. Sketch It. Wear It.';
const CY = 318; // baseline of the word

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
  const out: El[] = [];
  const fadeOut = 1 - seg(t, 3.9, 4.5);

  out.push({ tag: 'defs', children: [
    { tag: 'radialGradient', props: { id: 'bg', cx: 180, cy: 300, r: 420, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.bg2 } }, { tag: 'stop', props: { offset: 1, stopColor: L.bg } },
    ] },
    { tag: 'radialGradient', props: { id: 'glow', cx: 180, cy: CY - 12, r: 170, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.glow, stopOpacity: z ? 0.32 : 0.22 } }, { tag: 'stop', props: { offset: 1, stopColor: L.glow, stopOpacity: 0 } },
    ] },
  ] });
  out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: 'url(#bg)' } });
  // soft light behind the word, swelling as it forms
  out.push({ tag: 'circle', props: { cx: 180, cy: CY - 12, r: 170, fill: 'url(#glow)', opacity: r2(ease(seg(t, 0.8, 2.4)) * fadeOut) } });

  // ---------- thread: runs across, then tightens into the underline
  const letters = L.word.split('');
  const adv = L.size * L.advance + L.spacing;
  const wordW = adv * letters.length - L.spacing;
  const run = ease(seg(t, 0.3, 1.4));
  const tight = ease(seg(t, 2.1, 2.7));
  const ly = lerp(CY + 4, CY + 22, tight);
  const half = lerp(W / 2 + 10, wordW * 0.32, tight);
  const xa = 180 - half;
  const xb = lerp(180 - half, 180 + half, run);
  if (run > 0) {
    out.push({ tag: 'polyline', props: { points: `${r1(xa)},${r1(ly)} ${r1(xb)},${r1(ly)}`, stroke: L.thread, strokeWidth: z ? 2.2 : 1, strokeLinecap: 'round', fill: 'none', opacity: r2(fadeOut) } });
    if (run < 1) out.push(star(xb, ly, z ? 7 : 6, L.glow, 0.95)); // the needle-spark leading the thread
    if (tight > 0) { // small diamonds at the ends once it has tightened
      out.push(star(xa - 8, ly, 3.5 * tight, L.thread, tight * fadeOut));
      out.push(star(180 + half + 8, ly, 3.5 * tight, L.thread, tight * fadeOut));
    }
  }

  // ---------- the word: letters rise in one by one. One text run (natural letter spacing);
  // each letter is a tspan with its own opacity, and dy offsets that cancel so only that letter moves.
  const offs = letters.map((_, i) => {
    const k = seg(t, 1.1 + i * 0.1, 1.55 + i * 0.1);
    return { a: easeOut(k) * fadeOut, dy: z ? lerp(22, 0, Math.max(0, easeBack(k))) : lerp(14, 0, easeOut(k)) };
  });
  if (offs.some((o) => o.a > 0)) {
    const run = (dx: number, fill: string): El => ({
      tag: 'text', props: { x: 180 + dx, y: CY + dx, fill, fontSize: L.size, letterSpacing: L.spacing, textAnchor: 'middle', fontFamily: L.font },
      children: letters.map((ch, i) => ({ tag: 'tspan', props: { dy: r1(offs[i].dy - (i ? offs[i - 1].dy : 0)), fillOpacity: r2(offs[i].a) }, children: [ch] })),
    });
    if (L.shadow) out.push(run(3, L.shadow));
    out.push(run(0, L.text));
  }

  // ---------- a sparkle glints across the finished word
  const glint = seg(t, 2.35, 2.95);
  if (glint > 0 && glint < 1) {
    const gx = lerp(180 - wordW / 2, 180 + wordW / 2, ease(glint));
    out.push(star(gx, CY - L.size * 0.62, 9 * Math.sin(Math.PI * glint), '#FFFFFF', 0.95));
  }

  // ---------- tagline
  const tg = easeOut(seg(t, 2.6, 3.2)) * fadeOut;
  if (tg > 0) out.push({ tag: 'text', props: { x: 180, y: r1(CY + 54 + lerp(6, 0, tg)), fill: L.sub, fontSize: L.tagSize, letterSpacing: L.tagSpacing, textAnchor: 'middle', fontFamily: L.tagFont, opacity: r2(tg) }, children: [z ? TAG : TAG.toUpperCase()] });

  // ---------- exit into the app
  const exit = seg(t, 4.05, 4.5);
  if (exit > 0) out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: L.bg, opacity: r2(exit) } });
  return out;
}
