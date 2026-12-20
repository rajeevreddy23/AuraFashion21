/**
 * Gen-Z street garments: their own cut, drawn as clean fashion flats (ink outline + dashed top-stitching),
 * not reused traditional shapes. Hoodie, oversized tee, baggy cargos, wide-leg jeans, corset top,
 * cropped jacket, mini skirt and slip dress. Every part has a real outline, so it can be drawn on and combined.
 */
import type { Part } from './garment';
import { ART_W, GarmentSpec, PartKey, TemplateId } from './types';

const CX = ART_W / 2;
const N = 132;
const f = (n: number) => Math.round(n * 10) / 10;
const P = (x: number, y: number) => `${f(x)} ${f(y)}`;

export const STREET: TemplateId[] = ['hoodie', 'tee_oversized', 'cargo', 'wide_jeans', 'corset', 'jacket', 'mini_skirt', 'slip_dress'];
export const isStreet = (t: TemplateId) => STREET.includes(t);

/** cut choices for each street garment (first is the default) */
export const STREET_CUTS: Partial<Record<TemplateId, readonly string[]>> = {
  hoodie: ['pullover', 'zip_up'],
  tee_oversized: ['crew', 'v_neck', 'baby_tee'],
  cargo: ['baggy', 'parachute'],
  wide_jeans: ['wide_leg', 'barrel', 'flare'],
  corset: ['sweetheart', 'straight', 'plunge'],
  jacket: ['denim', 'bomber', 'blazer'],
  mini_skirt: ['a_line', 'pleated', 'wrap'],
  slip_dress: ['v_neck', 'cowl'],
};
/** garments that come in more than one fit */
export const STREET_FITS: Partial<Record<TemplateId, readonly string[]>> = {
  hoodie: ['oversized', 'regular', 'boxy'],
  tee_oversized: ['oversized', 'regular', 'boxy'],
  jacket: ['boxy', 'regular', 'oversized'],
};

const INK = '#1E1A17';
const STITCH = '4 4';
const ST = '#00000066';

const stitch = (id: string, part: PartKey, d: string, width = 1.1): Part => ({ id, part, d, fill: 'none', stroke: '#00000088', width, dash: STITCH });
const line = (id: string, part: PartKey, d: string, width = 1.3): Part => ({ id, part, d, fill: 'none', stroke: '#000000AA', width });
const circle = (x: number, y: number, r: number) => `M ${P(x - r, y)} a ${r} ${r} 0 1 0 ${f(2 * r)} 0 a ${r} ${r} 0 1 0 ${f(-2 * r)} 0 `;

function fitOf(s: GarmentSpec) {
  const fit = s.fit ?? STREET_FITS[s.template]?.[0] ?? 'regular';
  return { w: fit === 'regular' ? 0.86 : fit === 'boxy' ? 1.04 : 1, boxy: fit === 'boxy', fit };
}
const cutOf = (s: GarmentSpec) => s.cut && STREET_CUTS[s.template]?.includes(s.cut) ? s.cut : STREET_CUTS[s.template]?.[0] ?? '';

/* --------------------------------------------------------------- tops */

/** boxy dropped-shoulder body from neck to hem; `neck` is the neckline curve from right to left */
function boxyBody(w: number, neckHalf: number, shY: number, shX: number, armX: number, armY: number, hemX: number, hemY: number, neck: string) {
  const X = (dx: number) => CX + dx * w;
  return `M ${P(CX - neckHalf, N)} Q ${P(X(-shX * 0.72), N + 6)} ${P(X(-shX), shY)} L ${P(X(-armX), armY)} L ${P(X(-hemX), hemY)} L ${P(X(hemX), hemY)} L ${P(X(armX), armY)} L ${P(X(shX), shY)} Q ${P(X(shX * 0.72), N + 6)} ${P(CX + neckHalf, N)} ${neck} Z`;
}

/** dropped-shoulder sleeve: shoulder -> cuff -> armpit, for side sd */
function dropSleeve(sd: -1 | 1, w: number, shX: number, shY: number, armX: number, armY: number, cuffOutX: number, cuffOutY: number, cuffInX: number, cuffInY: number, bulge: number) {
  const X = (dx: number) => CX + sd * dx * w;
  return `M ${P(X(shX), shY)} Q ${P(X(shX + bulge), (shY + cuffOutY) / 2)} ${P(X(cuffOutX), cuffOutY)} L ${P(X(cuffInX), cuffInY)} L ${P(X(armX), armY)} Z`;
}

