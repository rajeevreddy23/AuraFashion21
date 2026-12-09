/**
 * Dressmate intro — a short premium story of what the app does, then the luxury logo (≈9 s, tap skips).
 * Pure scene description: scene(t, theme, photos) returns the SVG element tree for time t (s) on a
 * 360 x 640 portrait stage. Rendered every frame by CinematicIntro.
 *
 *  0.2–1.9  01 SKETCH  — a pencil draws a dress; colour and a zari border fill it in
 *  1.9–3.8  02 TRY ON  — the design moves into a phone; a scan line reveals the real try-on photo
 *  3.8–5.4  03 TAILOR  — measurements pop onto the dress, a needle stitches the hem, a verified badge
 *  5.4–9.2  the name   — gold dust, halo, crest, metallic letters with a shine, tagline, fade into the app
 */
export const DURATION = 9.2;
const LOGO_AT = 5.4;   // the logo film starts here
const LOGO_SPEED = 1.2; // and runs a little faster than on its own
export const W = 360;
export const H = 640;
export type IntroTheme = 'classic' | 'genz';
export type PhotoSrc = string | number;
/** the visible area in stage units: always contains the 360 x 640 story box, grows to fill wider or taller screens */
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
const STEPS: Record<IntroTheme, { n: string; title: string; sub: string }[]> = {
  classic: [
    { n: '01', title: 'Sketch your dream outfit', sub: 'Draw it yourself, or begin from 100+ designs' },
    { n: '02', title: 'Try it on, virtually', sub: 'See it on your own photo in seconds' },
    { n: '03', title: 'Stitched to your size', sub: 'A verified boutique tailors it for you' },
  ],
  genz: [
    { n: '01', title: 'sketch your fit', sub: 'draw it, or pick from 100+ designs' },
    { n: '02', title: 'try it on you', sub: 'your photo, your look, in seconds' },
    { n: '03', title: 'we stitch it', sub: 'a real boutique makes it your size' },
  ],
};
const FABRIC: Record<IntroTheme, [string, string, string]> = {
  classic: ['#7A1E3A', '#4A0E22', '#D8B878'], // wine silk, deep shade, zari gold
  genz: ['#C9A6FF', '#FF7AB6', '#FFE27A'],
};
/** the dress the story draws: one closed outline, neckline last (x 92..268, y 168..432) */
const DRESS: [number, number][] = [
  [180, 186], [168, 170], [150, 176], [138, 196], [146, 206], [154, 214], [158, 252], [136, 300], [116, 350], [100, 400], [92, 432],
  [268, 432], [260, 400], [244, 350], [224, 300], [202, 252], [206, 214], [214, 206], [222, 196], [210, 176], [192, 170], [180, 186],
];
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

/** gold dust drifting up and twinkling across the whole film */
function dust(t: number, L: Look, z: boolean, fadeOut: number, v: View): El[] {
  const stage: El[] = [];
  const n = Math.round(46 * Math.max(1, (v.w * v.h) / (W * H)) ** 0.6); // more dust on bigger screens
  for (let i = 0; i < n; i++) {
    const x0 = v.x + rnd(i, 1) * v.w, speed = 18 + rnd(i, 2) * 34, size = 0.6 + rnd(i, 3) * (z ? 2.2 : 1.6);
    const y = v.y + v.h + 40 - ((rnd(i, 4) * v.h + t * speed) % (v.h + 80));
    const x = x0 + Math.sin(t * (0.6 + rnd(i, 5)) + i) * 8;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1.4 + rnd(i, 6) * 2) + i));
    const a = seg(t, 0.1 + rnd(i, 7) * 0.8, 0.6 + rnd(i, 7) * 0.8) * tw * fadeOut * (z ? 0.9 : 0.75);
    if (a <= 0.02) continue;
    const c = L.dust[i % L.dust.length];
    stage.push(i % 7 === 0 ? star(x, y, size * 2.4, c, a) : { tag: 'circle', props: { cx: r1(x), cy: r1(y), r: r2(size), fill: c, opacity: r2(a) } });
  }

  return stage;
}

