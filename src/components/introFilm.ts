/**
 * Dressmate grand-opening intro (≈9.8 s, tap skips), black and champagne gold.
 *
 *  0.0  black. A thin line of light opens in the dark and a spotlight falls from above.
 *  0.7  flowing silk: four ribbons of champagne silk ripple across the frame with travelling waves and a sheen
 *       that slides along them.
 *  2.2  a macro close-up of hand embroidery with a slow push-in and a light sweep.
 *  3.6  the runway: three looks rise into side-by-side panels (Indian traditional, Western, Gen-Z) under spotlights.
 *  5.4  the panels close into a gold line, a hand-drawn sketch of a gown draws itself, then a scanning band of
 *       light turns the sketch into the photoreal garment.
 *  7.1  DRESSMATE builds letter by letter like a movie title, a shine runs across it and the tagline appears.
 *  9.2  a soft bloom of light opens into the homepage colour, so the app appears out of the light.
 * Subtle gold particles drift through the whole film.
 *
 * Pure scene description: scene(t, theme, view, photos, home) returns the SVG element tree for time t on a
 * 360 x 640 stage that fitView grows to fill any screen.
 */
export const W = 360;
export const H = 640;
export type IntroTheme = 'classic' | 'genz';
export type PhotoSrc = string | number;
export interface IntroPhotos { embroidery: PhotoSrc; traditional: PhotoSrc; western: PhotoSrc; genz: PhotoSrc; garment: PhotoSrc }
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
const SILK = [0.7, 1.4, 2.2, 2.7];
const EMB = [2.2, 2.7, 3.55, 3.85];
const LOOKS_AT = 3.6, LOOKS_OUT = [5.15, 5.5];
const SKETCH_AT = 5.45, SCAN = [6.25, 6.9], SKETCH_OUT = [6.85, 7.15];
const LETTER_AT = 7.15, LETTER_GAP = 0.09, FLIGHT = 0.28;
const LANDED = LETTER_AT + 8 * LETTER_GAP + FLIGHT; // ≈ 8.15
const BLOOM = [9.2, 9.8];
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
  const sp = life(t, 0.55, 1.5, 6.9, 7.3) * 0.75;
  if (sp > 0) {
    out.push({ tag: 'polygon', props: { points: `${r1(180 - 26)},${r1(v.y)} ${r1(180 + 26)},${r1(v.y)} ${r1(180 + v.w * 0.55)},${r1(v.y + v.h)} ${r1(180 - v.w * 0.55)},${r1(v.y + v.h)}`, fill: 'url(#cone)', opacity: r2(sp * 0.55) } });
    out.push({ tag: 'ellipse', props: { cx: 180, cy: r1(v.y + v.h * 0.86), rx: r1(v.w * 0.42), ry: 26, fill: 'url(#flare)', opacity: r2(sp * 0.35) } });
  }
  return out;
}

