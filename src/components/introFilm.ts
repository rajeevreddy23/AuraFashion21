/**
 * Dressmate intro (≈10.5 s, tap skips): a classic film title. Black, silver and white light; no photos, no people.
 *
 *  0.0  black. Widescreen letterbox bars settle in. A spotlight fades up from above onto a dark, glossy stage.
 *  1.0  a single silver thread sweeps across the frame in a loose curve, then pulls taut into a horizon line.
 *  2.4  the DP mark gets two seconds of its own: a halo swells, fine rings draw round it, the D rises in, the P
 *       curve slides into it and a sweep of light crosses it; then it shrinks up to sit above the name.
 *  4.4  DRESSMATE rises letter by letter from behind the line, mirrored in the glossy floor, while light rays
 *       turn slowly behind it and the camera pushes in.
 *  6.2  an anamorphic flare passes through the name and a glint runs across the letters.
 *  7.1  the tagline and a small credit line appear.
 *  9.2  the bars open and the picture fades away straight into the login page.
 * Before all this (PRE): the DP mark animates in, in the middle of the screen, then moves back into the dark.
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
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const life = (t: number, a: number, b: number, c: number, d: number) => Math.min(ease(seg(t, a, b)), 1 - ease(seg(t, c, d)));
const rand = (i: number) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

interface Look { bg: string; metal: string; light: string; deep: string; tag: string; font: string; sans: string; word: string; size: number; track: number }
const LOOKS: Record<IntroTheme, Look> = {
  classic: { bg: '#000000', metal: '#B9BEC6', light: '#FFFFFF', deep: '#2E3136', tag: '#AEB3BB', font: 'CormorantGaramond_600SemiBold', sans: 'DMSans_500Medium', word: 'DRESSMATE', size: 34, track: 8 },
  genz: { bg: '#07040C', metal: '#E9C9A0', light: '#FFF2E3', deep: '#4B2E40', tag: '#F1D9C4', font: 'PlusJakartaSans_800ExtraBold', sans: 'DMSans_500Medium', word: 'dressmate', size: 44, track: 1 },
};
import { MARK_D_GOLDEN, MARK_D_LIGHT, MARK_P } from './brandMarks';

export const TAGLINE = 'DESIGN YOUR STYLE. DEFINE YOUR WORLD.';
const CREDIT = 'A DRESSMATE ORIGINAL  ·  MADE IN INDIA';
const ADV: Record<IntroTheme, Record<string, number>> = {
  classic: { D: 0.72, R: 0.64, E: 0.6, S: 0.5, M: 0.88, A: 0.68, T: 0.62 },
  genz: { d: 0.62, r: 0.42, e: 0.56, s: 0.46, m: 0.9, a: 0.56, t: 0.4 },
};

// timeline (seconds)
const BARS = [0, 0.9];
const SPOT = [0.3, 1.6];
const THREAD = [1.0, 2.0]; // the thread sweeps across
const TAUT = [2.0, 2.6]; // and pulls straight
const LOGO = [2.4, 4.6]; // the DP mark gets its own moment: a halo swells, rings draw round it, D then P, a sweep of light
const RISE = [4.4, 6.0]; // letters rise from behind the line while the mark settles above them
const FLARE = [6.2, 7.4];
const GLINT = [6.5, 7.2];
const TAG = 7.1;
const OUT = [9.2, 10.6];
/** opening: the DP mark animates in, in the middle of the screen (the page shows its soft glow while the app
 *  loads), holds a moment, then moves back into the distance and the film begins */
export const PRE = 3.5;
/** the mark's size and centre in stage units at the very start; public/index.html shows it at the same place */
export const BOOT_MARK = { size: 150, cx: 180, cy: 320 };
export const DURATION = PRE + OUT[1];
/** how much of the picture is left: 1 while the film plays, falling to 0 as it hands over to the page underneath */
export const filmOpacity = (t: number) => 1 - ease(seg(t - PRE, OUT[0] + 0.5, OUT[1]));
const HZ = 330; // horizon line (stage y)

const full = (v: View, fill: string, opacity?: number): El => ({ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(v.h), fill, opacity: opacity === undefined ? undefined : r2(opacity) } });