/** the luxury logo film at its own local time t (0 = start) */
function logo(t: number, theme: IntroTheme, v: View): { defs: El[]; stage: El[]; zoom: number; over: El[] } {
  const L = LOOKS[theme];
  const z = theme === 'genz';
  const fadeOut = 1 - seg(t, 4.4, 5.0);
  const letters = L.word.split('');
  const approxW = letters.length * L.size * (z ? 0.6 : 0.68);

  // shine: a bright band that sweeps across the lettering once
  const sweep = ease(seg(t, 2.4, 3.3));
  const sx = lerp(CX - approxW, CX + approxW, sweep);
  const defs: El[] = [
    { tag: 'radialGradient', props: { id: 'glow', cx: CX, cy: CY - 14, r: 190, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.glow, stopOpacity: z ? 0.36 : 0.26 } }, { tag: 'stop', props: { offset: 1, stopColor: L.glow, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'ray', x1: CX, y1: r1(CY - 250 - Math.max(0, Math.hypot(v.w, v.h) / 2 - 300)), x2: CX, y2: CY - 14, gradientUnits: 'userSpaceOnUse' }, children: [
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
    const ext = Math.max(0, Math.hypot(v.w, v.h) / 2 - 300);
    const rays: El[] = [];
    for (let i = 0; i < 32; i++) {
      const ang = (i / 32) * 360;
      rays.push({ tag: 'polygon', props: { points: `${CX - 0.8},${CY - 14} ${CX + 0.8},${CY - 14} ${CX + 5},${CY - 250 - ext} ${CX - 5},${CY - 250 - ext}`, fill: 'url(#ray)', transform: `rotate(${r1(ang + rot)} ${CX} ${CY - 14})` } });
    }
    stage.push({ tag: 'g', props: { opacity: r2(rayA) }, children: rays });
  }
  stage.push({ tag: 'circle', props: { cx: CX, cy: CY - 14, r: 190, fill: 'url(#glow)', opacity: r2(ease(seg(t, 0.8, 2.4)) * fadeOut) } });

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

  // gentle camera push-in; the warm exit glow is drawn over everything
  const zoom = lerp(1.06, 1, easeOut(seg(t, 0, 4.4)));
  const over: El[] = [];
  const warm = Math.sin(Math.PI * seg(t, 4.2, 4.8)) * 0.18;
  if (warm > 0) over.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.glow, opacity: r2(warm) } });
  return { defs, stage, zoom, over };
}

const pts = (p: [number, number][]) => p.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ');
/** the first fraction k of a polyline, plus its end point (where the pencil is) */
function partial(p: [number, number][], k: number): { pts: [number, number][]; end: [number, number] } {
  const seglen = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  let left = seglen.reduce((a, b) => a + b, 0) * clamp(k);
  const outp: [number, number][] = [p[0]];
  for (let i = 0; i < seglen.length; i++) {
    if (left >= seglen[i]) { outp.push(p[i + 1]); left -= seglen[i]; continue; }
    const f = seglen[i] ? left / seglen[i] : 0;
    outp.push([lerp(p[i][0], p[i + 1][0], f), lerp(p[i][1], p[i + 1][1], f)]);
    break;
  }
  return { pts: outp, end: outp[outp.length - 1] };
}
/** a point at fraction f along the hem (from left to right) */
const hemAt = (f: number): [number, number] => [lerp(94, 266, f), 430];

/** the dress at scale s around (cx, cy): outline drawn up to k, fill alpha, zari alpha */
function dressEl(L: Look, z: boolean, theme: IntroTheme, k: number, fillA: number, s = 1, cx = 180, cy = 300, a = 1): El {
  const [c1, , zari] = FABRIC[theme];
  const kids: El[] = [];
  if (fillA > 0) {
    kids.push({ tag: 'polygon', props: { points: pts(DRESS), fill: 'url(#fabric)', opacity: r2(fillA) } });
    kids.push({ tag: 'polyline', props: { points: pts([[154, 252], [206, 252]]), stroke: zari, strokeWidth: 2.5, opacity: r2(fillA) } }); // waistband
    kids.push({ tag: 'polyline', props: { points: pts([[96, 422], [264, 422]]), stroke: zari, strokeWidth: 5, strokeDasharray: '2 3', opacity: r2(fillA) } }); // zari border
    kids.push({ tag: 'polyline', props: { points: pts([[180, 252], [180, 430]]), stroke: '#000000', strokeOpacity: 0.12, strokeWidth: 1 } }); // centre fold
  }
  if (k > 0) {
    const pr = partial(DRESS, k);
    kids.push({ tag: 'polyline', props: { points: pts(pr.pts), fill: 'none', stroke: fillA > 0.5 ? zari : L.thread, strokeWidth: z ? 2.4 : 1.4, strokeLinejoin: 'round', strokeLinecap: 'round' } });
    if (k < 1) kids.push(star(pr.end[0], pr.end[1], z ? 7 : 6, L.glow, 0.95)); // the pencil tip
  }
  void c1;
  return { tag: 'g', props: { opacity: r2(a), transform: `translate(${r1(cx)} ${r1(cy)}) scale(${r2(s * 1000) / 1000}) translate(-180 -300)` }, children: kids };
}

