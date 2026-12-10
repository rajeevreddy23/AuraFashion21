/**
 * Dressmate intro — four short scenes that mix the app's worlds, then the luxury logo (≈10.8 s, tap skips).
 * Pure scene description: scene(t, theme) returns the SVG element tree for time t (s) on a 360 x 640 portrait
 * stage (fitView grows it to fill any screen). Rendered every frame by CinematicIntro.
 *
 *  0.0–2.0  01 CELEBRATE — a mandap arch draws itself, lights glow, marigold petals fall, a lehenga twirls
 *  1.9–3.9  02 RUNWAY    — spotlights on a ramp, a model walks towards you, the outfit changes with camera flashes
 *  3.8–5.8  03 TAILOR    — fabric bolts, a measuring tape unrolls, a needle stitches the dress on a dress form
 *  5.7–7.6  04 DESIGN    — silk ribbons in many colours flow across and twist into one golden thread
 *  7.4–10.8 the name     — gold dust, halo, crest, metallic letters with a shine, tagline, fade into the app
 */
export const DURATION = 10.8;
const LOGO_AT = 7.4;   // the logo film starts here
const LOGO_SPEED = 1.5; // and runs faster than on its own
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
    bg: '#12040A', bg2: '#3A0C17', thread: '#D9B66C', glow: '#F6E3B4', sub: '#E3C27E',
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
const STEP_NAMES = ['CELEBRATE', 'RUNWAY', 'TAILOR', 'DESIGN'];
const STEPS: Record<IntroTheme, { n: string; title: string; sub: string }[]> = {
  classic: [
    { n: '01', title: 'For every celebration', sub: 'Weddings, festivals and family themes' },
    { n: '02', title: 'Walk in every look', sub: 'Try outfits on yourself in seconds' },
    { n: '03', title: 'Stitched to your size', sub: 'Verified boutiques tailor it for you' },
    { n: '04', title: 'Your colours, your fabric', sub: 'Design it and see it drape in 3D' },
  ],
  genz: [
    { n: '01', title: 'fits for every party', sub: 'weddings, sangeet, festivals, squads' },
    { n: '02', title: 'serve every look', sub: 'try it on you in seconds' },
    { n: '03', title: 'stitched your size', sub: 'real boutiques make it for you' },
    { n: '04', title: 'your colours, your vibe', sub: 'design it, watch it move in 3D' },
  ],
};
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

/** step caption at the bottom: number, title, sub line */
function caption(L: Look, z: boolean, theme: IntroTheme, i: number, a: number): El[] {
  if (a <= 0) return [];
  const st = STEPS[theme][i];
  const dy = lerp(10, 0, a);
  return [
    { tag: 'text', props: { x: CX, y: r1(522 + dy), fill: L.thread, fontSize: z ? 12 : 10.5, letterSpacing: z ? 1 : 3.2, textAnchor: 'middle', fontFamily: z ? 'PlusJakartaSans_800ExtraBold' : 'DMSans_600SemiBold', opacity: r2(a) }, children: [z ? `${st.n} · ${STEP_NAMES[i].toLowerCase()}` : `${st.n}  ·  ${STEP_NAMES[i]}`] },
    { tag: 'text', props: { x: CX, y: r1(556 + dy), fill: '#FFFFFF', fontSize: z ? 25 : 27, letterSpacing: z ? -0.6 : 0.2, textAnchor: 'middle', fontFamily: z ? 'PlusJakartaSans_800ExtraBold' : 'CormorantGaramond_600SemiBold', opacity: r2(a) }, children: [st.title] },
    { tag: 'text', props: { x: CX, y: r1(580 + dy), fill: L.sub, fontSize: 12, textAnchor: 'middle', fontFamily: 'DMSans_500Medium', opacity: r2(a * 0.85) }, children: [st.sub] },
  ];
}