/** letterbox bars: arrive at the start, part again at the hand-off */
function bars(t: number, v: View, L: Look): El[] {
  const k = ease(seg(t, BARS[0], BARS[1])) * (1 - ease(seg(t, OUT[0] + 0.4, OUT[1])));
  // scope bars only on wide screens; on a tall phone screen the stage itself fills the top and bottom
  if (v.h > v.w * 1.05) return [];
  const target = Math.max(0, (v.h - v.w / 2.39) / 2); // 2.39:1 scope frame
  const hh = r1(Math.min(target, v.h * 0.36) * k);
  if (hh <= 0) return [];
  return [
    { tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: hh, fill: '#000000' } },
    { tag: 'rect', props: { x: r1(v.x), y: r1(v.y + v.h - hh), width: r1(v.w), height: hh, fill: '#000000' } },
  ];
}

/** a spotlight from above: a soft cone, a pool of light on a glossy floor, dust turning in the beam */
function spotlight(t: number, v: View, L: Look): El[] {
  const on = ease(seg(t, SPOT[0], SPOT[1])) * (1 - 0.6 * ease(seg(t, OUT[0], OUT[1])));
  if (on <= 0) return [];
  const sway = Math.sin(t * 0.6) * 4;
  const top = v.y - 20, spread = 120 + v.w * 0.08;
  // three nested cones of falling opacity give the beam a soft edge, like light through haze
  const out: El[] = [[1.15, 0.12], [0.85, 0.16], [0.55, 0.2]].map(([w, o]) => ({ tag: 'polygon', props: { points: `${r1(180 - 6 * w + sway)},${r1(top)} ${r1(180 + 6 * w + sway)},${r1(top)} ${r1(180 + spread * w)},${HZ} ${r1(180 - spread * w)},${HZ}`, fill: 'url(#beam)', opacity: r2(o * on) } }) as El);
  out.push({ tag: 'ellipse', props: { cx: 180, cy: HZ + 4, rx: r1(spread * 1.2), ry: 22, fill: 'url(#pool)', opacity: r2(0.8 * on) } });
  for (let i = 0; i < 26; i++) {
    const s1 = rand(i + 900), s2 = rand(i + 950), s3 = rand(i + 990);
    const y = top + 40 + ((s2 * 300 + t * (6 + s3 * 10)) % (HZ - top - 40));
    const frac = (y - top) / (HZ - top);
    const x = 180 + sway + (s1 - 0.5) * 2 * spread * frac * 0.9 + Math.sin(t * 0.8 + i) * 3;
    const op = 0.5 * on * (0.3 + 0.7 * Math.sin(t * 1.3 + i * 1.7) ** 2);
    if (op > 0.04) out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(y), r: r2(0.4 + s3 * 0.9), fill: L.light, opacity: r2(op) } });
  }
  return out;
}

/** the stage around the name on tall screens: a row of ceiling lamps that switch on one by one, and a glossy runway
 *  floor whose lines run from the horizon to the bottom edge */
