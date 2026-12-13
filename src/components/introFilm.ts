/**
 * Dressmate intro (≈6.5 s, tap skips), black and champagne gold. Simple: no photos.
 *
 *  0.0  black. A thin line of light opens in the dark and a spotlight falls from above.
 *  0.7  fine streaks of light rush in from every side, meet at the centre with a flash, and rings of light ripple out.
 *  2.75 DRESSMATE builds letter by letter like a movie title (each letter rushes in and lands with a soft flash),
 *       a shine runs across it and the tagline appears.
 *  5.9  a soft bloom of light opens into the homepage colour, so the app appears out of the light.
 * Subtle gold particles drift through the whole intro.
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
const backOut = (x: number) => { const c = 0.8; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
/** in for [a,b], out for [c,d] */
const life = (t: number, a: number, b: number, c: number, d: number) => Math.min(ease(seg(t, a, b)), 1 - ease(seg(t, c, d)));
const rand = (i: number) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

interface Look { bg: string; gold: string; light: string; deep: string; tag: string; font: string; sans: string; word: string; size: number; track: number }
const LOOKS: Record<IntroTheme, Look> = {
  classic: { bg: '#000000', gold: '#CFB487', light: '#FBF0D9', deep: '#5A4526', tag: '#D8C7A3', font: 'CormorantGaramond_600SemiBold', sans: 'DMSans_500Medium', word: 'DRESSMATE', size: 42, track: 5 },
  genz: { bg: '#07040C', gold: '#E9C9A0', light: '#FFF2E3', deep: '#5B3A4E', tag: '#F1D9C4', font: 'PlusJakartaSans_800ExtraBold', sans: 'DMSans_500Medium', word: 'dressmate', size: 44, track: 1 },
};
export const TAGLINE = 'DESIGN YOUR STYLE. DEFINE YOUR WORLD.';
/** rough glyph advances (em) so each letter lands in its own slot */
const ADV: Record<IntroTheme, Record<string, number>> = {
  classic: { D: 0.72, R: 0.64, E: 0.6, S: 0.5, M: 0.88, A: 0.68, T: 0.62 },
  genz: { d: 0.62, r: 0.42, e: 0.56, s: 0.46, m: 0.9, a: 0.56, t: 0.4 },
};

// timeline (seconds)
const STREAK = [0.7, 1.55]; // streaks fly in from 0.7, meet at 1.55, rings ripple out until ≈2.7
const LETTER_AT = 2.75, LETTER_GAP = 0.1, FLIGHT = 0.3;
const LANDED = LETTER_AT + 8 * LETTER_GAP + FLIGHT; // ≈ 3.85
const BLOOM = [5.9, 6.5];
export const DURATION = BLOOM[1];

const full = (v: View, fill: string, opacity?: number): El => ({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill, opacity: opacity === undefined ? undefined : r2(opacity) } });

/** the opening: a thin line of light in the dark, then a spotlight from above */
function light(t: number, v: View, L: Look): El[] {
  const out: El[] = [];
  const ln = life(t, 0.15, 0.7, 0.9, 1.4);
  if (ln > 0) {
    const w = v.w * 0.7 * ease(seg(t, 0.15, 0.85));
    out.push({ tag: 'rect', props: { x: r1(180 - w / 2), y: 319.6, width: r1(w), height: 0.8, fill: 'url(#lineGlow)', opacity: r2(ln) } });
    out.push({ tag: 'ellipse', props: { cx: 180, cy: 320, rx: r1(w * 0.45), ry: 14, fill: 'url(#flare)', opacity: r2(ln * 0.5) } });
  }
  const sp = life(t, 0.55, 1.5, 3.0, 3.6) * 0.75;
  if (sp > 0) {
    out.push({ tag: 'polygon', props: { points: `${r1(180 - 26)},${r1(v.y)} ${r1(180 + 26)},${r1(v.y)} ${r1(180 + v.w * 0.55)},${r1(v.y + v.h)} ${r1(180 - v.w * 0.55)},${r1(v.y + v.h)}`, fill: 'url(#cone)', opacity: r2(sp * 0.55) } });
    out.push({ tag: 'ellipse', props: { cx: 180, cy: r1(v.y + v.h * 0.86), rx: r1(v.w * 0.42), ry: 26, fill: 'url(#flare)', opacity: r2(sp * 0.35) } });
  }
  return out;
}

