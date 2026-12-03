/**
 * Dressmate intro film — "lookbook". Pure scene description: scene(t, theme, photos) returns the SVG
 * element tree for time t (s) on a 360 x 640 portrait stage. Rendered every frame by CinematicIntro.
 *
 *  0.0–1.2  a thin ring draws itself and the D monogram glows in
 *  1.1–1.7  the mark lifts away; three threads drop and divide the stage into four columns
 *  1.5–3.9  each column fills with one of the boutique's looks (wiped in, alternating up / down, slow drift)
 *  3.9–4.9  one look opens to full screen while the others slide away
 *  4.7–6.4  shade rises; wordmark, thread line and tagline appear over the photo
 *  6.4–6.8  fade into the app
 */
export const DURATION = 6.8;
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
  mono: string; monoFont: string; word: string; wordFont: string; wordSize: number; wordSpacing: number; wordShadow?: string;
  tagFont: string; gap: number; radius: number; names: string[];
}
const LOOKS: Record<IntroTheme, Look> = {
  classic: {
    bg: '#070506', bg2: '#140D10', thread: '#D8B878', glow: '#F4E6CC', text: '#F7EFE0', sub: '#D8B878',
    mono: 'D', monoFont: 'CormorantGaramond_600SemiBold', word: 'DRESSMATE', wordFont: 'CormorantGaramond_600SemiBold', wordSize: 38, wordSpacing: 7,
    tagFont: 'DMSans_500Medium', gap: 2, radius: 0, names: ['Heritage', 'Festive', 'Reception', 'Party'],
  },
  genz: {
    bg: '#14082A', bg2: '#2A0C48', thread: '#FF4FA3', glow: '#FF7BC2', text: '#FFFFFF', sub: '#FFE27A',
    mono: 'd', monoFont: 'PlusJakartaSans_800ExtraBold', word: 'dressmate', wordFont: 'PlusJakartaSans_800ExtraBold', wordSize: 46, wordSpacing: -1.5, wordShadow: '#FF4FA3',
    tagFont: 'DMSans_600SemiBold', gap: 6, radius: 16, names: ['party', 'glam', 'brunch', 'minimal'],
  },
};
const TAG = 'Imagine It. Sketch It. Wear It.';
const COLS = 4;
const HERO = 1; // the column that opens to full screen