function hoodie(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  const { w, boxy } = fitOf(s);
  const cut = cutOf(s);
  const hemY = boxy ? 418 : 444, ribH = 28;
  const X = (dx: number) => CX + dx * w;
  const out: Part[] = [];
  // sleeves with rib cuffs
  for (const sd of [-1, 1] as const) {
    out.push({ id: `sleeve${sd}`, part: 'sleeves', d: dropSleeve(sd, w, 120, 170, 130, 252, 204, 418, 160, 430, 34), fill: s.colour, stroke: ST, fabric: true });
    const cx = (a: number) => CX + sd * a * w;
    out.push({ id: `cuff${sd}`, part: 'sleeves', d: `M ${P(cx(204), 418)} L ${P(cx(206), 446)} L ${P(cx(166), 456)} L ${P(cx(160), 430)} Z`, fill: s.colour, stroke: ST, fabric: true });
    out.push(line(`cuffrib${sd}`, 'sleeves', [0.2, 0.4, 0.6, 0.8].map((k) => `M ${P(cx(160 + 44 * k), 430 - 12 * k)} L ${P(cx(166 + 40 * k), 456 - 10 * k)}`).join(' '), 0.8));
  }
  // body
  out.push({ id: 'body', part: 'top', d: boxyBody(w, 40, 170, 120, 130, 252, 128, hemY, view === 'front' ? `Q ${P(CX, N + 24)} ${P(CX - 40, N)}` : `Q ${P(CX, N + 8)} ${P(CX - 40, N)}`), fill: s.colour, stroke: ST, fabric: true });
  out.push(stitch('body-st', 'top', [-1, 1].map((sd) => `M ${P(CX + sd * 120 * w, 176)} L ${P(CX + sd * 128 * w, 252)}`).join(' ')));
  // hem rib
  out.push({ id: 'hemrib', part: 'border', d: `M ${P(X(-128), hemY)} L ${P(X(128), hemY)} L ${P(X(122), hemY + ribH)} L ${P(X(-122), hemY + ribH)} Z`, fill: s.colour2, stroke: ST, fabric: true });
  out.push(line('hemrib-l', 'border', Array.from({ length: 15 }, (_, i) => { const x = X(-120 + (240 * (i + 0.5)) / 15); return `M ${P(x, hemY + 4)} L ${P(x, hemY + ribH - 4)}`; }).join(' '), 0.7));
  if (view === 'front') {
    // hood standing behind the neck, with the face opening cut out
    out.push({ id: 'hood', part: 'collar', fabric: true, fill: s.colour, stroke: ST,
      d: `M ${P(CX - 42, N + 2)} C ${P(CX - 92, 108)} ${P(CX - 84, 28)} ${P(CX, 20)} C ${P(CX + 84, 28)} ${P(CX + 92, 108)} ${P(CX + 42, N + 2)} Q ${P(CX, N + 26)} ${P(CX - 42, N + 2)} Z `
        + `M ${P(CX + 26, N - 4)} C ${P(CX + 58, 100)} ${P(CX + 50, 50)} ${P(CX, 44)} C ${P(CX - 50, 50)} ${P(CX - 58, 100)} ${P(CX - 26, N - 4)} Q ${P(CX, N + 10)} ${P(CX + 26, N - 4)} Z` });
    out.push(stitch('hood-st', 'collar', `M ${P(CX - 34, N - 2)} C ${P(CX - 70, 98)} ${P(CX - 64, 36)} ${P(CX, 32)} C ${P(CX + 64, 36)} ${P(CX + 70, 98)} ${P(CX + 34, N - 2)}`));
    // drawstrings with tips
    out.push(line('strings', 'collar', `M ${P(CX - 14, N + 12)} Q ${P(CX - 20, N + 50)} ${P(CX - 16, N + 86)} M ${P(CX + 14, N + 12)} Q ${P(CX + 22, N + 50)} ${P(CX + 18, N + 80)}`, 2.2));
    out.push({ id: 'aglets', part: 'collar', d: `M ${P(CX - 18, N + 84)} L ${P(CX - 14, N + 84)} L ${P(CX - 14, N + 100)} L ${P(CX - 18, N + 100)} Z M ${P(CX + 16, N + 78)} L ${P(CX + 20, N + 78)} L ${P(CX + 20, N + 94)} L ${P(CX + 16, N + 94)} Z`, fill: s.accent, stroke: ST });
    if (cut === 'zip_up') {
      out.push(line('zip', 'top', `M ${P(CX, N + 16)} L ${P(CX, hemY + ribH)}`, 2.4));
      out.push(stitch('zip-st', 'top', `M ${P(CX - 6, N + 18)} L ${P(CX - 6, hemY + ribH)} M ${P(CX + 6, N + 18)} L ${P(CX + 6, hemY + ribH)}`, 0.9));
      out.push({ id: 'zippull', part: 'top', d: `M ${P(CX - 4, N + 20)} L ${P(CX + 4, N + 20)} L ${P(CX + 3, N + 40)} L ${P(CX - 3, N + 40)} Z`, fill: '#9AA0A6', stroke: ST });
      for (const sd of [-1, 1] as const) {
        out.push({ id: `pocket${sd}`, part: 'border', d: `M ${P(CX + sd * 14, 330)} L ${P(CX + sd * 70 * w, 316)} L ${P(CX + sd * 98 * w, 400)} L ${P(CX + sd * 98 * w, hemY - 6)} L ${P(CX + sd * 14, hemY - 6)} Z`, fill: s.colour, stroke: ST, fabric: true });
      }
      out.push(stitch('pocket-st', 'border', [-1, 1].map((sd) => `M ${P(CX + sd * 70 * w + sd * -4, 322)} L ${P(CX + sd * 92 * w, 398)}`).join(' ')));
    } else {
      out.push({ id: 'pocket', part: 'border', d: `M ${P(CX - 62 * w, 322)} L ${P(CX + 62 * w, 322)} L ${P(CX + 96 * w, 372)} L ${P(CX + 96 * w, hemY - 6)} L ${P(CX - 96 * w, hemY - 6)} L ${P(CX - 96 * w, 372)} Z`, fill: s.colour, stroke: ST, fabric: true });
      out.push(stitch('pocket-st', 'border', `M ${P(CX - 56 * w, 328)} L ${P(CX + 56 * w, 328)} M ${P(CX - 88 * w, 376)} L ${P(CX - 88 * w, hemY - 12)} L ${P(CX + 88 * w, hemY - 12)} L ${P(CX + 88 * w, 376)}`));
    }
  } else {
    // hood lying down the back, with its centre seam
    out.push({ id: 'hood', part: 'collar', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX - 50, N)} Q ${P(CX - 82, 190)} ${P(CX, 246)} Q ${P(CX + 82, 190)} ${P(CX + 50, N)} Q ${P(CX, N - 12)} ${P(CX - 50, N)} Z` });
    out.push(stitch('hood-st', 'collar', `M ${P(CX, N - 4)} L ${P(CX, 240)}`));
  }
  return out;
}

function tee(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  const fitx = fitOf(s);
  const cut = cutOf(s);
  const baby = cut === 'baby_tee';
  const w = baby ? 0.72 : fitx.w;
  const hemY = baby ? 318 : fitx.boxy ? 410 : 452;
  const nh = baby ? 30 : 36;
  const shX = baby ? 100 : 128, shY = baby ? 156 : 178, armX = baby ? 104 : 134, armY = baby ? 226 : 264, hemX = baby ? 98 : 132;
  const vee = cut === 'v_neck' && view === 'front';
  const neck = view === 'back' ? `Q ${P(CX, N + 10)} ${P(CX - nh, N)}` : vee ? `L ${P(CX, N + 70)} L ${P(CX - nh, N)}` : `Q ${P(CX, N + 42)} ${P(CX - nh, N)}`;
  const out: Part[] = [];
  for (const sd of [-1, 1] as const) {
    out.push({ id: `sleeve${sd}`, part: 'sleeves', fill: s.colour, stroke: ST, fabric: true,
      d: baby ? dropSleeve(sd, 1, shX, shY, armX, armY, 140, 222, 112, 240, 10) : dropSleeve(sd, w, shX, shY, armX, armY, 204, 304, 156, 330, 20) });
    out.push(stitch(`sl-hem${sd}`, 'sleeves', baby
      ? `M ${P(CX + sd * 136, 226)} L ${P(CX + sd * 112, 238)}`
      : `M ${P(CX + sd * 200 * w, 296)} L ${P(CX + sd * 154 * w, 320)}`));
  }
  out.push({ id: 'body', part: 'top', fill: s.colour, stroke: ST, fabric: true, d: boxyBody(w, nh, shY, shX, armX, armY, hemX, hemY, neck) });
  out.push(stitch('hem-st', 'top', `M ${P(CX - hemX * w + 4, hemY - 9)} L ${P(CX + hemX * w - 4, hemY - 9)}`));
  // neck rib band
  const rib = view === 'back'
    ? `M ${P(CX - nh - 9, N - 3)} Q ${P(CX, N + 16)} ${P(CX + nh + 9, N - 3)} L ${P(CX + nh, N)} Q ${P(CX, N + 10)} ${P(CX - nh, N)} Z`
    : vee ? `M ${P(CX - nh - 9, N - 3)} L ${P(CX, N + 84)} L ${P(CX + nh + 9, N - 3)} L ${P(CX + nh, N)} L ${P(CX, N + 70)} L ${P(CX - nh, N)} Z`
    : `M ${P(CX - nh - 9, N - 3)} Q ${P(CX, N + 58)} ${P(CX + nh + 9, N - 3)} L ${P(CX + nh, N)} Q ${P(CX, N + 42)} ${P(CX - nh, N)} Z`;
  out.push({ id: 'neckrib', part: 'collar', fill: s.colour2 === s.colour ? s.colour : s.colour, stroke: ST, fabric: true, d: rib });
  // graphic print area (front chest, big back print)
  const gx = baby ? 46 : 74 * w, gy0 = view === 'front' ? (baby ? 196 : 212) : 190, gy1 = view === 'front' ? (baby ? 270 : 326) : 380;
  out.push({ id: 'graphic', part: 'border', fill: s.colour, stroke: '#00000033', dash: '6 5', d: `M ${P(CX - gx, gy0)} L ${P(CX + gx, gy0)} L ${P(CX + gx, gy1)} L ${P(CX - gx, gy1)} Z` });
  return out;
}

function jacket(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  const { w } = fitOf(s);
  const cut = cutOf(s);
  const hemY = cut === 'blazer' ? 360 : 328;
  const X = (dx: number) => CX + dx * w;
  const out: Part[] = [];
  for (const sd of [-1, 1] as const) {
    const cx = (a: number) => CX + sd * a * w;
    out.push({ id: `sleeve${sd}`, part: 'sleeves', fill: s.colour, stroke: ST, fabric: true, d: dropSleeve(sd, w, 112, 158, 118, 236, 186, 430, 146, 440, 26) });
    out.push({ id: `cuff${sd}`, part: 'sleeves', fill: cut === 'bomber' ? s.colour2 : s.colour, stroke: ST, fabric: true, d: `M ${P(cx(186), 430)} L ${P(cx(188), 456)} L ${P(cx(150), 466)} L ${P(cx(146), 440)} Z` });
    out.push(stitch(`sl-st${sd}`, 'sleeves', `M ${P(cx(116), 166)} Q ${P(cx(140), 300)} ${P(cx(176), 424)}`));
  }
  const neck = view === 'front' ? `Q ${P(CX, N + 30)} ${P(CX - 30, N)}` : `Q ${P(CX, N + 8)} ${P(CX - 30, N)}`;
  out.push({ id: 'body', part: 'top', fill: s.colour, stroke: ST, fabric: true, d: boxyBody(w, 30, 158, 112, 118, 236, 116, hemY, neck) });
  // waistband / hem band
  out.push({ id: 'band', part: 'border', fill: cut === 'bomber' ? s.colour2 : s.colour, stroke: ST, fabric: true, d: `M ${P(X(-116), hemY)} L ${P(X(116), hemY)} L ${P(X(112), hemY + 26)} L ${P(X(-112), hemY + 26)} Z` });
  if (cut === 'bomber') out.push(line('band-rib', 'border', Array.from({ length: 16 }, (_, i) => { const x = X(-110 + (220 * (i + 0.5)) / 16); return `M ${P(x, hemY + 4)} L ${P(x, hemY + 22)}`; }).join(' '), 0.7));
  else out.push(stitch('band-st', 'border', `M ${P(X(-112), hemY + 6)} L ${P(X(112), hemY + 6)} M ${P(X(-110), hemY + 20)} L ${P(X(110), hemY + 20)}`));
  if (view === 'front') {
    out.push(line('opening', 'top', `M ${P(CX, N + 26)} L ${P(CX, hemY + 26)}`, 1.6));
    if (cut === 'bomber') {
      out.push({ id: 'collar', part: 'collar', fill: s.colour2, stroke: ST, fabric: true, d: `M ${P(CX - 40, N - 6)} Q ${P(CX, N + 44)} ${P(CX + 40, N - 6)} L ${P(CX + 30, N)} Q ${P(CX, N + 30)} ${P(CX - 30, N)} Z` });
      out.push({ id: 'zippull', part: 'border', d: `M ${P(CX - 4, N + 34)} L ${P(CX + 4, N + 34)} L ${P(CX + 3, N + 54)} L ${P(CX - 3, N + 54)} Z`, fill: '#9AA0A6', stroke: ST });
      out.push({ id: 'sleevepocket', part: 'border', d: `M ${P(CX - 172 * w, 210)} L ${P(CX - 146 * w, 204)} L ${P(CX - 142 * w, 238)} L ${P(CX - 166 * w, 244)} Z`, fill: s.colour, stroke: ST, fabric: true });
      out.push(stitch('welt', 'border', [-1, 1].map((sd) => `M ${P(CX + sd * 40, 290)} L ${P(CX + sd * 74 * w, 250)}`).join(' '), 1.4));
    } else if (cut === 'blazer') {
      for (const sd of [-1, 1] as const) {
        out.push({ id: `lapel${sd}`, part: 'collar', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX + sd * 30, N)} L ${P(CX + sd * 52, N - 2)} L ${P(CX + sd * 60, N + 26)} L ${P(CX + sd * 46, N + 34)} L ${P(CX + sd * 70, N + 52)} L ${P(CX + sd * 2, 280)} L ${P(CX + sd * 2, N + 26)} Z` });
        out.push({ id: `flap${sd}`, part: 'border', d: `M ${P(CX + sd * 40, 300)} L ${P(CX + sd * 92 * w, 300)} L ${P(CX + sd * 92 * w, 314)} L ${P(CX + sd * 40, 314)} Z`, fill: s.colour, stroke: ST, fabric: true });
      }
      out.push({ id: 'buttons', part: 'border', d: circle(CX - 10, 300, 5), fill: s.accent, stroke: ST });
    } else {
      for (const sd of [-1, 1] as const) {
        out.push({ id: `collar${sd}`, part: 'collar', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX + sd * 4, N + 26)} L ${P(CX + sd * 30, N - 6)} L ${P(CX + sd * 70, N + 6)} L ${P(CX + sd * 40, N + 60)} Z` });
        out.push({ id: `chest${sd}`, part: 'border', d: `M ${P(CX + sd * 30, 214)} L ${P(CX + sd * 86 * w, 214)} L ${P(CX + sd * 86 * w, 268)} L ${P(CX + sd * 58 * w, 278)} L ${P(CX + sd * 30, 268)} Z`, fill: s.colour, stroke: ST, fabric: true });
        out.push({ id: `flap${sd}`, part: 'border', d: `M ${P(CX + sd * 28, 206)} L ${P(CX + sd * 88 * w, 206)} L ${P(CX + sd * 88 * w, 226)} L ${P(CX + sd * 58 * w, 236)} L ${P(CX + sd * 28, 226)} Z`, fill: s.colour, stroke: ST, fabric: true });
      }
      out.push(stitch('yoke', 'top', `M ${P(X(-112), 190)} L ${P(CX - 30, 196)} M ${P(CX + 30, 196)} L ${P(X(112), 190)} M ${P(CX - 46, 300)} L ${P(CX - 46, hemY)} M ${P(CX + 46, 300)} L ${P(CX + 46, hemY)}`));
      out.push({ id: 'buttons', part: 'border', d: [0, 1, 2, 3].map((i) => circle(CX - 8, N + 50 + i * 52, 4.5)).join(''), fill: s.accent, stroke: ST });
    }
  } else {
    if (cut === 'bomber') out.push({ id: 'collar', part: 'collar', fill: s.colour2, stroke: ST, fabric: true, d: `M ${P(CX - 40, N - 8)} Q ${P(CX, N + 10)} ${P(CX + 40, N - 8)} L ${P(CX + 30, N)} Q ${P(CX, N + 8)} ${P(CX - 30, N)} Z` });
    else out.push({ id: 'collar', part: 'collar', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX - 30, N)} L ${P(CX - 62, N + 6)} L ${P(CX - 50, N + 40)} Q ${P(CX, N + 48)} ${P(CX + 50, N + 40)} L ${P(CX + 62, N + 6)} L ${P(CX + 30, N)} Q ${P(CX, N + 8)} ${P(CX - 30, N)} Z` });
    if (cut === 'denim') out.push(stitch('backyoke', 'top', `M ${P(X(-112), 200)} L ${P(CX, 224)} L ${P(X(112), 200)} M ${P(CX - 50, 240)} L ${P(CX - 56, hemY)} M ${P(CX + 50, 240)} L ${P(CX + 56, hemY)}`));
  }
  return out;
}