/** a thin gold frame with ornamental corners, inset from the screen edge; draws itself at the start */
function frame(t: number, L: Look, z: boolean, v: View, fadeOut: number): El[] {
  const k = ease(seg(t, 0.05, 1.0));
  if (k <= 0) return [];
  const m = Math.max(12, Math.min(v.w, v.h) * 0.035);
  const x = v.x + m, y = v.y + m, w = v.w - 2 * m, h = v.h - 2 * m;
  const per = 2 * (w + h);
  const a = fadeOut * (z ? 0.8 : 0.7);
  const out: El[] = [
    { tag: 'rect', props: { x: r1(x), y: r1(y), width: r1(w), height: r1(h), rx: z ? 18 : 0, fill: 'none', stroke: L.thread, strokeWidth: z ? 1.4 : 0.7, strokeOpacity: 0.55, strokeDasharray: `${r1(per * k)} ${r1(per)}`, opacity: r2(a) } },
  ];
  const c = 18, ca = easeOut(seg(t, 0.7, 1.2)) * a;
  if (ca > 0) {
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
      out.push({ tag: 'polyline', props: { points: pts([[cx + 6 * dx, cy + c * dy], [cx + 6 * dx, cy + 6 * dy], [cx + c * dx, cy + 6 * dy]]), fill: 'none', stroke: L.thread, strokeWidth: z ? 1.6 : 0.9, opacity: r2(ca) } });
      out.push(star(cx + 6 * dx, cy + 6 * dy, 3, L.thread, ca));
    }
    // a small diamond at the top and bottom centre
    out.push(star(v.x + v.w / 2, y, 4, L.thread, ca), star(v.x + v.w / 2, y + h, 4, L.thread, ca));
  }
  return out;
}

/** fabric swatches that pop in beside the dress while it is coloured */
function swatches(t: number, theme: IntroTheme, z: boolean): El[] {
  const L = LOOKS[theme];
  const [c1, c2, zari] = FABRIC[theme];
  const list = [
    { x: 44, y: 236, fill: c1, ring: c2, label: z ? 'silk' : 'SILK' },
    { x: 316, y: 268, fill: zari, ring: '#FFFFFF', label: z ? 'zari' : 'ZARI' },
    { x: 44, y: 326, fill: z ? '#FFC9DF' : '#E9C9C4', ring: '#FFFFFF', label: z ? 'organza' : 'ORGANZA' },
  ];
  const out: El[] = [];
  list.forEach((sw, i) => {
    const k = Math.max(0, easeBack(seg(t, 1.25 + i * 0.12, 1.6 + i * 0.12))) * (1 - seg(t, 1.85, 2.1));
    if (k <= 0.01) return;
    out.push({ tag: 'g', props: { transform: `translate(${sw.x} ${sw.y}) scale(${r2(k)})` }, children: [
      { tag: 'circle', props: { cx: 0, cy: 0, r: 15, fill: 'none', stroke: L.thread, strokeWidth: 0.8, opacity: 0.8 } },
      { tag: 'circle', props: { cx: 0, cy: 0, r: 11, fill: sw.fill, stroke: sw.ring, strokeWidth: 1, opacity: 0.95 } },
      { tag: 'circle', props: { cx: -3.5, cy: -3.5, r: 3, fill: '#FFFFFF', opacity: 0.35 } },
      { tag: 'text', props: { x: 0, y: 30, fill: '#FFFFFF', fontSize: 8, letterSpacing: z ? 0.2 : 1.6, textAnchor: 'middle', fontFamily: 'DMSans_600SemiBold', opacity: 0.85 }, children: [sw.label] },
    ] });
  });
  return out;
}