/** four ribbons of silk with travelling waves; a sheen slides along each one */
function silk(t: number, v: View, L: Look): El[] {
  const a = life(t, SILK[0], SILK[1], SILK[2], SILK[3]);
  if (a <= 0) return [];
  const out: El[] = [];
  const enter = easeOut(seg(t, SILK[0], SILK[1] + 0.3));
  const leave = ease(seg(t, SILK[2] - 0.2, SILK[3]));
  const ribbons = [
    { y: 210, A: 34, T: 40, f: 0.012, w: 1.6, ph: 0.0 },
    { y: 300, A: 46, T: 64, f: 0.009, w: 1.25, ph: 1.7 },
    { y: 390, A: 38, T: 50, f: 0.011, w: 1.45, ph: 3.1 },
    { y: 470, A: 28, T: 32, f: 0.014, w: 1.8, ph: 4.4 },
  ];
  ribbons.forEach((rb, k) => {
    const dx = lerp(-v.w * 0.9, 0, enter) + lerp(0, v.w * 0.6, leave) * (k % 2 ? 1 : -1);
    const dy = lerp(0, -90 + k * 50, leave);
    const top: string[] = [], bot: string[] = [];
    const N = 28, x0 = v.x - 60, x1 = v.x + v.w + 60;
    for (let s = 0; s <= N; s++) {
      const x = lerp(x0, x1, s / N);
      // two travelling waves: the fold and a slower billow, so the silk looks like it is moving in air
      const c = rb.y + dy + rb.A * Math.sin(x * rb.f + t * rb.w * 2.2 + rb.ph) + rb.A * 0.35 * Math.sin(x * rb.f * 2.3 - t * 1.3 + rb.ph);
      const th = rb.T * (0.55 + 0.45 * Math.sin(x * rb.f * 1.6 - t * rb.w * 1.7 + rb.ph * 2));
      const tw = 0.35 * Math.cos(x * rb.f + t * rb.w * 2.2 + rb.ph); // the twist leans the ribbon
      top.push(`${r1(x + dx + th * tw)},${r1(c - th / 2)}`);
      bot.push(`${r1(x + dx - th * tw)},${r1(c + th / 2)}`);
    }
    const d = `M${top.join(' L')} L${bot.reverse().join(' L')} Z`;
    out.push({ tag: 'path', props: { d, fill: `url(#silk${k})`, opacity: r2(a * (0.92 - k * 0.1)) } });
  });
  return out;
}

function silkDefs(t: number, v: View, L: Look): El[] {
  return [0, 1, 2, 3].map((k) => {
    const p = ((t * (0.22 + k * 0.05) + k * 0.27) % 1.4) - 0.2; // the sheen slides along the ribbon
    const x1 = v.x, x2 = v.x + v.w;
    return { tag: 'linearGradient', props: { id: `silk${k}`, x1: r1(x1), y1: 0, x2: r1(x2), y2: 0, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.deep } },
      { tag: 'stop', props: { offset: r3(clamp(p - 0.18)), stopColor: L.gold } },
      { tag: 'stop', props: { offset: r3(clamp(p)), stopColor: L.light } },
      { tag: 'stop', props: { offset: r3(clamp(p + 0.18)), stopColor: L.gold } },
      { tag: 'stop', props: { offset: 1, stopColor: L.deep } },
    ] };
  });
}

/** macro close-up of hand embroidery: slow push-in, a light sweep across the threads */
function embroidery(t: number, v: View, L: Look, ph: IntroPhotos): El[] {
  const a = life(t, EMB[0], EMB[1], EMB[2], EMB[3]);
  if (a <= 0) return [];
  const k = seg(t, EMB[0], EMB[3]);
  const sc = lerp(1.28, 1.06, ease(k));
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
  const out: El[] = [
    { tag: 'g', props: { opacity: r2(a), transform: `translate(${r1(cx)} ${r1(cy)}) scale(${r3(sc)}) translate(${r1(-cx)} ${r1(-cy)})` }, children: [
      { tag: 'image', props: { href: ph.embroidery as string, x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), preserveAspectRatio: 'xMidYMid slice' } },
    ] },
    full(v, L.deep, 0.22 * a),
  ];
  const sw = lerp(v.x - v.w * 0.6, v.x + v.w * 1.2, ease(seg(t, EMB[0] + 0.3, EMB[3])));
  out.push({ tag: 'polygon', props: { points: `${r1(sw)},${r1(v.y)} ${r1(sw + 90)},${r1(v.y)} ${r1(sw - 60)},${r1(v.y + v.h)} ${r1(sw - 150)},${r1(v.y + v.h)}`, fill: L.light, opacity: r2(0.13 * a) } });
  const ta = life(t, EMB[0] + 0.45, EMB[0] + 0.85, EMB[2] - 0.1, EMB[2] + 0.2);
  if (ta > 0) out.push({ tag: 'text', props: { x: 180, y: r1(Math.min(v.y + v.h - 70, 560)), fill: L.light, fontSize: 9, letterSpacing: 3.6, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(ta * 0.9) }, children: ['HAND EMBROIDERY · ZARDOZI'] });
  return out;
}

