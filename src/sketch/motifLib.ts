/**
 * Design library for the 2D parts studio: overlay motifs drawn as clean vector shapes.
 * Every motif is built here from geometry (flowers, mandalas, stars, paisleys, leaves, jaali tiles and
 * border units), so nothing is copied from another brand's artwork and there is no licence to track.
 * Each motif lives in a 100 x 100 box centred on (50, 50) and is filled with one colour (even-odd rule).
 * placeMotifs() spreads a motif over a garment part in one of a dozen tailor's placements.
 */
import { Box } from './pathBox';

export type MotifCat = 'flower' | 'mandala' | 'star' | 'paisley' | 'leaf' | 'geometric' | 'border';
export interface LibMotif { id: string; name: string; cat: MotifCat; d: string }

export const MOTIF_CATS: { k: MotifCat | 'all'; label: string }[] = [
  { k: 'all', label: 'All' }, { k: 'flower', label: 'Flowers' }, { k: 'mandala', label: 'Mandalas' }, { k: 'paisley', label: 'Paisley' },
  { k: 'leaf', label: 'Leaves & vines' }, { k: 'star', label: 'Stars & sequins' }, { k: 'geometric', label: 'Jaali & geometric' }, { k: 'border', label: 'Borders' },
];

type P = [number, number];
const C = 50;
const f = (n: number) => (Math.round(n * 100) / 100).toString();
const rot = ([x, y]: P, a: number, c: P = [C, C]): P => [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)];
const pt = (p: P) => `${f(p[0])} ${f(p[1])}`;

/** circle as two arcs (works inside even-odd fills) */
export const circle = (cx: number, cy: number, r: number) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;
const ring = (cx: number, cy: number, r: number, w: number) => circle(cx, cy, r) + circle(cx, cy, r - w);

type PetalStyle = 'round' | 'pointed' | 'heart' | 'tear' | 'outline';
/** one petal pointing up from r0 to r1 (local coords, centre at 0,0), as cubic segments */
function petal(style: PetalStyle, r0: number, r1: number, w: number): P[][] {
  const L = r1 - r0;
  switch (style) {
    case 'round': return [[[0, -r0], [w, -r0], [w, -r1], [0, -r1]], [[0, -r1], [-w, -r1], [-w, -r0], [0, -r0]]];
    case 'pointed': return [[[0, -r0], [w, -r0 - L * 0.3], [w * 0.55, -r1 + L * 0.15], [0, -r1]], [[0, -r1], [-w * 0.55, -r1 + L * 0.15], [-w, -r0 - L * 0.3], [0, -r0]]];
    case 'tear': return [[[0, -r0], [w * 0.2, -r0 - L * 0.2], [w * 1.1, -r1], [0, -r1]], [[0, -r1], [-w * 1.1, -r1], [-w * 0.2, -r0 - L * 0.2], [0, -r0]]];
    case 'heart': return [
      [[0, -r0], [w, -r0 - L * 0.2], [w, -r1], [w * 0.45, -r1]],
      [[w * 0.45, -r1], [w * 0.15, -r1], [0, -r1 + L * 0.12], [0, -r1 + L * 0.12]],
      [[0, -r1 + L * 0.12], [0, -r1 + L * 0.12], [-w * 0.15, -r1], [-w * 0.45, -r1]],
      [[-w * 0.45, -r1], [-w, -r1], [-w, -r0 - L * 0.2], [0, -r0]],
    ];
    case 'outline': return petal('round', r0, r1, w);
  }
}
function petalPath(segs: P[][], a: number, c: P = [C, C]) {
  let d = `M${pt(rot(segs[0][0], a, c))}`;
  for (const s of segs) d += `C${pt(rot(s[1], a, c))} ${pt(rot(s[2], a, c))} ${pt(rot(s[3], a, c))}`;
  return d + 'Z';
}
function flower(n: number, style: PetalStyle, r0: number, r1: number, w: number, offset = 0, c: P = [C, C]) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = offset + (i / n) * Math.PI * 2;
    d += petalPath(petal(style, r0, r1, w), a, c);
    if (style === 'outline') d += petalPath(petal('round', r0 + 3, r1 - 3, Math.max(1, w - 3)), a, c);
  }
  return d;
}
function star(points: number, rIn: number, rOut: number, hole = 0) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? rIn : rOut;
    d += `${i ? 'L' : 'M'}${f(C + r * Math.cos(a))} ${f(C + r * Math.sin(a))}`;
  }
  d += 'Z';
  return hole ? d + circle(C, C, hole) : d;
}
function dotsRing(n: number, R: number, r: number, offset = 0, c: P = [C, C]) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = offset + (i / n) * Math.PI * 2;
    d += circle(c[0] + R * Math.sin(a), c[1] - R * Math.cos(a), r);
  }
  return d;
}
function polygon(n: number, r: number, offset = 0) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = offset + (i / n) * Math.PI * 2;
    d += `${i ? 'L' : 'M'}${f(C + r * Math.sin(a))} ${f(C - r * Math.cos(a))}`;
  }
  return d + 'Z';
}