function stage(t: number, v: View, L: Look): El[] {
  const out: El[] = [];
  const fade = 1 - ease(seg(t, OUT[0], OUT[1]));
  const roomAbove = HZ - 120 - v.y, roomBelow = v.y + v.h - (HZ + 100);
  // ceiling lamps: two rows in perspective, in the space above the beam
  if (roomAbove > 60) {
    const rows = [{ y: v.y + roomAbove * 0.28, n: 9, spread: v.w * 0.46, r: 2.2 }, { y: v.y + roomAbove * 0.6, n: 7, spread: v.w * 0.3, r: 1.6 }];
    rows.forEach((row, ri) => {
      for (let i = 0; i < row.n; i++) {
        const u = row.n === 1 ? 0.5 : i / (row.n - 1);
        const on = easeOut(seg(t, 0.35 + ri * 0.25 + Math.abs(u - 0.5) * 0.9, 0.75 + ri * 0.25 + Math.abs(u - 0.5) * 0.9));
        if (on <= 0) continue;
        const x = 180 + (u - 0.5) * 2 * row.spread;
        const flick = 0.85 + 0.15 * Math.sin(t * 2.3 + i * 1.9 + ri);
        out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(row.y), r: r1(row.r * 7), fill: 'url(#flare)', opacity: r2(0.28 * on * flick * fade) } });
        out.push({ tag: 'circle', props: { cx: r1(x), cy: r1(row.y), r: r1(row.r), fill: L.light, opacity: r2(0.9 * on * fade) } });
      }
    });
    // a fine truss line the lamps hang from
    const tr = ease(seg(t, 0.2, 1.2));
    out.push({ tag: 'rect', props: { x: r1(180 - v.w * 0.48 * tr), y: r1(v.y + roomAbove * 0.28 - 9), width: r1(v.w * 0.96 * tr), height: 0.5, fill: L.metal, opacity: r2(0.25 * fade) } });
  }
  // runway floor: converging lines and slow light passing along them toward the viewer
  if (roomBelow > 40) {
    const on = ease(seg(t, SPOT[0] + 0.3, SPOT[1] + 0.4)) * fade;
    const bottom = v.y + v.h + 10;
    for (let i = -6; i <= 6; i++) {
      const xb = 180 + i * (v.w / 7);
      out.push({ tag: 'polyline', props: { points: `${r1(180 + i * 9)},${HZ + 2} ${r1(xb)},${r1(bottom)}`, stroke: L.metal, strokeWidth: 0.4, fill: 'none', opacity: r2((i === 0 ? 0.22 : 0.12) * on) } });
    }
    // cross lines that drift toward the camera, like stage boards seen in perspective
    for (let j = 0; j < 7; j++) {
      const u = ((j / 7 + t * 0.06) % 1);
      const y = HZ + 4 + (bottom - HZ) * u * u;
      out.push({ tag: 'rect', props: { x: r1(v.x), y: r1(y), width: r1(v.w), height: r2(0.3 + u * 0.6), fill: L.metal, opacity: r2(0.1 * on * Math.sin(Math.PI * u)) } });
    }
    // a soft pool where the runway meets the bottom edge
    out.push({ tag: 'ellipse', props: { cx: 180, cy: r1(bottom - 20), rx: r1(v.w * 0.55), ry: r1(Math.min(90, roomBelow * 0.35)), fill: 'url(#pool)', opacity: r2(0.45 * on) } });
  }
  return out;
}

/** slow light rays turning behind the name once it has risen */
function rays(t: number, L: Look): El[] {
  const on = life(t, RISE[0] + 0.4, RISE[1] + 0.6, OUT[0], OUT[1]);
  if (on <= 0) return [];
  const out: El[] = [];
  const rot = t * 3; // degrees per second
  for (let i = 0; i < 12; i++) {
    const a = ((i * 30 + rot) * Math.PI) / 180, b = a + 0.06;
    const R = 420;
    const p = `180,${HZ - 14} ${r1(180 + Math.cos(a) * R)},${r1(HZ - 14 - Math.abs(Math.sin(a)) * R)} ${r1(180 + Math.cos(b) * R)},${r1(HZ - 14 - Math.abs(Math.sin(b)) * R)}`;
    out.push({ tag: 'polygon', props: { points: p, fill: 'url(#ray)', opacity: r2(0.1 * on * (0.6 + 0.4 * Math.sin(t + i))) } });
  }
  return out;
}

/** a silver thread sweeps across in a loose curve, then pulls taut into the horizon line */
function thread(t: number, v: View, L: Look): El[] {
  const draw = easeOut(seg(t, THREAD[0], THREAD[1]));
  if (draw <= 0) return [];
  const taut = ease(seg(t, TAUT[0], TAUT[1]));
  const fade = 1 - ease(seg(t, OUT[0], OUT[1] - 0.3));
  const x0 = v.x - 10, x1 = v.x + v.w + 10;
  const N = 64, upto = Math.max(2, Math.round(N * draw));
  const pts: string[] = [];
  for (let i = 0; i <= upto; i++) {
    const u = i / N;
    const x = lerp(x0, x1, u);
    const wave = Math.sin(u * Math.PI * 2.2 + 0.6) * 46 * Math.sin(u * Math.PI) + Math.sin(u * Math.PI * 5 + t * 3) * 4;
    pts.push(`${r1(x)},${r1(HZ + wave * (1 - taut))}`);
  }
  const head = pts[pts.length - 1].split(',').map(Number);
  const out: El[] = [
    { tag: 'polyline', props: { points: pts.join(' '), fill: 'none', stroke: 'url(#thread)', strokeWidth: r2(lerp(1.3, 0.7, taut)), opacity: r2(0.95 * fade), strokeLinecap: 'round', strokeLinejoin: 'round' } },
  ];
  // the needle-point of light leading the thread
  if (draw < 1) out.push({ tag: 'circle', props: { cx: r1(head[0]), cy: r1(head[1]), r: 5, fill: 'url(#flare)', opacity: r2(0.9 * fade) } });
  // the snap of the thread pulling taut: a quick flash along the line
  const snap = Math.sin(Math.PI * seg(t, TAUT[1] - 0.15, TAUT[1] + 0.35));
  if (snap > 0) out.push({ tag: 'rect', props: { x: r1(v.x), y: HZ - 0.6, width: r1(v.w), height: 1.2, fill: 'url(#lineGlow)', opacity: r2(snap * fade) } });
  return out;
}