/* ---------------------------------------------------------------- the four scenes */
const ACTS: [number, number][] = [[0, 2.0], [1.9, 3.9], [3.8, 5.8], [5.7, 7.6]];
/** local time and visibility of act i (fades 0.25 s in and out) */
const act = (t: number, i: number) => {
  const [a, b] = ACTS[i];
  return { k: seg(t, a, b), lt: t - a, al: seg(t, a, a + 0.25) * (1 - seg(t, b - 0.25, b)) };
};
const OUTFITS: Record<IntroTheme, [string, string][]> = {
  classic: [['#B0182F', '#5E0A19'], ['#0F6B4E', '#063A2A'], ['#1F3A8A', '#0E1D4A'], ['#C2185B', '#6E0C33']],
  genz: [['#FF4F9A', '#B3125F'], ['#7FF5D2', '#1E9E7A'], ['#B98CFF', '#6C3BD1'], ['#FFE27A', '#E39A00']],
};

/**
 * A figure in a lehenga or gown, standing at (cx, foot) with height scale s. spin turns the skirt's kali lines
 * (the eye reads them as the skirt rotating), flare widens the hem, step swings the arms when walking.
 */
function figure(o: { cx: number; foot: number; s: number; spin: number; flare: number; step: number; c: [string, string]; zari: string; skin: string; id: string; a: number }): El {
  const { s, spin, flare, step, c, zari } = o;
  const hemW = 62 + flare * 46;
  const waistY = -150, hemY = 0;
  const kids: El[] = [];
  // skirt
  const bulge = 8 + flare * 10;
  kids.push({ tag: 'path', props: { d: `M-22 ${waistY} L22 ${waistY} L${r1(hemW)} ${hemY - 4} Q0 ${r1(hemY + bulge)} ${r1(-hemW)} ${hemY - 4} Z`, fill: `url(#${o.id})` } });
  // kali lines turning with the spin
  for (let i = 0; i < 14; i++) {
    const th = (i / 14) * Math.PI * 2 + spin;
    const fr = Math.cos(th);
    if (fr <= 0.05) continue;
    const x0 = Math.sin(th) * 20, x1 = Math.sin(th) * hemW * 0.96;
    kids.push({ tag: 'polyline', props: { points: `${r1(x0)},${waistY + 2} ${r1(x1)},${r1(hemY - 4 + bulge * fr * 0.9)}`, stroke: zari, strokeWidth: 0.9, strokeOpacity: r2(0.15 + 0.5 * fr), fill: 'none' } });
  }
  // zari border at the hem
  kids.push({ tag: 'path', props: { d: `M${r1(-hemW + 3)} ${hemY - 12} Q0 ${r1(hemY - 8 + bulge)} ${r1(hemW - 3)} ${hemY - 12}`, stroke: zari, strokeWidth: 5, strokeDasharray: '2 2.5', fill: 'none' } });
  // bodice, arms, neck, head
  const sw = Math.sin(step) * 14;
  kids.push({ tag: 'polyline', props: { points: `-24,${waistY - 62} ${r1(-34 + sw * 0.2)},${waistY - 20} ${r1(-38 + sw)},${waistY + 22}`, stroke: o.skin, strokeWidth: 6, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } });
  kids.push({ tag: 'polyline', props: { points: `24,${waistY - 62} ${r1(34 - sw * 0.2)},${waistY - 20} ${r1(38 - sw)},${waistY + 22}`, stroke: o.skin, strokeWidth: 6, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } });
  kids.push({ tag: 'path', props: { d: `M-24 ${waistY - 64} Q0 ${waistY - 52} 24 ${waistY - 64} L21 ${waistY} L-21 ${waistY} Z`, fill: c[0] } });
  kids.push({ tag: 'polyline', props: { points: `-21,${waistY} 21,${waistY}`, stroke: zari, strokeWidth: 2.4 } });
  kids.push({ tag: 'rect', props: { x: -5, y: waistY - 78, width: 10, height: 14, fill: o.skin } });
  kids.push({ tag: 'circle', props: { cx: 0, cy: waistY - 92, r: 15, fill: o.skin } });
  kids.push({ tag: 'path', props: { d: `M-15 ${waistY - 94} Q0 ${waistY - 116} 15 ${waistY - 94} Q12 ${waistY - 104} 0 ${waistY - 106} Q-12 ${waistY - 104} -15 ${waistY - 94} Z`, fill: '#1C0D0A' } });
  // a sheer dupatta over one shoulder
  kids.push({ tag: 'path', props: { d: `M18 ${waistY - 64} Q${r1(46 + sw * 0.5)} ${waistY - 10} ${r1(40 + sw * 0.6)} ${waistY + 70} L${r1(30 + sw * 0.6)} ${waistY + 72} Q32 ${waistY - 10} 10 ${waistY - 60} Z`, fill: zari, opacity: 0.35 } });
  return { tag: 'g', props: { opacity: r2(o.a), transform: `translate(${r1(o.cx)} ${r1(o.foot)}) scale(${r2(s * 1000) / 1000})` }, children: kids };
}