/** paisley (kairi) outline: teardrop body with a curled tip, in the 100 box */
function paisleyBody(scale = 1, dx = 0, dy = 0) {
  const s = (x: number, y: number) => `${f(C + (x - C) * scale + dx)} ${f(C + (y - C) * scale + dy)}`;
  return `M${s(50, 88)}C${s(24, 88)} ${s(16, 62)} ${s(26, 46)}C${s(36, 30)} ${s(54, 26)} ${s(62, 12)}C${s(70, 20)} ${s(74, 30)} ${s(72, 40)}C${s(86, 50)} ${s(84, 88)} ${s(50, 88)}Z`;
}

function leafShape(len: number, w: number, a: number, cx = C, cy = C) {
  const tip: P = [0, -len], b: P = [0, 0];
  const p = (q: P) => { const [x, y] = q; return `${f(cx + x * Math.cos(a) - y * Math.sin(a))} ${f(cy + x * Math.sin(a) + y * Math.cos(a))}`; };
  return `M${p(b)}C${p([w, -len * 0.25])} ${p([w * 0.7, -len * 0.8])} ${p(tip)}C${p([-w * 0.7, -len * 0.8])} ${p([-w, -len * 0.25])} ${p(b)}Z`;
}
function stem(x1: number, y1: number, x2: number, y2: number, cx: number, cy: number, w = 1.6) {
  return `M${f(x1 - w)} ${f(y1)}Q${f(cx - w)} ${f(cy)} ${f(x2 - w)} ${f(y2)}L${f(x2 + w)} ${f(y2)}Q${f(cx + w)} ${f(cy)} ${f(x1 + w)} ${f(y1)}Z`;
}

const STYLE_NAME: Record<PetalStyle, string> = { round: 'round', pointed: 'pointed', heart: 'heart', tear: 'teardrop', outline: 'open' };

