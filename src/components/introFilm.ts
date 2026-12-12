/**
 * Dressmate intro — a cinematic brand film made from real photographs (≈13 s, tap skips).
 * Opens on black: a gold thread is drawn across the frame like a needle line, then the frame opens from that
 * seam onto the first shot. Four shots — the fabric, the atelier, a three-panel try-on collage and the
 * occasion — with slow camera moves, diagonal wipes edged in gold, a soft light sweep over each photo,
 * letterbox bars, and text that rises from behind a gold rule. The frame closes back to the gold seam, which
 * draws a monogram ring, then DRESSMATE builds letter by letter like a movie title (each letter
 * rushes in, lands with a gold flash), then one metallic shine and the tagline.
 * No cartoons or particles. Pure scene description: scene(t, theme, photos, view) returns the SVG
 * element tree for time t on a 360 x 640 stage that fitView grows to fill any screen. On wide screens the
 * frame is split into side-by-side panels so portrait photos are never cropped badly.
 */
export const DURATION = 13.4;
export const W = 360;
export const H = 640;
export type IntroTheme = 'classic' | 'genz';
export type PhotoSrc = string | number;
/** one list of photographs per shot */
export type ShotPhotos = PhotoSrc[][];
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

interface Look { bg: string; gold: string; light: string; text: string; serif: string; sans: string; grade: string; upper: boolean }
const LOOKS: Record<IntroTheme, Look> = {
  classic: { bg: '#0A0A0A', gold: '#CDB27A', light: '#F1E4C4', text: '#FFFFFF', serif: 'CormorantGaramond_600SemiBold', sans: 'DMSans_500Medium', grade: '#3A1A08', upper: true },
  genz: { bg: '#0D0716', gold: '#FFB8DA', light: '#FFE6F2', text: '#FFFFFF', serif: 'PlusJakartaSans_700Bold', sans: 'DMSans_500Medium', grade: '#2A0F3A', upper: false },
};

/** one line per shot — quiet, like a brand film */
const LINES: Record<IntroTheme, { eyebrow: string; line: string }[]> = {
  classic: [
    { eyebrow: 'Silk · Zari · Hand embroidery', line: 'Every thread, your choice' },
    { eyebrow: 'Verified ateliers', line: 'Crafted to your measure' },
    { eyebrow: 'Virtual try-on', line: 'See it on you first' },
    { eyebrow: 'Bridal · Festive · Everyday', line: 'Made for your day' },
  ],
  genz: [
    { eyebrow: 'fabric · colour · detail', line: 'every thread, your call' },
    { eyebrow: 'real boutiques', line: 'made to your measure' },
    { eyebrow: 'virtual try-on', line: 'see it on you first' },
    { eyebrow: 'party · festive · everyday', line: 'ready for your day' },
  ],
};

/** when each shot starts; a shot stays until the next one has wiped over it */
const S = [1.05, 3.35, 5.65, 7.85];
const WIPE = 0.8;
const CLOSE = [9.5, 10.15]; // the frame closes back to the gold seam
const LOGO_AT = 10.0;
const shotEnd = (i: number) => (i < S.length - 1 ? S[i + 1] + WIPE : CLOSE[1]);
/** camera move per shot: zoom from → to, vertical drift (fraction of the frame), focus height (0 top … 1 bottom) */
const MOVES = [
  { z0: 1.18, z1: 1.03, dy0: 0.03, dy1: -0.01, fy: 0.3 },
  { z0: 1.0, z1: 1.12, dy0: -0.02, dy1: 0.02, fy: 0.45 },
  { z0: 1.1, z1: 1.02, dy0: 0.03, dy1: 0.0, fy: 0.3 },
  { z0: 1.02, z1: 1.14, dy0: 0.02, dy1: -0.02, fy: 0.35 },
];

const panelsFor = (v: View) => Math.max(1, Math.min(4, Math.round(v.w / v.h / 0.62)));

/** the opening of the frame from the gold seam (0 closed … 1 full height) */
function aperture(t: number) {
  return ease(seg(t, 1.0, 1.95)) * (1 - ease(seg(t, CLOSE[0], CLOSE[1])));
}