/** 01 — wedding: mandap arch, glowing lights, marigold petals, a twirling lehenga */
function sceneWedding(t: number, L: Look, z: boolean, theme: IntroTheme, v: View): El[] {
  const { lt, al } = act(t, 0);
  if (al <= 0) return [];
  const out: El[] = [];
  // the arch draws itself
  const arch: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const f = i / 40;
    arch.push(f < 0.25 ? [62, lerp(470, 200, f / 0.25)] : f < 0.75 ? (() => { const g = (f - 0.25) / 0.5; const ang = Math.PI * (1 - g); return [180 + Math.cos(ang) * 118, 200 - Math.sin(ang) * 92] as [number, number]; })() : [298, lerp(200, 470, (f - 0.75) / 0.25)]);
  }
  const dk = ease(seg(lt, 0.05, 0.9));
  const pa = partial(arch, dk);
  out.push({ tag: 'polyline', props: { points: pts(pa.pts), stroke: L.thread, strokeWidth: z ? 3 : 2, fill: 'none', strokeLinejoin: 'round' } });
  out.push({ tag: 'polyline', props: { points: pts(partial(arch.map(([x, y]) => [lerp(180, x, 0.92), y + 8] as [number, number]), dk).pts), stroke: L.thread, strokeWidth: 0.8, strokeOpacity: 0.6, fill: 'none' } });
  if (dk < 1) out.push(star(pa.end[0], pa.end[1], 7, L.glow, 0.95));
  // garlands of lights hanging from the arch
  const lights = ease(seg(lt, 0.6, 1.1));
  if (lights > 0) {
    for (let g = 0; g < 3; g++) {
      const x0 = 92 + g * 58, x1 = x0 + 118 * 0.5 + 6;
      for (let i = 0; i <= 8; i++) {
        const f = i / 8;
        const x = lerp(x0, x1, f), y = 150 + g * 6 + Math.sin(Math.PI * f) * 34 + (g === 1 ? -14 : 0);
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 5 + i * 1.7 + g));
        out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(y), r: 2.2, fill: i % 2 ? L.glow : '#FFB347', opacity: r2(lights * tw) } });
      }
    }
    // marigold toran along the top
    for (let i = 0; i < 11; i++) {
      const ang = Math.PI * (1 - (i + 0.5) / 11);
      const x = 180 + Math.cos(ang) * 112, y = 206 - Math.sin(ang) * 86;
      out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(y + 8), r: 4.2, fill: i % 2 ? '#F7B731' : '#F07C1E', opacity: r2(lights) } });
    }
  }
  // the bride twirls
  const fa = easeOut(seg(lt, 0.45, 0.9));
  const spinV = lerp(0, 9, ease(seg(lt, 0.7, 1.4)));
  out.push(figure({ cx: 180, foot: 468, s: lerp(0.9, 1, fa), spin: lt * spinV, flare: 0.3 + 0.7 * ease(seg(lt, 0.8, 1.5)), step: 0, c: OUTFITS[theme][0], zari: L.thread, skin: z ? '#F1C3A1' : '#D9A07A', id: 'out0', a: fa }));
  // marigold petals falling
  const nP = Math.round(34 * Math.max(1, (v.w * v.h) / (W * H)) ** 0.7);
  for (let i = 0; i < nP; i++) {
    const x = v.x + rnd(i, 11) * v.w + Math.sin(lt * 2 + i) * 10;
    const y = v.y - 20 + ((rnd(i, 12) * v.h + lt * (90 + rnd(i, 13) * 70)) % (v.h + 40));
    const a = seg(lt, 0.2 + rnd(i, 14) * 0.5, 0.6 + rnd(i, 14) * 0.5);
    if (a <= 0) continue;
    out.push({ tag: 'path', props: { d: 'M0 -4.5 Q3.2 0 0 4.5 Q-3.2 0 0 -4.5 Z', fill: i % 3 ? '#F7A21B' : z ? '#FF4F9A' : '#E8431C', opacity: r2(a * 0.9), transform: `translate(${r1(x)} ${r1(y)}) rotate(${r1(lt * 160 + i * 47)}) scale(${r2(0.8 + rnd(i, 15) * 0.8)})` } });
  }
  return [{ tag: 'g', props: { opacity: r2(al) }, children: out }];
}