/** the runway: three looks rise into panels under spotlights */
function looks(t: number, v: View, L: Look, ph: IntroPhotos): El[] {
  if (t < LOOKS_AT || t > LOOKS_OUT[1] + 0.05) return [];
  const out: El[] = [];
  const pics = [ph.traditional, ph.western, ph.genz];
  const labels = ['TRADITIONAL', 'WESTERN', 'GEN-Z'];
  const pw = v.w / 3;
  const close = ease(seg(t, LOOKS_OUT[0], LOOKS_OUT[1])); // the panels close into a gold line
  const midY = v.y + v.h / 2;
  for (let i = 0; i < 3; i++) {
    const o = ease(seg(t, LOOKS_AT + i * 0.18, LOOKS_AT + i * 0.18 + 0.6));
    if (o <= 0) continue;
    const hh = v.h * o * (1 - close);
    const x = v.x + i * pw;
    const drift = lerp(1.12, 1.02, ease(seg(t, LOOKS_AT + i * 0.18, LOOKS_OUT[0])));
    const pcx = x + pw / 2;
    out.push({ tag: 'g', props: { clipPath: `url(#panel${i})` }, children: [
      { tag: 'rect', props: { x: r1(x), y: r1(v.y), width: r1(pw), height: r1(v.h), fill: 'url(#panelBg)' } },
      { tag: 'g', props: { transform: `translate(${r1(pcx)} ${r1(midY)}) scale(${r3(drift)}) translate(${r1(-pcx)} ${r1(-midY)})` }, children: [
        { tag: 'image', props: { href: pics[i] as string, x: r1(x), y: r1(v.y), width: r1(pw), height: r1(v.h), preserveAspectRatio: 'xMidYMin slice' } },
      ] },
      { tag: 'rect', props: { x: r1(x), y: r1(v.y), width: r1(pw), height: r1(v.h), fill: 'url(#shade)' } },
      { tag: 'ellipse', props: { cx: r1(pcx), cy: r1(v.y + 10), rx: r1(pw * 0.6), ry: r1(v.h * 0.22), fill: 'url(#flare)', opacity: 0.22 } },
    ] });
    // panel clip: opens from the centre line
    out.unshift({ tag: 'defs', children: [{ tag: 'clipPath', props: { id: `panel${i}` }, children: [{ tag: 'rect', props: { x: r1(x), y: r1(midY - hh / 2), width: r1(pw), height: r1(Math.max(0.01, hh)) } }] }] });
    const la = Math.min(easeOut(seg(t, LOOKS_AT + 0.45 + i * 0.18, LOOKS_AT + 0.85 + i * 0.18)), 1 - close * 2);
    if (la > 0) {
      out.push({ tag: 'text', props: { x: r1(pcx), y: r1(Math.min(v.y + v.h - 64, 572) + lerp(8, 0, la)), fill: L.light, fontSize: 8.5, letterSpacing: 2.8, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(la) }, children: [labels[i]] });
      out.push({ tag: 'rect', props: { x: r1(pcx - 12 * la), y: r1(Math.min(v.y + v.h - 54, 582)), width: r1(24 * la), height: 0.7, fill: L.gold, opacity: r2(la) } });
    }
    if (i > 0) out.push({ tag: 'rect', props: { x: r1(x - 0.35), y: r1(midY - hh / 2), width: 0.7, height: r1(Math.max(0, hh)), fill: L.gold, opacity: 0.8 } });
  }
  if (close > 0) {
    const lw = v.w * (1 - 0.35 * close);
    out.push({ tag: 'rect', props: { x: r1(180 - lw / 2), y: r1(midY - 0.4), width: r1(lw), height: 0.8, fill: 'url(#lineGlow)', opacity: r2(close) } });
  }
  return out;
}