function corset(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  const cut = cutOf(s);
  const top = view === 'back'
    ? `L ${P(CX + 84, 206)} L ${P(CX - 84, 206)}`
    : cut === 'straight' ? `L ${P(CX + 84, 196)} L ${P(CX - 84, 196)}`
    : cut === 'plunge' ? `L ${P(CX + 84, 192)} Q ${P(CX + 34, 198)} ${P(CX, 262)} Q ${P(CX - 34, 198)} ${P(CX - 84, 192)}`
    : `L ${P(CX + 84, 196)} Q ${P(CX + 60, 172)} ${P(CX + 30, 188)} Q ${P(CX + 10, 198)} ${P(CX, 214)} Q ${P(CX - 10, 198)} ${P(CX - 30, 188)} Q ${P(CX - 60, 172)} ${P(CX - 84, 196)}`;
  const bottom = view === 'front' ? `L ${P(CX - 72, 324)} L ${P(CX, 354)} L ${P(CX + 72, 324)}` : `L ${P(CX - 72, 332)} Q ${P(CX, 340)} ${P(CX + 72, 332)}`;
  const out: Part[] = [];
  out.push({ id: 'body', part: 'top', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX - 84, view === 'back' ? 206 : cut === 'plunge' ? 192 : 196)} ${bottom} ${top} Z` });
  // boning channels
  const bones = [-60, -36, 36, 60];
  out.push(stitch('bones', 'top', bones.map((x) => `M ${P(CX + x, view === 'back' ? 212 : 200 + Math.abs(x) * -0.05)} L ${P(CX + x * 0.86, view === 'front' ? 324 + (72 - Math.abs(x)) * 0.3 : 332)}`).join(' '), 1));
  // straps
  for (const sd of [-1, 1] as const) {
    const sy = view === 'back' ? 206 : cut === 'straight' ? 196 : 186;
    out.push({ id: `strap${sd}`, part: 'collar', fill: s.colour, stroke: ST, d: `M ${P(CX + sd * 58, sy + 2)} L ${P(CX + sd * 48, N + 6)} L ${P(CX + sd * 54, N + 6)} L ${P(CX + sd * 64, sy + 2)} Z` });
  }
  // lacing panel: centre front (busk) or full lace-up back
  if (view === 'front') {
    const y0 = cut === 'plunge' ? 262 : cut === 'straight' ? 196 : 214;
    out.push({ id: 'lacing', part: 'border', fill: s.colour2, stroke: ST, fabric: true, d: `M ${P(CX - 9, y0)} L ${P(CX + 9, y0)} L ${P(CX + 9, 349)} L ${P(CX, 354)} L ${P(CX - 9, 349)} Z` });
    out.push({ id: 'hooks', part: 'border', d: Array.from({ length: 5 }, (_, i) => circle(CX, y0 + 12 + i * ((340 - y0) / 5), 2.4)).join(''), fill: s.accent, stroke: ST });
  } else {
    out.push({ id: 'lacing', part: 'border', fill: s.colour2, stroke: ST, fabric: true, d: `M ${P(CX - 16, 206)} L ${P(CX + 16, 206)} L ${P(CX + 16, 338)} L ${P(CX - 16, 338)} Z` });
    let d = '';
    for (let i = 0; i < 7; i++) { const y = 214 + i * 18; d += `M ${P(CX - 12, y)} L ${P(CX + 12, y + 16)} M ${P(CX + 12, y)} L ${P(CX - 12, y + 16)} `; }
    out.push(line('laces', 'border', d, 1.2));
  }
  return out;
}

/* ------------------------------------------------------------ bottoms */

function waistband(s: GarmentSpec, y: number, half: number, view: 'front' | 'back', jeans: boolean): Part[] {
  const out: Part[] = [{ id: 'waistband', part: 'collar', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX - half, y)} L ${P(CX + half, y)} L ${P(CX + half + 2, y + 26)} L ${P(CX - half - 2, y + 26)} Z` }];
  out.push(stitch('wb-st', 'collar', `M ${P(CX - half + 2, y + 5)} L ${P(CX + half - 2, y + 5)} M ${P(CX - half, y + 21)} L ${P(CX + half, y + 21)}`, 0.9));
  const loops = view === 'front' ? [-0.86, -0.48, 0.48, 0.86] : [-0.7, 0, 0.7];
  out.push({ id: 'loops', part: 'collar', fill: s.colour, stroke: ST, d: loops.map((k) => `M ${P(CX + k * half - 4, y - 4)} L ${P(CX + k * half + 4, y - 4)} L ${P(CX + k * half + 4, y + 30)} L ${P(CX + k * half - 4, y + 30)} Z`).join(' ') });
  if (view === 'front') out.push({ id: 'button', part: 'collar', d: circle(CX + (jeans ? 6 : 4), y + 13, 5), fill: jeans ? '#B08D57' : s.accent, stroke: ST });
  return out;
}