/** 02 — runway: spotlights, a ramp, a model walking towards the camera, outfit changes with flashes */
function sceneRunway(t: number, L: Look, z: boolean, theme: IntroTheme): El[] {
  const { lt, al } = act(t, 1);
  if (al <= 0) return [];
  const out: El[] = [];
  // ramp in perspective with edge lights
  out.push({ tag: 'polygon', props: { points: '150,250 210,250 330,640 30,640', fill: 'url(#ramp)' } });
  for (let i = 0; i < 12; i++) {
    const f = ((i / 12 + lt * 0.35) % 1) ** 1.6;
    for (const side of [-1, 1]) {
      const x = 180 + side * lerp(30, 150, f), y = lerp(250, 640, f);
      out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(y), r: r2(lerp(0.8, 3, f)), fill: L.glow, opacity: r2(0.4 + 0.5 * f) } });
    }
  }
  // spotlight cones
  const sp = ease(seg(lt, 0, 0.4));
  for (const [x0, sway] of [[40, 1], [320, -1]] as const) {
    const tx = 180 + Math.sin(lt * 1.6) * 30 * sway;
    out.push({ tag: 'polygon', props: { points: `${x0 - 8},40 ${x0 + 8},40 ${r1(tx + 70)},470 ${r1(tx - 70)},470`, fill: 'url(#spot)', opacity: r2(sp * 0.9) } });
  }
  // the model walks closer; the outfit changes on each beat
  const d = easeOut(seg(lt, 0.15, 1.9));
  const beat = Math.min(3, Math.floor(seg(lt, 0.2, 1.75) * 3) + 1);
  const foot = lerp(330, 500, d), sc = lerp(0.5, 1.02, d);
  const step = lt * 9;
  out.push(figure({ cx: 180 + Math.sin(step) * 3 * sc, foot: foot + Math.abs(Math.sin(step)) * -3 * sc, s: sc, spin: Math.sin(step) * 0.6, flare: 0.25, step, c: OUTFITS[theme][beat], zari: L.thread, skin: z ? '#F1C3A1' : '#D9A07A', id: `out${beat}`, a: seg(lt, 0.1, 0.35) }));
  // camera flashes from the audience at each outfit change
  const beatT = 0.2 + ((beat - 1) * 1.55) / 3;
  const fl = Math.max(0, 1 - (lt - beatT) / 0.22);
  if (fl > 0 && lt >= beatT) {
    out.push({ tag: 'rect', props: { x: -400, y: -400, width: 1200, height: 1500, fill: '#FFFFFF', opacity: r2(fl * 0.22) } });
    for (let i = 0; i < 6; i++) out.push(star(rnd(beat * 7 + i, 21) > 0.5 ? 20 + rnd(beat + i, 22) * 70 : 270 + rnd(beat + i, 22) * 70, 300 + rnd(beat + i, 23) * 240, 9 * fl, '#FFFFFF', fl));
  }
  return [{ tag: 'g', props: { opacity: r2(al) }, children: out }];
}

