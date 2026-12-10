/**
 * Dressmate intro — a short, film-like brand video made from real photographs (≈9 s, tap skips).
 * Four themed shots — the fabric (embroidery close-ups), the atelier (outfits on dress forms), the try-on (on a
 * model) and the occasion — with slow camera moves (push-in / pull-out, gentle drift), soft cross-dissolves, a
 * warm grade and vignette, one quiet line of text per shot, then the name on black.
 * No cartoons, particles or flashes. Pure scene description: scene(t, theme, photos, view) returns the SVG
 * element tree for time t on a 360 x 640 stage that fitView grows to fill any screen. On wide screens the
 * frame is split into side-by-side panels so portrait photos are never cropped badly.
 */
export const DURATION = 9;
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

/** shot timing: each shot holds ~2 s and dissolves into the next over 0.5 s */
const SHOTS = [0, 1.9, 3.8, 5.7];
const SHOT_LEN = 2.4;
const LOGO_AT = 7.0;
/** camera move per shot: zoom from → to, vertical drift (fraction of the frame), focus height (0 top … 1 bottom) */
const MOVES = [
  { z0: 1.14, z1: 1.02, dy0: 0.03, dy1: -0.01, fy: 0.28 },
  { z0: 1.0, z1: 1.1, dy0: -0.02, dy1: 0.02, fy: 0.45 },
  { z0: 1.12, z1: 1.03, dy0: 0.0, dy1: 0.03, fy: 0.3 },
  { z0: 1.02, z1: 1.12, dy0: 0.02, dy1: -0.02, fy: 0.35 },
];

function shot(t: number, i: number, L: Look, theme: IntroTheme, photos: ShotPhotos, v: View): El[] {
  const t0 = SHOTS[i];
  const lt = t - t0;
  if (lt < 0 || lt > SHOT_LEN) return [];
  const a = seg(lt, 0, i === 0 ? 0.6 : 0.5) * (i === SHOTS.length - 1 ? 1 - seg(t, LOGO_AT - 0.2, LOGO_AT + 0.4) : 1);
  const k = lt / SHOT_LEN;
  const m = MOVES[i];
  // a little extra zoom so the drift never shows the frame's edge
  const z = lerp(m.z0, m.z1, ease(k)) + 0.06;
  // portrait photos: one panel on a phone, more side by side on wide screens
  const panels = Math.max(1, Math.min(4, Math.round(v.w / v.h / 0.62)));
  const pw = v.w / panels;
  const out: El[] = [];
  for (let p = 0; p < panels; p++) {
    const set = photos[i] ?? [];
    const src = set.length ? set[p % set.length] : undefined;
    if (src === undefined) continue;
    const x = v.x + p * pw;
    // neighbouring panels drift the other way, like separate cameras
    const dir = p % 2 ? -1 : 1;
    const dy = lerp(m.dy0, m.dy1, ease(k)) * v.h * dir;
    const cx = x + pw / 2, cy = v.y + v.h * m.fy;
    out.push({ tag: 'g', props: { clipPath: `url(#panel${p})` }, children: [
      { tag: 'g', props: { transform: `translate(${r1(cx)} ${r1(cy + dy)}) scale(${r3(z)}) translate(${r1(-cx)} ${r1(-cy)})` }, children: [
        { tag: 'image', props: { href: src as string, x: r1(x), y: r1(v.y), width: r1(pw), height: r1(v.h), preserveAspectRatio: i < 2 ? 'xMidYMid slice' : 'xMidYMin slice' } },
      ] },
    ] });
    if (p > 0) out.push({ tag: 'rect', props: { x: r1(x - 0.5), y: r1(v.y), width: 1, height: r1(v.h), fill: L.bg, opacity: 0.8 } });
  }
  // the line of text for this shot, low on the frame
  const ta = easeOut(seg(lt, 0.35, 0.9)) * (1 - seg(lt, SHOT_LEN - 0.75, SHOT_LEN - 0.35));
  const txt: El[] = [];
  if (ta > 0) {
    const ln = LINES[theme][i];
    const by = v.y + v.h - Math.max(70, v.h * 0.11);
    const tx = v.x + Math.max(26, v.w * 0.07);
    txt.push({ tag: 'text', props: { x: r1(tx), y: r1(by - 30 + lerp(6, 0, ta)), fill: L.gold, fontSize: 10, letterSpacing: L.upper ? 2.6 : 0.6, fontFamily: L.sans, opacity: r2(ta) }, children: [L.upper ? ln.eyebrow.toUpperCase() : ln.eyebrow] });
    txt.push({ tag: 'text', props: { x: r1(tx), y: r1(by + lerp(8, 0, ta)), fill: L.text, fontSize: L.upper ? 30 : 26, letterSpacing: L.upper ? 0.3 : -0.4, fontFamily: L.serif, opacity: r2(ta) }, children: [ln.line] });
  }
  return [{ tag: 'g', props: { opacity: r2(a) }, children: [...out, ...txt] }];
}