function photoLayer(i: number, lt: number, len: number, photos: ShotPhotos, v: View, L: Look): El[] {
  const m = MOVES[i];
  const k = clamp(lt / len);
  const collage = i === 2;
  const panels = collage ? Math.max(3, panelsFor(v)) : panelsFor(v);
  const pw = v.w / panels;
  const out: El[] = [];
  const set = photos[i] ?? [];
  for (let p = 0; p < panels; p++) {
    const src = set.length ? set[p % set.length] : undefined;
    if (src === undefined) continue;
    const x = v.x + p * pw;
    const dir = p % 2 ? -1 : 1;
    // the collage panels slide up into place one after another
    const enter = collage ? easeOut(seg(lt, 0.1 + p * 0.16, 0.85 + p * 0.16)) : 1;
    const z = lerp(m.z0, m.z1, ease(k)) + 0.06 + (collage ? (1 - enter) * 0.08 : 0);
    const dy = lerp(m.dy0, m.dy1, ease(k)) * v.h * dir + (1 - enter) * v.h * 0.12 * dir;
    const cx = x + pw / 2, cy = v.y + v.h * m.fy;
    out.push({ tag: 'g', props: { clipPath: `url(#p${i}_${p})`, opacity: r2(collage ? enter : 1) }, children: [
      { tag: 'g', props: { transform: `translate(${r1(cx)} ${r1(cy + dy)}) scale(${r3(z)}) translate(${r1(-cx)} ${r1(-cy)})` }, children: [
        { tag: 'image', props: { href: src as string, x: r1(x), y: r1(v.y), width: r1(pw), height: r1(v.h), preserveAspectRatio: i < 2 ? 'xMidYMid slice' : 'xMidYMin slice' } },
      ] },
    ] });
    if (p > 0) out.push({ tag: 'rect', props: { x: r1(x - (collage ? 1 : 0.5)), y: r1(v.y), width: collage ? 2 : 1, height: r1(v.h), fill: collage ? L.gold : L.bg, opacity: collage ? r2(0.75 * enter) : 0.8 } });
  }
  // a soft light sweep travelling across the photo, like light moving over silk
  out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: `url(#sweep${i})` } });
  return out;
}

function shotDefs(t: number, v: View): El[] {
  const defs: El[] = [];
  for (let i = 0; i < S.length; i++) {
    const lt = t - S[i], len = shotEnd(i) - S[i];
    if (lt < 0 || lt > len) continue;
    const collage = i === 2;
    const panels = collage ? Math.max(3, panelsFor(v)) : panelsFor(v);
    const pw = v.w / panels;
    for (let p = 0; p < panels; p++) defs.push({ tag: 'clipPath', props: { id: `p${i}_${p}` }, children: [{ tag: 'rect', props: { x: r1(v.x + p * pw), y: r1(v.y), width: r1(pw), height: r1(v.h) } }] });
    // diagonal wipe that brings this shot in over the last one
    const w = i === 0 ? 1 : ease(seg(lt, 0, WIPE));
    const skew = v.h * 0.2;
    const ex = lerp(v.x - skew, v.x + v.w + skew, w);
    defs.push({ tag: 'clipPath', props: { id: `wipe${i}` }, children: [{ tag: 'polygon', props: { points: `${r1(v.x - v.w)},${r1(v.y)} ${r1(ex + skew)},${r1(v.y)} ${r1(ex - skew)},${r1(v.y + v.h)} ${r1(v.x - v.w)},${r1(v.y + v.h)}` } }] });
    const sx = lerp(v.x - v.w * 0.6, v.x + v.w * 1.1, clamp(lt / len));
    defs.push({ tag: 'linearGradient', props: { id: `sweep${i}`, x1: r1(sx), y1: r1(v.y), x2: r1(sx + v.w * 0.5), y2: r1(v.y + v.h * 0.35), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#FFF3D6', stopOpacity: 0 } },
      { tag: 'stop', props: { offset: 0.5, stopColor: '#FFF3D6', stopOpacity: 0.16 } },
      { tag: 'stop', props: { offset: 1, stopColor: '#FFF3D6', stopOpacity: 0 } },
    ] });
  }
  return defs;
}

/** the gold edge that runs along a wipe while it moves */
function wipeEdge(t: number, v: View, L: Look): El[] {
  const out: El[] = [];
  for (let i = 1; i < S.length; i++) {
    const w = seg(t - S[i], 0, WIPE);
    if (w <= 0 || w >= 1) continue;
    const skew = v.h * 0.2;
    const ex = lerp(v.x - skew, v.x + v.w + skew, ease(w));
    const a = Math.sin(Math.PI * w);
    out.push({ tag: 'polygon', props: { points: `${r1(ex + skew - 10)},${r1(v.y)} ${r1(ex + skew)},${r1(v.y)} ${r1(ex - skew)},${r1(v.y + v.h)} ${r1(ex - skew - 10)},${r1(v.y + v.h)}`, fill: L.light, opacity: r2(a * 0.12) } });
    out.push({ tag: 'polyline', props: { points: `${r1(ex + skew)},${r1(v.y)} ${r1(ex - skew)},${r1(v.y + v.h)}`, stroke: L.gold, strokeWidth: 1.4, fill: 'none', opacity: r2(a) } });
  }
  return out;
}