/** a gown sketch in frame units (0..1), drawn as hand strokes */
const SKETCH: [number, number][][] = [
  [[0.42, 0.08], [0.46, 0.115], [0.5, 0.13], [0.54, 0.115], [0.58, 0.08]],
  [[0.42, 0.08], [0.33, 0.1], [0.345, 0.2], [0.375, 0.32], [0.4, 0.42]],
  [[0.58, 0.08], [0.67, 0.1], [0.655, 0.2], [0.625, 0.32], [0.6, 0.42]],
  [[0.4, 0.42], [0.45, 0.43], [0.5, 0.432], [0.55, 0.43], [0.6, 0.42]],
  [[0.4, 0.42], [0.34, 0.58], [0.25, 0.78], [0.16, 0.965]],
  [[0.6, 0.42], [0.66, 0.58], [0.75, 0.78], [0.84, 0.965]],
  [[0.16, 0.965], [0.27, 0.99], [0.39, 1.0], [0.5, 1.003], [0.61, 1.0], [0.73, 0.99], [0.84, 0.965]],
  [[0.58, 0.08], [0.54, 0.22], [0.48, 0.38], [0.42, 0.58], [0.36, 0.8]],
  [[0.47, 0.45], [0.45, 0.7], [0.42, 0.985]],
  [[0.53, 0.45], [0.56, 0.7], [0.59, 0.99]],
  [[0.3, 0.86], [0.4, 0.875], [0.5, 0.88], [0.6, 0.875], [0.7, 0.86]],
];