function build(): LibMotif[] {
  const out: LibMotif[] = [];
  const add = (id: string, name: string, cat: MotifCat, d: string) => out.push({ id, name, cat, d });

  // flowers: petal count x petal style x centre
  for (const n of [4, 5, 6, 8, 10, 12, 16]) {
    for (const style of ['round', 'pointed', 'heart', 'tear', 'outline'] as PetalStyle[]) {
      const w = Math.min(22, (Math.PI * 2 * 30) / n / 2.2);
      for (const centre of ['dot', 'ring'] as const) {
        const d = flower(n, style, 12, 46, w) + (centre === 'dot' ? circle(C, C, 9) : ring(C, C, 10, 4));
        add(`fl-${n}-${style}-${centre}`, `${n}-petal ${STYLE_NAME[style]} flower${centre === 'ring' ? ', ring centre' : ''}`, 'flower', d);
      }
    }
  }
  // lotus and rose specials
  add('fl-lotus-open', 'Open lotus', 'flower', flower(7, 'pointed', 6, 46, 12, -Math.PI * 0.46).replace(/^/, '') + circle(C, 58, 6));
  add('fl-rose', 'Rose', 'flower', flower(5, 'round', 6, 44, 18) + flower(5, 'round', 4, 28, 12, Math.PI / 5) + circle(C, C, 7));
  add('fl-marigold', 'Marigold', 'flower', flower(16, 'round', 20, 46, 7) + flower(12, 'round', 10, 32, 7, 0.2) + circle(C, C, 9));
  add('fl-jasmine', 'Jasmine', 'flower', flower(6, 'pointed', 4, 46, 13, 0.26) + circle(C, C, 6));

  // mandalas: ring count x inner and outer style
  const inner = [['dot', (n: number) => circle(C, C, 8) + dotsRing(n, 16, 3)], ['star', (n: number) => star(n / 2, 8, 18)], ['petal', (n: number) => flower(n / 2, 'round', 4, 18, 6)], ['ring', () => ring(C, C, 16, 3) + circle(C, C, 6)]] as const;
  const outer = [['petals', (n: number) => flower(n, 'pointed', 24, 48, 8)], ['hearts', (n: number) => flower(n, 'heart', 24, 47, 8)], ['beads', (n: number) => dotsRing(n, 38, 5) + ring(C, C, 30, 2)], ['rays', (n: number) => star(n, 30, 48, 0) + circle(C, C, 26)]] as const;
  for (const n of [8, 12, 16, 24]) {
    for (const [iname, ifn] of inner) {
      for (const [oname, ofn] of outer) {
        add(`md-${n}-${iname}-${oname}`, `${n}-point mandala, ${iname} centre, ${oname}`, 'mandala', ofn(n) + ifn(n));
      }
    }
  }
  // stars and sequins
  for (const p of [4, 5, 6, 8, 12]) {
    for (const [ri, rn] of [[0.38, 'fine'], [0.55, 'full']] as const) {
      for (const hole of [0, 8]) add(`st-${p}-${rn}-${hole ? 'o' : 's'}`, `${p}-point ${rn} star${hole ? ' with hole' : ''}`, 'star', star(p, 46 * ri, 46, hole));
    }
  }
  add('st-sequin', 'Sequin', 'star', ring(C, C, 40, 14) + circle(C, C, 6));
  add('st-mirror', 'Mirror (abhla)', 'star', ring(C, C, 46, 8) + circle(C, C, 30) + dotsRing(12, 42, 2.4));
  add('st-moon', 'Crescent moon', 'star', `M70 18A36 36 0 1 0 82 66A28 28 0 1 1 70 18Z`);
  add('st-sun', 'Sun', 'star', star(16, 30, 46) + circle(C, C, 22));
  add('st-dots3', 'Three dots', 'star', circle(50, 30, 10) + circle(32, 64, 10) + circle(68, 64, 10));

  // paisleys
  const pd = paisleyBody();
  add('pa-solid', 'Paisley', 'paisley', pd);
  add('pa-open', 'Open paisley', 'paisley', pd + paisleyBody(0.72, 1, 4));
  add('pa-dot', 'Paisley with dot', 'paisley', pd + paisleyBody(0.72, 1, 4) + circle(50, 64, 7));
  add('pa-flower', 'Paisley with flower', 'paisley', pd + paisleyBody(0.78, 1, 3) + flower(6, 'round', 2, 12, 5, 0, [50, 64]));
  add('pa-dots', 'Dotted paisley', 'paisley', pd + paisleyBody(0.8, 1, 3) + dotsRing(8, 10, 2.4, 0, [50, 64]));
  add('pa-double', 'Twin paisley', 'paisley', paisleyBody(0.5, -22, 0) + paisleyBody(0.5, -22, 0).replace(/(\d+(\.\d+)?) (\d+(\.\d+)?)/g, (_m, x, _a, y) => `${f(100 - +x)} ${f(+y)}`));
  add('pa-ring', 'Paisley in ring', 'paisley', ring(C, C, 48, 3) + paisleyBody(0.7));
  add('pa-mango', 'Mango (keri)', 'paisley', paisleyBody(0.95) + leafShape(16, 6, 0.6, 62, 14));
  add('pa-beads', 'Beaded paisley', 'paisley', paisleyBody(0.7) + dotsRing(16, 46, 2.2));
  add('pa-small-row', 'Small paisley pair', 'paisley', paisleyBody(0.45, -20, 10) + paisleyBody(0.45, 20, -10));
  add('pa-tilt', 'Tilted paisley', 'paisley', pd.replace(/(\d+(\.\d+)?) (\d+(\.\d+)?)/g, (_m, x, _a, y) => { const [a, b] = rot([+x - C, +y - C], 0.5); return `${f(a)} ${f(b)}`; }));
  add('pa-flame', 'Flame paisley', 'paisley', pd + leafShape(26, 6, 0, 50, 70));

  // leaves and vines
  for (const n of [1, 3, 5, 7]) {
    for (const bend of [0, 1]) {
      let d = stem(50, 92, 50, 12, bend ? 30 : 50, 52);
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const y = 80 - t * 60, side = i % 2 ? -1 : 1, x = bend ? 50 - 20 * 4 * t * (1 - t) : 50;
        d += leafShape(n === 1 ? 40 : 22 - t * 6, n === 1 ? 14 : 8, side * 1.0, x, y);
      }
      add(`lf-${n}-${bend ? 'curve' : 'straight'}`, `${n === 1 ? 'Single leaf' : `${n}-leaf sprig`}${bend ? ', curved' : ''}`, 'leaf', d);
    }
  }
  add('lf-vine', 'Vine scroll', 'leaf', stem(6, 70, 94, 30, 50, 90, 1.4) + leafShape(18, 7, -0.8, 30, 74) + leafShape(18, 7, 0.9, 64, 54) + circle(86, 34, 6));
  add('lf-fern', 'Fern', 'leaf', stem(50, 94, 50, 6, 50, 50, 1.2) + Array.from({ length: 8 }, (_, i) => leafShape(16 - i, 5, (i % 2 ? -1 : 1) * 1.2, 50, 86 - i * 10)).join(''));
  add('lf-peacock', 'Peacock feather', 'leaf', `M50 96L48 40L52 40Z` + paisleyBody(0.55, 0, -16).replace(/Z$/, 'Z') + circle(50, 30, 8) + circle(50, 30, 4));
  add('lf-tulsi', 'Tulsi sprig', 'leaf', stem(50, 94, 50, 20, 50, 60) + leafShape(20, 8, 0.7, 50, 70) + leafShape(20, 8, -0.7, 50, 56) + leafShape(18, 7, 0, 50, 26));

  // jaali and geometric tiles
  add('ge-quatrefoil', 'Quatrefoil', 'geometric', [0, 1, 2, 3].map((i) => circle(50 + 20 * Math.cos(i * Math.PI / 2), 50 + 20 * Math.sin(i * Math.PI / 2), 22)).join('') + circle(C, C, 8));
  add('ge-8star-square', 'Eight-point star tile', 'geometric', polygon(4, 46) + polygon(4, 46, Math.PI / 4) + circle(C, C, 12));
  add('ge-hex-ring', 'Hexagon ring', 'geometric', polygon(6, 46) + polygon(6, 34));
  add('ge-diamond', 'Diamond', 'geometric', polygon(4, 46));
  add('ge-diamond-open', 'Open diamond', 'geometric', polygon(4, 46) + polygon(4, 32) + polygon(4, 12));
  add('ge-ogee', 'Ogee', 'geometric', `M50 4C64 22 80 30 80 50C80 70 64 78 50 96C36 78 20 70 20 50C20 30 36 22 50 4Z` + `M50 22C58 34 66 40 66 50C66 60 58 66 50 78C42 66 34 60 34 50C34 40 42 34 50 22Z`);
  add('ge-chakra', 'Chakra', 'geometric', ring(C, C, 46, 5) + Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return `M${f(C + 8 * Math.cos(a - 0.04))} ${f(C + 8 * Math.sin(a - 0.04))}L${f(C + 41 * Math.cos(a))} ${f(C + 41 * Math.sin(a))}L${f(C + 8 * Math.cos(a + 0.04))} ${f(C + 8 * Math.sin(a + 0.04))}Z`; }).join('') + circle(C, C, 8));
  add('ge-kolam', 'Kolam dots', 'geometric', [20, 50, 80].flatMap((x) => [20, 50, 80].map((y) => circle(x, y, 5))).join('') + ring(C, C, 44, 3));
  add('ge-square-in', 'Squares in squares', 'geometric', polygon(4, 46, Math.PI / 4) + polygon(4, 36, Math.PI / 4) + polygon(4, 24, Math.PI / 4) + polygon(4, 14, Math.PI / 4));
  add('ge-trellis', 'Trellis cross', 'geometric', `M44 4H56V44H96V56H56V96H44V56H4V44H44Z` + circle(C, C, 6));
  add('ge-tri', 'Triangle', 'geometric', polygon(3, 48));
  add('ge-tri-open', 'Open triangle', 'geometric', polygon(3, 48) + polygon(3, 30));
  add('ge-octagon', 'Octagon', 'geometric', polygon(8, 46, Math.PI / 8) + polygon(8, 34, Math.PI / 8) + circle(C, C, 10));
  add('ge-flower-of-life', 'Seed of life', 'geometric', [ring(C, C, 20, 2.5), ...Array.from({ length: 6 }, (_, i) => ring(C + 20 * Math.cos(i * Math.PI / 3), C + 20 * Math.sin(i * Math.PI / 3), 20, 2.5))].join(''));

  // border units (made to repeat side by side)
  add('bo-temple', 'Temple border', 'border', `M0 96L14 70L26 70L50 18L74 70L86 70L100 96Z` + `M36 96L50 66L64 96Z`);
  add('bo-zigzag', 'Zig zag band', 'border', `M0 60L25 36L50 60L75 36L100 60V76L75 52L50 76L25 52L0 76Z`);
  add('bo-scallop', 'Scallop lace', 'border', `M0 40H100V56C100 76 80 86 75 86C70 86 50 76 50 56C50 76 30 86 25 86C20 86 0 76 0 56Z` + circle(25, 66, 6) + circle(75, 66, 6));
  add('bo-wave', 'Wave band', 'border', `M0 50C12 30 38 30 50 50C62 70 88 70 100 50V62C88 82 62 82 50 62C38 42 12 42 0 62Z`);
  add('bo-beads', 'Bead line', 'border', [10, 30, 50, 70, 90].map((x) => circle(x, 50, 7)).join('') + `M0 49H100V51H0Z`);
  add('bo-chevron', 'Chevron band', 'border', `M0 30L50 60L100 30V48L50 78L0 48Z`);
  add('bo-arches', 'Arches', 'border', `M4 96V50A21 21 0 0 1 46 50V96H38V52A13 13 0 0 0 12 52V96Z` + `M54 96V50A21 21 0 0 1 96 50V96H88V52A13 13 0 0 0 62 52V96Z`);
  add('bo-mango-row', 'Mango row', 'border', paisleyBody(0.42, -25, 0) + paisleyBody(0.42, 25, 0));
  add('bo-rudraksha', 'Rudraksha band', 'border', `M0 44H100V56H0Z` + [12.5, 37.5, 62.5, 87.5].map((x) => circle(x, 50, 11)).join(''));
  add('bo-ladder', 'Ladder stitch', 'border', `M0 30H100V36H0Z` + `M0 64H100V70H0Z` + [10, 30, 50, 70, 90].map((x) => `M${x - 2} 36H${x + 2}V64H${x - 2}Z`).join(''));
  return out;
}