/** light streaks rush in from every side and meet at the centre, then rings of light ripple out from that point */
function streaks(t: number, v: View, L: Look): El[] {
  const out: El[] = [];
  const cx = 180, cy = 320;
  const R = Math.hypot(v.w, v.h) * 0.62;
  const N = 16;
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * Math.PI * 2 + rand(i) * 0.3;
    const start = STREAK[0] + rand(i + 40) * 0.35;
    const p = seg(t, start, start + 0.55);
    if (p <= 0 || p >= 1) continue;
    const head = R * (1 - easeOut(p) * 0.97);
    const len = R * 0.32 * Math.sin(Math.PI * p) + 6;
    const tail = head + len;
    const ca = Math.cos(ang), sa = Math.sin(ang), wdt = 1.1 + rand(i + 9) * 0.9;
    const hx = cx + ca * head, hy = cy + sa * head;
    const tx = cx + ca * tail, ty = cy + sa * tail;
    // a thin wedge: sharp bright head, fading tail
    out.push({ tag: 'polygon', props: { points: `${r1(hx)},${r1(hy)} ${r1(tx - sa * wdt)},${r1(ty + ca * wdt)} ${r1(tx + sa * wdt)},${r1(ty - ca * wdt)}`, fill: i % 3 ? L.gold : L.light, opacity: r2(0.85 * Math.sin(Math.PI * p)) } });
  }
  // the meeting point flashes
  const f = life(t, STREAK[1] - 0.1, STREAK[1] + 0.05, STREAK[1] + 0.15, STREAK[1] + 0.6);
  if (f > 0) out.push({ tag: 'circle', props: { cx, cy, r: r1(60 + 40 * f), fill: 'url(#flare)', opacity: r2(f * 0.8) } });
  // three rings of light ripple outwards and fade before the name arrives
  for (let k = 0; k < 3; k++) {
    const s0 = STREAK[1] + k * 0.22;
    const q = seg(t, s0, s0 + 1.1);
    if (q <= 0 || q >= 1) continue;
    const rr = 8 + easeOut(q) * (150 + k * 40);
    out.push({ tag: 'circle', props: { cx, cy, r: r1(rr), fill: 'none', stroke: k === 1 ? L.light : L.gold, strokeWidth: r2(1.4 * (1 - q) + 0.3), opacity: r2((1 - q) * 0.8) } });
  }
  return out;
}

/** DRESSMATE builds letter by letter like a movie title, then a shine, a rule and the tagline */
function brand(t: number, v: View, L: Look, theme: IntroTheme): El[] {
  if (t < LETTER_AT) return [];
  const out: El[] = [];
  const cx = 180, cy = 330;
  const word = L.word, n = word.length, size = L.size;
  const widths = [...word].map((ch) => (ADV[theme][ch] ?? 0.6) * size);
  const total = widths.reduce((a, b) => a + b, 0) + L.track * (n - 1);
  let x = cx - total / 2;
  const centres = widths.map((w) => { const c = x + w / 2; x += w + L.track; return c; });
  // a halo of light behind the name
  const halo = ease(seg(t, LETTER_AT, LANDED + 0.3));
  out.push({ tag: 'ellipse', props: { cx, cy: cy - 12, rx: r1(180 * halo), ry: r1(70 * halo), fill: 'url(#flare)', opacity: r2(0.28 * halo) } });
  for (let i = 0; i < n; i++) {
    const t0 = LETTER_AT + i * LETTER_GAP;
    const k = seg(t, t0, t0 + FLIGHT);
    if (k <= 0) continue;
    const fx = centres[i];
    const side = i % 2 === 0 ? -1 : 1;
    const letter = (q: number, op: number): El => {
      const sc = lerp(4, 1, backOut(q));
      const px = fx + side * lerp(80, 0, easeOut(q));
      const py = cy + lerp(-50, 0, easeOut(q));
      return { tag: 'text', props: { x: 0, y: 0, fill: 'url(#name)', fontSize: size, textAnchor: 'middle', fontFamily: L.font, opacity: r2(op), transform: `translate(${r1(px)} ${r1(py)}) scale(${r3(Math.max(0.2, sc))})` }, children: [word[i]] };
    };
    if (k < 1) {
      const g1 = k - 0.16, g2 = k - 0.32;
      if (g2 > 0) out.push(letter(g2, 0.12 * (1 - k)));
      if (g1 > 0) out.push(letter(g1, 0.25 * (1 - k)));
    }
    out.push(letter(k, easeOut(seg(t, t0, t0 + FLIGHT * 0.4))));
    const hit = seg(t, t0 + FLIGHT * 0.8, t0 + FLIGHT * 0.8 + 0.3);
    if (hit > 0 && hit < 1) {
      out.push({ tag: 'circle', props: { cx: r1(fx), cy: r1(cy - size * 0.32), r: r1(lerp(4, size * 0.8, easeOut(hit))), fill: 'url(#flare)', opacity: r2(0.6 * (1 - hit)) } });
      out.push({ tag: 'rect', props: { x: r1(fx - widths[i] * 0.5 * easeOut(hit)), y: cy + 8, width: r1(widths[i] * easeOut(hit)), height: 0.8, fill: L.gold, opacity: r2(0.9 * (1 - hit)) } });
    }
  }
  const ul = ease(seg(t, LANDED + 0.05, LANDED + 0.5));
  if (ul > 0) out.push({ tag: 'rect', props: { x: r1(cx - 64 * ul), y: cy + 18, width: r1(128 * ul), height: 0.8, fill: 'url(#lineGlow)', opacity: 0.95 } });
  const tg = easeOut(seg(t, LANDED + 0.2, LANDED + 0.7));
  if (tg > 0) out.push({ tag: 'text', props: { x: cx, y: r1(cy + 44 + lerp(6, 0, tg)), fill: L.tag, fontSize: 9.5, letterSpacing: r2(lerp(4, 2, tg)), textAnchor: 'middle', fontFamily: L.sans, opacity: r2(tg) }, children: [TAGLINE] });
  return out;
}