/** DRESSMATE rises from behind the line, mirrored in the floor; then tagline and credit */
function brand(t: number, v: View, L: Look, theme: IntroTheme): El[] {
  if (t < RISE[0]) return [];
  const out: El[] = [];
  const cx = 180, base = HZ - 10;
  const word = L.word, n = word.length;
  const fade = 1 - ease(seg(t, OUT[0], OUT[1] - 0.3));
  const push = lerp(1, 1.06, ease(seg(t, RISE[0], OUT[1]))); // slow camera push-in
  const size = L.size * push, track = L.track * push;
  const widths = [...word].map((ch) => (ADV[theme][ch] ?? 0.6) * size);
  const total = widths.reduce((a, b) => a + b, 0) + track * (n - 1);
  let x = cx - total / 2;
  const centres = widths.map((w) => { const c = x + w / 2; x += w + track; return c; });
  const letters: El[] = [], mirror: El[] = [];
  for (let i = 0; i < n; i++) {
    const k = easeOut(seg(t, RISE[0] + i * 0.11, RISE[0] + i * 0.11 + 0.75));
    if (k <= 0) continue;
    const y = base + lerp(size * 1.1, 0, k);
    letters.push({ tag: 'text', props: { x: r1(centres[i]), y: r1(y), fill: 'url(#name)', fontSize: r1(size), textAnchor: 'middle', fontFamily: L.font, opacity: r2(fade) }, children: [word[i]] });
    // mirrored across the horizon: y → 2·HZ − y
    mirror.push({ tag: 'text', props: { x: r1(centres[i]), y: r1(y), fill: 'url(#refl)', fontSize: r1(size), textAnchor: 'middle', fontFamily: L.font, opacity: r2(0.32 * fade), transform: `translate(0 ${2 * HZ}) scale(1 -1)` }, children: [word[i]] });
  }
  // letters are hidden below the line until they rise: clip above the horizon, and the mirror below it
  out.push({ tag: 'g', props: { clipPath: 'url(#above)' }, children: letters });
  out.push({ tag: 'g', props: { clipPath: 'url(#below)' }, children: mirror });
  // glint across the letters
  const g = seg(t, GLINT[0], GLINT[1]);
  if (g > 0 && g < 1) {
    const gx = lerp(cx - total / 2 - 30, cx + total / 2 + 30, ease(g));
    out.push({ tag: 'ellipse', props: { cx: r1(gx), cy: r1(base - size * 0.32), rx: 12, ry: r1(size * 0.75), fill: 'url(#flare)', opacity: r2(0.5 * Math.sin(Math.PI * g) * fade) } });
  }
  const tg = easeOut(seg(t, TAG, TAG + 0.9)) * fade;
  if (tg > 0) out.push({ tag: 'text', props: { x: cx, y: r1(HZ + 62 + lerp(5, 0, tg)), fill: L.tag, fontSize: 8.5, letterSpacing: r2(lerp(6, 2.6, tg)), textAnchor: 'middle', fontFamily: L.sans, opacity: r2(tg) }, children: [TAGLINE] });
  const cr = easeOut(seg(t, TAG + 0.7, TAG + 1.5)) * fade;
  const crY = v.y + v.h - (HZ + 100) > 120 ? r1(v.y + v.h - 48) : HZ + 82;
  if (cr > 0) out.push({ tag: 'text', props: { x: cx, y: crY, fill: L.tag, fontSize: 6, letterSpacing: 2.2, textAnchor: 'middle', fontFamily: L.sans, opacity: r2(0.55 * cr) }, children: [CREDIT] });
  return out;
}