export const LIB_MOTIFS: LibMotif[] = build();
const BY_ID = new Map(LIB_MOTIFS.map((m) => [m.id, m]));
export const libMotif = (id?: string) => (id ? BY_ID.get(id.replace(/^lib:/, '')) : undefined);

export type Placement = 'single' | 'allover' | 'halfdrop' | 'scatter' | 'hem' | 'hem2' | 'top' | 'yoke' | 'corners' | 'stripes' | 'diagonal' | 'sides';
export const PLACEMENTS: { k: Placement; label: string }[] = [
  { k: 'allover', label: 'All over' }, { k: 'halfdrop', label: 'Half-drop' }, { k: 'scatter', label: 'Scattered' }, { k: 'single', label: 'Centre piece' },
  { k: 'hem', label: 'Hem border' }, { k: 'hem2', label: 'Double hem' }, { k: 'top', label: 'Top band' }, { k: 'yoke', label: 'Neck yoke' },
  { k: 'corners', label: 'Corners' }, { k: 'stripes', label: 'Stripes' }, { k: 'diagonal', label: 'Diagonal' }, { k: 'sides', label: 'Side borders' },
];
export const MOTIF_SIZES: { label: string; k: number }[] = [{ label: 'Small', k: 0.6 }, { label: 'Medium', k: 1 }, { label: 'Large', k: 1.6 }];