export function scene(t: number, theme: IntroTheme = 'classic', photos: PhotoSrc[] = []): El[] {
  const L = LOOKS[theme];
  const z = theme === 'genz';
  const out: El[] = [];
  const defs: El[] = [
    { tag: 'linearGradient', props: { id: 'bg', x1: 0, y1: 0, x2: 0, y2: H, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.bg } }, { tag: 'stop', props: { offset: 0.55, stopColor: L.bg2 } }, { tag: 'stop', props: { offset: 1, stopColor: L.bg } },
    ] },
    { tag: 'radialGradient', props: { id: 'glow', cx: 180, cy: 300, r: 200, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.glow, stopOpacity: z ? 0.4 : 0.32 } }, { tag: 'stop', props: { offset: 1, stopColor: L.glow, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'shade', x1: 0, y1: 0, x2: 0, y2: H, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.bg, stopOpacity: 0 } }, { tag: 'stop', props: { offset: 0.45, stopColor: L.bg, stopOpacity: 0.15 } },
      { tag: 'stop', props: { offset: 0.72, stopColor: L.bg, stopOpacity: 0.78 } }, { tag: 'stop', props: { offset: 1, stopColor: L.bg, stopOpacity: 0.95 } },
    ] },
  ];
  out.push({ tag: 'defs', children: defs });
  out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: 'url(#bg)' } });

  // ---------- 1. monogram: ring draws, letter glows in, then lifts away
  const ringK = ease(seg(t, 0.15, 1.0));
  const monoOut = ease(seg(t, 1.1, 1.6));
  if (monoOut < 1) {
    const cy = lerp(300, 250, monoOut);
    const a = 1 - monoOut;
    out.push({ tag: 'circle', props: { cx: 180, cy, r: 150, fill: 'url(#glow)', opacity: r2(seg(t, 0.2, 0.9) * a) } });
    const R = 46, C = 2 * Math.PI * R;
    out.push({ tag: 'circle', props: { cx: 180, cy, r: R, fill: 'none', stroke: L.thread, strokeWidth: z ? 2.4 : 1.2, strokeDasharray: `${r1(C * ringK)} ${r1(C)}`, transform: `rotate(-90 180 ${r1(cy)})`, opacity: r2(a) } });
    const letterA = easeOut(seg(t, 0.55, 1.05)) * a;
    const sc = z ? Math.max(0.01, easeBack(seg(t, 0.55, 0.95))) : lerp(0.9, 1, easeOut(seg(t, 0.55, 1.05)));
    out.push({ tag: 'text', props: { x: 0, y: 0, transform: `translate(180 ${r1(cy + (z ? 17 : 19))}) scale(${r2(sc)})`, fill: L.text, fontSize: z ? 52 : 60, textAnchor: 'middle', fontFamily: L.monoFont, opacity: r2(letterA) }, children: [L.mono] });
  }

  // ---------- 2–4. threads, lookbook columns, hero opens
  const gap = L.gap;
  const colW = (W - gap * (COLS - 1)) / COLS;
  const open = ease(seg(t, 3.9, 4.9)); // hero column → full screen
  const threadsIn = seg(t, 1.2, 1.7);
  const threadsOut = seg(t, 1.9, 2.5);
  for (let i = 1; i < COLS; i++) {
    const x = i * (colW + gap) - gap / 2;
    const len = H * easeOut(seg(threadsIn, (i - 1) * 0.15, 0.7 + (i - 1) * 0.15));
    if (len > 0 && threadsOut < 1) out.push({ tag: 'polyline', props: { points: `${r1(x)},0 ${r1(x)},${r1(len)}`, stroke: L.thread, strokeWidth: z ? 2 : 0.8, opacity: r2(1 - threadsOut), fill: 'none' } });
  }
  const order = photos.map((_, i) => i).filter((i) => i !== HERO).concat(photos.length > HERO ? [HERO] : []); // hero drawn last (on top)
  for (const i of order) {
    if (i >= COLS) continue;
    const href = photos[i];
    const start = 1.5 + i * 0.28;
    const wipe = easeOut(seg(t, start, start + 0.7));
    if (wipe <= 0) continue;
    const fadeAll = 1 - seg(t, 6.4, 6.8);
    const isHero = i === HERO;
    // column box (the hero widens to the stage, the others slide off their nearest side)
    let x = i * (colW + gap), w = colW, y = 0, h = H;
    if (isHero) {
      x = lerp(x, 0, open); w = lerp(colW, W, open);
      y = lerp(0, 0, open); h = H;
    } else {
      const dir = i < HERO ? -1 : 1;
      x += dir * open * (W * 0.75);
    }
    const inset = z ? lerp(0, 0, open) : 0;
    // wipe direction alternates: even columns from the top, odd ones from the bottom
    const fromTop = i % 2 === 0;
    const ch = h * wipe;
    const cy = fromTop ? y : y + h - ch;
    const rx = z ? lerp(L.radius, 0, isHero ? open : 0) : 0;
    const cid = `col${i}`;
    // photo: tall portrait, shown from the top so the face stays in frame; slow vertical drift
    const imgW = isHero ? lerp(262, 420, open) : 262; // 262 × 2.6 ≈ 680: always taller than the stage
    const imgH = imgW * 2.6;
    const drift = (fromTop ? 1 : -1) * 10 * seg(t, start, 4.2);
    const ix = x + w / 2 - imgW / 2;
    const iy = lerp(-12 + drift, -imgH * 0.02, isHero ? open : 0);
    out.push({ tag: 'g', props: { opacity: r2(fadeAll * (isHero ? 1 : 1 - seg(open, 0.5, 1))) }, children: [
      { tag: 'defs', children: [{ tag: 'clipPath', props: { id: cid }, children: [{ tag: 'rect', props: { x: r1(x + inset), y: r1(cy), width: r1(w - inset * 2), height: r1(ch), rx } }] }] },
      { tag: 'rect', props: { x: r1(x), y: r1(cy), width: r1(w), height: r1(ch), rx, fill: L.bg2 } },
      { tag: 'image', props: { href: href as string, x: r1(ix), y: r1(iy), width: r1(imgW), height: r1(imgH), preserveAspectRatio: 'xMidYMin slice', clipPath: `url(#${cid})` } },
    ] });
  }

  // ---------- 5. wordmark over the hero photo
  const shadeA = seg(t, 4.6, 5.3) * (1 - seg(t, 6.4, 6.8));
  if (shadeA > 0) out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: 'url(#shade)', opacity: r2(shadeA) } });
  const letters = L.word.split('');
  const adv = L.wordSize * (z ? 0.58 : 0.62) + L.wordSpacing;
  const total = adv * letters.length - L.wordSpacing;
  const wy = 520;
  letters.forEach((ch, i) => {
    const s0 = 4.9 + i * 0.06;
    const a = easeOut(seg(t, s0, s0 + 0.4)) * (1 - seg(t, 6.4, 6.8));
    if (a <= 0) return;
    const x = 180 - total / 2 + i * adv + adv / 2 - L.wordSpacing / 2;
    const dy = z ? lerp(-18, 0, Math.max(0, easeBack(seg(t, s0, s0 + 0.35)))) : lerp(10, 0, easeOut(seg(t, s0, s0 + 0.45)));
    if (L.wordShadow) out.push({ tag: 'text', props: { x: r1(x + 3), y: r1(wy + dy + 3), fill: L.wordShadow, fontSize: L.wordSize, textAnchor: 'middle', fontFamily: L.wordFont, opacity: r2(a) }, children: [ch] });
    out.push({ tag: 'text', props: { x: r1(x), y: r1(wy + dy), fill: L.text, fontSize: L.wordSize, textAnchor: 'middle', fontFamily: L.wordFont, opacity: r2(a) }, children: [ch] });
  });
  const ln = ease(seg(t, 5.5, 6.0)) * (1 - seg(t, 6.4, 6.8));
  if (ln > 0) out.push({ tag: 'polyline', props: { points: `${r1(180 - 80 * ln)},${wy + 18} ${r1(180 + 80 * ln)},${wy + 18}`, stroke: L.thread, strokeWidth: z ? 2 : 0.8, fill: 'none' } });
  const tagA = seg(t, 5.7, 6.15) * (1 - seg(t, 6.4, 6.8));
  if (tagA > 0) out.push({ tag: 'text', props: { x: 180, y: wy + 44, fill: L.sub, fontSize: z ? 12.5 : 11, letterSpacing: z ? 0.4 : 1.8, textAnchor: 'middle', fontFamily: L.tagFont, opacity: r2(tagA) }, children: [TAG] });

  // ---------- 6. exit
  const exit = seg(t, 6.45, 6.8);
  if (exit > 0) out.push({ tag: 'rect', props: { x: 0, y: 0, width: W, height: H, fill: L.bg, opacity: r2(exit) } });
  return out;
}