/** the DP mark's own two seconds: a soft halo swells in the dark, two fine rings draw round it, the D rises in,
 *  the P curve slides into it, a sweep of light crosses the mark, then it shrinks up to sit above the name */
function logo(t: number, v: View, L: Look, theme: IntroTheme): El[] {
  if (t < LOGO[0]) return [];
  const out: El[] = [];
  const fade = 1 - ease(seg(t, OUT[0], OUT[1] - 0.3));
  const push = lerp(1, 1.06, ease(seg(t, RISE[0], OUT[1])));
  const size = L.size * push;
  // where the mark ends up: centred above the name, as on the login page
  const endMs = 74 * push, endCy = HZ - 10 - size - 22 - endMs / 2;
  const startMs = 132, startCy = HZ - 108;
  const settle = ease(seg(t, LOGO[1] - 0.45, LOGO[1] + 0.25));
  const ms = lerp(startMs, endMs, settle), cy = lerp(startCy, endCy, settle);
  // the halo: swells up first, then calms to a soft glow behind the settled mark
  const halo = easeOut(seg(t, LOGO[0], LOGO[0] + 0.7)) * lerp(1, 0.4, settle) * fade;
  const breathe = 1 + 0.04 * Math.sin(t * 2.2);
  if (halo > 0) {
    out.push({ tag: 'circle', props: { cx: 180, cy: r1(cy), r: r1(ms * 1.9 * breathe), fill: 'url(#halo)', opacity: r2(halo) } });
    out.push({ tag: 'circle', props: { cx: 180, cy: r1(cy), r: r1(ms * 0.95), fill: 'url(#flare)', opacity: r2(0.22 * halo) } });
  }
  // two fine rings draw round the mark in opposite directions, then fade as it settles
  const ringOn = (1 - settle) * fade;
  [[0.74, 0.0, 1], [0.9, 0.18, -1]].forEach(([rk, delay, dir]) => {
    const k = ease(seg(t, LOGO[0] + 0.15 + delay, LOGO[0] + 1.05 + delay));
    if (k <= 0 || ringOn <= 0) return;
    const R = ms * rk, C = 2 * Math.PI * R;
    out.push({ tag: 'circle', props: { cx: 180, cy: r1(cy), r: r1(R), fill: 'none', stroke: L.light, strokeWidth: 0.6, strokeDasharray: `${r1(C)} ${r1(C)}`, strokeDashoffset: r1(C * (1 - k) * dir), opacity: r2(0.55 * ringOn), transform: `rotate(${r1(-90 + t * 18 * dir)} 180 ${r1(cy)})` } });
  });
  // small sparks turning slowly on the outer ring
  const sp = easeOut(seg(t, LOGO[0] + 0.6, LOGO[0] + 1.2)) * ringOn;
  for (let i = 0; sp > 0 && i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + t * 0.7;
    const R = ms * (0.9 + 0.06 * Math.sin(t * 1.7 + i));
    const tw = 0.4 + 0.6 * Math.sin(t * 3 + i * 1.3) ** 2;
    out.push({ tag: 'circle', props: { cx: r1(180 + Math.cos(a) * R), cy: r1(cy + Math.sin(a) * R), r: r2(0.6 + rand(i + 300) * 0.9), fill: L.light, opacity: r2(0.8 * sp * tw) } });
  }
  // the D rises in and grows to size, then the P slides into it
  const md = easeOut(seg(t, LOGO[0] + 0.35, LOGO[0] + 1.0)) * fade;
  if (md > 0) {
    const s = ms * lerp(0.86, 1, md), x = 180 - s / 2, y = cy - s / 2 + lerp(10, 0, md);
    out.push({ tag: 'image', props: { href: theme === 'genz' ? MARK_D_GOLDEN : MARK_D_LIGHT, x: r1(x), y: r1(y), width: r1(s), height: r1(s), opacity: r2(md) } });
    const mp = easeOut(seg(t, LOGO[0] + 0.85, LOGO[0] + 1.45)) * fade;
    if (mp > 0) out.push({ tag: 'image', props: { href: MARK_P, x: r1(x + lerp(s * 0.18, 0, mp)), y: r1(y), width: r1(s), height: r1(s), opacity: r2(mp) } });
  }
  // a sweep of light crosses the finished mark
  const g = seg(t, LOGO[0] + 1.4, LOGO[0] + 1.9);
  if (g > 0 && g < 1) {
    const gx = lerp(180 - ms * 0.6, 180 + ms * 0.6, ease(g));
    out.push({ tag: 'ellipse', props: { cx: r1(gx), cy: r1(cy), rx: r1(ms * 0.1), ry: r1(ms * 0.55), fill: 'url(#flare)', opacity: r2(0.6 * Math.sin(Math.PI * g) * fade), transform: `rotate(18 ${r1(gx)} ${r1(cy)})` } });
  }
  return out;
}