function legs(s: GarmentSpec, kind: 'cargo' | 'jeans', view: 'front' | 'back'): Part[] {
  const cut = cutOf(s);
  const topY = 348, crotchY = 444, hemY = 742;
  const out: Part[] = [];
  for (const sd of [-1, 1] as const) {
    const X = (dx: number) => CX + sd * dx;
    let outer: string, hemOut: number, hemIn: number, inner: string;
    if (kind === 'cargo' && cut === 'parachute') {
      hemOut = 118; hemIn = 44;
      outer = `C ${P(X(146), 470)} ${P(X(150), 640)} ${P(X(128), 712)} L ${P(X(hemOut), hemY)}`;
      inner = `L ${P(X(hemIn), hemY)} L ${P(X(34), 712)} C ${P(X(18), 640)} ${P(X(8), 520)} ${P(X(6), crotchY)}`;
    } else if (kind === 'cargo') {
      hemOut = 142; hemIn = 26;
      outer = `Q ${P(X(140), 520)} ${P(X(hemOut), hemY)}`;
      inner = `Q ${P(X(84), hemY + 8)} ${P(X(hemIn), hemY)} L ${P(X(6), crotchY)}`;
    } else if (cut === 'barrel') {
      hemOut = 112; hemIn = 40;
      outer = `C ${P(X(140), 470)} ${P(X(160), 610)} ${P(X(hemOut), hemY)}`;
      inner = `Q ${P(X(76), hemY + 6)} ${P(X(hemIn), hemY)} C ${P(X(20), 640)} ${P(X(-6), 540)} ${P(X(6), crotchY)}`;
    } else if (cut === 'flare') {
      hemOut = 150; hemIn = 18;
      outer = `C ${P(X(104), 470)} ${P(X(98), 560)} ${P(X(104), 600)} Q ${P(X(126), 680)} ${P(X(hemOut), hemY)}`;
      inner = `Q ${P(X(84), hemY + 8)} ${P(X(hemIn), hemY)} Q ${P(X(36), 640)} ${P(X(34), 600)} L ${P(X(6), crotchY)}`;
    } else {
      hemOut = 150; hemIn = 30;
      outer = `Q ${P(X(126), 520)} ${P(X(hemOut), hemY)}`;
      inner = `Q ${P(X(90), hemY + 8)} ${P(X(hemIn), hemY)} L ${P(X(6), crotchY)}`;
    }
    out.push({ id: `leg${sd}`, part: 'bottom', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(X(2), topY)} L ${P(X(98), topY)} ${outer} ${inner} Z` });
    // hem finish
    if (kind === 'cargo' && cut === 'parachute') out.push(line(`toggle${sd}`, 'bottom', `M ${P(X(hemIn + 4), hemY - 8)} L ${P(X(hemOut - 4), hemY - 8)} M ${P(X(80), hemY - 8)} L ${P(X(76), hemY + 16)} M ${P(X(86), hemY - 8)} L ${P(X(92), hemY + 14)}`, 1.4));
    else out.push(stitch(`hem${sd}`, 'bottom', `M ${P(X(hemIn + 2), hemY - 12)} Q ${P(X((hemIn + hemOut) / 2), hemY - 6)} ${P(X(hemOut - 2), hemY - 12)}`));
    // outer seam top-stitching
    out.push(stitch(`seam${sd}`, 'bottom', `M ${P(X(94), topY + 6)} Q ${P(X(kind === 'cargo' ? 134 : 120), 520)} ${P(X(hemOut - 6), hemY - 14)}`, 0.9));
    if (view === 'front') {
      out.push(stitch(`scoop${sd}`, 'bottom', `M ${P(X(42), topY)} Q ${P(X(50), 392)} ${P(X(98), 398)}`, 1.1));
      if (kind === 'jeans' && sd === 1) out.push(stitch('coin', 'bottom', `M ${P(X(66), topY + 8)} L ${P(X(90), topY + 8)} L ${P(X(90), topY + 34)} L ${P(X(70), topY + 36)}`, 0.9));
    }
    // pockets: cargo flap pockets on the thigh, jeans back patch pockets
    if (kind === 'cargo') {
      const px0 = cut === 'parachute' ? 106 : 104, px1 = cut === 'parachute' ? 146 : 142;
      out.push({ id: `cargo${sd}`, part: 'border', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(X(px0), 480)} L ${P(X(px1), 478)} L ${P(X(px1 + 2), 580)} L ${P(X(px0 + 2), 584)} Z` });
      out.push({ id: `flap${sd}`, part: 'border', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(X(px0 - 3), 470)} L ${P(X(px1 + 1), 468)} L ${P(X(px1 + 2), 492)} L ${P(X(px0 - 2), 494)} Z` });
      out.push(stitch(`cargo-st${sd}`, 'border', `M ${P(X(px0 + 4), 500)} L ${P(X(px0 + 6), 576)} M ${P(X(px1 - 4), 498)} L ${P(X(px1 - 2), 574)} M ${P(X((px0 + px1) / 2), 498)} L ${P(X((px0 + px1) / 2 + 1), 578)}`, 0.9));
      out.push({ id: `snap${sd}`, part: 'border', d: circle(X((px0 + px1) / 2), 484, 3), fill: s.accent, stroke: ST });
    } else if (view === 'back') {
      out.push({ id: `bpocket${sd}`, part: 'border', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(X(30), 396)} L ${P(X(86), 392)} L ${P(X(84), 446)} L ${P(X(58), 462)} L ${P(X(34), 450)} Z` });
      out.push(stitch(`bpocket-st${sd}`, 'border', `M ${P(X(36), 402)} L ${P(X(80), 398)} L ${P(X(78), 442)} L ${P(X(58), 455)} L ${P(X(40), 445)} Z`, 0.9));
    }
  }
  if (view === 'front') out.push(stitch('fly', 'bottom', `M ${P(CX - 4, topY)} L ${P(CX - 4, 420)} Q ${P(CX - 4, 432)} ${P(CX + 6, 438)} M ${P(CX + 18, topY)} L ${P(CX + 18, 410)} Q ${P(CX + 16, 430)} ${P(CX + 4, 440)}`));
  else if (kind === 'jeans') out.push(stitch('yoke', 'bottom', `M ${P(CX - 98, 372)} L ${P(CX, 392)} L ${P(CX + 98, 372)}`));
  if (kind === 'jeans' && view === 'front') {
    // a flat sketch of jeans: the border part is the front pockets
    for (const sd of [-1, 1] as const) out.push({ id: `fpocket${sd}`, part: 'border', fill: s.colour2, stroke: ST, fabric: true, opacity: 0.9, d: `M ${P(CX + sd * 44, topY)} Q ${P(CX + sd * 52, 390)} ${P(CX + sd * 98, 396)} L ${P(CX + sd * 98, topY)} Z` });
  }
  return out;
}

