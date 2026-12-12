/**
 * Colorways: one garment, many colour stories. A colorway stores a colour per fabric slot plus the zari/
 * trim colour; switching applies it to the design's fabrics without touching the fabric physics.
 * Harmony generators (complementary, analogous, triadic, monochrome, split) build new stories from a base.
 */
import type { Colorway, Design, FabricSlot } from './model';

export const SLOTS: FabricSlot[] = ['skirt', 'blouse', 'dupatta', 'lining'];

/* ---------------------------------------------------------------- colour maths */
export function hexToHsl(hex: string): [number, number, number] {
  const m = hex.replace('#', '');
  const n = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.padEnd(6, '0').slice(0, 6);
  const r = parseInt(n.slice(0, 2), 16) / 255, g = parseInt(n.slice(2, 4), 16) / 255, b = parseInt(n.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

export const shift = (hex: string, dh = 0, ds = 0, dl = 0) => {
  const [h, s, l] = hexToHsl(hex);
  return hslToHex(h + dh, s + ds, l + dl);
};

/** WCAG relative luminance — used to keep zari readable against its ground */
export function luminance(hex: string) {
  const n = hex.replace('#', '');
  const ch = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/* ---------------------------------------------------------------- capture / apply */
let seq = 0;
const cid = () => `cw${Date.now().toString(36)}${(seq++).toString(36)}`;

export function captureColorway(d: Design, name: string): Colorway {
  return {
    id: cid(),
    name,
    colors: { skirt: d.fabrics.skirt.color, blouse: d.fabrics.blouse.color, dupatta: d.fabrics.dupatta.color, lining: d.fabrics.lining.color },
    zari: d.fabrics.skirt.zari,
    pants: d.pantsColor,
  };
}

/** mutates the design: fabric colours + zari follow the colorway; physics stay as they are */
export function applyColorway(d: Design, cw: Colorway) {
  for (const k of SLOTS) d.fabrics[k].color = cw.colors[k];
  for (const k of SLOTS) if (d.fabrics[k].embroidery !== 'none' || k !== 'lining') d.fabrics[k].zari = cw.zari;
  if (cw.pants) d.pantsColor = cw.pants;
  d.activeColorway = cw.id;
}

/** keeps the active colorway in sync after the user edits colours directly */
export function syncActive(d: Design) {
  const cw = d.colorways?.find((c) => c.id === d.activeColorway);
  if (!cw) return;
  const now = captureColorway(d, cw.name);
  cw.colors = now.colors;
  cw.zari = now.zari;
  cw.pants = now.pants;
}

/* ---------------------------------------------------------------- harmonies */
export type Harmony = 'complementary' | 'analogous' | 'triadic' | 'monochrome' | 'split' | 'pastel' | 'jewel';
export const HARMONIES: { id: Harmony; label: string }[] = [
  { id: 'complementary', label: 'Complementary' },
  { id: 'analogous', label: 'Analogous' },
  { id: 'triadic', label: 'Triadic' },
  { id: 'split', label: 'Split complementary' },
  { id: 'monochrome', label: 'Monochrome' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'jewel', label: 'Jewel tones' },
];

const GOLD = '#C9A24D', SILVER = '#C8CCD2', ROSE_GOLD = '#C98E77', COPPER = '#B0703C';

/** picks the metal (zari) colour with the best contrast on the skirt */
export function bestZari(ground: string) {
  return [GOLD, SILVER, ROSE_GOLD, COPPER].reduce((best, m) => (contrast(m, ground) > contrast(best, ground) ? m : best), GOLD);
}

export function harmony(base: string, kind: Harmony, name?: string): Colorway {
  const [h, s, l] = hexToHsl(base);
  let skirt = base, blouse = base, dupatta = base;
  switch (kind) {
    case 'complementary': blouse = hslToHex(h + 180, s, l); dupatta = hslToHex(h, s * 0.6, Math.min(0.85, l + 0.25)); break;
    case 'analogous': blouse = hslToHex(h + 30, s, l); dupatta = hslToHex(h - 30, s, Math.min(0.8, l + 0.1)); break;
    case 'triadic': blouse = hslToHex(h + 120, s, l); dupatta = hslToHex(h + 240, s, l); break;
    case 'split': blouse = hslToHex(h + 150, s, l); dupatta = hslToHex(h + 210, s, Math.min(0.8, l + 0.1)); break;
    case 'monochrome': blouse = hslToHex(h, s, Math.max(0.12, l - 0.15)); dupatta = hslToHex(h, s * 0.7, Math.min(0.9, l + 0.3)); break;
    case 'pastel': skirt = hslToHex(h, 0.45, 0.82); blouse = hslToHex(h + 25, 0.4, 0.78); dupatta = hslToHex(h - 25, 0.35, 0.88); break;
    case 'jewel': skirt = hslToHex(h, 0.75, 0.28); blouse = hslToHex(h + 160, 0.7, 0.3); dupatta = hslToHex(h + 40, 0.6, 0.4); break;
  }
  return {
    id: cid(),
    name: name ?? `${HARMONIES.find((x) => x.id === kind)!.label}`,
    colors: { skirt, blouse, dupatta, lining: hslToHex(h, Math.min(0.2, s), 0.92) },
    zari: bestZari(skirt),
  };
}

/** festive Indian colour stories, ready to apply */
export const STORY_PRESETS: { name: string; colors: Record<FabricSlot, string>; zari: string }[] = [
  { name: 'Classic bridal red', colors: { skirt: '#9E1B32', blouse: '#9E1B32', dupatta: '#C2185B', lining: '#F2EFEA' }, zari: GOLD },
  { name: 'Mehendi green', colors: { skirt: '#6B8E23', blouse: '#E0A526', dupatta: '#F3D36B', lining: '#F4EDE1' }, zari: GOLD },
  { name: 'Haldi yellow', colors: { skirt: '#F2B90C', blouse: '#E26D2C', dupatta: '#FFF0B3', lining: '#FFF8E5' }, zari: GOLD },
  { name: 'Sangeet midnight', colors: { skirt: '#14213D', blouse: '#14213D', dupatta: '#C8CCD2', lining: '#E5E5EA' }, zari: SILVER },
  { name: 'Reception pastel', colors: { skirt: '#E9B7C0', blouse: '#F6E3D4', dupatta: '#FFF4F6', lining: '#FFFFFF' }, zari: ROSE_GOLD },
  { name: 'Peacock royale', colors: { skirt: '#0F5E6B', blouse: '#2E1A47', dupatta: '#0B5D3F', lining: '#E8F1EF' }, zari: GOLD },
  { name: 'Ivory & gold', colors: { skirt: '#F6F0E6', blouse: '#E8D7C8', dupatta: '#F6F0E6', lining: '#FFFFFF' }, zari: GOLD },
  { name: 'Wine & blush', colors: { skirt: '#5A1A2B', blouse: '#C98C8F', dupatta: '#F2C6CF', lining: '#F6EAEA' }, zari: ROSE_GOLD },
];

export function fromPreset(p: (typeof STORY_PRESETS)[number]): Colorway {
  return { id: cid(), name: p.name, colors: { ...p.colors }, zari: p.zari };
}