/** step caption at the bottom: number, title, sub line */
function caption(L: Look, z: boolean, theme: IntroTheme, i: number, a: number): El[] {
  if (a <= 0) return [];
  const st = STEPS[theme][i];
  const dy = lerp(10, 0, a);
  return [
    { tag: 'text', props: { x: CX, y: r1(522 + dy), fill: L.thread, fontSize: z ? 12 : 10.5, letterSpacing: z ? 1 : 3.2, textAnchor: 'middle', fontFamily: z ? 'PlusJakartaSans_800ExtraBold' : 'DMSans_600SemiBold', opacity: r2(a) }, children: [z ? `step ${st.n}` : `${st.n}  ·  ${['SKETCH', 'TRY ON', 'TAILOR'][i]}`] },
    { tag: 'text', props: { x: CX, y: r1(556 + dy), fill: '#FFFFFF', fontSize: z ? 26 : 28, letterSpacing: z ? -0.6 : 0.2, textAnchor: 'middle', fontFamily: z ? 'PlusJakartaSans_800ExtraBold' : 'CormorantGaramond_600SemiBold', opacity: r2(a) }, children: [st.title] },
    { tag: 'text', props: { x: CX, y: r1(580 + dy), fill: L.sub, fontSize: 12, textAnchor: 'middle', fontFamily: 'DMSans_500Medium', opacity: r2(a * 0.85) }, children: [st.sub] },
  ];
}