function miniSkirt(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  const cut = cutOf(s);
  const topY = 340, hemY = 478;
  const out: Part[] = [];
  out.push({ id: 'waistband', part: 'collar', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX - 88, topY - 24)} L ${P(CX + 88, topY - 24)} L ${P(CX + 90, topY)} L ${P(CX - 90, topY)} Z` });
  out.push(stitch('wb-st', 'collar', `M ${P(CX - 86, topY - 19)} L ${P(CX + 86, topY - 19)}`, 0.9));
  const half = cut === 'pleated' ? 140 : 128;
  let hem: string;
  if (cut === 'pleated') {
    const n = 12; hem = '';
    for (let i = n - 1; i >= 0; i--) { const x = CX - half + (2 * half * i) / n; hem += `L ${P(x + (2 * half) / n * 0.5, hemY + 8)} L ${P(x, hemY)} `; }
  } else hem = `Q ${P(CX, hemY + (cut === 'wrap' ? 4 : 12))} ${P(CX - half, hemY - (cut === 'wrap' ? 22 : 0))}`;
  out.push({ id: 'skirt', part: 'bottom', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX - 90, topY)} L ${P(CX + 90, topY)} L ${P(CX + half, hemY)} ${hem} Z` });
  if (cut === 'pleated') {
    const n = 12;
    out.push(line('pleats', 'bottom', Array.from({ length: n - 1 }, (_, i) => { const k = (i + 1) / n; return `M ${P(CX - 90 + 180 * k, topY + 2)} L ${P(CX - half + 2 * half * k, hemY)}`; }).join(' '), 1));
  } else if (cut === 'wrap' && view === 'front') {
    out.push(line('wrap', 'bottom', `M ${P(CX + 70, topY)} Q ${P(CX + 20, 410)} ${P(CX - 40, hemY + 2)}`, 1.6));
    out.push({ id: 'tie', part: 'border', fill: s.colour2, stroke: ST, d: `M ${P(CX + 70, topY + 2)} L ${P(CX + 92, topY + 50)} L ${P(CX + 82, topY + 54)} L ${P(CX + 64, topY + 8)} Z M ${P(CX + 74, topY + 2)} L ${P(CX + 108, topY + 40)} L ${P(CX + 100, topY + 46)} L ${P(CX + 70, topY + 8)} Z` });
  } else {
    out.push(stitch('seams', 'bottom', `M ${P(CX - 40, topY + 2)} L ${P(CX - 58, hemY + 4)} M ${P(CX + 40, topY + 2)} L ${P(CX + 58, hemY + 4)}`));
    if (view === 'back') out.push(line('zip', 'bottom', `M ${P(CX, topY)} L ${P(CX, topY + 70)}`, 1.6));
  }
  // contrast hem stripe (tennis style) on all cuts but the wrap
  if (cut !== 'wrap') out.push({ id: 'hemband', part: 'border', fill: s.colour2, stroke: ST, d: `M ${P(CX - half * 0.94, hemY - 22)} L ${P(CX + half * 0.94, hemY - 22)} L ${P(CX + half * 0.97, hemY - 12)} L ${P(CX - half * 0.97, hemY - 12)} Z` });
  return out;
}

