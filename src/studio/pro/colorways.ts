/**
 * Colorways (multiple colour versions of one design, as in CLO / VStitcher colorway managers),
 * with palette harmonies generated from a base colour.
 */
import type { Design } from '../model';

export interface Colorway { id: string; name: string; skirt: string; blouse: string; dupatta: string; lining: string }
export type Harmony = 'complementary' | 'analogous' | 'triadic' | 'split' | 'monochrome' | 'festive';

export function hexToHsl(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1], 16) : 0x9e1b32;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s * 100, l * 100];
}

export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (v: number) => Math.round(v * 255).toString(16).padStart(2, '0');
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`.toUpperCase();
}

const shift = (hex: string, dh = 0, ds = 0, dl = 0) => { const [h, s, l] = hexToHsl(hex); return hslToHex(h + dh, s + ds, l + dl); };

/** skirt / blouse / dupatta / lining colours for one harmony */
export function harmony(base: string, kind: Harmony): Omit<Colorway, 'id' | 'name'> {
  switch (kind) {
    case 'complementary': return { skirt: base, blouse: shift(base, 180, -10, 0), dupatta: shift(base, 0, -20, 25), lining: shift(base, 0, -40, 40) };
    case 'analogous': return { skirt: base, blouse: shift(base, 30), dupatta: shift(base, -30), lining: shift(base, 0, -40, 40) };
    case 'triadic': return { skirt: base, blouse: shift(base, 120, -10), dupatta: shift(base, 240, -10, 10), lining: shift(base, 0, -40, 40) };
    case 'split': return { skirt: base, blouse: shift(base, 150), dupatta: shift(base, 210, -10, 10), lining: shift(base, 0, -40, 40) };
    case 'monochrome': return { skirt: base, blouse: shift(base, 0, 0, -12), dupatta: shift(base, 0, -15, 22), lining: shift(base, 0, -40, 40) };
    case 'festive': return { skirt: base, blouse: '#C9A24D', dupatta: shift(base, 0, 5, 18), lining: '#F2EFEA' };
  }
}

export const HARMONIES: Harmony[] = ['complementary', 'analogous', 'triadic', 'split', 'monochrome', 'festive'];

export function generateColorways(base: string, id: () => string): Colorway[] {
  return HARMONIES.map((h) => ({ id: id(), name: h[0].toUpperCase() + h.slice(1), ...harmony(base, h) }));
}

export function colorwayOf(d: Design, name = 'Current'): Colorway {
  return { id: 'current', name, skirt: d.fabrics.skirt.color, blouse: d.fabrics.blouse.color, dupatta: d.fabrics.dupatta.color, lining: d.fabrics.lining.color };
}

/** apply a colorway to the design in place (used inside updateDesign so it is undoable) */
export function applyColorway(d: Design, c: Colorway) {
  d.fabrics.skirt.color = c.skirt; d.fabrics.blouse.color = c.blouse; d.fabrics.dupatta.color = c.dupatta; d.fabrics.lining.color = c.lining;
}

/** WCAG contrast ratio between two colours (for readable trims / borders) */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.replace('#', ''), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
}
