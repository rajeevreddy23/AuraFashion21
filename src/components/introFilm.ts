/**
 * Dressmate intro — a movie-style title card (≈4.6 s, tap skips).
 * Plain dark screen. The name DRESSMATE builds letter by letter: each letter rushes in from the front of the
 * screen, slams into its place with a soft white flash and stops, then the next letter follows, until the whole
 * name sits side by side. Then one silver shine runs across the name, a thin rule draws under it and the tagline
 * fades in. Classic is black, white and silver only (no gold, no photos). Gen-Z keeps its own pink-on-purple.
 * Pure scene description: scene(t, theme, view) returns the SVG element tree for time t on a 360 x 640 stage
 * that fitView grows to fill any screen.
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
const backOut = (x: number) => { const c = 0.8; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

interface Look { bg: string; base: string; shine: string; rule: string; tag: string; flash: string; font: string; sans: string; word: string; tagline: string; size: number; track: number }
const LOOKS: Record<IntroTheme, Look> = {
  classic: { bg: '#000000', base: '#E9E9E9', shine: '#FFFFFF', rule: '#FFFFFF', tag: '#A8A8A8', flash: '#FFFFFF', font: 'CormorantGaramond_600SemiBold', sans: 'DMSans_500Medium', word: 'DRESSMATE', tagline: 'IMAGINE IT. SKETCH IT. WEAR IT.', size: 42, track: 5 },
  genz: { bg: '#0D0716', base: '#FFB8DA', shine: '#FFFFFF', rule: '#FFB8DA', tag: '#FFE6F2', flash: '#FFB8DA', font: 'PlusJakartaSans_800ExtraBold', sans: 'DMSans_500Medium', word: 'dressmate', tagline: 'Imagine it. Sketch it. Wear it.', size: 44, track: 1 },
};
/** rough glyph advances (em) so each letter lands in its own slot */
const ADV: Record<IntroTheme, Record<string, number>> = {
  classic: { D: 0.72, R: 0.64, E: 0.6, S: 0.5, M: 0.88, A: 0.68, T: 0.62 },
  genz: { d: 0.62, r: 0.42, e: 0.56, s: 0.46, m: 0.9, a: 0.56, t: 0.4 },
};

const LETTER_AT = 0.35; // first letter launches
const LETTER_GAP = 0.15; // the next letter launches this long after the one before
const FLIGHT = 0.32; // each letter's flight
const LANDED = LETTER_AT + 8 * LETTER_GAP + FLIGHT; // all nine letters in place (≈1.87 s)
export const DURATION = LANDED + 2.7;

export function scene(t: number, theme: IntroTheme = 'classic', v: View = { x: 0, y: 0, w: W, h: H }): El[] {
  const L = LOOKS[theme];
  const cx = W / 2, cy = H / 2 + 12;
  const word = L.word, n = word.length, size = L.size;
  const sweep = ease(seg(t, LANDED + 0.15, LANDED + 1.0));
  const sx = lerp(-40, W + 40, sweep);
  const out: El[] = [
    { tag: 'defs', children: [
      { tag: 'linearGradient', props: { id: 'name', x1: r1(sx - 70), y1: cy - 30, x2: r1(sx + 70), y2: cy + 6, gradientUnits: 'userSpaceOnUse' }, children: [
        { tag: 'stop', props: { offset: 0, stopColor: L.base } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.shine } }, { tag: 'stop', props: { offset: 1, stopColor: L.base } },
      ] },
      { tag: 'radialGradient', props: { id: 'flash' }, children: [
        { tag: 'stop', props: { offset: 0, stopColor: L.flash, stopOpacity: 0.85 } }, { tag: 'stop', props: { offset: 1, stopColor: L.flash, stopOpacity: 0 } },
      ] },
    ] },
    { tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg } },
  ];
  // slot centres from the glyph advances, centred on the screen
  const widths = [...word].map((ch) => (ADV[theme][ch] ?? 0.6) * size);
  const total = widths.reduce((a, b) => a + b, 0) + L.track * (n - 1);
  let x = cx - total / 2;
  const centres = widths.map((w) => { const c = x + w / 2; x += w + L.track; return c; });
  for (let i = 0; i < n; i++) {
    const t0 = LETTER_AT + i * LETTER_GAP;
    const k = seg(t, t0, t0 + FLIGHT);
    if (k <= 0) continue;
    const fx = centres[i];
    const side = i % 2 === 0 ? -1 : 1; // alternate sides of the camera
    const letter = (q: number, op: number): El => {
      const sc = lerp(4, 1, backOut(q)); // starts right in front of the viewer, rushes back into the line
      const px = fx + side * lerp(80, 0, easeOut(q));
      const py = cy + lerp(-50, 0, easeOut(q));
      return { tag: 'text', props: { x: 0, y: 0, fill: 'url(#name)', fontSize: size, textAnchor: 'middle', fontFamily: L.font, opacity: r2(op), transform: `translate(${r1(px)} ${r1(py)}) scale(${r3(Math.max(0.2, sc))})` }, children: [word[i]] };
    };
    if (k < 1) {
      // speed trail: two fading ghosts just behind the letter
      const g1 = k - 0.16, g2 = k - 0.32;
      if (g2 > 0) out.push(letter(g2, 0.12 * (1 - k)));
      if (g1 > 0) out.push(letter(g1, 0.25 * (1 - k)));
    }
    out.push(letter(k, easeOut(seg(t, t0, t0 + FLIGHT * 0.4))));
    // the landing: a soft flash behind the letter and a short spark line under it
    const hit = seg(t, t0 + FLIGHT * 0.8, t0 + FLIGHT * 0.8 + 0.3);
    if (hit > 0 && hit < 1) {
      out.push({ tag: 'circle', props: { cx: r1(fx), cy: r1(cy - size * 0.32), r: r1(lerp(4, size * 0.8, easeOut(hit))), fill: 'url(#flash)', opacity: r2(0.5 * (1 - hit)) } });
      out.push({ tag: 'rect', props: { x: r1(fx - widths[i] * 0.5 * easeOut(hit)), y: cy + 8, width: r1(widths[i] * easeOut(hit)), height: 0.8, fill: L.rule, opacity: r2(0.8 * (1 - hit)) } });
    }
  }
  const ul = ease(seg(t, LANDED + 0.2, LANDED + 0.7));
  if (ul > 0) out.push({ tag: 'rect', props: { x: r1(cx - 56 * ul), y: cy + 18, width: r1(112 * ul), height: 0.8, fill: L.rule, opacity: 0.7 } });
  const tg = easeOut(seg(t, LANDED + 0.45, LANDED + 1.0));
  if (tg > 0) out.push({ tag: 'text', props: { x: cx, y: r1(cy + 44 + lerp(6, 0, tg)), fill: L.tag, fontSize: 10, letterSpacing: theme === 'genz' ? 0.4 : 2.6, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(tg * 0.9) }, children: [L.tagline] });
  const fadeOut = seg(t, DURATION - 0.45, DURATION);
  if (fadeOut > 0) out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg, opacity: r2(fadeOut) } });
  return out;
}