/** one line per shot: a gold rule draws, the eyebrow fades in, the line rises from behind the rule */
function shotText(t: number, i: number, L: Look, theme: IntroTheme, v: View, lb: number): El[] {
  const lt = t - S[i];
  const len = shotEnd(i) - S[i];
  if (lt < 0 || lt > len) return [];
  const out = 1 - seg(lt, len - WIPE - 0.5, len - WIPE);
  if (out <= 0) return [];
  const ln = LINES[theme][i];
  const by = v.y + v.h - lb - Math.max(46, v.h * 0.07);
  const tx = v.x + Math.max(26, v.w * 0.07);
  const rule = ease(seg(lt, 0.35, 0.95));
  const eb = easeOut(seg(lt, 0.55, 1.1));
  const rise = easeOut(seg(lt, 0.7, 1.35));
  const size = L.upper ? 30 : 26;
  const els: El[] = [];
  els.push({ tag: 'rect', props: { x: r1(tx), y: r1(by - 44), width: r1(36 * rule), height: 1, fill: L.gold, opacity: r2(out) } });
  els.push({ tag: 'text', props: { x: r1(tx + 44 * rule), y: r1(by - 40), fill: L.gold, fontSize: 9.5, letterSpacing: L.upper ? 2.8 : 0.6, fontFamily: L.sans, opacity: r2(eb * out) }, children: [L.upper ? ln.eyebrow.toUpperCase() : ln.eyebrow] });
  els.push({ tag: 'g', props: { clipPath: `url(#txt${i})` }, children: [
    { tag: 'text', props: { x: r1(tx), y: r1(by + lerp(size + 6, 0, rise)), fill: L.text, fontSize: size, letterSpacing: L.upper ? 0.3 : -0.4, fontFamily: L.serif, opacity: r2(out) }, children: [ln.line] },
  ] });
  return els;
}

function textDefs(v: View, lb: number): El[] {
  const by = v.y + v.h - lb - Math.max(46, v.h * 0.07);
  return S.map((_, i): El => ({ tag: 'clipPath', props: { id: `txt${i}` }, children: [{ tag: 'rect', props: { x: r1(v.x), y: r1(by - 34), width: r1(v.w), height: 44 } }] }));
}

/** the opening: a gold thread drawn across the dark frame, with a bright needle point at its head */
function thread(t: number, v: View, L: Look, theme: IntroTheme): El[] {
  const out: El[] = [];
  const cy = v.y + v.h * 0.5;
  const draw = ease(seg(t, 0.15, 1.0));
  const ap = aperture(t);
  if (draw > 0 && t < CLOSE[1] + 0.2) {
    const x0 = v.x, x1 = v.x + v.w * draw;
    // the seam line itself; it splits into the aperture's top and bottom edges as the frame opens
    const half = (v.h * ap) / 2;
    const edgeA = t < 2.4 ? 1 - seg(t, 1.9, 2.4) : seg(t, CLOSE[0], CLOSE[0] + 0.2);
    if (edgeA > 0) {
      out.push({ tag: 'rect', props: { x: r1(x0), y: r1(cy - half - 0.6), width: r1(x1 - x0), height: 1.2, fill: L.gold, opacity: r2(edgeA) } });
      if (half > 1) out.push({ tag: 'rect', props: { x: r1(x0), y: r1(cy + half - 0.6), width: r1(x1 - x0), height: 1.2, fill: L.gold, opacity: r2(edgeA) } });
    }
    if (draw < 1) {
      out.push({ tag: 'circle', props: { cx: r1(x1), cy: r1(cy), r: 9, fill: 'url(#glow)' } });
      out.push({ tag: 'circle', props: { cx: r1(x1), cy: r1(cy), r: 1.6, fill: L.light } });
    }
  }
  // a quiet line over the black before the frame opens
  const pa = easeOut(seg(t, 0.25, 0.7)) * (1 - seg(t, 0.95, 1.3));
  if (pa > 0) out.push({ tag: 'text', props: { x: r1(v.x + v.w / 2), y: r1(cy - 22), fill: L.gold, fontSize: 9, letterSpacing: theme === 'genz' ? 1 : 3.4, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(pa) }, children: [theme === 'genz' ? 'a dressmate film' : 'A DRESSMATE FILM'] });
  return out;
}