/** the three-step story (t < LOGO_AT + a short overlap) */
function story(t: number, theme: IntroTheme, photos: PhotoSrc[]): El[] {
  const L = LOOKS[theme];
  const z = theme === 'genz';
  const out: El[] = [];
  // step progress dots
  const dotsA = seg(t, 0.2, 0.6) * (1 - seg(t, 5.2, 5.6));
  if (dotsA > 0) {
    const cur = t < 1.9 ? 0 : t < 3.8 ? 1 : 2;
    for (let i = 0; i < 3; i++) out.push({ tag: 'circle', props: { cx: 168 + i * 12, cy: 604, r: i === cur ? 3 : 2, fill: i === cur ? L.thread : '#FFFFFF', opacity: r2(dotsA * (i === cur ? 1 : 0.35)) } });
  }

  // ---------- 01 SKETCH: the pencil draws, colour fills in; then the design shrinks into the phone
  const draw = ease(seg(t, 0.25, 1.45));
  const fill = ease(seg(t, 1.3, 1.8));
  const toPhone = ease(seg(t, 1.85, 2.3));
  if (t < 2.4) out.push(dressEl(L, z, theme, draw, fill, lerp(1, 0.42, toPhone), 180, lerp(300, 236, toPhone), 1 - seg(t, 2.15, 2.4)));
  out.push(...swatches(t, theme, z));
  out.push(...caption(L, z, theme, 0, seg(t, 0.35, 0.75) * (1 - seg(t, 1.7, 1.95))));

  // ---------- 02 TRY ON: a phone rises; a scan line reveals the real photo; small UI labels
  const phIn = easeOut(seg(t, 1.9, 2.35));
  const phOut = ease(seg(t, 3.75, 4.1));
  if (phIn > 0 && phOut < 1) {
    const P = { x: 108, y: 112, w: 144, h: 300, r: z ? 26 : 22 };
    const scan = ease(seg(t, 2.45, 3.35));
    const sy = P.y + 8 + (P.h - 16) * scan;
    const kids: El[] = [
      { tag: 'defs', children: [
        { tag: 'clipPath', props: { id: 'screen' }, children: [{ tag: 'rect', props: { x: P.x + 6, y: P.y + 8, width: P.w - 12, height: P.h - 16, rx: P.r - 6 } }] },
        { tag: 'clipPath', props: { id: 'revealed' }, children: [{ tag: 'rect', props: { x: P.x + 6, y: P.y + 8, width: P.w - 12, height: r1(sy - P.y - 8), rx: 0 } }] },
      ] },
      { tag: 'rect', props: { x: P.x, y: P.y, width: P.w, height: P.h, rx: P.r, fill: '#0C0A0C', stroke: z ? '#FFFFFF' : L.thread, strokeWidth: z ? 2.5 : 1.2 } },
      { tag: 'rect', props: { x: P.x + 6, y: P.y + 8, width: P.w - 12, height: P.h - 16, rx: P.r - 6, fill: z ? '#24103E' : '#1A1414' } },
    ];
    // before the scan: the design sits on the screen
    kids.push({ tag: 'g', props: { clipPath: 'url(#screen)' }, children: [dressEl(L, z, theme, 1, 1, 0.42, 180, 262, 0.9)] });
    // after the scan: the real try-on photo
    if (photos[0] !== undefined && scan > 0) {
      kids.push({ tag: 'g', props: { clipPath: 'url(#revealed)' }, children: [
        { tag: 'rect', props: { x: P.x + 6, y: P.y + 8, width: P.w - 12, height: P.h - 16, fill: '#EDE6DC' } },
        { tag: 'image', props: { href: photos[0] as string, x: P.x + 6, y: P.y + 8, width: P.w - 12, height: P.h - 16, preserveAspectRatio: 'xMidYMin slice' } },
      ] });
    }
    if (scan > 0 && scan < 1) {
      kids.push({ tag: 'rect', props: { x: P.x + 6, y: r1(sy - 1), width: P.w - 12, height: 2, fill: L.glow } });
      kids.push({ tag: 'rect', props: { x: P.x + 6, y: r1(sy - 14), width: P.w - 12, height: 14, fill: L.glow, opacity: 0.18 } });
    }
    // labels: "AI try-on" while scanning, "Ready" after
    const lab = scan < 1 ? (z ? 'ai try-on…' : 'AI TRY-ON') : z ? 'ready ✓' : 'READY ✓';
    kids.push({ tag: 'rect', props: { x: CX - 38, y: P.y + P.h - 46, width: 76, height: 20, rx: 10, fill: '#000000', opacity: 0.6 } });
    kids.push({ tag: 'text', props: { x: CX, y: P.y + P.h - 32, fill: scan < 1 ? '#FFFFFF' : L.sub, fontSize: 9, letterSpacing: z ? 0.3 : 1.6, textAnchor: 'middle', fontFamily: 'DMSans_600SemiBold' }, children: [lab] });
    kids.push({ tag: 'rect', props: { x: CX - 18, y: P.y + P.h - 14, width: 36, height: 3, rx: 1.5, fill: '#FFFFFF', opacity: 0.5 } }); // home bar
    const sc = lerp(0.9, 1, phIn) * lerp(1, 0.9, phOut);
    out.push({ tag: 'circle', props: { cx: CX, cy: 262, r: 200, fill: 'url(#pglow)', opacity: r2(phIn * (1 - phOut) * (0.8 + 0.2 * Math.sin(t * 4))) } });
    out.push({ tag: 'g', props: { opacity: r2(phIn * (1 - phOut)), transform: `translate(${CX} ${r1(262 + lerp(40, 0, phIn))}) scale(${r2(sc * 1000) / 1000}) translate(-180 -262)` }, children: kids });
  }
  out.push(...caption(L, z, theme, 1, seg(t, 2.05, 2.45) * (1 - seg(t, 3.6, 3.85))));

  // ---------- 03 TAILOR: the dress returns; measurements pop; a needle stitches the hem; verified badge
  const tIn = easeOut(seg(t, 3.85, 4.25));
  const tOut = ease(seg(t, 5.15, 5.6));
  if (tIn > 0 && tOut < 1) {
    const a = tIn * (1 - tOut);
    out.push(dressEl(L, z, theme, 1, 1, lerp(0.86, 0.9, tIn), 180, 282, a));
    const sc = 0.9, ox = 180 - 180 * sc, oy = 282 - 300 * sc; // where the scaled dress sits
    const P = (x: number, y: number): [number, number] => [ox + x * sc, oy + y * sc];
    // measurement tags with leader lines
    const tags: { at: [number, number]; to: [number, number]; text: string; t0: number }[] = [
      { at: P(150, 200), to: [40, 192], text: z ? 'bust 34' : 'BUST 34"', t0: 4.15 },
      { at: P(206, 252), to: [322, 240], text: z ? 'waist 28' : 'WAIST 28"', t0: 4.35 },
      { at: P(112, 360), to: [36, 352], text: z ? 'length 42' : 'LENGTH 42"', t0: 4.55 },
    ];
    for (const g of tags) {
      const k = easeOut(seg(t, g.t0, g.t0 + 0.3)) * (1 - tOut);
      if (k <= 0) continue;
      const ex = lerp(g.at[0], g.to[0], k), ey = lerp(g.at[1], g.to[1], k);
      out.push({ tag: 'circle', props: { cx: r1(g.at[0]), cy: r1(g.at[1]), r: 2.4, fill: L.thread, opacity: r2(k) } });
      out.push({ tag: 'polyline', props: { points: pts([g.at, [ex, ey]]), stroke: L.thread, strokeWidth: 0.8, strokeDasharray: '2 2', fill: 'none', opacity: r2(k) } });
      const right = g.to[0] > 180;
      out.push({ tag: 'text', props: { x: r1(ex), y: r1(ey - 5), fill: '#FFFFFF', fontSize: 9.5, letterSpacing: z ? 0.2 : 1.4, textAnchor: right ? 'end' : 'start', fontFamily: 'DMSans_600SemiBold', opacity: r2(k) }, children: [g.text] });
    }
    // the needle stitches along the hem
    const st = ease(seg(t, 4.3, 5.0));
    if (st > 0) {
      const [hx] = hemAt(st);
      const y = oy + 437 * sc;
      out.push({ tag: 'polyline', props: { points: pts([[ox + 94 * sc, y], [ox + hx * sc, y]]), stroke: L.sub, strokeWidth: z ? 2 : 1.3, strokeDasharray: '5 3', fill: 'none', opacity: r2(a) } });
      if (st < 1) {
        const nx = ox + hx * sc;
        out.push({ tag: 'polyline', props: { points: pts([[nx - 3, y + 8], [nx + 5, y - 12]]), stroke: '#FFFFFF', strokeWidth: 1.6, strokeLinecap: 'round', opacity: r2(a) } }); // needle
        out.push(star(nx + 5, y - 12, 4, L.glow, a));
      }
    }
    // verified boutique badge
    const b = Math.max(0, easeBack(seg(t, 4.75, 5.1))) * (1 - tOut);
    if (b > 0.01) {
      out.push({ tag: 'g', props: { transform: `translate(${CX} 470) scale(${r2(b)})` }, children: [
        { tag: 'rect', props: { x: -78, y: -13, width: 156, height: 26, rx: 13, fill: z ? '#FFE27A' : '#1E1714', stroke: z ? '#0B0B0B' : L.thread, strokeWidth: z ? 2 : 0.8 } },
        { tag: 'text', props: { x: 0, y: 4, fill: z ? '#0B0B0B' : L.sub, fontSize: 10, letterSpacing: z ? 0.2 : 1.6, textAnchor: 'middle', fontFamily: 'DMSans_600SemiBold' }, children: [z ? '✓ verified boutique' : '✓  VERIFIED BOUTIQUE'] },
      ] });
    }
  }
  out.push(...caption(L, z, theme, 2, seg(t, 3.95, 4.35) * (1 - seg(t, 5.1, 5.35))));
  return out;
}