/** where each copy of the motif goes on a part: centre x/y and size s (artboard units) */
export function placeMotifs(box: Box, pl: Placement, k = 1): { x: number; y: number; s: number }[] {
  const m = Math.min(box.w, box.h);
  const s = Math.max(6, m * 0.09 * k);
  const out: { x: number; y: number; s: number }[] = [];
  const rows = (y0: number, y1: number, gap: number, off = 0) => {
    for (let y = y0, r = 0; y <= y1 + 0.01; y += gap, r++) for (let x = box.x + gap / 2 + ((r % 2) * off); x < box.x + box.w; x += gap) out.push({ x, y, s });
  };
  const g = s * 2.1;
  switch (pl) {
    case 'single': out.push({ x: box.x + box.w / 2, y: box.y + box.h / 2, s: m * 0.42 * Math.min(1.3, k) }); break;
    case 'allover': rows(box.y + g / 2, box.y + box.h, g); break;
    case 'halfdrop': rows(box.y + g / 2, box.y + box.h, g, g / 2); break;
    case 'scatter': {
      let seed = 7;
      const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
      const n = Math.min(90, Math.round((box.w * box.h) / (g * g * 2.2)));
      for (let i = 0; i < n; i++) out.push({ x: box.x + rnd() * box.w, y: box.y + rnd() * box.h, s: s * (0.7 + rnd() * 0.6) });
      break;
    }
    case 'hem': rows(box.y + box.h - s * 0.75, box.y + box.h - s * 0.75, s * 1.15); break;
    case 'hem2': rows(box.y + box.h - s * 0.75, box.y + box.h - s * 0.75, s * 1.15); rows(box.y + box.h - s * 2.6, box.y + box.h - s * 2.6, s * 1.15, s * 0.57); break;
    case 'top': rows(box.y + s * 0.9, box.y + s * 0.9, s * 1.15); break;
    case 'yoke': {
      const cx = box.x + box.w / 2, cy = box.y + box.h * 0.05, R = Math.min(box.w * 0.32, box.h * 0.35);
      for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.15 + 0.7 * (i / 8)); out.push({ x: cx - R * Math.cos(a), y: cy + R * Math.sin(a), s: s * 0.9 }); }
      out.push({ x: cx, y: cy + R + s * 1.6, s: s * 1.5 });
      break;
    }
    case 'corners': {
      const i = s * 1.3;
      for (const [x, y] of [[box.x + i, box.y + i], [box.x + box.w - i, box.y + i], [box.x + i, box.y + box.h - i], [box.x + box.w - i, box.y + box.h - i]]) out.push({ x, y, s: s * 1.4 });
      break;
    }
    case 'stripes': for (let x = box.x + g / 2; x < box.x + box.w; x += g * 1.6) for (let y = box.y + s; y < box.y + box.h; y += s * 1.25) out.push({ x, y, s: s * 0.9 }); break;
    case 'diagonal': for (let t = -box.h; t < box.w; t += g * 1.4) for (let y = box.y + s / 2; y < box.y + box.h; y += s * 1.3) { const x = box.x + t + (y - box.y); if (x > box.x && x < box.x + box.w) out.push({ x, y, s: s * 0.85 }); } break;
    case 'sides': for (let y = box.y + s; y < box.y + box.h; y += s * 1.15) { out.push({ x: box.x + s * 0.8, y, s }); out.push({ x: box.x + box.w - s * 0.8, y, s }); } break;
  }
  return out.slice(0, 220);
}