/** anamorphic flare passing through the name */
function flare(t: number, v: View, L: Look): El[] {
  const p = seg(t, FLARE[0], FLARE[1]);
  if (p <= 0 || p >= 1) return [];
  const k = Math.sin(Math.PI * p);
  const x = lerp(v.x - 40, v.x + v.w + 40, ease(p));
  const len = v.w * 1.1, cy = HZ - 22;
  return [
    { tag: 'ellipse', props: { cx: r1(x), cy, rx: r1(len * 0.45), ry: 26, fill: 'url(#flare)', opacity: r2(0.28 * k) } },
    { tag: 'rect', props: { x: r1(x - len / 2), y: cy - 0.6, width: r1(len), height: 1.2, fill: 'url(#lineGlow)', opacity: r2(0.85 * k) } },
    { tag: 'circle', props: { cx: r1(x), cy, r: 18, fill: 'url(#flare)', opacity: r2(0.6 * k) } },
    { tag: 'ellipse', props: { cx: r1(360 - x + 30), cy, rx: 14, ry: 4, fill: 'url(#flare)', opacity: r2(0.2 * k) } },
  ];
}

/** fine film grain at 24 frames a second */
function grain(t: number, v: View): El[] {
  const out: El[] = [];
  const f = Math.floor(t * 24);
  const pres = 1 - ease(seg(t, OUT[0], OUT[1]));
  for (let i = 0; i < 70; i++) {
    const a = rand(i * 7 + f * 131), b = rand(i * 13 + f * 71), c = rand(i + f * 17);
    out.push({ tag: 'rect', props: { x: r1(v.x + a * v.w), y: r1(v.y + b * v.h), width: 0.7, height: 0.7, fill: c > 0.5 ? '#FFFFFF' : '#808080', opacity: r2((0.05 + 0.09 * c) * pres) } });
  }
  return out;
}

export function scene(t: number, theme: IntroTheme, v: View, home = 'none'): El[] {
  if (t < PRE) return opening(t, theme, v);
  return film(t - PRE, theme, v, home);
}

/** the mark animates in, in the middle of the screen: a soft glow swells, two fine rings draw round it, the D rises
 *  in, the P curve slides into it and a sweep of light crosses it. It holds, then moves back into the dark. */