/** 03 — atelier: fabric bolts, a measuring tape, a needle stitching the dress on a dress form */
function sceneAtelier(t: number, L: Look, z: boolean, theme: IntroTheme): El[] {
  const { lt, al } = act(t, 2);
  if (al <= 0) return [];
  const out: El[] = [];
  const bolts = OUTFITS[theme].flat().concat(z ? ['#7FF5D2', '#FFFFFF'] : ['#E9DCC4', '#2B4C7E']);
  // shelves of fabric bolts on both sides
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, row = i % 4;
    const k = Math.max(0, easeBack(seg(lt, 0.05 + i * 0.06, 0.4 + i * 0.06)));
    if (k <= 0.01) continue;
    const x = side < 0 ? 18 : 286, y = 150 + row * 64;
    out.push({ tag: 'g', props: { transform: `translate(${x + (side < 0 ? 28 : 28)} ${y + 22}) scale(${r2(k)}) translate(${-28} ${-22})` }, children: [
      { tag: 'rect', props: { x: 0, y: 4, width: 56, height: 36, rx: 6, fill: bolts[i % bolts.length] } },
      { tag: 'rect', props: { x: 0, y: 4, width: 56, height: 8, rx: 4, fill: '#FFFFFF', opacity: 0.18 } },
      { tag: 'polyline', props: { points: '0,44 56,44', stroke: L.thread, strokeWidth: 1, opacity: 0.6 } },
    ] });
  }
  // dress form on a stand
  const fa = easeOut(seg(lt, 0.15, 0.5));
  const form: El[] = [
    { tag: 'polyline', props: { points: '180,340 180,452', stroke: L.thread, strokeWidth: 3 } },
    { tag: 'polyline', props: { points: '150,456 210,456', stroke: L.thread, strokeWidth: 3, strokeLinecap: 'round' } },
    { tag: 'path', props: { d: 'M150 196 Q180 184 210 196 Q222 230 212 268 Q206 300 222 340 L138 340 Q154 300 148 268 Q138 230 150 196 Z', fill: z ? '#3A1C5E' : '#3A1A17' } },
  ];
  out.push({ tag: 'g', props: { opacity: r2(fa) }, children: form });
  // the bodice being stitched along its outline
  const outline: [number, number][] = [[152, 200], [180, 192], [208, 200], [216, 236], [208, 268], [214, 300], [222, 338], [138, 338], [146, 300], [152, 268], [144, 236], [152, 200]];
  const sk = ease(seg(lt, 0.45, 1.6));
  out.push({ tag: 'polygon', props: { points: pts(outline), fill: OUTFITS[theme][0][0], opacity: r2(0.85 * ease(seg(lt, 1.2, 1.7))) } });
  const pr = partial(outline, sk);
  out.push({ tag: 'polyline', props: { points: pts(pr.pts), stroke: L.sub, strokeWidth: z ? 2 : 1.4, strokeDasharray: '4 3', fill: 'none' } });
  if (sk > 0 && sk < 1) {
    const [nx, ny] = pr.end;
    out.push({ tag: 'polyline', props: { points: `${r1(nx - 4)},${r1(ny + 10)} ${r1(nx + 6)},${r1(ny - 14)}`, stroke: '#FFFFFF', strokeWidth: 1.8, strokeLinecap: 'round' } });
    out.push({ tag: 'polyline', props: { points: `${r1(nx + 6)},${r1(ny - 14)} ${r1(nx + 30)},${r1(ny - 40)}`, stroke: L.thread, strokeWidth: 0.8, fill: 'none' } }); // thread
    out.push(star(nx + 6, ny - 14, 4, L.glow, 1));
  }
  // measuring tape unrolls across the bust
  const tape = ease(seg(lt, 0.35, 1.1));
  if (tape > 0) {
    const x0 = 96, len = 168 * tape, y = 226;
    const kids: El[] = [{ tag: 'rect', props: { x: x0, y, width: r1(len), height: 12, fill: z ? '#FFE27A' : '#E9C77B' } }];
    for (let c = 0; c * 6 < len; c++) {
      kids.push({ tag: 'polyline', props: { points: `${x0 + c * 6},${y} ${x0 + c * 6},${y + (c % 5 ? 3 : 6)}`, stroke: '#3A1A10', strokeWidth: 0.7 } });
      if (c % 5 === 0 && c) kids.push({ tag: 'text', props: { x: x0 + c * 6, y: y + 11, fill: '#3A1A10', fontSize: 5.5, textAnchor: 'middle', fontFamily: 'DMSans_600SemiBold' }, children: [String(c * 2)] });
    }
    out.push({ tag: 'g', props: { transform: `rotate(-6 180 232)` }, children: kids });
  }
  // measurement tags pop
  const tags: [number, number, string, number][] = [[64, 300, z ? 'bust 34' : 'BUST 34"', 0.9], [296, 280, z ? 'waist 28' : 'WAIST 28"', 1.1], [64, 360, z ? 'length 42' : 'LENGTH 42"', 1.3]];
  for (const [x, y, text, t0] of tags) {
    const k = Math.max(0, easeBack(seg(lt, t0, t0 + 0.3)));
    if (k <= 0.01) continue;
    out.push({ tag: 'g', props: { transform: `translate(${x} ${y}) scale(${r2(k)})` }, children: [
      { tag: 'rect', props: { x: -34, y: -11, width: 68, height: 22, rx: 11, fill: z ? '#FFFFFF' : '#1E0A0E', stroke: L.thread, strokeWidth: 0.8 } },
      { tag: 'text', props: { x: 0, y: 4, fill: z ? '#12072A' : L.sub, fontSize: 8.5, letterSpacing: z ? 0.2 : 1.2, textAnchor: 'middle', fontFamily: 'DMSans_600SemiBold' }, children: [text] },
    ] });
  }
  return [{ tag: 'g', props: { opacity: r2(al) }, children: out }];
}