function slipDress(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  const cut = cutOf(s);
  const waist = 318, hemY = 664;
  const out: Part[] = [];
  const topEdge = view === 'back' ? `L ${P(CX + 74, 206)} Q ${P(CX, 236)} ${P(CX - 74, 206)}`
    : cut === 'cowl' ? `L ${P(CX + 76, 198)} Q ${P(CX, 232)} ${P(CX - 76, 198)}`
    : `L ${P(CX + 76, 196)} L ${P(CX, 256)} L ${P(CX - 76, 196)}`;
  out.push({ id: 'bodice', part: 'top', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX - 76, view === 'back' ? 206 : 196)} Q ${P(CX - 82, 260)} ${P(CX - 64, waist)} L ${P(CX + 64, waist)} Q ${P(CX + 82, 260)} ${P(CX + 76, view === 'back' ? 206 : 196)} ${topEdge} Z` });
  if (cut === 'cowl' && view === 'front') out.push(line('cowl', 'top', `M ${P(CX - 64, 206)} Q ${P(CX, 252)} ${P(CX + 64, 206)} M ${P(CX - 48, 214)} Q ${P(CX, 268)} ${P(CX + 48, 214)}`, 1));
  out.push({ id: 'skirt', part: 'bottom', fill: s.colour, stroke: ST, fabric: true, d: `M ${P(CX - 64, waist)} Q ${P(CX - 96, 480)} ${P(CX - 112, hemY)} Q ${P(CX, hemY + 16)} ${P(CX + 112, hemY)} Q ${P(CX + 96, 480)} ${P(CX + 64, waist)} Z` });
  out.push(line('drape', 'bottom', [-0.6, -0.2, 0.25, 0.6].map((k) => `M ${P(CX + k * 58, waist + 30)} Q ${P(CX + k * 76, 500)} ${P(CX + k * 100, hemY + 4)}`).join(' '), 0.9));
  out.push(line('slit', 'bottom', `M ${P(CX + 96, hemY - 2)} L ${P(CX + 88, 560)}`, 1.2));
  for (const sd of [-1, 1] as const) {
    const sy = view === 'back' ? 206 : cut === 'cowl' ? 198 : 196;
    out.push({ id: `strap${sd}`, part: 'collar', fill: s.colour, stroke: ST, d: `M ${P(CX + sd * 70, sy + 2)} L ${P(CX + sd * 50, N + 6)} L ${P(CX + sd * 55, N + 6)} L ${P(CX + sd * 75, sy + 2)} Z` });
  }
  // lace trim on the neckline and the hem
  const neckLace = view === 'front' && cut === 'v_neck'
    ? `M ${P(CX - 76, 196)} L ${P(CX, 256)} L ${P(CX + 76, 196)} L ${P(CX + 74, 208)} L ${P(CX, 270)} L ${P(CX - 74, 208)} Z`
    : `M ${P(CX - 76, 200)} Q ${P(CX, view === 'back' ? 232 : 228)} ${P(CX + 76, 200)} L ${P(CX + 74, 212)} Q ${P(CX, view === 'back' ? 246 : 242)} ${P(CX - 74, 212)} Z`;
  out.push({ id: 'lace', part: 'border', fill: s.colour2, stroke: ST, opacity: 0.92, d: `${neckLace} M ${P(CX - 111, hemY - 14)} Q ${P(CX, hemY + 2)} ${P(CX + 111, hemY - 14)} L ${P(CX + 112, hemY)} Q ${P(CX, hemY + 16)} ${P(CX - 112, hemY)} Z` });
  return out;
}

/** Build a street garment. Parts carry their PartKey, like the traditional engine. */
export function buildStreet(s: GarmentSpec, view: 'front' | 'back'): Part[] {
  switch (s.template) {
    case 'hoodie': return hoodie(s, view);
    case 'tee_oversized': return tee(s, view);
    case 'jacket': return jacket(s, view);
    case 'corset': return corset(s, view);
    case 'cargo': return [...legs(s, 'cargo', view), ...waistband(s, 322, 98, view, false)];
    case 'wide_jeans': return [...legs(s, 'jeans', view), ...waistband(s, 322, 98, view, true)];
    case 'mini_skirt': return miniSkirt(s, view);
    case 'slip_dress': return slipDress(s, view);
    default: return [];
  }
}

/** Part names in streetwear words. */
export function streetPartName(t: TemplateId, k: PartKey, cut?: string): string | null {
  const M: Partial<Record<TemplateId, Partial<Record<PartKey, string>>>> = {
    hoodie: { top: 'Body', sleeves: 'Sleeves & cuffs', collar: 'Hood', border: cut === 'zip_up' ? 'Pockets & rib' : 'Kangaroo pocket & rib' },
    tee_oversized: { top: 'Body', sleeves: 'Sleeves', collar: 'Neck rib', border: 'Graphic print' },
    jacket: { top: 'Body', sleeves: 'Sleeves & cuffs', collar: cut === 'blazer' ? 'Lapels' : 'Collar', border: 'Pockets & hem band' },
    corset: { top: 'Corset', collar: 'Straps', border: 'Lacing' },
    cargo: { bottom: 'Cargo pants', collar: 'Waistband', border: 'Cargo pockets' },
    wide_jeans: { bottom: 'Jeans', collar: 'Waistband', border: 'Pockets' },
    mini_skirt: { bottom: 'Skirt', collar: 'Waistband', border: cut === 'wrap' ? 'Tie' : 'Hem stripe' },
    slip_dress: { top: 'Bodice', bottom: 'Skirt', collar: 'Straps', border: 'Lace trim' },
  };
  return M[t]?.[k] ?? null;
}

export const STREET_INK = INK;

/** Short description for the realistic-photo prompt. */
export function describeStreet(s: GarmentSpec): string {
  const cut = cutOf(s).replace(/_/g, ' ');
  const fit = STREET_FITS[s.template] ? `${s.fit ?? STREET_FITS[s.template]![0]} fit ` : '';
  const D: Partial<Record<TemplateId, string>> = {
    hoodie: `${fit}${cut} hoodie with hood, drawstrings, dropped shoulders and ribbed cuffs and hem`,
    tee_oversized: cut === 'baby_tee' ? 'fitted cropped baby tee' : `${fit}${cut} T-shirt with dropped shoulders and a ribbed neck`,
    jacket: `${fit}cropped ${cut} jacket`,
    corset: `${cut} corset top with boning and straps`,
    cargo: `${cut} cargo pants with flap pockets on the thighs`,
    wide_jeans: `${cut} jeans with top-stitching`,
    mini_skirt: `${cut} mini skirt`,
    slip_dress: `${cut} satin slip midi dress with thin straps and lace trim`,
  };
  return D[s.template] ?? s.template;
}

/** Gen-Z style packs: one tap sets the colours, print and fabric of the whole outfit. */
export interface StylePack { id: string; name: string; colour: string; colour2: string; accent: string; pattern: GarmentSpec['pattern']; fabric: GarmentSpec['fabric'] }
export const STYLE_PACKS: StylePack[] = [
  { id: 'y2k', name: 'Y2K', colour: '#F4A7C4', colour2: '#C9B6F2', accent: '#FFFFFF', pattern: 'solid', fabric: 'velvet' },
  { id: 'street', name: 'Streetwear', colour: '#1E1E1E', colour2: '#9A9A96', accent: '#F26B1D', pattern: 'solid', fabric: 'cotton' },
  { id: 'grunge', name: 'Grunge', colour: '#5A1E22', colour2: '#2A2A2A', accent: '#1A1A1A', pattern: 'checks', fabric: 'cotton' },
  { id: 'clean', name: 'Clean girl', colour: '#EFE6D8', colour2: '#D9C7AE', accent: '#FFFFFF', pattern: 'solid', fabric: 'linen' },
  { id: 'desi', name: 'Desi street', colour: '#C2185B', colour2: '#C9A24D', accent: '#C9A24D', pattern: 'butti', fabric: 'cotton' },
];