function opening(t: number, theme: IntroTheme, v: View): El[] {
  const L = LOOKS[theme];
  const { size, cx, cy } = BOOT_MARK;
  const back = ease(seg(t, 2.3, PRE)); // 0 = in front, 1 = far away
  const k = Math.pow(0.06, back); // perspective shrink
  const ms = size * k;
  const y = lerp(cy, HZ - 40, back);
  const gone = 1 - ease(seg(t, PRE - 0.45, PRE));
  const stop = (offset: number, stopColor: string, stopOpacity?: number): El => ({ tag: 'stop', props: { offset, stopColor, stopOpacity } });
  const out: El[] = [
    { tag: 'defs', children: [
      { tag: 'radialGradient', props: { id: 'oglow' }, children: [stop(0, L.light, 0.28), stop(0.45, L.metal, 0.08), stop(1, L.bg, 0)] },
      { tag: 'radialGradient', props: { id: 'osweep' }, children: [stop(0, L.light, 0.9), stop(1, L.light, 0)] },
    ] },
    full(v, L.bg),
  ];
  // glow: already faintly there from the loading page, swells up, then softens
  const breathe = 1 + 0.04 * Math.sin(t * 2.4);
  const glow = (0.45 + 0.55 * easeOut(seg(t, 0, 0.7))) * lerp(1, 0.75, ease(seg(t, 1.6, 2.3))) * (1 - 0.7 * back) * gone;
  if (glow > 0.01) out.push({ tag: 'circle', props: { cx, cy: r1(y), r: r1(ms * 1.25 * breathe), fill: 'url(#oglow)', opacity: r2(glow) } });
  // two rings draw round the mark in opposite directions, then fade before it moves back
  const ringOn = (1 - ease(seg(t, 1.9, 2.4))) * gone;
  [[0.7, 0, 1], [0.86, 0.18, -1]].forEach(([rk, delay, dir]) => {
    const p = ease(seg(t, 0.1 + delay, 1.0 + delay));
    if (p <= 0 || ringOn <= 0.01) return;
    const R = ms * rk, C = 2 * Math.PI * R;
    out.push({ tag: 'circle', props: { cx, cy: r1(y), r: r1(R), fill: 'none', stroke: L.light, strokeWidth: 0.7, strokeDasharray: `${r1(C)} ${r1(C)}`, strokeDashoffset: r1(C * (1 - p) * dir), opacity: r2(0.55 * ringOn), transform: `rotate(${r1(-90 + t * 20 * dir)} ${cx} ${r1(y)})` } });
  });
  // sparks turning on the outer ring
  const sp = easeOut(seg(t, 0.7, 1.2)) * ringOn;
  for (let i = 0; sp > 0.01 && i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + t * 0.8;
    const R = ms * (0.88 + 0.05 * Math.sin(t * 1.7 + i));
    const tw = 0.4 + 0.6 * Math.sin(t * 3 + i * 1.3) ** 2;
    out.push({ tag: 'circle', props: { cx: r1(cx + Math.cos(a) * R), cy: r1(y + Math.sin(a) * R), r: r2(0.7 + rand(i + 500) * 1.0), fill: L.light, opacity: r2(0.8 * sp * tw) } });
  }
  // the D rises in and grows to size, then the P slides into it
  const md = easeOut(seg(t, 0.3, 1.0)) * gone;
  if (md > 0.01) {
    const s = ms * lerp(0.84, 1, md), x = cx - s / 2, yy = y - s / 2 + lerp(14 * k, 0, md);
    out.push({ tag: 'image', props: { href: theme === 'genz' ? MARK_D_GOLDEN : MARK_D_LIGHT, x: r1(x), y: r1(yy), width: r2(s), height: r2(s), opacity: r2(md) } });
    const mp = easeOut(seg(t, 0.9, 1.5)) * gone;
    if (mp > 0.01) out.push({ tag: 'image', props: { href: MARK_P, x: r1(x + lerp(s * 0.2, 0, mp)), y: r1(yy), width: r2(s), height: r2(s), opacity: r2(mp) } });
  }
  // a sweep of light crosses the finished mark
  const g = seg(t, 1.5, 2.05);
  if (g > 0 && g < 1) {
    const gx = lerp(cx - ms * 0.6, cx + ms * 0.6, ease(g));
    out.push({ tag: 'ellipse', props: { cx: r1(gx), cy: r1(y), rx: r1(ms * 0.1), ry: r1(ms * 0.55), fill: 'url(#osweep)', opacity: r2(0.55 * Math.sin(Math.PI * g)), transform: `rotate(18 ${r1(gx)} ${r1(y)})` } });
  }
  return out;
}