/** 04 — fabric & colour: silk ribbons flow across and twist into one golden thread */
function sceneFabric(t: number, L: Look, z: boolean, theme: IntroTheme, v: View): El[] {
  const { lt, al } = act(t, 3);
  if (al <= 0) return [];
  const out: El[] = [];
  const cols = [...OUTFITS[theme].map((c) => c[0]), L.thread];
  const gather = ease(seg(lt, 1.1, 1.9)); // ribbons converge into a thread
  cols.forEach((c, i) => {
    const front = lerp(v.x - 60, v.x + v.w + 60, easeOut(seg(lt, 0.05 + i * 0.08, 0.9 + i * 0.08)));
    const y0 = lerp(170 + i * 58, CY + 18, gather);
    const amp = lerp(26 + i * 4, 0, gather), th = lerp(26 - i * 2, 1.5, gather);
    const top: string[] = [], bot: string[] = [];
    const step = Math.max(10, v.w / 60);
    for (let x = v.x - 40; x <= Math.min(front, v.x + v.w + 40); x += step) {
      const y = y0 + Math.sin(x * 0.022 + lt * 2.4 + i * 1.3) * amp;
      const w = th * (0.6 + 0.4 * Math.cos(x * 0.03 + lt * 3 + i));
      top.push(`${x},${r1(y - w / 2)}`);
      bot.unshift(`${x},${r1(y + w / 2)}`);
    }
    if (top.length < 2) return;
    out.push({ tag: 'polygon', props: { points: [...top, ...bot].join(' '), fill: c, opacity: r2(0.88) } });
    // silk sheen along the ribbon
    out.push({ tag: 'polyline', props: { points: top.join(' '), stroke: '#FFFFFF', strokeWidth: 0.8, strokeOpacity: 0.35, fill: 'none' } });
  });
  // fabric names float in
  const names = z ? ['silk', 'zari', 'velvet', 'organza', 'georgette'] : ['SILK', 'ZARI', 'VELVET', 'ORGANZA', 'GEORGETTE'];
  names.forEach((n, i) => {
    const k = easeOut(seg(lt, 0.3 + i * 0.12, 0.6 + i * 0.12)) * (1 - seg(lt, 1.1, 1.4));
    if (k <= 0) return;
    out.push({ tag: 'text', props: { x: [70, 290, 90, 270, 180][i], y: r1([150, 210, 430, 470, 120][i] + lerp(8, 0, k)), fill: '#FFFFFF', fontSize: z ? 13 : 10, letterSpacing: z ? 0.4 : 3, textAnchor: 'middle', fontFamily: z ? 'PlusJakartaSans_800ExtraBold' : 'DMSans_600SemiBold', opacity: r2(k * 0.85) }, children: [n] });
  });
  // zari sparkles
  for (let i = 0; i < 14; i++) {
    const a = Math.abs(Math.sin(lt * 4 + i * 2.1)) * seg(lt, 0.2, 0.6) * (1 - gather * 0.7);
    out.push(star(30 + rnd(i, 31) * 300, 140 + rnd(i, 32) * 340, 3 + rnd(i, 33) * 4, L.glow, a));
  }
  return [{ tag: 'g', props: { opacity: r2(al) }, children: out }];
}