/** rough glyph advances (em) so each flying letter lands in its own slot */
const ADV: Record<IntroTheme, Record<string, number>> = {
  classic: { D: 0.72, R: 0.64, E: 0.6, S: 0.5, M: 0.88, A: 0.68, T: 0.62 },
  genz: { d: 0.62, r: 0.42, e: 0.56, s: 0.46, m: 0.9, a: 0.56, t: 0.4 },
};
const LETTER_AT = 0.5; // first letter leaves after the ring has drawn
const LETTER_GAP = 0.13; // next letter launches this long after the one before
const FLIGHT = 0.3; // each letter's flight time
const backOut = (x: number) => { const c = 0.8; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

/** the name: a monogram ring draws, then DRESSMATE builds letter by letter like a movie title:
 * each letter rushes in from the front, slams into its slot with a gold flash, and the next one follows */
function title(t: number, L: Look, theme: IntroTheme, v: View): El[] {
  const lt = t - LOGO_AT;
  if (lt < 0) return [];
  const out: El[] = [];
  const cx = 180, ry = 258, cy = 350;
  const word = theme === 'genz' ? 'dressmate' : 'DRESSMATE';
  const font = theme === 'genz' ? 'PlusJakartaSans_800ExtraBold' : 'CormorantGaramond_600SemiBold';
  const size = theme === 'genz' ? 42 : 40;
  const track = theme === 'genz' ? 1 : 5;
  const n = word.length;
  const landed = LETTER_AT + (n - 1) * LETTER_GAP + FLIGHT; // whole name in place
  const ring = ease(seg(lt, 0.0, 0.6));
  const R = 28, C = 2 * Math.PI * R;
  const sweep = ease(seg(lt, landed + 0.05, landed + 0.75));
  out.push({ tag: 'defs', children: [
    { tag: 'linearGradient', props: { id: 'metal', x1: r1(lerp(20, 340, sweep) - 60), y1: cy - 30, x2: r1(lerp(20, 340, sweep) + 60), y2: cy + 6, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold } },
    ] },
  ] });
  if (ring > 0) {
    out.push({ tag: 'circle', props: { cx, cy: ry, r: R, fill: 'none', stroke: L.gold, strokeWidth: 1, strokeDasharray: `${r2(C)} ${r2(C)}`, strokeDashoffset: r2(C * (1 - ring)), transform: `rotate(-90 ${cx} ${ry})` } });
    const ma = easeOut(seg(lt, 0.3, 0.7));
    if (ma > 0) out.push({ tag: 'text', props: { x: cx, y: ry + 10, fill: 'url(#metal)', fontSize: 30, textAnchor: 'middle', fontFamily: font, opacity: r2(ma) }, children: [theme === 'genz' ? 'd' : 'D'] });
  }
  // slot centres, laid out from the glyph advances and centred on the screen
  const adv = ADV[theme];
  const widths = [...word].map((ch) => (adv[ch] ?? 0.6) * size);
  const total = widths.reduce((a, b) => a + b, 0) + track * (n - 1);
  let x = cx - total / 2;
  const centres = widths.map((w) => { const c = x + w / 2; x += w + track; return c; });
  for (let i = 0; i < n; i++) {
    const t0 = LETTER_AT + i * LETTER_GAP;
    const k = seg(lt, t0, t0 + FLIGHT);
    if (k <= 0) continue;
    const ch = word[i];
    const fx = centres[i];
    const side = i % 2 === 0 ? -1 : 1; // letters come from alternating sides of the camera
    const letter = (q: number, op: number): El => {
      const m = backOut(q); // overshoots a touch, then settles
      const sc = lerp(3.4, 1, m); // starts close to the viewer, rushes back into the line
      const px = fx + side * lerp(70, 0, easeOut(q));
      const py = cy + lerp(-40, 0, easeOut(q));
      return { tag: 'text', props: { x: 0, y: 0, fill: 'url(#metal)', fontSize: size, textAnchor: 'middle', fontFamily: font, opacity: r2(op), transform: `translate(${r1(px)} ${r1(py)}) scale(${r3(Math.max(0.2, sc))})` }, children: [ch] };
    };
    if (k < 1) {
      // speed trail: two fading ghosts a moment behind the letter
      const g1 = Math.max(0, k - 0.18), g2 = Math.max(0, k - 0.34);
      if (g2 > 0) out.push(letter(g2, 0.12 * (1 - k)));
      if (g1 > 0) out.push(letter(g1, 0.25 * (1 - k)));
    }
    out.push(letter(k, easeOut(seg(lt, t0, t0 + FLIGHT * 0.45))));
    // the landing: a short gold flash and a spark line under the slot
    const hit = seg(lt, t0 + FLIGHT * 0.8, t0 + FLIGHT * 0.8 + 0.28);
    if (hit > 0 && hit < 1) {
      out.push({ tag: 'circle', props: { cx: r1(fx), cy: r1(cy - size * 0.32), r: r1(lerp(4, size * 0.75, easeOut(hit))), fill: 'url(#glow)', opacity: r2(0.55 * (1 - hit)) } });
      out.push({ tag: 'rect', props: { x: r1(fx - widths[i] * 0.5 * easeOut(hit)), y: cy + 8, width: r1(widths[i] * easeOut(hit)), height: 0.8, fill: L.gold, opacity: r2(0.9 * (1 - hit)) } });
    }
  }
  const ul = ease(seg(lt, landed + 0.1, landed + 0.6));
  if (ul > 0) out.push({ tag: 'rect', props: { x: r1(cx - 52 * ul), y: cy + 16, width: r1(104 * ul), height: 0.8, fill: L.gold, opacity: 0.9 } });
  const tg = easeOut(seg(lt, landed + 0.35, landed + 0.85));
  if (tg > 0) out.push({ tag: 'text', props: { x: cx, y: r1(cy + 42 + lerp(6, 0, tg)), fill: L.light, fontSize: 10, letterSpacing: theme === 'genz' ? 0.4 : 2.4, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(tg * 0.85) }, children: [theme === 'genz' ? 'Imagine it. Sketch it. Wear it.' : 'IMAGINE IT. SKETCH IT. WEAR IT.'] });
  return out;
}