function film(t: number, theme: IntroTheme, v: View, home: string): El[] {
  const L = LOOKS[theme];
  const sx = lerp(20, 340, ease(seg(t, GLINT[0], GLINT[1])));
  const stop = (offset: number, stopColor: string, stopOpacity?: number): El => ({ tag: 'stop', props: { offset, stopColor, stopOpacity } });
  const defs: El = { tag: 'defs', children: [
    { tag: 'linearGradient', props: { id: 'name', x1: r1(sx - 80), y1: 300, x2: r1(sx + 80), y2: 336, gradientUnits: 'userSpaceOnUse' }, children: [stop(0, L.metal), stop(0.5, L.light), stop(1, L.metal)] },
    { tag: 'linearGradient', props: { id: 'refl', x1: 0, y1: HZ - 10, x2: 0, y2: HZ - 50, gradientUnits: 'userSpaceOnUse' }, children: [stop(0, L.metal, 0.9), stop(1, L.metal, 0)] },
    { tag: 'radialGradient', props: { id: 'flare' }, children: [stop(0, L.light, 0.95), stop(0.4, L.metal, 0.3), stop(1, L.metal, 0)] },
    { tag: 'linearGradient', props: { id: 'lineGlow', x1: 0, y1: 0, x2: 1, y2: 0 }, children: [stop(0, L.metal, 0), stop(0.5, L.light, 1), stop(1, L.metal, 0)] },
    { tag: 'linearGradient', props: { id: 'thread', x1: r1(v.x), y1: 0, x2: r1(v.x + v.w), y2: 0, gradientUnits: 'userSpaceOnUse' }, children: [stop(0, L.metal, 0.2), stop(0.5, L.light, 1), stop(1, L.metal, 0.2)] },
    { tag: 'linearGradient', props: { id: 'beam', x1: 0, y1: 0, x2: 0, y2: 1 }, children: [stop(0, L.light, 0.55), stop(0.6, L.light, 0.12), stop(1, L.light, 0.02)] },
    { tag: 'radialGradient', props: { id: 'halo' }, children: [stop(0, L.light, 0.42), stop(0.35, L.metal, 0.16), stop(1, L.bg, 0)] },
    { tag: 'radialGradient', props: { id: 'pool' }, children: [stop(0, L.light, 0.35), stop(0.5, L.metal, 0.12), stop(1, L.bg, 0)] },
    { tag: 'linearGradient', props: { id: 'ray', x1: 0, y1: 1, x2: 0, y2: 0 }, children: [stop(0, L.light, 0.9), stop(1, L.light, 0)] },
    { tag: 'linearGradient', props: { id: 'floor', x1: 0, y1: HZ, x2: 0, y2: HZ + 150, gradientUnits: 'userSpaceOnUse' }, children: [stop(0, L.deep, 0.75), stop(0.35, L.deep, 0.25), stop(1, L.bg, 0)] },
    { tag: 'radialGradient', props: { id: 'vig', cx: r1(v.x + v.w / 2), cy: HZ, r: r1(Math.hypot(v.w, v.h) * 0.6), gradientUnits: 'userSpaceOnUse' }, children: [stop(0.45, '#000000', 0), stop(1, '#000000', 0.8)] },
    { tag: 'clipPath', props: { id: 'above' }, children: [{ tag: 'rect', props: { x: r1(v.x), y: r1(v.y), width: r1(v.w), height: r1(HZ - v.y) } }] },
    { tag: 'clipPath', props: { id: 'below' }, children: [{ tag: 'rect', props: { x: r1(v.x), y: HZ + 1, width: r1(v.w), height: 60 } }] },
  ] };
  const floorOn = ease(seg(t, SPOT[0], SPOT[1]));
  const out: El[] = [
    defs,
    full(v, L.bg),
    { tag: 'rect', props: { x: r1(v.x), y: HZ, width: r1(v.w), height: r1(v.y + v.h - HZ), fill: 'url(#floor)', opacity: r2(floorOn) } },
    ...stage(t, v, L),
    ...rays(t, L),
    ...spotlight(t, v, L),
    full(v, 'url(#vig)'),
    ...logo(t, v, L, theme),
    ...brand(t, v, L, theme),
    ...thread(t, v, L),
    ...flare(t, v, L),
    ...grain(t, v),
    ...bars(t, v, L),
  ];
  // hand-off: with home 'none' the whole picture fades away (filmOpacity) to show the login page underneath,
  // with no white or black screen in between; any other home colour fades into that colour
  const b = seg(t, OUT[0] + 0.5, OUT[1]);
  if (b > 0 && home !== 'none') out.push(full(v, home, ease(b)));
  return out;
}