/** the four scenes with their captions and progress dots */
function story(t: number, theme: IntroTheme, v: View): El[] {
  const L = LOOKS[theme];
  const z = theme === 'genz';
  const out: El[] = [...sceneWedding(t, L, z, theme, v), ...sceneRunway(t, L, z, theme), ...sceneAtelier(t, L, z, theme), ...sceneFabric(t, L, z, theme, v)];
  ACTS.forEach(([a, b], i) => out.push(...caption(L, z, theme, i, seg(t, a + 0.15, a + 0.5) * (1 - seg(t, b - 0.35, b - 0.1)))));
  const dotsA = seg(t, 0.2, 0.6) * (1 - seg(t, 7.2, 7.6));
  if (dotsA > 0) {
    const cur = t < 1.95 ? 0 : t < 3.85 ? 1 : t < 5.75 ? 2 : 3;
    for (let i = 0; i < 4; i++) out.push({ tag: 'circle', props: { cx: 162 + i * 12, cy: 604, r: i === cur ? 3 : 2, fill: i === cur ? L.thread : '#FFFFFF', opacity: r2(dotsA * (i === cur ? 1 : 0.35)) } });
  }
  return out;
}

export function scene(t: number, theme: IntroTheme = 'classic', photos: PhotoSrc[] = [], v: View = { x: 0, y: 0, w: W, h: H }): El[] {
  const L = LOOKS[theme];
  const z = theme === 'genz';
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
    ...OUTFITS[theme].map(([a, b], i): El => ({ tag: 'linearGradient', props: { id: `out${i}`, x1: 0, y1: -150, x2: 0, y2: 0, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: a } }, { tag: 'stop', props: { offset: 1, stopColor: b } },
    ] })),
    { tag: 'linearGradient', props: { id: 'ramp', x1: 0, y1: 250, x2: 0, y2: 640, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.bg2, stopOpacity: 0.4 } }, { tag: 'stop', props: { offset: 1, stopColor: z ? '#3B1670' : '#4A1420', stopOpacity: 0.95 } },
    ] },
    { tag: 'linearGradient', props: { id: 'spot', x1: 0, y1: 40, x2: 0, y2: 470, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#FFFFFF', stopOpacity: 0.32 } }, { tag: 'stop', props: { offset: 1, stopColor: L.glow, stopOpacity: 0.04 } },
    ] },
    ...(lg ? lg.defs : []),
  ];
  const out: El[] = [
    { tag: 'defs', children: defs },
    { tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: 'url(#bg)' } },
    ...dust(t, L, z, fadeOut, v),
    ...frame(t, L, z, v, fadeOut),
  ];
  void photos;
  if (t < LOGO_AT + 0.3) out.push(...story(t, theme, v));
  if (lg) {
    out.push({ tag: 'g', props: { transform: `translate(${CX} ${CY}) scale(${r2(lg.zoom * 1000) / 1000}) translate(${-CX} ${-CY})` }, children: lg.stage });
    out.push(...lg.over);
  }
  const exit = seg(t, DURATION - 0.45, DURATION);
  if (exit > 0) out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg, opacity: r2(exit) } });
  return out;
}