/** subtle gold particles drifting up through the light */
function particles(t: number, v: View, L: Look): El[] {
  const pres = Math.min(ease(seg(t, 0.5, 1.5)), 1 - ease(seg(t, BLOOM[0], BLOOM[0] + 0.3)));
  if (pres <= 0) return [];
  const boost = t > LETTER_AT ? 1.3 : 1;
  const out: El[] = [];
  for (let i = 0; i < 46; i++) {
    const s1 = rand(i), s2 = rand(i + 100), s3 = rand(i + 200), s4 = rand(i + 300), s5 = rand(i + 400);
    const speed = 0.025 + s3 * 0.05;
    const yk = (s2 + t * speed) % 1;
    const x = v.x + s1 * v.w + Math.sin(t * (0.6 + s5) + i) * 8;
    const y = v.y + v.h * (1.02 - yk * 1.04);
    const tw = 0.5 + 0.5 * Math.sin(t * (2 + s5 * 3) + i * 1.7);
    const op = (0.18 + 0.5 * s4) * tw * pres * boost;
    if (op < 0.03) continue;
    const r = 0.5 + s3 * 1.2;
    if (s4 > 0.82) out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(y), r: r1(r * 5), fill: 'url(#flare)', opacity: r2(op * 0.45) } });
    out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(y), r: r1(r), fill: L.light, opacity: r2(Math.min(1, op)) } });
  }
  return out;
}

export function scene(t: number, theme: IntroTheme, v: View, home = '#FFFFFF'): El[] {
  const L = LOOKS[theme];
  const sweep = ease(seg(t, LANDED + 0.1, LANDED + 0.9));
  const sx = lerp(20, 340, sweep);
  const defs: El = { tag: 'defs', children: [
    { tag: 'linearGradient', props: { id: 'name', x1: r1(sx - 70), y1: 300, x2: r1(sx + 70), y2: 336, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold } },
    ] },
    { tag: 'radialGradient', props: { id: 'flare' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.light, stopOpacity: 0.9 } }, { tag: 'stop', props: { offset: 0.4, stopColor: L.gold, stopOpacity: 0.35 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'lineGlow', x1: 0, y1: 0, x2: 1, y2: 0 }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold, stopOpacity: 0 } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light, stopOpacity: 1 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'cone', x1: 0, y1: 0, x2: 0, y2: 1 }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.light, stopOpacity: 0.55 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'radialGradient', props: { id: 'vig', cx: r1(v.x + v.w / 2), cy: r1(v.y + v.h * 0.45), r: r1(Math.hypot(v.w, v.h) * 0.6), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0.5, stopColor: '#000000', stopOpacity: 0 } }, { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.7 } },
    ] },
  ] };
  const out: El[] = [
    defs,
    full(v, L.bg),
    ...light(t, v, L),
    ...streaks(t, v, L),
    full(v, 'url(#vig)'),
    ...particles(t, v, L),
    ...brand(t, v, L, theme),
  ];
  // hand-off: a bloom of light opens from the name into the homepage colour
  const b = seg(t, BLOOM[0], BLOOM[1]);
  if (b > 0) {
    const R = Math.hypot(v.w, v.h) * ease(b);
    out.push({ tag: 'circle', props: { cx: 180, cy: 318, r: r1(R * 1.2 + 4), fill: 'url(#flare)', opacity: r2(0.9 * (1 - b)) } });
    out.push({ tag: 'circle', props: { cx: 180, cy: 318, r: r1(R), fill: home, opacity: r2(Math.min(1, 0.4 + b)) } });
  }
  return out;
}