export function scene(t: number, theme: IntroTheme = 'classic', photos: ShotPhotos = [], v: View = { x: 0, y: 0, w: W, h: H }): El[] {
  const L = LOOKS[theme];
  const ap = aperture(t);
  const lb = v.h * 0.065 * ap; // letterbox bars come in with the frame
  const cy = v.y + v.h * 0.5;
  const defs: El[] = [
    ...shotDefs(t, v),
    ...textDefs(v, lb),
    { tag: 'clipPath', props: { id: 'aperture' }, children: [{ tag: 'rect', props: { x: r1(v.x), y: r1(cy - (v.h * ap) / 2), width: r1(v.w), height: r1(v.h * ap) } }] },
    { tag: 'radialGradient', props: { id: 'glow' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.light, stopOpacity: 0.9 } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold, stopOpacity: 0 } },
    ] },
    { tag: 'radialGradient', props: { id: 'vig', cx: r1(v.x + v.w / 2), cy: r1(v.y + v.h * 0.42), r: r1(Math.hypot(v.w, v.h) * 0.62), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0.5, stopColor: '#000000', stopOpacity: 0 } }, { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.6 } },
    ] },
    { tag: 'linearGradient', props: { id: 'shade', x1: 0, y1: r1(v.y + v.h * 0.5), x2: 0, y2: r1(v.y + v.h), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#000000', stopOpacity: 0 } }, { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.75 } },
    ] },
  ];
  const out: El[] = [
    { tag: 'defs', children: defs },
    { tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg } },
  ];
  if (ap > 0) {
    const layers: El[] = [];
    for (let i = 0; i < S.length; i++) {
      const lt = t - S[i], len = shotEnd(i) - S[i];
      if (lt < 0 || lt > len) continue;
      layers.push({ tag: 'g', props: { clipPath: `url(#wipe${i})` }, children: photoLayer(i, lt, len, photos, v, L) });
    }
    const full = (fill: string, opacity?: number): El => ({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill, opacity } });
    out.push({ tag: 'g', props: { clipPath: 'url(#aperture)' }, children: [
      ...layers,
      full(L.grade, 0.14),
      full('url(#shade)'),
      full('url(#vig)'),
      ...wipeEdge(t, v, L),
      ...S.flatMap((_, i) => shotText(t, i, L, theme, v, lb)),
    ] });
    // letterbox bars with a hairline of gold
    if (lb > 0.5) {
      out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(lb), fill: L.bg } });
      out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y + v.h - lb), width: r1(v.w), height: r1(lb), fill: L.bg } });
      out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y + lb), width: r1(v.w), height: 0.6, fill: L.gold, opacity: 0.35 } });
      out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y + v.h - lb - 0.6), width: r1(v.w), height: 0.6, fill: L.gold, opacity: 0.35 } });
    }
  }
  out.push(...thread(t, v, L, theme));
  out.push(...title(t, L, theme, v));
  const fadeOut = seg(t, DURATION - 0.5, DURATION);
  if (fadeOut > 0) out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg, opacity: r2(fadeOut) } });
  return out;
}