/** the name on black: letters fade up softly, a gold line draws under them, one slow shine, the tagline */
function title(t: number, L: Look, theme: IntroTheme, v: View): El[] {
  const lt = t - LOGO_AT;
  if (lt < 0) return [];
  const out: El[] = [];
  const cx = 180, cy = 322;
  const word = theme === 'genz' ? 'dressmate' : 'DRESSMATE';
  const size = theme === 'genz' ? 44 : 38;
  const bgA = seg(lt, -0.2, 0.5);
  out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg, opacity: r2(bgA) } });
  const na = easeOut(seg(lt, 0.25, 1.1));
  const spacing = lerp(theme === 'genz' ? 3 : 12, theme === 'genz' ? -1 : 7, easeOut(seg(lt, 0.25, 1.6)));
  const sweep = ease(seg(lt, 0.9, 1.7));
  out.push({ tag: 'defs', children: [
    { tag: 'linearGradient', props: { id: 'metal', x1: r1(lerp(40, 320, sweep) - 60), y1: cy - 30, x2: r1(lerp(40, 320, sweep) + 60), y2: cy + 6, gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: L.gold } }, { tag: 'stop', props: { offset: 0.5, stopColor: L.light } }, { tag: 'stop', props: { offset: 1, stopColor: L.gold } },
    ] },
  ] });
  if (na > 0) {
    out.push({ tag: 'text', props: { x: cx, y: r1(cy + lerp(8, 0, na)), fill: 'url(#metal)', fontSize: size, letterSpacing: r2(spacing), textAnchor: 'middle', fontFamily: theme === 'genz' ? 'PlusJakartaSans_800ExtraBold' : 'CormorantGaramond_600SemiBold', opacity: r2(na) }, children: [word] });
  }
  const ul = ease(seg(lt, 0.7, 1.4));
  if (ul > 0) out.push({ tag: 'rect', props: { x: r1(cx - 46 * ul), y: cy + 16, width: r1(92 * ul), height: 0.8, fill: L.gold, opacity: 0.9 } });
  const tg = easeOut(seg(lt, 1.2, 1.7));
  if (tg > 0) out.push({ tag: 'text', props: { x: cx, y: cy + 42, fill: L.light, fontSize: 10, letterSpacing: theme === 'genz' ? 0.4 : 2.4, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(tg * 0.85) }, children: [theme === 'genz' ? 'Imagine it. Sketch it. Wear it.' : 'IMAGINE IT. SKETCH IT. WEAR IT.'] });
  return out;
}

export function scene(t: number, theme: IntroTheme = 'classic', photos: ShotPhotos = [], v: View = { x: 0, y: 0, w: W, h: H }): El[] {
  const L = LOOKS[theme];
  const panels = Math.max(1, Math.min(4, Math.round(v.w / v.h / 0.62)));
  const pw = v.w / panels;
  const defs: El[] = [
    ...Array.from({ length: panels }, (_, p): El => ({ tag: 'clipPath', props: { id: `panel${p}` }, children: [{ tag: 'rect', props: { x: r1(v.x + p * pw), y: r1(v.y), width: r1(pw), height: r1(v.h) } }] })),
    // vignette and a soft bottom shade so the text reads; a warm grade over the photos
    { tag: 'radialGradient', props: { id: 'vig', cx: r1(v.x + v.w / 2), cy: r1(v.y + v.h * 0.42), r: r1(Math.hypot(v.w, v.h) * 0.62), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0.55, stopColor: '#000000', stopOpacity: 0 } }, { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.55 } },
    ] },
    { tag: 'linearGradient', props: { id: 'shade', x1: 0, y1: r1(v.y + v.h * 0.55), x2: 0, y2: r1(v.y + v.h), gradientUnits: 'userSpaceOnUse' }, children: [
      { tag: 'stop', props: { offset: 0, stopColor: '#000000', stopOpacity: 0 } }, { tag: 'stop', props: { offset: 1, stopColor: '#000000', stopOpacity: 0.7 } },
    ] },
  ];
  const out: El[] = [
    { tag: 'defs', children: defs },
    { tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg } },
  ];
  const photosOn = t < LOGO_AT + 0.6;
  if (photosOn) {
    const shots: El[] = [];
    for (let i = 0; i < SHOTS.length; i++) shots.push(...shot(t, i, L, theme, photos, v));
    // grade and lenses sit between the photos and the text: draw photos first, overlays, then re-draw text on top
    const imgs = shots.map((g) => ({ ...g, children: (g.children ?? []).filter((c) => typeof c !== 'string' && c.tag !== 'text') }));
    const texts = shots.map((g) => ({ ...g, children: (g.children ?? []).filter((c) => typeof c !== 'string' && c.tag === 'text') }));
    out.push(...imgs);
    out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.grade, opacity: 0.12 } });
    out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: 'url(#shade)' } });
    out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: 'url(#vig)' } });
    out.push(...texts);
  }
  out.push(...title(t, L, theme, v));
  // fade up from black at the start, and out at the end
  const fadeIn = 1 - seg(t, 0, 0.5);
  const fadeOut = seg(t, DURATION - 0.5, DURATION);
  const black = Math.max(fadeIn, fadeOut);
  if (black > 0) out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill: L.bg, opacity: r2(black) } });
  return out;
}