/** sketch → photoreal: the gown draws itself, then a band of light scans it into the real garment */
function sketchTo3D(t: number, v: View, L: Look, ph: IntroPhotos): El[] {
  if (t < SKETCH_AT - 0.05 || t > SKETCH_OUT[1]) return [];
  const out: El[] = [];
  const fade = 1 - ease(seg(t, SKETCH_OUT[0], SKETCH_OUT[1]));
  const fw = 232, fh = 290, fx = 180 - fw / 2, fy = 320 - fh / 2 - 6;
  const scan = ease(seg(t, SCAN[0], SCAN[1]));
  const bandY = fy - 10 + (fh + 20) * scan;
  // faint drafting grid
  const ga = 0.09 * Math.min(ease(seg(t, SKETCH_AT, SKETCH_AT + 0.4)), 1 - scan) * fade;
  if (ga > 0) for (let i = 0; i <= 6; i++) {
    out.push({ tag: 'rect', props: { x: r1(fx + (fw * i) / 6), y: r1(fy), width: 0.4, height: fh, fill: L.gold, opacity: r2(ga) } });
    out.push({ tag: 'rect', props: { x: r1(fx), y: r1(fy + (fh * i) / 6), width: fw, height: 0.4, fill: L.gold, opacity: r2(ga) } });
  }
  // the real garment, revealed above the scanning band
  if (scan > 0) {
    out.push({ tag: 'defs', children: [{ tag: 'clipPath', props: { id: 'scanClip' }, children: [{ tag: 'rect', props: { x: r1(fx), y: r1(fy), width: fw, height: r1(Math.max(0.01, Math.min(fh, bandY - fy))) } }] }] });
    out.push({ tag: 'g', props: { clipPath: 'url(#scanClip)', opacity: r2(fade) }, children: [
      { tag: 'image', props: { href: ph.garment as string, x: r1(fx), y: r1(fy), width: fw, height: fh, preserveAspectRatio: 'xMidYMid slice' } },
    ] });
  }
  // the sketch strokes, drawn one after another, fading where the band has passed
  const draw = seg(t, SKETCH_AT, SKETCH_AT + 0.75);
  const n = SKETCH.length;
  SKETCH.forEach((line, i) => {
    const k = clamp(draw * n * 0.55 - i * 0.45);
    if (k <= 0) return;
    const pts = line.map(([px, py]) => [fx + px * fw, fy + py * fh]);
    let len = 0;
    for (let j = 1; j < pts.length; j++) len += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
    const above = Math.max(...pts.map((p) => p[1])) < bandY - 6; // fully scanned
    const op = (above ? 0.15 : 0.95) * fade;
    for (const [jx, jy, w, o] of [[0, 0, 1.1, 1], [0.8, 0.5, 0.6, 0.45]] as const) {
      out.push({ tag: 'polyline', props: { points: pts.map((p) => `${r1(p[0] + jx)},${r1(p[1] + jy)}`).join(' '), fill: 'none', stroke: L.light, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round', strokeDasharray: `${r1(len)} ${r1(len)}`, strokeDashoffset: r1(len * (1 - k)), opacity: r2(op * o) } });
    }
  });
  // the band of light
  if (scan > 0 && scan < 1) {
    out.push({ tag: 'rect', props: { x: r1(fx - 20), y: r1(bandY - 16), width: fw + 40, height: 32, fill: 'url(#bandGlow)', opacity: r2(fade) } });
    out.push({ tag: 'rect', props: { x: r1(fx - 20), y: r1(bandY - 0.6), width: fw + 40, height: 1.2, fill: L.light, opacity: r2(0.95 * fade) } });
  }
  // frame and captions
  const fa = ease(seg(t, SCAN[1] - 0.15, SCAN[1] + 0.15)) * fade;
  if (fa > 0) out.push({ tag: 'rect', props: { x: r1(fx), y: r1(fy), width: fw, height: fh, fill: 'none', stroke: L.gold, strokeWidth: 0.7, opacity: r2(fa) } });
  const c1 = life(t, SKETCH_AT + 0.2, SKETCH_AT + 0.5, SCAN[0], SCAN[0] + 0.2) * fade;
  const c2 = life(t, SCAN[1] - 0.2, SCAN[1] + 0.1, SKETCH_OUT[0], SKETCH_OUT[1]);
  const cy = fy + fh + 30;
  if (c1 > 0) out.push({ tag: 'text', props: { x: 180, y: r1(cy), fill: L.tag, fontSize: 9, letterSpacing: 3.4, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(c1) }, children: ['FROM A SKETCH'] });
  if (c2 > 0) out.push({ tag: 'text', props: { x: 180, y: r1(cy), fill: L.light, fontSize: 9, letterSpacing: 3.4, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(c2) }, children: ['TO THE REAL THING'] });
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

export function scene(t: number, theme: IntroTheme, v: View, ph: IntroPhotos, home = '#FFFFFF'): El[] {
  const L = LOOKS[theme];
  const sweep = ease(seg(t, LANDED + 0.1, LANDED + 0.9));
  const sx = lerp(20, 340, sweep);
  const defs: El = { tag: 'defs', children: [
    ...silkDefs(t, v, L),
    { tag: 'linearGradient', props: { id: 'name', x1: r1(sx - 70), y1: 300, x2: r1(sx + 70), y2: 336, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold } },
    ] },
    { tag: 'radialGradient', props: { id: 'flare' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.light, stopOpacity: 0.9 } }, { tag: 'stop', props: { offset: 0.4, stopColor: L.gold, stopOpacity: 0.35 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'lineGlow', x1: 0, y1: 0, x2: 1, y2: 0 }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold, stopOpacity: 0 } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light, stopOpacity: 1 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'bandGlow', x1: 0, y1: 0, x2: 0, y2: 1 }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold, stopOpacity: 0 } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light, stopOpacity: 0.55 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'cone', x1: 0, y1: 0, x2: 0, y2: 1 }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.light, stopOpacity: 0.55 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'shade', x1: 0, y1: 0, x2: 0, y2: 1 }, children: [
      { tag: 'stop', props: { offset: 0.45, stopColor: '#000000', stopOpacity: 0 } }, { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.8 } },
    ] },
    { tag: 'linearGradient', props: { id: 'panelBg', x1: 0, y1: 0, x2: 0, y2: 1 }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.deep } }, { tag: 'stop', props: { offset: 1, stopColor: L.bg } },
    ] },
    { tag: 'radialGradient', props: { id: 'vig', cx: r1(v.x + v.w / 2), cy: r1(v.y + v.h * 0.45), r: r1(Math.hypot(v.w, v.h) * 0.6), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0.5, stopColor: '#000000', stopOpacity: 0 } }, { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.7 } },
    ] },
  ] };
  const out: El[] = [
    defs,
    full(v, L.bg),
    ...light(t, v, L),
    ...embroidery(t, v, L, ph),
    ...silk(t, v, L),
    ...looks(t, v, L, ph),
    ...sketchTo3D(t, v, L, ph),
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