export function scene(t: number, theme: IntroTheme = 'classic', photos: PhotoSrc[] = [], v: View = { x: 0, y: 0, w: W, h: H }): El[] {
  const L = LOOKS[theme];
  const z = theme === 'genz';
  const [c1, c2] = FABRIC[theme];
  const lt = (t - LOGO_AT) * LOGO_SPEED; // logo film local time
  const fadeOut = 1 - seg(t, DURATION - 0.6, DURATION);
  const lg = lt > 0 ? logo(lt, theme, v) : null;
  const defs: El[] = [
    { tag: 'radialGradient', props: { id: 'bg', cx: CX, cy: CY - 20, r: r1(Math.max(460, Math.hypot(v.w, v.h) * 0.62)), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.bg2 } }, { tag: 'stop', props: { offset: 1, stopColor: L.bg } },
    ] },
    { tag: 'radialGradient', props: { id: 'pglow', cx: CX, cy: 262, r: 200, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.glow, stopOpacity: z ? 0.3 : 0.22 } }, { tag: 'stop', props: { offset: 1, stopColor: L.glow, stopOpacity: 0 } },
    ] },
    { tag: 'linearGradient', props: { id: 'fabric', x1: 0, y1: 170, x2: 0, y2: 432, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: c1 } }, { tag: 'stop', props: { offset: 1, stopColor: c2 } },
    ] },
    ...(lg ? lg.defs : []),
  ];
  const out: El[] = [
    { tag: 'defs', children: defs },
    { tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: 'url(#bg)' } },
    ...dust(t, L, z, fadeOut, v),
    ...frame(t, L, z, v, fadeOut),
  ];
  if (t < LOGO_AT + 0.3) out.push(...story(t, theme, photos));
  if (lg) {
    out.push({ tag: 'g', props: { transform: `translate(${CX} ${CY}) scale(${r2(lg.zoom * 1000) / 1000}) translate(${-CX} ${-CY})` }, children: lg.stage });
    out.push(...lg.over);
  }
  const exit = seg(t, DURATION - 0.45, DURATION);
  if (exit > 0) out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg, opacity: r2(exit) } });
  return out;
}
