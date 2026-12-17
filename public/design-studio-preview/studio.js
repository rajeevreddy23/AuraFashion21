/* Dressmate · Aura Studios 2D design workspace — clickable preview (not the live app). */
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
const DOC = 1000; // drawing width of every part, in pixels
const store = {
  get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

/* ------------------------------------------------------------ icons */
const I = {
  move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  pencil: '<path d="M4 20l1.2-4.6L16 4.6a2 2 0 012.8 0l.6.6a2 2 0 010 2.8L8.6 18.8z"/><path d="M14 6.5l3.5 3.5"/>',
  brush: '<path d="M9.5 14.5c-2.5 0-4 1.6-4 4 0 .9-.6 1.5-1.5 1.5 1.2 1 2.6 1.5 4 1.5 2.6 0 4.5-2 4.5-4.5"/><path d="M11 16l9-11a1.6 1.6 0 00-2.3-2.2L7.9 12"/>',
  eraser: '<path d="M8 20h12M5.5 16.5l8.8-8.8a2 2 0 012.8 0l2.2 2.2a2 2 0 010 2.8L12 20H8.5z"/><path d="M9.5 12.5l5 5"/>',
  line: '<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/>',
  rect: '<rect x="4" y="6" width="16" height="12" rx="1.5"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>',
  gradient: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 15l11-11M9 20L20 9M4 9.5L9.5 4M14.5 20L20 14.5"/>',
  stamp: '<path d="M12 4.5c1.6 2.3 4 3 4 5.5a4 4 0 01-8 0c0-2.5 2.4-3.2 4-5.5z"/><path d="M5 20h14M7 17h10"/>',
  text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  fill: '<path d="M5 12l7-7 7 7-7 7z"/><path d="M19 15s2 2.2 2 3.5a2 2 0 01-4 0c0-1.3 2-3.5 2-3.5z"/>',
  hand: '<path d="M8 13V6a1.5 1.5 0 013 0v5M11 11V4.5a1.5 1.5 0 013 0V11M14 11V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7-2.6 0-4-1.2-5.4-3.2L3.8 13a1.5 1.5 0 012.5-1.6L8 13"/>',
  parts: '<path d="M8.5 4L4 7l2 3 1.5-1V20h9V9l1.5 1 2-3-4.5-3c-.5 1.5-2 2.5-3.5 2.5S9 5.5 8.5 4z"/>',
  colour: '<circle cx="12" cy="12" r="8.5"/><circle cx="8.5" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="15.5" cy="10" r="1.2"/><path d="M12 20.5c-1.5 0-2-1-2-2s1-1.7 2-1.7h1.5"/>',
  pattern: '<path d="M4 4h6v6H4zM14 14h6v6h-6zM14 4l3 3-3 3-3-3zM7 14l3 3-3 3-3-3z"/>',
  fabric: '<path d="M4 6c3-2 5 2 8 0s5 2 8 0v12c-3 2-5-2-8 0s-5-2-8 0z"/><path d="M4 12c3-2 5 2 8 0s5 2 8 0"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  ai: '<path d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6c.5-.1.9-.1 1.4-.1 6 0 9.5 6.1 9.5 6.1a17 17 0 01-2.7 3.4M6.5 6.9A16.5 16.5 0 002.5 12s3.5 6.5 9.5 6.5c1.6 0 3-.4 4.3-1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>',
};
const ico = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ------------------------------------------------------------ garment part shapes (1000 wide) */
const zig = (x0, x1, y, n, d) => { let s = ''; const w = (x1 - x0) / n; for (let i = n; i > 0; i--) s += ` L${x0 + w * i - w / 2} ${y + d} L${x0 + w * (i - 1)} ${y}`; return s; };
const ribs = (y0, y1, n) => Array.from({ length: n }, (_, i) => `M${60 + (880 / n) * (i + .5)} ${y0} L${60 + (880 / n) * (i + .5)} ${y1}`);
const SH = {
  sareeBody: { h: 520, d: 'M20 30 L980 30 L980 490 L20 490 Z', fold: 'v' },
  border: { h: 170, d: 'M10 30 L990 30 L990 140 L10 140 Z', fold: 'band', seams: ['M10 46 L990 46', 'M10 124 L990 124'] },
  pallu: { h: 1150, d: 'M120 30 L880 30 L880 1080' + zig(120, 880, 1080, 19, 34) + ' Z', fold: 'v', seams: ['M120 1040 L880 1040'] },
  pleats: { h: 900, d: 'M160 30 L840 30 L910 870 L90 870 Z', fold: 'pleat', seams: [0, 1, 2, 3, 4, 5, 6].map(i => `M${245 + i * 85} 30 L${200 + i * 100} 870`) },
  blouseFront: { h: 800, d: 'M300 70 Q500 250 700 70 L820 120 L860 310 L800 340 L790 700 Q500 760 210 700 L200 340 L140 310 L180 120 Z', fold: 'body', seams: ['M330 420 L360 700', 'M670 420 L640 700'] },
  blouseBack: { h: 800, d: 'M300 70 Q500 470 700 70 L820 120 L860 310 L800 340 L790 700 Q500 740 210 700 L200 340 L140 310 L180 120 Z', fold: 'body', seams: ['M500 520 L500 720', 'M440 470 Q500 520 560 470'] },
  sleeve: { h: 700, d: 'M200 80 Q500 0 800 80 L740 640 L260 640 Z', fold: 'body', seams: ['M262 590 L738 590'] },
  longSleeve: { h: 1000, d: 'M220 60 Q500 0 780 60 L690 940 L310 940 Z', fold: 'body', seams: ['M310 880 L690 880'] },
  neckU: { h: 560, d: 'M150 70 Q500 560 850 70 L740 70 Q500 400 260 70 Z', fold: 'flat' },
  waistBand: { h: 300, d: 'M60 90 L940 90 L940 210 L60 210 Z', fold: 'band', seams: ['M60 150 L940 150'] },
  teeFront: { h: 1000, d: 'M330 60 Q500 170 670 60 L770 100 L790 300 L790 950 L210 950 L210 300 L230 100 Z', fold: 'body' },
  teeBack: { h: 1000, d: 'M330 60 Q500 100 670 60 L770 100 L790 300 L790 950 L210 950 L210 300 L230 100 Z', fold: 'body' },
  shirtFront: { h: 1000, d: 'M330 60 Q500 150 670 60 L770 100 L790 300 L790 950 L210 950 L210 300 L230 100 Z', fold: 'body', seams: ['M500 110 L500 950'] },
  teeSleeve: { h: 600, d: 'M200 90 L800 90 L900 520 L100 520 Z', fold: 'body' },
  rib: { h: 220, d: 'M60 60 L940 60 L940 170 L60 170 Z', fold: 'band', seams: ribs(60, 170, 22) },
  pocket: { h: 620, d: 'M200 80 L800 80 L800 440 L500 560 L200 440 Z', fold: 'flat', seams: ['M200 150 L800 150'] },
  hood: { h: 900, d: 'M250 860 Q110 500 300 170 Q500 20 700 170 Q890 500 750 860 Q500 760 250 860 Z', fold: 'body', seams: ['M500 60 L500 800'] },
  kangaroo: { h: 600, d: 'M200 120 L800 120 L900 500 L100 500 Z', fold: 'flat' },
  zipper: { h: 1000, d: 'M430 20 L570 20 L570 980 L430 980 Z', fold: 'band', seams: ['M500 20 L500 980'] },
  legsFront: { h: 1100, d: 'M220 40 L780 40 L830 1060 L560 1060 L500 420 L440 1060 L170 1060 Z', fold: 'body', seams: ['M220 110 L780 110', 'M250 110 Q330 220 230 260', 'M750 110 Q670 220 770 260', 'M500 110 L500 420'] },
  legsBack: { h: 1100, d: 'M220 40 L780 40 L830 1060 L560 1060 L500 420 L440 1060 L170 1060 Z', fold: 'body', seams: ['M220 110 L780 110', 'M220 220 Q500 280 780 220'] },
  kneePatch: { h: 520, d: 'M120 60 L880 60 L880 460 L120 460 Z', fold: 'body' },
  skirtFlare: { h: 1000, d: 'M380 40 L620 40 L950 940 Q500 1000 50 940 Z', fold: 'pleat' },
  kurtaFront: { h: 1200, d: 'M330 60 Q500 220 670 60 L760 100 L780 320 L760 560 L860 1150 L140 1150 L240 560 L220 320 L240 100 Z', fold: 'body' },
  kurtaBack: { h: 1200, d: 'M330 60 Q500 120 670 60 L760 100 L780 320 L760 560 L860 1150 L140 1150 L240 560 L220 320 L240 100 Z', fold: 'body' },
  salwar: { h: 1000, d: 'M260 40 L740 40 L820 900 L600 960 L500 380 L400 960 L180 900 Z', fold: 'v' },
  collar: { h: 400, d: 'M120 120 Q500 40 880 120 L780 330 Q640 220 500 300 Q360 220 220 330 Z', fold: 'flat' },
};

/* ------------------------------------------------------------ garments */
const P = (id, name, shape, side, pair) => ({ id, name, shape, side: side || 'both', pair });
const blouseParts = [P('bfront', 'Blouse front', 'blouseFront', 'front', 'bback'), P('bback', 'Blouse back', 'blouseBack', 'back', 'bfront'), P('sleeves', 'Blouse sleeves', 'sleeve'), P('neck', 'Blouse neckline', 'neckU'), P('waist', 'Waist and finishing', 'waistBand')];
const teeParts = (front = 'teeFront') => [P('front', 'Front body', front, 'front', 'back'), P('back', 'Back body', 'teeBack', 'back', 'front'), P('lsleeve', 'Left sleeve', 'teeSleeve'), P('rsleeve', 'Right sleeve', 'teeSleeve'), P('collar', 'Collar', 'rib'), P('neckline', 'Neckline', 'neckU'), P('cuffs', 'Cuffs', 'rib'), P('hem', 'Hem', 'rib'), P('pockets', 'Pockets', 'pocket')];
const pantParts = [P('legsF', 'Front legs', 'legsFront', 'front', 'legsB'), P('legsB', 'Back legs', 'legsBack', 'back', 'legsF'), P('wband', 'Waistband', 'waistBand'), P('ppock', 'Pockets', 'pocket'), P('knee', 'Knee area', 'kneePatch', 'front'), P('pcuff', 'Bottom cuffs', 'rib'), P('stitch', 'Stitching details', 'waistBand')];
const kurtaParts = [P('kfront', 'Front', 'kurtaFront', 'front', 'kback'), P('kback', 'Back', 'kurtaBack', 'back', 'kfront'), P('ksleeve', 'Sleeves', 'longSleeve'), P('kneck', 'Neckline', 'neckU'), P('khem', 'Hem border', 'border')];
const G = {
  saree: { cat: 'trad', name: 'Saree', fam: 'saree', desc: '10 parts, borders, pallu and blouse', parts: [P('body', 'Saree main body', 'sareeBody'), P('bup', 'Upper border', 'border'), P('blow', 'Lower border', 'border'), P('pallu', 'Pallu', 'pallu'), P('pleats', 'Pleats', 'pleats', 'front'), ...blouseParts], fab: ['silk', 'banarasi', 'georgette', 'chiffon', 'cotton', 'linen'] },
  blouse: { cat: 'trad', name: 'Saree blouse', fam: 'blouse', desc: 'Front, back, sleeves, neckline', parts: blouseParts, fab: ['silk', 'banarasi', 'velvet', 'cotton'] },
  lehenga: { cat: 'trad', name: 'Lehenga', fam: 'lehenga', desc: 'Skirt, border, blouse, dupatta', parts: [P('skirt', 'Skirt', 'skirtFlare'), P('sborder', 'Skirt border', 'border'), P('dupatta', 'Dupatta', 'pallu'), ...blouseParts], fab: ['silk', 'velvet', 'georgette', 'banarasi'] },
  halfsaree: { cat: 'trad', name: 'Half saree', fam: 'lehenga', desc: 'Langa, voni and blouse', parts: [P('skirt', 'Langa (skirt)', 'skirtFlare'), P('sborder', 'Langa border', 'border'), P('dupatta', 'Voni (half saree drape)', 'pallu'), ...blouseParts], fab: ['silk', 'banarasi', 'cotton'] },
  kurti: { cat: 'trad', name: 'Kurti', fam: 'kurti', desc: 'Front, back, sleeves, neck, hem', parts: kurtaParts, fab: ['cotton', 'linen', 'georgette', 'silk'] },
  salwar: { cat: 'trad', name: 'Salwar suit', fam: 'salwar', desc: 'Kurta, salwar and dupatta', parts: [...kurtaParts, P('salwar', 'Salwar', 'salwar'), P('dupatta', 'Dupatta', 'pallu')], fab: ['cotton', 'georgette', 'silk', 'chiffon'] },
  anarkali: { cat: 'trad', name: 'Anarkali', fam: 'anarkali', desc: 'Flared kurta with full border', parts: kurtaParts, fab: ['georgette', 'silk', 'velvet'] },
  gown: { cat: 'trad', name: 'Traditional gown', fam: 'gown', desc: 'Floor-length gown', parts: kurtaParts, fab: ['silk', 'velvet', 'georgette'] },
  tee: { cat: 'genz', name: 'T-shirt', fam: 'tee', desc: '9 parts, sleeves to pockets', parts: teeParts(), fab: ['jersey', 'cotton', 'linen'] },
  shirt: { cat: 'genz', name: 'Shirt', fam: 'shirt', desc: 'Front, back, sleeves, collar, cuffs', parts: [P('front', 'Front with placket', 'shirtFront', 'front', 'back'), P('back', 'Back', 'teeBack', 'back', 'front'), P('lsleeve', 'Left sleeve', 'longSleeve'), P('rsleeve', 'Right sleeve', 'longSleeve'), P('collar', 'Collar', 'collar'), P('cuffs', 'Cuffs', 'rib'), P('pockets', 'Pocket', 'pocket')], fab: ['cotton', 'linen', 'denim'] },
  hoodie: { cat: 'genz', name: 'Hoodie', fam: 'hoodie', desc: 'Panels, hood, cuffs, zipper', parts: [P('front', 'Front panel', 'teeFront', 'front', 'back'), P('back', 'Back panel', 'teeBack', 'back', 'front'), P('hood', 'Hood', 'hood'), P('lsleeve', 'Sleeves', 'longSleeve'), P('cuffs', 'Cuffs', 'rib'), P('hem', 'Waistband', 'rib'), P('pockets', 'Pocket', 'kangaroo', 'front'), P('zip', 'Zipper', 'zipper', 'front')], fab: ['fleece', 'jersey', 'cotton'] },
  crop: { cat: 'genz', name: 'Crop top', fam: 'crop', desc: 'Short body, sleeves, neckline', parts: teeParts().filter(p => p.id !== 'pockets'), fab: ['jersey', 'cotton'] },
  jeans: { cat: 'genz', name: 'Jeans', fam: 'pants', desc: 'Legs, waistband, knee, stitching', parts: pantParts, fab: ['denim'] },
  cargo: { cat: 'genz', name: 'Cargo pants', fam: 'pants', desc: 'Legs, big pockets, cuffs', parts: pantParts, fab: ['cotton', 'denim', 'linen'] },
  trousers: { cat: 'genz', name: 'Trousers', fam: 'pants', desc: 'Legs, waistband, hems', parts: pantParts.filter(p => p.id !== 'knee'), fab: ['linen', 'cotton'] },
  skirt: { cat: 'genz', name: 'Skirt', fam: 'skirt', desc: 'Skirt, waistband, hem', parts: [P('skirt', 'Skirt', 'skirtFlare'), P('wband', 'Waistband', 'waistBand'), P('sborder', 'Hem', 'border')], fab: ['denim', 'cotton', 'georgette'] },
  dress: { cat: 'genz', name: 'Dress', fam: 'dress', desc: 'Front, back, sleeves, hem', parts: kurtaParts, fab: ['cotton', 'georgette', 'jersey'] },
  jacket: { cat: 'genz', name: 'Jacket', fam: 'jacket', desc: 'Panels, collar, zip, pockets', parts: [P('front', 'Front panels', 'shirtFront', 'front', 'back'), P('back', 'Back panel', 'teeBack', 'back', 'front'), P('lsleeve', 'Sleeves', 'longSleeve'), P('collar', 'Collar', 'collar'), P('cuffs', 'Cuffs', 'rib'), P('hem', 'Waistband', 'rib'), P('pockets', 'Pockets', 'pocket'), P('zip', 'Zipper', 'zipper', 'front')], fab: ['denim', 'cotton', 'fleece'] },
  coord: { cat: 'genz', name: 'Co-ord set', fam: 'coord', desc: 'Matching top and pants', parts: [...teeParts().filter(p => !['pockets', 'neckline'].includes(p.id)), ...pantParts.filter(p => ['legsF', 'legsB', 'wband', 'pcuff'].includes(p.id))], fab: ['linen', 'cotton', 'jersey'] },
  street: { cat: 'genz', name: 'Streetwear', fam: 'tee', desc: 'Oversized tee, graphics, patches', parts: teeParts(), fab: ['jersey', 'cotton', 'fleece'] },
};
const ORDER = { trad: ['saree', 'blouse', 'lehenga', 'halfsaree', 'kurti', 'salwar', 'anarkali', 'gown'], genz: ['tee', 'shirt', 'hoodie', 'crop', 'jeans', 'cargo', 'trousers', 'skirt', 'dress', 'jacket', 'coord', 'street'] };

/* ------------------------------------------------------------ figure regions on the 900x1200 model photo */
const mir = d => d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (m, x, y) => `${900 - +x} ${y}`);
const R = (part, d, o = {}) => ({ part, d, ...o });
const both = (part, d, o) => [R(part, d, o), R(part, mir(d), { ...o, flip: true })];
const F = {}; // shared shapes
F.blouseF = 'M330 250 L404 222 Q450 304 496 222 L570 250 L553 332 L546 388 Q450 398 354 388 L347 332 Z';
F.blouseB = 'M330 250 L404 222 L496 222 L570 250 L553 332 L546 388 Q450 398 354 388 L347 332 Z M408 232 Q450 340 492 232 Z';
F.capSleeve = 'M330 250 L352 300 L348 336 L316 350 L304 302 Q308 262 330 250 Z';
F.neckF = 'M404 222 Q450 304 496 222 L508 226 Q450 322 392 226 Z';
F.neckB = 'M408 232 Q450 340 492 232 L502 230 Q450 356 398 230 Z';
F.waist = 'M354 380 Q450 390 546 380 L546 392 Q450 404 354 392 Z';
F.sash = 'M370 478 Q418 432 466 360 Q514 296 546 258 L590 276 Q578 360 562 440 Q548 500 524 522 Q446 500 370 478 Z';
F.sashEdge = 'M370 478 Q418 432 466 360 Q514 296 546 258 L558 262 Q526 304 478 368 Q430 438 382 486 Z';
F.fall = 'M566 262 L606 278 L632 700 Q612 714 590 706 Z';
F.fallBack = 'M322 250 L430 256 Q420 560 408 930 L330 944 Q300 600 322 250 Z';
F.fallBackEdge = 'M430 256 L442 258 Q432 560 420 928 L408 930 Q420 560 430 256 Z';
F.teeBody = (hem = 640) => `M330 250 L410 222 Q450 262 490 222 L570 250 L576 330 L580 ${hem} Q450 ${hem + 16} 320 ${hem} L324 330 Z`;
F.teeBack = (hem = 640) => `M330 250 L410 222 Q450 236 490 222 L570 250 L576 330 L580 ${hem} Q450 ${hem + 16} 320 ${hem} L324 330 Z`;
F.teeSleeve = 'M330 250 L324 330 L284 404 L258 376 Q284 284 330 250 Z';
F.teeCuff = 'M284 404 L258 376 L250 386 L276 414 Z';
F.longSleeve = 'M330 250 L326 332 L298 430 L286 566 L256 572 L262 404 Q290 290 338 246 Z';
F.longCuff = 'M286 546 L256 551 L255 580 L286 574 Z';
F.collarTee = 'M410 222 Q450 262 490 222 L500 226 Q450 278 400 226 Z';
F.collarBack = 'M410 222 Q450 236 490 222 L494 232 Q450 250 406 232 Z';
F.neckTee = 'M400 228 Q450 280 500 228 L508 236 Q450 296 392 236 Z';
F.hem = (y = 640) => `M320 ${y - 22} Q450 ${y - 6} 580 ${y - 22} L580 ${y} Q450 ${y + 16} 320 ${y} Z`;
F.chest = 'M490 318 L540 318 L540 364 L515 374 L490 364 Z';
F.legs = 'M372 468 Q450 460 528 468 L548 560 L562 1102 L478 1106 L455 640 L445 640 L422 1106 L338 1102 L352 560 Z';
F.wband = 'M372 468 Q450 460 528 468 L530 490 Q450 482 370 490 Z';
F.ppockF = 'M372 492 Q400 498 408 534 L356 544 L362 492 Z';
F.ppockB = 'M382 502 L430 502 L428 552 L405 562 L382 552 Z';
F.knee = 'M352 800 L428 800 L426 900 L348 900 Z';
F.pcuff = 'M339 1074 L424 1078 L422 1106 L338 1102 Z';
F.stitch = 'M347 560 L353 560 L344 1100 L338 1100 Z';
F.tank = 'M352 300 L392 296 L394 220 L410 220 L414 284 Q450 300 486 284 L490 220 L506 220 L508 296 L548 300 L554 484 Q450 494 346 484 Z';
F.skirtFiller = 'M366 470 Q450 462 534 470 L575 870 Q450 892 325 870 Z';
F.kurta = (bot, flare) => `M330 250 L408 222 Q450 296 492 222 L570 250 L574 330 L560 470 L${560 + flare} ${bot} Q450 ${bot + 18} ${340 - flare} ${bot} L340 470 L326 330 Z`;
F.kurtaB = (bot, flare) => `M330 250 L408 222 Q450 240 492 222 L570 250 L574 330 L560 470 L${560 + flare} ${bot} Q450 ${bot + 18} ${340 - flare} ${bot} L340 470 L326 330 Z`;
F.kurtaHem = (bot, flare) => `M${340 - flare + 2} ${bot - 30} Q450 ${bot - 12} ${560 + flare - 2} ${bot - 30} L${560 + flare} ${bot} Q450 ${bot + 18} ${340 - flare} ${bot} Z`;
F.threeQ = 'M330 250 L326 332 L294 448 L278 520 L252 512 L262 404 Q290 290 336 248 Z';
F.salwar = 'M352 860 L548 860 L568 1100 L470 1108 L450 900 L430 1108 L332 1100 Z';
F.lehenga = 'M368 470 Q450 462 532 470 L640 1122 Q450 1150 260 1122 Z';
F.lehengaB = 'M266 1084 Q450 1112 634 1084 L640 1122 Q450 1150 260 1122 Z';
F.skirt = 'M372 470 Q450 462 528 470 L590 870 Q450 892 310 870 Z';
F.skirtHem = 'M314 840 Q450 862 586 840 L590 870 Q450 892 310 870 Z';
F.hoodF = 'M366 236 Q392 200 450 194 Q508 200 534 236 L508 230 Q450 214 392 230 Z';
F.hoodB = 'M382 250 Q450 228 518 250 L504 384 Q450 412 396 384 Z';
F.kangaroo = 'M386 520 L514 520 L548 604 L352 604 Z';
F.zip = 'M445 244 L455 244 L455 652 L445 652 Z';
F.shirtCollar = 'M404 216 Q450 206 496 216 L514 252 Q480 238 450 262 Q420 238 386 252 Z';

const blouseFront = [R('waist', F.waist), R('bfront', F.blouseF), ...both('sleeves', F.capSleeve), R('neck', F.neckF)];
const blouseBack = [R('waist', F.waist), R('bback', F.blouseB, { evenodd: true }), ...both('sleeves', F.capSleeve), R('neck', F.neckB)];
const kurtaFig = (bot, flare, extra = []) => ({
  front: [...extra, R('kfront', F.kurta(bot, flare)), R('khem', F.kurtaHem(bot, flare)), ...both('ksleeve', F.threeQ), R('kneck', F.neckF)],
  back: [...extra, R('kback', F.kurtaB(bot, flare)), R('khem', F.kurtaHem(bot, flare)), ...both('ksleeve', F.threeQ)],
});
const FIG = {
  saree: {
    front: [R('body', 'M366 470 Q450 462 534 470 L560 560 L586 1122 Q450 1142 314 1122 L340 560 Z'), R('pleats', 'M416 478 L470 476 L506 1128 Q452 1136 388 1128 Z'), R('blow', 'M314 1092 Q450 1112 586 1092 L588 1124 Q450 1146 312 1124 Z'), ...blouseFront, R('pallu', F.sash), R('bup', F.sashEdge), R('pallu', F.fall, { crop: [.4, .3, .6, 1] })],
    back: [R('body', 'M366 470 Q450 462 534 470 L560 560 L586 1122 Q450 1142 314 1122 L340 560 Z'), R('blow', 'M314 1092 Q450 1112 586 1092 L588 1124 Q450 1146 312 1124 Z'), ...blouseBack, R('pallu', F.fallBack), R('bup', F.fallBackEdge)],
  },
  blouse: { fill: [['#3a2c33', F.skirtFiller.replace('L575 870 Q450 892 325 870', 'L586 1122 Q450 1142 314 1122')]], front: blouseFront, back: blouseBack },
  lehenga: {
    front: [R('skirt', F.lehenga), R('sborder', F.lehengaB), ...blouseFront, R('dupatta', F.sash), R('dupatta', F.fall, { crop: [.4, .3, .6, 1] })],
    back: [R('skirt', F.lehenga), R('sborder', F.lehengaB), ...blouseBack, R('dupatta', F.fallBack)],
  },
  kurti: kurtaFig(900, 36),
  anarkali: kurtaFig(1010, 100),
  gown: kurtaFig(1122, 96),
  dress: kurtaFig(860, 30),
  salwar: (() => { const k = kurtaFig(880, 30, [...both('salwar', F.salwar.split(' L450 900')[0] + ' L450 1104 L450 860 Z'), R('salwar', F.salwar)]); k.front.push(R('dupatta', F.sash)); k.back.push(R('dupatta', F.fallBack)); return k; })(),
  tee: {
    fill: [['#2b2b31', F.legs]],
    front: [R('front', F.teeBody()), ...both('lsleeve', F.teeSleeve).map((r, i) => i ? { ...r, part: 'rsleeve' } : r), R('collar', F.collarTee), R('neckline', F.neckTee), ...both('cuffs', F.teeCuff), R('hem', F.hem()), R('pockets', F.chest)],
    back: [R('back', F.teeBack()), ...both('lsleeve', F.teeSleeve).map((r, i) => i ? { ...r, part: 'lsleeve' } : { ...r, part: 'rsleeve' }), R('collar', F.collarBack), ...both('cuffs', F.teeCuff), R('hem', F.hem())],
  },
  crop: {
    fill: [['#2b2b31', F.legs]],
    front: [R('front', F.teeBody(452)), ...both('lsleeve', F.teeSleeve).map((r, i) => i ? { ...r, part: 'rsleeve' } : r), R('collar', F.collarTee), R('neckline', F.neckTee), ...both('cuffs', F.teeCuff), R('hem', F.hem(452))],
    back: [R('back', F.teeBack(452)), ...both('lsleeve', F.teeSleeve).map((r, i) => i ? { ...r, part: 'lsleeve' } : { ...r, part: 'rsleeve' }), R('collar', F.collarBack), ...both('cuffs', F.teeCuff), R('hem', F.hem(452))],
  },
  shirt: {
    fill: [['#2b2b31', F.legs]],
    front: [R('front', F.teeBody(650)), R('lsleeve', F.longSleeve), R('rsleeve', mir(F.longSleeve), { flip: true }), ...both('cuffs', F.longCuff), R('collar', F.shirtCollar), R('pockets', F.chest)],
    back: [R('back', F.teeBack(650)), R('rsleeve', F.longSleeve), R('lsleeve', mir(F.longSleeve), { flip: true }), ...both('cuffs', F.longCuff), R('collar', F.collarBack)],
  },
  hoodie: {
    fill: [['#2b2b31', F.legs]],
    front: [R('hood', F.hoodF), R('front', F.teeBody(652)), ...both('lsleeve', F.longSleeve), ...both('cuffs', F.longCuff), R('hem', F.hem(652)), R('pockets', F.kangaroo), R('zip', F.zip)],
    back: [R('back', F.teeBack(652)), ...both('lsleeve', F.longSleeve), ...both('cuffs', F.longCuff), R('hem', F.hem(652)), R('hood', F.hoodB)],
  },
  jacket: {
    fill: [['#2b2b31', F.legs], ['#e8e6e1', F.tank]],
    front: [R('front', F.teeBody(640)), ...both('lsleeve', F.longSleeve), ...both('cuffs', F.longCuff), R('hem', F.hem(640)), R('collar', F.shirtCollar), ...both('pockets', 'M368 540 L420 540 L420 590 L368 590 Z'), R('zip', F.zip)],
    back: [R('back', F.teeBack(640)), ...both('lsleeve', F.longSleeve), ...both('cuffs', F.longCuff), R('hem', F.hem(640)), R('collar', F.collarBack)],
  },
  pants: {
    fill: [['#ece9e3', F.tank]],
    front: [R('legsF', F.legs), R('wband', F.wband), ...both('ppock', F.ppockF), ...both('knee', F.knee), ...both('stitch', F.stitch), ...both('pcuff', F.pcuff)],
    back: [R('legsB', F.legs), R('wband', F.wband), ...both('ppock', F.ppockB), ...both('stitch', F.stitch), ...both('pcuff', F.pcuff)],
  },
  skirt: { fill: [['#ece9e3', F.tank]], front: [R('skirt', F.skirt), R('sborder', F.skirtHem), R('wband', F.wband)], back: [R('skirt', F.skirt), R('sborder', F.skirtHem), R('wband', F.wband)] },
  coord: {
    front: [R('legsF', F.legs), R('wband', F.wband), ...both('pcuff', F.pcuff), R('front', F.teeBody(470)), ...both('lsleeve', F.teeSleeve).map((r, i) => i ? { ...r, part: 'rsleeve' } : r), R('collar', F.collarTee), ...both('cuffs', F.teeCuff), R('hem', F.hem(470))],
    back: [R('legsB', F.legs), R('wband', F.wband), ...both('pcuff', F.pcuff), R('back', F.teeBack(470)), ...both('lsleeve', F.teeSleeve), R('collar', F.collarBack), ...both('cuffs', F.teeCuff), R('hem', F.hem(470))],
  },
};
const bbox = d => { const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };

/* ------------------------------------------------------------ colours, fabrics, motifs */
const PALETTE = ['#111111', '#F5F2EC', '#D4AF37', '#B8860B', '#6E1230', '#B3122E', '#E85C9C', '#F4A6C0', '#0E5A44', '#2E8B57', '#1F3A93', '#5B8DEF', '#5B2A86', '#B07CFF', '#F2C230', '#E8742C', '#0F7C7A', '#C0C0C8', '#8B5E3C', '#3B3B42'];
const FABRICS = {
  silk: 'Silk', banarasi: 'Banarasi silk', georgette: 'Georgette', chiffon: 'Chiffon', cotton: 'Cotton', linen: 'Linen', velvet: 'Velvet', denim: 'Denim', jersey: 'Jersey knit', fleece: 'Fleece',
};
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
const TEX = {};
function texture(kind) {
  if (TEX[kind]) return TEX[kind];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  const dots = (n, a, sz) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(0,0,0,${a * rnd()})`; x.fillRect(rnd() * 128, rnd() * 128, sz, sz); } };
  if (kind === 'silk' || kind === 'chiffon') { for (let y = 0; y < 128; y += 2) { x.fillStyle = `rgba(0,0,0,${.015 + rnd() * .03})`; x.fillRect(0, y, 128, 1); } }
  if (kind === 'banarasi') { for (let y = 0; y < 128; y += 8) for (let i = 0; i < 128; i += 8) { x.fillStyle = 'rgba(0,0,0,.07)'; x.beginPath(); x.moveTo(i + 4, y); x.lineTo(i + 8, y + 4); x.lineTo(i + 4, y + 8); x.lineTo(i, y + 4); x.fill(); } }
  if (kind === 'cotton' || kind === 'linen') { for (let i = 0; i < 128; i += 2) { x.fillStyle = `rgba(0,0,0,${.03 + rnd() * .04})`; x.fillRect(i, 0, 1, 128); x.fillRect(0, i, 128, 1); } if (kind === 'linen') for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(0, rnd() * 128, 128, 1 + rnd() * 2); } }
  if (kind === 'georgette') dots(1800, .12, 1);
  if (kind === 'velvet' || kind === 'fleece') { for (let i = 0; i < 90; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 14); g.addColorStop(0, `rgba(0,0,0,${.05 + rnd() * .06})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.save(); x.translate(rnd() * 128, rnd() * 128); x.fillStyle = g; x.fillRect(-14, -14, 28, 28); x.restore(); } dots(900, .08, 1); }
  if (kind === 'denim') { for (let i = -128; i < 256; i += 3) { x.strokeStyle = `rgba(0,0,0,${.06 + rnd() * .06})`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); } dots(500, .1, 1); }
  if (kind === 'jersey') { for (let y = 0; y < 128; y += 4) for (let i = 0; i < 128; i += 4) { x.strokeStyle = 'rgba(0,0,0,.07)'; x.beginPath(); x.moveTo(i, y); x.lineTo(i + 2, y + 3); x.lineTo(i + 4, y); x.stroke(); } }
  return TEX[kind] = c;
}
const MOTIFS = {
  butti: { name: 'Butti flower', draw(x, c, c2) { for (let i = 0; i < 6; i++) { x.save(); x.rotate(i * Math.PI / 3); x.beginPath(); x.ellipse(0, -26, 12, 24, 0, 0, 7); x.fillStyle = c; x.fill(); x.restore(); } x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fillStyle = c2; x.fill(); } },
  paisley: { name: 'Paisley', draw(x, c, c2) { x.translate(-50, -50); const p = new Path2D('M50 96 C18 96 6 70 18 50 C28 32 54 36 60 20 C64 8 58 2 50 2 C82 4 96 32 90 58 C84 82 72 96 50 96 Z'); x.fillStyle = c; x.fill(p); x.strokeStyle = c2; x.lineWidth = 5; x.beginPath(); x.arc(46, 66, 16, 0, 7); x.stroke(); x.beginPath(); x.arc(46, 66, 6, 0, 7); x.fillStyle = c2; x.fill(); } },
  lotus: { name: 'Lotus', draw(x, c, c2) { for (const [a, s] of [[-1, .8], [1, .8], [-.5, 1], [.5, 1], [0, 1.1]]) { x.save(); x.rotate(a * .55); x.beginPath(); x.ellipse(0, -30 * s, 13, 30 * s, 0, 0, 7); x.fillStyle = a === 0 ? c2 : c; x.fill(); x.restore(); } x.fillStyle = c; x.fillRect(-32, 0, 64, 6); } },
  temple: { name: 'Temple border', draw(x, c, c2) { x.beginPath(); x.moveTo(-48, 46); x.lineTo(0, -46); x.lineTo(48, 46); x.closePath(); x.fillStyle = c; x.fill(); x.beginPath(); x.moveTo(-24, 46); x.lineTo(0, 0); x.lineTo(24, 46); x.closePath(); x.fillStyle = c2; x.fill(); } },
  diamond: { name: 'Diamond', draw(x, c, c2) { x.beginPath(); x.moveTo(0, -46); x.lineTo(46, 0); x.lineTo(0, 46); x.lineTo(-46, 0); x.closePath(); x.fillStyle = c; x.fill(); x.beginPath(); x.moveTo(0, -20); x.lineTo(20, 0); x.lineTo(0, 20); x.lineTo(-20, 0); x.closePath(); x.fillStyle = c2; x.fill(); } },
  vine: { name: 'Leaf vine', draw(x, c) { x.strokeStyle = c; x.lineWidth = 6; x.beginPath(); x.moveTo(-50, 0); x.bezierCurveTo(-20, -30, 20, 30, 50, 0); x.stroke(); x.fillStyle = c; for (const [px, py, r] of [[-25, -12, -.6], [0, 0, .7], [25, 12, -.6]]) { x.save(); x.translate(px, py); x.rotate(r); x.beginPath(); x.ellipse(0, -16, 7, 16, 0, 0, 7); x.fill(); x.restore(); } } },
  star: { name: 'Star', draw(x, c) { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 20 : 48, a = i * Math.PI / 5 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fillStyle = c; x.fill(); } },
  bolt: { name: 'Lightning', draw(x, c) { x.translate(-50, -50); x.fillStyle = c; x.fill(new Path2D('M58 2 L20 56 L46 56 L36 98 L82 40 L56 40 L70 2 Z')); } },
  heart: { name: 'Heart', draw(x, c) { x.translate(-50, -50); x.fillStyle = c; x.fill(new Path2D('M50 90 C20 68 4 52 4 32 C4 16 16 6 30 6 C40 6 46 12 50 20 C54 12 60 6 70 6 C84 6 96 16 96 32 C96 52 80 68 50 90 Z')); } },
  check: { name: 'Checks', draw(x, c, c2) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? c : c2; x.fillRect(-48 + i * 24, -48 + j * 24, 24, 24); } } },
  smile: { name: 'Smiley', draw(x, c, c2) { x.beginPath(); x.arc(0, 0, 46, 0, 7); x.fillStyle = c; x.fill(); x.fillStyle = c2; x.beginPath(); x.arc(-16, -12, 6, 0, 7); x.arc(16, -12, 6, 0, 7); x.fill(); x.strokeStyle = c2; x.lineWidth = 6; x.beginPath(); x.arc(0, 4, 24, .3, Math.PI - .3); x.stroke(); } },
  dots: { name: 'Polka', draw(x, c) { x.fillStyle = c; for (const [px, py] of [[-25, -25], [25, -25], [0, 0], [-25, 25], [25, 25]]) { x.beginPath(); x.arc(px, py, 10, 0, 7); x.fill(); } } },
};
function stampMotif(x, key, cx, cy, size, c, c2, rot = 0) {
  x.save(); x.translate(cx, cy); x.rotate(rot); const s = size / 100; x.scale(s, s);
  if (key === 'upload' && S.uploadImg) { const im = S.uploadImg, r = im.width / im.height; x.drawImage(im, -50 * Math.min(1, r), -50 / Math.max(1, r), 100 * Math.min(1, r), 100 / Math.max(1, r)); }
  else (MOTIFS[key] || MOTIFS.butti).draw(x, c, c2);
  x.restore();
}

/* ------------------------------------------------------------ state */
const S = {
  dev: 'desktop', screen: 'home', cat: 'trad', p: null, pid: null, view: 'front', ofView: 'front',
  tool: 'brush', color: '#D4AF37', color2: '#6E1230', size: 10, alpha: 100, fillShapes: false, motif: 'butti', motifSize: 90, spacing: 120,
  ref: 70, tab: 'colour', sheetOpen: false, z: 1, px: 0, py: 0, clip: null, undo: [], redo: [], aiPending: null, uploadImg: null,
  font: 'Jakarta', libFilter: 'all',
};
let model = null, modelBack = null; // mannequin photos, front and back
const uid = () => Math.random().toString(36).slice(2, 9);
const garment = () => G[S.p.gid];
const partDef = pid => garment().parts.find(q => q.id === pid);
const shapeOf = pid => SH[partDef(pid).shape];
const docH = pid => Math.round(DOC * shapeOf(pid).h / 1000);
const pathOf = pid => { const p = new Path2D(); p.addPath(new Path2D(shapeOf(pid).d), new DOMMatrix().scale(DOC / 1000)); return p; };
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

const DEFAULT_BASE = { trad: '#F3E9D6', genz: '#E9E7E2' };
function newProject(gid, name) {
  const g = G[gid];
  return { id: uid(), name: name || `${g.name} design`, gid, cat: g.cat, updated: Date.now(), parts: {}, v: 0 };
}
function ensurePart(p, pid) {
  if (!p.parts[pid]) {
    const g = G[p.gid];
    p.parts[pid] = { base: DEFAULT_BASE[g.cat], fabric: g.fab[0], sheen: 40, layers: [] };
  }
  const st = p.parts[pid];
  if (!st.layers.length) addLayer(p, pid, 'Layer 1');
  return st;
}
function addLayer(p, pid, name, at) {
  const st = p.parts[pid] || ensurePart(p, pid);
  const prevGid = S.p; // shape needs the project's garment
  const h = Math.round(DOC * SH[G[p.gid].parts.find(q => q.id === pid).shape].h / 1000);
  const L = { id: uid(), name: name || `Layer ${st.layers.length + 1}`, vis: true, op: 100, cv: mkCanvas(DOC, h) };
  if (at == null) st.layers.push(L); else st.layers.splice(at, 0, L);
  st.active = L.id; void prevGid;
  return L;
}
const activeLayer = () => { const st = S.p.parts[S.pid]; return st.layers.find(l => l.id === st.active) || st.layers[st.layers.length - 1]; };

/* ------------------------------------------------------------ part rendering */
const SHADE = {};
function shadeCanvas(shKey, h) {
  const k = shKey + h; if (SHADE[k]) return SHADE[k];
  const sh = SH[shKey], c = mkCanvas(DOC, h), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, DOC, h);
  const strip = (x0, w, a) => { const g = x.createLinearGradient(x0, 0, x0 + w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(x0, 0, w, h); };
  if (sh.fold === 'v') for (let i = 0; i < 14; i++) strip(i * 76 - 20, 60 + (i % 3) * 20, .1 + (i % 4) * .04);
  if (sh.fold === 'pleat') { const n = 8; for (let i = 0; i < n; i++) { const g = x.createLinearGradient(0, 0, DOC, 0); x.save(); x.beginPath(); const t0 = i / n, t1 = (i + 1) / n; x.moveTo(160 + 680 * t0, 0); x.lineTo(160 + 680 * t1, 0); x.lineTo(90 + 820 * t1, h); x.lineTo(90 + 820 * t0, h); x.closePath(); x.clip(); const a = 160 + 680 * t0, b = 90 + 820 * t1; const gg = x.createLinearGradient(a, 0, b, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.75, 'rgba(0,0,0,.08)'); gg.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = gg; x.fillRect(0, 0, DOC, h); x.restore(); void g; } }
  if (sh.fold === 'body') { const g = x.createLinearGradient(0, 0, DOC, 0); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(.22, 'rgba(0,0,0,.06)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(.78, 'rgba(0,0,0,.06)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); x.fillStyle = g; x.fillRect(0, 0, DOC, h); const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,.08)'); v.addColorStop(.3, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.12)'); x.fillStyle = v; x.fillRect(0, 0, DOC, h); }
  if (sh.fold === 'band') { const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,.16)'); v.addColorStop(.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.16)'); x.fillStyle = v; x.fillRect(0, 0, DOC, h); }
  if (sh.fold === 'flat') { const g = x.createRadialGradient(DOC / 2, h / 2, 50, DOC / 2, h / 2, DOC * .7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = g; x.fillRect(0, 0, DOC, h); }
  return SHADE[k] = c;
}
const COMP = {};
/** draws a part: fabric colour + texture, layers, folds. Transparent outside the garment shape. */
function composite(p, pid, opt = {}) {
  const st = ensurePart(p, pid), def = G[p.gid].parts.find(q => q.id === pid), sh = SH[def.shape];
  const h = Math.round(DOC * sh.h / 1000), key = p.id + pid;
  let c = COMP[key]; if (!c || c.height !== h) c = COMP[key] = mkCanvas(DOC, h);
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, DOC, h);
  const path = new Path2D(); path.addPath(new Path2D(sh.d), new DOMMatrix().scale(DOC / 1000));
  x.save(); x.clip(path, sh.evenodd ? 'evenodd' : 'nonzero');
  x.fillStyle = st.base; x.fillRect(0, 0, DOC, h);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = x.createPattern(texture(st.fabric), 'repeat'); x.fillRect(0, 0, DOC, h);
  x.globalCompositeOperation = 'source-over';
  for (const L of st.layers) {
    if (!L.vis) continue; x.globalAlpha = L.op / 100;
    if (opt.moving && L.id === st.active) x.drawImage(L.cv, opt.moving.dx, opt.moving.dy); else x.drawImage(L.cv, 0, 0);
  }
  x.globalAlpha = 1;
  const fold = opt.fold ?? .9;
  if (fold > 0) { x.globalCompositeOperation = 'multiply'; x.globalAlpha = fold; x.drawImage(shadeCanvas(def.shape, h), 0, 0); x.globalAlpha = 1; }
  if (['silk', 'banarasi', 'velvet', 'chiffon'].includes(st.fabric) && fold > 0) { x.globalCompositeOperation = 'screen'; const g = x.createLinearGradient(0, 0, DOC, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.45, `rgba(255,255,255,${st.sheen / 400})`); g.addColorStop(.55, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, DOC, h); }
  x.restore(); x.globalCompositeOperation = 'source-over';
  return c;
}
function drawOutline(x, pid, alpha, scale = 1) {
  const sh = shapeOf(pid);
  x.save(); x.globalAlpha = alpha;
  x.strokeStyle = 'rgba(30,30,34,.85)'; x.lineWidth = 3 / scale; x.stroke(pathOf(pid));
  x.setLineDash([10 / scale, 8 / scale]); x.strokeStyle = 'rgba(40,40,46,.55)'; x.lineWidth = 2 / scale;
  for (const s of sh.seams || []) { const sp = new Path2D(); sp.addPath(new Path2D(s), new DOMMatrix().scale(DOC / 1000)); x.stroke(sp); }
  x.restore();
}

/* ------------------------------------------------------------ figure (assembled outfit) */
function drawFigure(x, p, view, o = {}) {
  const fam = FIG[G[p.gid].fam], W = 900, H = 1200;
  x.save();
  if (o.bg) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#EAE5DC'); g.addColorStop(.7, '#DCD5C9'); g.addColorStop(1, '#C9C1B4'); x.fillStyle = g; x.fillRect(0, 0, W, H); const f = x.createRadialGradient(450, 1150, 10, 450, 1150, 260); f.addColorStop(0, 'rgba(0,0,0,.28)'); f.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = f; x.fillRect(0, 1000, W, 200); }
  const body = view === 'back' && modelBack ? modelBack : model;
  if (o.model !== false && body) x.drawImage(body, 0, 0, W, H);
  const regions = fam[view] || fam.front;
  for (const [col, d] of fam.fill || []) { const pa = new Path2D(d); x.fillStyle = col; x.fill(pa); shadeRegion(x, pa, bbox(d), .5); }
  for (const r of regions) {
    if (!G[p.gid].parts.some(q => q.id === r.part)) continue;
    const st = ensurePart(p, r.part), comp = composite(p, r.part, { fold: .5 }), b = bbox(r.d), pa = new Path2D(r.d);
    x.save(); x.clip(pa, r.evenodd ? 'evenodd' : 'nonzero');
    x.fillStyle = st.base; x.fillRect(b.x, b.y, b.w, b.h);
    const [cx0, cy0, cx1, cy1] = r.crop || [0, 0, 1, 1];
    const sx = comp.width * cx0, sy = comp.height * cy0, sw = comp.width * (cx1 - cx0), sh = comp.height * (cy1 - cy0);
    // inset the source so the part's own outline edge never shows on the body
    const ix = sw * .06, iy = sh * .04;
    if (r.flip) { x.translate(b.x + b.w, b.y); x.scale(-1, 1); x.drawImage(comp, sx + ix, sy + iy, sw - 2 * ix, sh - 2 * iy, 0, 0, b.w, b.h); }
    else x.drawImage(comp, sx + ix, sy + iy, sw - 2 * ix, sh - 2 * iy, b.x, b.y, b.w, b.h);
    x.restore();
    shadeRegion(x, pa, b, .32, r.evenodd);
    x.save(); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 1.2; x.stroke(pa); x.restore();
  }
  if (o.model !== false && view === 'back' && modelBack) { x.save(); x.clip(new Path2D('M370 0 L530 0 L534 196 L546 214 L540 258 Q450 268 360 258 L354 214 L366 196 Z')); x.drawImage(modelBack, 0, 0, W, H); x.restore(); }
  if (o.bg) { const v = x.createRadialGradient(450, 520, 300, 450, 600, 820); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = v; x.fillRect(0, 0, W, H); }
  x.restore();
}
function shadeRegion(x, pa, b, a, eo) {
  x.save(); x.clip(pa, eo ? 'evenodd' : 'nonzero'); x.globalCompositeOperation = 'multiply';
  const g = x.createLinearGradient(b.x, 0, b.x + b.w, 0);
  g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.25, 'rgba(0,0,0,0)'); g.addColorStop(.7, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`);
  x.fillStyle = g; x.fillRect(b.x, b.y, b.w, b.h); x.restore();
}
/** garment silhouette in flat colours, for icons */
function drawIcon(c, gid) {
  const x = c.getContext('2d'), fam = FIG[G[gid].fam], regs = fam.front;
  let bx = 1e9, by = 1e9, bx1 = -1e9, by1 = -1e9;
  for (const r of regs) { const b = bbox(r.d); bx = Math.min(bx, b.x); by = Math.min(by, b.y); bx1 = Math.max(bx1, b.x + b.w); by1 = Math.max(by1, b.y + b.h); }
  const s = Math.min(c.width * .8 / (bx1 - bx), c.height * .8 / (by1 - by));
  x.clearRect(0, 0, c.width, c.height); x.save(); x.translate(c.width / 2 - (bx + bx1) / 2 * s, c.height / 2 - (by + by1) / 2 * s); x.scale(s, s);
  const cols = G[gid].cat === 'trad' ? ['#7A1C36', '#D4AF37', '#0E5A44', '#C9A227'] : ['#E4E2DD', '#B07CFF', '#5B8DEF', '#E85C9C'];
  regs.forEach((r, i) => { const pa = new Path2D(r.d); const k = G[gid].parts.findIndex(q => q.id === r.part); x.fillStyle = cols[Math.max(0, k) % cols.length]; x.fill(pa, r.evenodd ? 'evenodd' : 'nonzero'); x.strokeStyle = '#0006'; x.lineWidth = 1.5 / s * 2; x.stroke(pa); void i; });
  x.restore();
}

/* ------------------------------------------------------------ persistence */
const LIB = 'dm2d.lib';
function serialize(p) {
  const parts = {};
  for (const [pid, st] of Object.entries(p.parts)) parts[pid] = { base: st.base, fabric: st.fabric, sheen: st.sheen, active: st.active, layers: st.layers.map(l => ({ id: l.id, name: l.name, vis: l.vis, op: l.op, data: l.cv.toDataURL('image/png') })) };
  return { id: p.id, name: p.name, gid: p.gid, cat: p.cat, updated: p.updated, parts };
}
function loadProject(id) {
  const raw = store.get('dm2d.p.' + id); if (!raw) return Promise.resolve(null);
  const p = { ...raw, parts: {} }; const waits = [];
  for (const [pid, st] of Object.entries(raw.parts)) {
    const h = Math.round(DOC * SH[G[raw.gid].parts.find(q => q.id === pid).shape].h / 1000);
    p.parts[pid] = { base: st.base, fabric: st.fabric, sheen: st.sheen ?? 40, active: st.active, layers: st.layers.map(l => { const cv = mkCanvas(DOC, h); if (l.data) waits.push(new Promise(ok => { const im = new Image(); im.onload = () => { cv.getContext('2d').drawImage(im, 0, 0); ok(); }; im.onerror = ok; im.src = l.data; })); return { id: l.id, name: l.name, vis: l.vis, op: l.op, cv }; }) };
  }
  return Promise.all(waits).then(() => p);
}
function libList() { return store.get(LIB) || []; }
function thumbOf(p) { const c = mkCanvas(225, 300), x = c.getContext('2d'); x.fillStyle = '#EDE8E0'; x.fillRect(0, 0, 225, 300); x.scale(.25, .25); drawFigure(x, p, 'front', {}); return c.toDataURL('image/jpeg', .8); }
function saveProject(p, quiet) {
  p.updated = Date.now();
  const ok = store.set('dm2d.p.' + p.id, serialize(p));
  const all = libList(), was = all.find(e => e.id === p.id), lib = all.filter(e => e.id !== p.id);
  lib.unshift({ id: p.id, name: p.name, gid: p.gid, cat: p.cat, updated: p.updated, thumb: thumbOf(p), ...(was && was.sample ? { sample: true } : {}) });
  store.set(LIB, lib);
  if (!quiet) { const pill = $('#savedPill'); pill.textContent = ok ? 'Saved' : 'Saved for this visit'; pill.classList.remove('busy'); }
}
let saveT;
function dirty() {
  S.p.v++; const pill = $('#savedPill'); pill.textContent = 'Saving…'; pill.classList.add('busy');
  clearTimeout(saveT); saveT = setTimeout(() => saveProject(S.p), 900);
}

/* ------------------------------------------------------------ sample designs */
function sampleSaree() {
  const p = newProject('saree', 'Emerald zari saree');
  const set = (pid, base, fabric) => { ensurePart(p, pid); Object.assign(p.parts[pid], { base, fabric }); return p.parts[pid].layers[0]; };
  const gold = '#D4AF37', maroon = '#6E1230', em = '#0E5A44';
  const scatter = (L, key, gap, size, c, c2) => { const x = L.cv.getContext('2d'); for (let j = 0, y = gap / 2; y < L.cv.height; y += gap, j++) for (let i = (j % 2) * gap / 2 + gap / 4; i < DOC; i += gap) stampMotif(x, key, i, y, size, c, c2); };
  const band = (L, y0, y1, key, size, c, c2) => { const x = L.cv.getContext('2d'); const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#B8860B'); g.addColorStop(.5, '#F1D77A'); g.addColorStop(1, '#B8860B'); x.fillStyle = g; x.fillRect(0, y0, DOC, y1 - y0); if (key) for (let i = size / 2; i < DOC; i += size * 1.1) stampMotif(x, key, i, (y0 + y1) / 2, size, c, c2); };
  let L = set('body', em, 'silk'); L.name = 'Gold buttis'; scatter(L, 'butti', 110, 34, gold, '#F7E7A1');
  for (const pid of ['bup', 'blow']) { L = set(pid, maroon, 'banarasi'); L.name = 'Zari border'; band(L, 40, 62, null); band(L, 108, 130, null); const x = L.cv.getContext('2d'); for (let i = 30; i < DOC; i += 62) stampMotif(x, 'temple', i, 85, 40, gold, maroon); }
  L = set('pallu', maroon, 'banarasi'); L.name = 'Zari bands'; band(L, 60, 130, 'temple', 56, maroon, gold); band(L, 980, 1030, null);
  { const x = L.cv.getContext('2d'); for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) stampMotif(x, 'paisley', 210 + i * 190 + (j % 2) * 95, 230 + j * 140, 100, gold, maroon, j % 2 ? .4 : -.4); }
  L = set('pleats', em, 'silk'); L.name = 'Buttis'; scatter(L, 'butti', 120, 30, gold, '#F7E7A1');
  for (const pid of ['bfront', 'bback', 'sleeves']) { L = set(pid, maroon, 'silk'); L.name = 'Zari work'; scatter(L, 'butti', 90, 22, gold, '#F7E7A1'); }
  { const x = p.parts.sleeves.layers[0].cv.getContext('2d'); x.save(); x.clip(new Path2D(SH.sleeve.d)); x.fillStyle = gold; x.fillRect(0, 560, DOC, 80); for (let i = 280; i < 740; i += 50) stampMotif(x, 'temple', i, 600, 34, maroon, gold); x.restore(); }
  { const x = p.parts.bback.layers[0].cv.getContext('2d'); x.strokeStyle = gold; x.lineWidth = 12; x.beginPath(); x.moveTo(500, 520); x.quadraticCurveTo(470, 640, 430, 760); x.moveTo(500, 520); x.quadraticCurveTo(530, 640, 570, 760); x.stroke(); stampMotif(x, 'lotus', 500, 600, 110, gold, '#F1D77A'); }
  L = set('neck', gold, 'banarasi'); L.name = 'Bead line'; { const x = L.cv.getContext('2d'); for (let t = 0; t <= 1; t += .04) { const px = (1 - t) * (1 - t) * 205 + 2 * (1 - t) * t * 500 + t * t * 795, py = (1 - t) * (1 - t) * 70 + 2 * (1 - t) * t * 480 + t * t * 70; x.fillStyle = maroon; x.beginPath(); x.arc(px, py, 12, 0, 7); x.fill(); } }
  L = set('waist', gold, 'banarasi'); L.name = 'Hooks line'; { const x = L.cv.getContext('2d'); for (let i = 80; i < 940; i += 40) stampMotif(x, 'diamond', i, 150, 26, maroon, gold); }
  return p;
}
function sampleTee() {
  const p = newProject('tee', 'Oversized AURA tee');
  const set = (pid, base, fabric) => { ensurePart(p, pid); Object.assign(p.parts[pid], { base, fabric }); return p.parts[pid].layers[0]; };
  const bk = '#151517', wh = '#F5F2EC', pk = '#E85C9C', li = '#B07CFF';
  let L = set('front', bk, 'jersey'); L.name = 'Graphic';
  { const x = L.cv.getContext('2d'); x.textAlign = 'center'; x.fillStyle = wh; x.font = '800 190px Jakarta, sans-serif'; x.fillText('AURA', 500, 470); x.font = '600 52px DMSans, sans-serif'; x.fillStyle = li; x.fillText('STUDIOS · DESIGNED BY ME', 500, 550); stampMotif(x, 'star', 740, 300, 90, pk); stampMotif(x, 'star', 280, 640, 60, li); stampMotif(x, 'bolt', 640, 700, 110, pk); }
  L = set('back', bk, 'jersey'); L.name = 'Back print'; { const x = L.cv.getContext('2d'); x.textAlign = 'center'; x.fillStyle = pk; x.font = '800 120px Jakarta, sans-serif'; x.fillText('NO RULES', 500, 330); x.fillStyle = wh; x.font = '800 120px Jakarta, sans-serif'; x.fillText('JUST FITS', 500, 460); for (let i = 0; i < 5; i++) stampMotif(x, 'star', 300 + i * 100, 580, 50, li); }
  for (const pid of ['lsleeve', 'rsleeve']) { L = set(pid, bk, 'jersey'); L.name = 'Stripes'; const x = L.cv.getContext('2d'); x.fillStyle = wh; x.fillRect(0, 380, DOC, 34); x.fillStyle = pk; x.fillRect(0, 430, DOC, 34); }
  for (const pid of ['collar', 'cuffs', 'hem']) set(pid, '#202024', 'jersey');
  L = set('pockets', bk, 'jersey'); L.name = 'Patch'; { const x = L.cv.getContext('2d'); stampMotif(x, 'smile', 500, 300, 240, '#F2C230', bk); }
  set('neckline', bk, 'jersey');
  return p;
}

/* ------------------------------------------------------------ routing */
const SCREENS = { home: 's-home', garments: 's-garments', parts: 's-parts', studio: 's-studio', outfit: 's-outfit', result: 's-result', tryon: 's-tryon', library: 's-library' };
function go(name, push = true) {
  if (['parts', 'studio', 'outfit', 'result', 'tryon'].includes(name) && !S.p) name = 'home';
  S.screen = name;
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === SCREENS[name]));
  if (push && location.hash.slice(1) !== name) history.pushState(null, '', '#' + name);
  const top = { home: ['Aura Studios', 'Design your own outfit'], garments: ['Step 1 of 4', 'Choose a garment'], parts: ['Step 2 of 4', S.p ? S.p.name : ''], studio: [S.p ? S.p.name : '', S.pid && S.p ? partDef(S.pid).name : ''], outfit: ['Step 3 of 4', 'Complete outfit'], result: ['Step 4 of 4', 'Final outfit'], tryon: ['Step 4 of 4', 'Try on my photo'], library: ['Aura Studios', 'My designs'] }[name];
  $('#topEyebrow').textContent = top[0]; $('#topTitle').textContent = top[1];
  $('#topStudio').hidden = name !== 'studio'; $('#topLib').hidden = !['home', 'garments'].includes(name);
  $('#backBtn').style.visibility = name === 'home' ? 'hidden' : 'visible';
  closeSheet();
  ({ home: renderHome, garments: renderGarments, parts: renderParts, studio: openStudio, outfit: renderOutfit, result: renderResult, tryon: renderTry, library: renderLibrary })[name]();
}
const BACK = { garments: 'home', parts: 'garments', studio: 'parts', outfit: 'studio', result: 'outfit', tryon: 'result', library: 'home' };
$('#backBtn').onclick = () => { if (S.screen === 'studio' && S.p) saveProject(S.p, true); go(BACK[S.screen] || 'home'); };
addEventListener('popstate', () => go(location.hash.slice(1) || 'home', false));
document.addEventListener('click', e => { const t = e.target.closest('[data-go]'); if (t) go(t.dataset.go); });
$('#libBtn').onclick = () => go('library');

/* ------------------------------------------------------------ home */
const FLOW = ['Choose a category', 'Pick a garment', 'Pick a part', 'Draw and customise', 'Patterns and fabric', 'Preview the outfit', 'Generate the AI photo', 'Try it on your photo', 'Save and download'];
function renderHome() {
  $('#flowSteps').innerHTML = FLOW.map((t, i) => `<li><b>${i + 1}</b>${t}</li>`).join('');
  $$('.catart').forEach(c => {
    const x = c.getContext('2d'); x.fillStyle = c.dataset.art === 'trad' ? '#211A1C' : '#1B1A22'; x.fillRect(0, 0, 520, 360);
    const p = c.dataset.art === 'trad' ? SAMPLES.saree : SAMPLES.tee; if (!p) return;
    const g = x.createRadialGradient(260, 200, 20, 260, 200, 300); g.addColorStop(0, c.dataset.art === 'trad' ? '#3a2a2e' : '#2c2a3a'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 520, 360);
    for (const [vw, tx] of [['front', 55], ['back', 195]]) { x.save(); x.translate(tx, 2); x.scale(.295, .295); drawFigure(x, p, vw); x.restore(); }
  });
  const lib = libList().slice(0, 8);
  $('#recentStrip').innerHTML = lib.length ? lib.map(cardHtml).join('') : '<p class="sub">Your designs will show here.</p>';
}
function cardHtml(e) {
  const d = new Date(e.updated);
  return `<div class="lcard" data-id="${esc(e.id)}"><button class="th" data-open="${esc(e.id)}" aria-label="Open ${esc(e.name)}"><img src="${esc(e.thumb || '')}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"></button><div class="lb"><input type="text" value="${esc(e.name)}" data-rename="${esc(e.id)}" aria-label="Design name"><small>${esc(G[e.gid].name)} · ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small>${S.screen === 'library' ? `<div class="la"><button data-open="${esc(e.id)}">Edit</button><button data-dup="${esc(e.id)}">Duplicate</button><button data-exp="${esc(e.id)}">Export</button><button data-del="${esc(e.id)}" aria-label="Delete">Delete</button></div>` : ''}</div></div>`;
}
$$('.cat').forEach(b => b.onclick = () => { S.cat = b.dataset.cat; go('garments'); });

/* ------------------------------------------------------------ garments */
function renderGarments() {
  $$('#catSeg button').forEach(b => b.classList.toggle('on', b.dataset.cat === S.cat));
  $('#garGrid').innerHTML = ORDER[S.cat].map(id => `<button class="gcard" data-g="${id}"><canvas width="240" height="240" data-icon="${id}"></canvas><strong>${G[id].name}</strong><span>${G[id].desc}</span>${id === 'saree' ? '<span class="tag">Own saree workspace</span>' : ''}</button>`).join('');
  $$('[data-icon]').forEach(c => drawIcon(c, c.dataset.icon));
}
$$('#catSeg button').forEach(b => b.onclick = () => { S.cat = b.dataset.cat; renderGarments(); });
$('#garGrid').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const gid = b.dataset.g; S.p = newProject(gid); S.undo = []; S.redo = []; S.pid = G[gid].parts[0].id; saveProject(S.p, true); go('parts'); };

/* ------------------------------------------------------------ parts */
function partThumb(c, pid, p = S.p) {
  const x = c.getContext('2d'), comp = composite(p, pid), s = Math.min(c.width * .86 / comp.width, c.height * .86 / comp.height);
  x.clearRect(0, 0, c.width, c.height); x.save(); x.translate((c.width - comp.width * s) / 2, (c.height - comp.height * s) / 2); x.scale(s, s);
  x.shadowColor = '#0009'; x.shadowBlur = 20; x.drawImage(comp, 0, 0); x.shadowBlur = 0; x.restore();
}
function renderParts() {
  const g = garment();
  $('#partsSub').textContent = S.p.gid === 'saree' ? 'Your saree is split into 10 parts. Each one has its own canvas, layers, colours and patterns. Start anywhere.' : `Your ${g.name.toLowerCase()} is split into ${g.parts.length} parts. Design each one on its own canvas.`;
  $('#partGrid').innerHTML = g.parts.map((q, i) => `<button class="pcard" data-p="${q.id}"><canvas width="320" height="240" data-pt="${q.id}"></canvas><strong><span class="num">${i + 1}</span>${esc(q.name)}</strong><span>${partStatus(q.id)}</span></button>`).join('');
  $$('[data-pt]').forEach(c => partThumb(c, c.dataset.pt));
}
const partStatus = pid => { const st = S.p.parts[pid]; if (!st) return 'Not started'; const n = st.layers.filter(l => !isBlank(l.cv)).length; if (!n && st.base === DEFAULT_BASE[G[S.p.gid].cat] && st.fabric === G[S.p.gid].fab[0]) return 'Not started'; return n ? `${n} layer${n > 1 ? 's' : ''} · ${FABRICS[st.fabric]}` : `Plain · ${FABRICS[st.fabric]}`; };
function isBlank(cv) { const x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4 * 97) if (d[i]) return false; return true; }
$('#partGrid').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; S.pid = b.dataset.p; go('studio'); };

/* ------------------------------------------------------------ studio */
const cv = $('#cv'), cx = cv.getContext('2d'), cwrap = $('#cwrap');
const TOOLS = [['move', 'Move layer', 'V'], ['pencil', 'Pencil', 'P'], ['brush', 'Brush', 'B'], ['eraser', 'Eraser', 'E'], ['line', 'Line', 'L'], ['rect', 'Rectangle', 'R'], ['ellipse', 'Ellipse', 'O'], ['gradient', 'Gradient', 'G'], ['stamp', 'Pattern stamp', 'S'], ['text', 'Text', 'T'], ['fill', 'Fill part', 'F'], ['hand', 'Pan', 'H']];
const TABS = [['parts', 'Parts'], ['colour', 'Colour'], ['pattern', 'Pattern'], ['fabric', 'Fabric'], ['layers', 'Layers'], ['ai', 'AI']];
function renderTools() {
  $('#rail').innerHTML = TOOLS.map(([id, n, k], i) => `${i === 11 ? '<div class="sep"></div>' : ''}<button class="tool ${S.tool === id ? 'on' : ''}" data-tool="${id}" aria-label="${n} (${k})" title="${n} · ${k}">${ico(id)}<span class="k">${k}</span></button>`).join('');
  $('#mtools').innerHTML = `<div class="mrow">${TOOLS.map(([id, n]) => `<button class="tool ${S.tool === id ? 'on' : ''}" data-tool="${id}" aria-label="${n}">${ico(id)}</button>`).join('')}<button class="tool" data-act="undo" aria-label="Undo"><svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/></svg></button><button class="tool" data-act="redo" aria-label="Redo"><svg viewBox="0 0 24 24"><path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/></svg></button></div><div class="mtabs">${TABS.map(([id, n]) => `<button data-mtab="${id}" class="${S.sheetOpen && S.tab === id ? 'on' : ''}">${ico(id === 'colour' ? 'colour' : id)}${n}</button>`).join('')}</div>`;
  app.style.setProperty('--mt-h', ($('#mtools').offsetHeight || 112) + 'px');
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tool]'); if (t) { setTool(t.dataset.tool); return; }
  const m = e.target.closest('[data-mtab]'); if (m) { if (S.sheetOpen && S.tab === m.dataset.mtab) closeSheet(); else { S.tab = m.dataset.mtab; S.sheetOpen = true; $('#panel').classList.add('open'); renderPanel(); renderTools(); } }
});
function closeSheet() { S.sheetOpen = false; $('#panel').classList.remove('open'); if (S.screen === 'studio') renderTools(); }
function setTool(t) { S.tool = t; renderTools(); hud(); if (t === 'stamp' && S.tab !== 'pattern' && app.className !== 'phone') { S.tab = 'pattern'; renderPanel(); } cv.style.cursor = t === 'hand' ? 'grab' : t === 'move' ? 'move' : 'crosshair'; }
function hud() { const L = S.p && S.pid ? activeLayer() : null; const n = Object.fromEntries(TOOLS.map(t => [t[0], t[1]]))[S.tool]; $('#hud').textContent = `${n} · ${S.tool === 'stamp' ? MOTIFS[S.motif]?.name || 'My pattern' : S.size + ' px'} · ${L ? L.name : ''}`; }
function openStudio() {
  if (!S.pid) S.pid = garment().parts[0].id;
  ensurePart(S.p, S.pid);
  S.view = partDef(S.pid).side === 'back' ? 'back' : 'front';
  $$('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === S.view));
  $('#topTitle').textContent = partDef(S.pid).name; $('#topEyebrow').textContent = S.p.name;
  $('#partBar').innerHTML = garment().parts.map((q, i) => `<button class="chip ${q.id === S.pid ? 'on' : ''}" data-part="${q.id}">${i + 1} · ${esc(q.name)}</button>`).join('');
  const on = $('#partBar .chip.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  $('#ptabs').innerHTML = TABS.map(([id, n]) => `<button data-tab="${id}" class="${S.tab === id ? 'on' : ''}">${ico(id)}${n}</button>`).join('') ;
  if (!$('#panel .grab')) $('#panel').insertAdjacentHTML('afterbegin', '<div class="grab"></div>');
  renderTools(); renderPanel(); fit(); hud(); $('#aiBar').hidden = true;
}
$('#partBar').onclick = e => { const b = e.target.closest('[data-part]'); if (b) switchPart(b.dataset.part); };
function switchPart(pid) { S.pid = pid; S.undo = []; S.redo = []; openStudio(); }
$('#ptabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; S.tab = b.dataset.tab; $$('#ptabs button').forEach(x => x.classList.toggle('on', x === b)); renderPanel(); };
$$('#viewSeg button').forEach(b => b.onclick = () => {
  const d = partDef(S.pid);
  if (d.pair) { switchPart(d.pair); toast(`Showing ${partDef(d.pair).name.toLowerCase()}`); }
  else { $$('#viewSeg button').forEach(x => x.classList.toggle('on', x === b)); S.view = b.dataset.v; S.mirrorView = S.view === 'back'; draw(); toast(S.view === 'back' ? 'Back view: same part, seen from behind' : 'Front view'); }
});
$('#toOutfit').onclick = () => { saveProject(S.p, true); go('outfit'); };
$('#refOp').oninput = e => { S.ref = +e.target.value; $('#refVal').textContent = S.ref + '%'; draw(); };

/* view transform */
let DPR = 1, CW = 0, CH = 0;
function fit() {
  const r = cwrap.getBoundingClientRect(); DPR = Math.min(2, devicePixelRatio || 1); CW = r.width; CH = r.height;
  cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  S.z = 1; S.px = 0; S.py = 0; draw();
}
function baseScale() { const h = docH(S.pid), top = app.className === 'phone' ? 92 : 96, bot = 76; return Math.min((CW - 48) / (DOC + 60), (CH - top - bot) / (h + 60)); }
function view() { const s = baseScale() * S.z, h = docH(S.pid), top = app.className === 'phone' ? 92 : 96; return { s, ox: CW / 2 - DOC * s / 2 + S.px, oy: top + (CH - top - 76) / 2 - h * s / 2 + S.py }; }
const toDoc = (mx, my) => { const v = view(); return { x: (mx - v.ox) / v.s, y: (my - v.oy) / v.s }; };
let preview = null, moving = null;
function draw() {
  if (S.screen !== 'studio' || !S.p) return;
  const v = view(), h = docH(S.pid), x = cx;
  x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, CW, CH);
  x.fillStyle = '#0F0F11'; x.fillRect(0, 0, CW, CH);
  x.fillStyle = '#1d1d21'; for (let gx = (v.ox % 24 + 24) % 24; gx < CW; gx += 24) for (let gy = (v.oy % 24 + 24) % 24; gy < CH; gy += 24) x.fillRect(gx, gy, 1.2, 1.2);
  x.save(); x.translate(v.ox, v.oy); x.scale(v.s, v.s);
  if (S.mirrorView) { x.translate(DOC, 0); x.scale(-1, 1); }
  // ivory drawing sheet under the garment, like the live studio
  x.fillStyle = '#F7F4EE'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 40 / v.s * S.z; x.fillRect(-30, -30, DOC + 60, h + 60); x.shadowBlur = 0;
  const comp = composite(S.p, S.pid, { fold: .9 * S.ref / 100, moving });
  x.drawImage(comp, 0, 0);
  drawOutline(x, S.pid, .25 + .75 * S.ref / 100, v.s);
  if (preview) { x.save(); x.clip(pathOf(S.pid)); drawShape(x, preview, true); x.restore(); }
  x.restore();
  $('#zoomVal').textContent = Math.round(S.z * 100) + '%';
}
function zoomAt(f, mx = CW / 2, my = CH / 2) {
  const before = toDoc(mx, my); S.z = Math.max(.3, Math.min(12, S.z * f)); const v = view();
  S.px += mx - (before.x * v.s + v.ox); S.py += my - (before.y * v.s + v.oy); draw();
}
$('#zoomIn').onclick = () => zoomAt(1.25); $('#zoomOut').onclick = () => zoomAt(.8); $('#zoomVal').onclick = () => { S.z = 1; S.px = S.py = 0; draw(); };
cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0 && !e.shiftKey && Math.abs(e.deltaX) < 1) zoomAt(Math.exp(-e.deltaY * .0016), e.clientX - r.left, e.clientY - r.top); else { S.px -= e.deltaX; S.py -= e.deltaY; draw(); } }, { passive: false });
new ResizeObserver(() => { if (S.screen === 'studio') { const r = cwrap.getBoundingClientRect(); if (Math.abs(r.width - CW) > 1 || Math.abs(r.height - CH) > 1) fit(); } }).observe(cwrap);

/* undo */
function snap() { const L = activeLayer(); S.undo.push({ pid: S.pid, lid: L.id, img: L.cv.getContext('2d').getImageData(0, 0, L.cv.width, L.cv.height) }); if (S.undo.length > 15) S.undo.shift(); S.redo = []; }
function undoRedo(from, to) {
  const e = from.pop(); if (!e) return toast(from === S.undo ? 'Nothing to undo' : 'Nothing to redo');
  if (e.pid !== S.pid) switchPartKeep(e.pid);
  const L = S.p.parts[e.pid].layers.find(l => l.id === e.lid); if (!L) return;
  const x = L.cv.getContext('2d'); to.push({ ...e, img: x.getImageData(0, 0, L.cv.width, L.cv.height) }); x.putImageData(e.img, 0, 0); draw(); dirty();
}
function switchPartKeep(pid) { const u = S.undo, r = S.redo; S.pid = pid; openStudio(); S.undo = u; S.redo = r; }
$('#undoBtn').onclick = () => undoRedo(S.undo, S.redo); $('#redoBtn').onclick = () => undoRedo(S.redo, S.undo);
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (!a) return; if (a.dataset.act === 'undo') undoRedo(S.undo, S.redo); if (a.dataset.act === 'redo') undoRedo(S.redo, S.undo); });

/* pointer input */
const ptrs = new Map(); let stroke = null, pinch = null, spaceDown = false;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (S.sheetOpen) closeSheet();
  if (ptrs.size === 2) { if (stroke && stroke.snapped) { const u = S.undo.pop(); if (u) activeLayer().cv.getContext('2d').putImageData(u.img, 0, 0); } stroke = null; preview = null; moving = null; const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, z: S.z }; draw(); return; }
  if (ptrs.size > 2) return;
  const pan = S.tool === 'hand' || spaceDown || e.button === 1;
  const d = toDoc(e.offsetX, e.offsetY), L = activeLayer();
  if (pan) { stroke = { pan: true, lx: e.offsetX, ly: e.offsetY }; cv.style.cursor = 'grabbing'; return; }
  if (!L.vis) { toast('This layer is hidden. Show it in Layers to draw on it.'); return; }
  stroke = { tool: S.tool, a: d, b: d, last: d, pressure: e.pressure || .5 };
  if (['pencil', 'brush', 'eraser', 'line', 'rect', 'ellipse', 'gradient', 'stamp', 'fill', 'move'].includes(S.tool)) { snap(); stroke.snapped = true; }
  if (['pencil', 'brush', 'eraser'].includes(S.tool)) dab(d, d, e.pressure);
  if (S.tool === 'stamp') { stampMotif(L.cv.getContext('2d'), S.motif, d.x, d.y, S.motifSize, S.color, S.color2); stroke.lastStamp = d; dirty(); }
  if (S.tool === 'fill') { const x = L.cv.getContext('2d'); x.save(); x.clip(pathOf(S.pid)); x.globalAlpha = S.alpha / 100; x.fillStyle = S.color; x.fillRect(0, 0, DOC, docH(S.pid)); x.restore(); stroke = null; dirty(); }
  if (S.tool === 'text') { stroke = null; askText(d); }
  if (S.tool === 'move') moving = { dx: 0, dy: 0 };
  draw();
});
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; zoomAt(pinch.z * d / pinch.d / S.z, mx, my); S.px += mx - pinch.mx; S.py += my - pinch.my; pinch.mx = mx; pinch.my = my; draw(); return; }
  if (!stroke) return;
  if (stroke.pan) { S.px += e.offsetX - stroke.lx; S.py += e.offsetY - stroke.ly; stroke.lx = e.offsetX; stroke.ly = e.offsetY; draw(); return; }
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of evs) {
    const d = toDoc(ev.offsetX, ev.offsetY);
    if (['pencil', 'brush', 'eraser'].includes(stroke.tool)) { dab(stroke.last, d, ev.pressure); stroke.last = d; }
    else if (stroke.tool === 'stamp') { if (Math.hypot(d.x - stroke.lastStamp.x, d.y - stroke.lastStamp.y) > S.spacing * S.motifSize / 100) { stampMotif(activeLayer().cv.getContext('2d'), S.motif, d.x, d.y, S.motifSize, S.color, S.color2, Math.atan2(d.y - stroke.lastStamp.y, d.x - stroke.lastStamp.x) * 0); stroke.lastStamp = d; } }
    else if (stroke.tool === 'move') moving = { dx: d.x - stroke.a.x, dy: d.y - stroke.a.y };
    else { stroke.b = d; preview = { ...stroke }; }
  }
  draw();
});
const endPtr = e => {
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (!stroke) return;
  if (stroke.pan) { stroke = null; cv.style.cursor = S.tool === 'hand' ? 'grab' : 'crosshair'; return; }
  const L = activeLayer(), x = L.cv.getContext('2d');
  if (['line', 'rect', 'ellipse', 'gradient'].includes(stroke.tool)) { x.save(); x.clip(pathOf(S.pid)); drawShape(x, stroke, false); x.restore(); }
  if (stroke.tool === 'move' && moving) { const t = mkCanvas(L.cv.width, L.cv.height); t.getContext('2d').drawImage(L.cv, moving.dx, moving.dy); x.clearRect(0, 0, L.cv.width, L.cv.height); x.drawImage(t, 0, 0); moving = null; }
  stroke = null; preview = null; draw(); dirty();
};
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
function dab(a, b, pr) {
  const L = activeLayer(), x = L.cv.getContext('2d'), p = pr && pr !== .5 ? pr : .5;
  x.save(); x.lineCap = x.lineJoin = 'round';
  if (S.tool === 'eraser') { x.globalCompositeOperation = 'destination-out'; x.lineWidth = S.size * 2; x.strokeStyle = '#000'; }
  else if (S.tool === 'pencil') { x.globalAlpha = S.alpha / 100; x.lineWidth = Math.max(1, S.size * .55); x.strokeStyle = S.color; }
  else { x.globalAlpha = S.alpha / 100 * .9; x.lineWidth = S.size * (.5 + p); x.strokeStyle = S.color; x.shadowColor = S.color; x.shadowBlur = S.size * .35; }
  x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + .01, b.y); x.stroke(); x.restore();
}
function drawShape(x, s, isPreview) {
  const { a, b } = s; x.save(); x.globalAlpha = S.alpha / 100; x.lineWidth = S.size; x.strokeStyle = S.color; x.fillStyle = S.color; x.lineCap = 'round';
  if (s.tool === 'line') { x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); }
  if (s.tool === 'rect') { const r = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)]; S.fillShapes ? x.fillRect(...r) : x.strokeRect(...r); }
  if (s.tool === 'ellipse') { x.beginPath(); x.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2 + .1, Math.abs(b.y - a.y) / 2 + .1, 0, 0, 7); S.fillShapes ? x.fill() : x.stroke(); }
  if (s.tool === 'gradient') { const g = x.createLinearGradient(a.x, a.y, b.x, b.y); g.addColorStop(0, S.color); g.addColorStop(1, S.color2); x.fillStyle = g; if (isPreview) x.globalAlpha *= .85; x.fillRect(-10, -10, DOC + 20, docH(S.pid) + 20); if (isPreview) { x.globalAlpha = 1; x.strokeStyle = '#fff'; x.lineWidth = 3; x.setLineDash([8, 6]); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); } }
  x.restore();
}
function askText(d) {
  dialog('Add text', `<input type="text" id="txtIn" placeholder="Type a word or name" maxlength="40"><div class="lbl">Font</div><div class="chips" id="fontChips">${[['Jakarta', 'Bold sans'], ['Cormorant', 'Couture serif'], ['DMSans', 'Clean']].map(([f, n]) => `<button data-font="${f}" class="${S.font === f ? 'on' : ''}">${n}</button>`).join('')}</div><p class="fine">Size follows the brush size. Colour follows the brush colour.</p>`,
    [['Cancel'], ['Add text', () => { const t = $('#txtIn').value.trim(); if (!t) return; snap(); const x = activeLayer().cv.getContext('2d'); x.save(); x.globalAlpha = S.alpha / 100; x.fillStyle = S.color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${S.font === 'Cormorant' ? 600 : 800} ${Math.max(24, S.size * 7)}px ${S.font}, sans-serif`; x.fillText(t, d.x, d.y); x.restore(); draw(); dirty(); }, true]]);
  setTimeout(() => $('#txtIn')?.focus(), 50);
  $('#fontChips').onclick = e => { const b = e.target.closest('[data-font]'); if (!b) return; S.font = b.dataset.font; $$('#fontChips button').forEach(x => x.classList.toggle('on', x === b)); };
}
addEventListener('keydown', e => {
  if (S.screen !== 'studio' || e.target.closest('input,textarea') || !$('#dlg').hidden) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? undoRedo(S.redo, S.undo) : undoRedo(S.undo, S.redo); return; }
  if (mod && k === 'y') { e.preventDefault(); undoRedo(S.redo, S.undo); return; }
  if (mod && k === 'c') { e.preventDefault(); layerAct('copy'); return; }
  if (mod && k === 'v') { e.preventDefault(); layerAct('paste'); return; }
  if (mod && k === 'd') { e.preventDefault(); layerAct('dup'); return; }
  if (e.key === ' ') { spaceDown = true; cv.style.cursor = 'grab'; e.preventDefault(); return; }
  if (k === '[') { S.size = Math.max(1, S.size - 2); hud(); return; } if (k === ']') { S.size = Math.min(120, S.size + 2); hud(); return; }
  if (k === '+' || k === '=') return zoomAt(1.25); if (k === '-') return zoomAt(.8); if (k === '0') { S.z = 1; S.px = S.py = 0; return draw(); }
  const t = TOOLS.find(t => t[2].toLowerCase() === k); if (t && !mod) setTool(t[0]);
});
addEventListener('keyup', e => { if (e.key === ' ') { spaceDown = false; cv.style.cursor = 'crosshair'; } });

/* ------------------------------------------------------------ side panel */
function renderPanel() {
  const b = $('#pbody'), st = ensurePart(S.p, S.pid);
  $$('#ptabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === S.tab));
  const sw = (cur, key) => `<div class="sw">${PALETTE.map(c => `<button style="background:${c}" data-${key}="${c}" class="${cur.toLowerCase() === c.toLowerCase() ? 'on' : ''}" aria-label="Colour ${c}"></button>`).join('')}</div>`;
  if (S.tab === 'colour') b.innerHTML = `
    <div class="lbl">Brush colour</div>${sw(S.color, 'c1')}
    <div class="crow" style="margin-top:10px"><label class="cpick"><input type="color" id="c1In" value="${S.color}">Any colour</label><label class="cpick"><input type="color" id="c2In" value="${S.color2}">Second colour</label></div>
    <div class="lbl">Gradient</div><div class="crow"><div style="flex:1;height:30px;border-radius:9px;background:linear-gradient(90deg,${S.color},${S.color2})"></div><button class="btn sm ghost" data-tool="gradient">Draw gradient</button></div>
    <div class="lbl">Brush</div>
    <label class="slider">Size<b id="szV">${S.size} px</b><input type="range" min="1" max="120" value="${S.size}" id="szIn"></label>
    <label class="slider">Opacity<b id="alV">${S.alpha}%</b><input type="range" min="5" max="100" value="${S.alpha}" id="alIn"></label>
    <div class="lbl">Shapes</div><div class="chips"><button data-fs="0" class="${S.fillShapes ? '' : 'on'}">Outline</button><button data-fs="1" class="${S.fillShapes ? 'on' : ''}">Filled</button></div>
    <div class="lbl">Fabric colour of this part</div>${sw(st.base, 'base')}
    <div class="lact"><button class="btn sm ghost" data-tool="fill">Fill part with brush colour</button></div>`;
  if (S.tab === 'pattern') b.innerHTML = `
    <div class="lbl">Motifs</div><div class="mgrid">${Object.keys(MOTIFS).map(k => `<button data-motif="${k}" class="${S.motif === k ? 'on' : ''}" aria-label="${MOTIFS[k].name}" title="${MOTIFS[k].name}"><canvas width="80" height="80" data-mt="${k}"></canvas></button>`).join('')}${S.uploadImg ? `<button data-motif="upload" class="${S.motif === 'upload' ? 'on' : ''}" aria-label="My pattern"><canvas width="80" height="80" data-mt="upload"></canvas></button>` : ''}</div>
    <div class="lact"><button class="btn sm ghost" id="upPat">${ico('plus')}Upload my pattern</button></div>
    <label class="slider" style="margin-top:12px">Motif size<b id="msV">${S.motifSize}</b><input type="range" min="16" max="300" value="${S.motifSize}" id="msIn"></label>
    <label class="slider">Spacing<b id="spV">${S.spacing}%</b><input type="range" min="60" max="300" value="${S.spacing}" id="spIn"></label>
    <div class="lbl">Place it</div>
    <div class="lact"><button class="btn sm pri" data-tool="stamp">Stamp by hand</button><button class="btn sm ghost" data-rep="border">Repeat along border</button><button class="btn sm ghost" data-rep="hem">Repeat along hem</button><button class="btn sm ghost" data-rep="all">All-over print</button></div>
    <p class="note">Motifs use the brush colour with the second colour for details. Each placement goes on a new layer, so you can move or remove it.</p>`;
  if (S.tab === 'fabric') b.innerHTML = `
    <div class="lbl">Fabric for ${esc(partDef(S.pid).name.toLowerCase())}</div>
    <div class="fgrid">${Object.keys(FABRICS).map(k => `<button data-fab="${k}" class="${st.fabric === k ? 'on' : ''}"><canvas width="160" height="46" data-ft="${k}"></canvas>${FABRICS[k]}${garment().fab.includes(k) ? '' : ''}</button>`).join('')}</div>
    <label class="slider" style="margin-top:12px">Sheen<b id="shV">${st.sheen}%</b><input type="range" min="0" max="100" value="${st.sheen}" id="shIn"></label>
    <div class="lbl">Fabric colour</div>${sw(st.base, 'base')}
    <div class="lact"><button class="btn sm ghost" id="fabAll">Use this fabric on every part</button></div>
    <p class="note">The fabric texture shows under your drawing while you design, and goes to the AI with your design.</p>`;
  if (S.tab === 'layers') {
    const ls = [...st.layers].reverse();
    b.innerHTML = `<div class="layers">${ls.map(l => `<div class="layer ${l.id === st.active ? 'on' : ''}" data-lay="${l.id}"><button class="ib sm" data-vis="${l.id}" aria-label="${l.vis ? 'Hide' : 'Show'} layer">${ico(l.vis ? 'eye' : 'eyeoff')}</button><canvas width="88" height="68" data-lt="${l.id}"></canvas><input type="text" value="${esc(l.name)}" data-lname="${l.id}" aria-label="Layer name"><span class="op">${l.op}%</span></div>`).join('')}</div>
    <label class="slider" style="margin-top:10px">Layer opacity<b id="loV">${activeLayer().op}%</b><input type="range" min="0" max="100" value="${activeLayer().op}" id="loIn"></label>
    <div class="lact"><button class="btn sm ghost" data-la="add">${ico('plus')}New layer</button><button class="btn sm ghost" data-la="dup">Duplicate</button><button class="btn sm ghost" data-la="copy">Copy</button><button class="btn sm ghost" data-la="paste">Paste</button><button class="btn sm ghost" data-la="up">Move up</button><button class="btn sm ghost" data-la="down">Move down</button><button class="btn sm ghost" data-la="del">Delete</button></div>
    <div class="lbl">Transform layer</div>
    <div class="lact"><button class="btn sm ghost" data-la="rotl">Rotate left</button><button class="btn sm ghost" data-la="rotr">Rotate right</button><button class="btn sm ghost" data-la="grow">Bigger</button><button class="btn sm ghost" data-la="shrink">Smaller</button><button class="btn sm ghost" data-la="flip">Mirror</button></div>
    <div class="lbl">Export</div>
    <div class="lact"><button class="btn sm ghost" data-la="export">Export this part (transparent PNG)</button></div>`;
  }
  if (S.tab === 'parts') b.innerHTML = `<div class="parts-list">${garment().parts.map((q, i) => `<button data-part="${q.id}" class="${q.id === S.pid ? 'on' : ''}"><canvas width="104" height="80" data-ppt="${q.id}"></canvas><div><div>${i + 1}. ${esc(q.name)}</div><span>${partStatus(q.id)}</span></div>${q.side !== 'both' ? `<span>${q.side}</span>` : '<span></span>'}</button>`).join('')}</div>
    <div class="lact" style="margin-top:12px"><button class="btn pri" style="width:100%" data-go="outfit">Preview the complete outfit</button></div>`;
  if (S.tab === 'ai') b.innerHTML = `<div class="ai">
    <div class="lbl">Design assistant</div>
    <p class="sub" style="margin:0 0 10px">Tell it what to change. It edits only the part you name and asks you to keep or undo the change.</p>
    <textarea id="aiIn" placeholder="For example: make the saree border golden"></textarea>
    <div class="send"><button class="ib" id="aiMic" aria-label="Speak instead">${ico('mic')}</button><button class="btn pri" id="aiGo">${ico('ai')}Apply</button></div>
    <div class="sugg">${aiSuggestions().map(s => `<button data-sug="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    <p class="note">In this preview simple rules stand in for the AI model, so try the examples above.</p></div>`;
  $$('[data-mt]').forEach(c => { const x = c.getContext('2d'); x.clearRect(0, 0, 80, 80); stampMotif(x, c.dataset.mt, 40, 40, 64, S.color, S.color2); });
  $$('[data-ft]').forEach(c => { const x = c.getContext('2d'); x.fillStyle = st.base; x.fillRect(0, 0, 160, 46); x.globalCompositeOperation = 'multiply'; x.fillStyle = x.createPattern(texture(c.dataset.ft), 'repeat'); x.fillRect(0, 0, 160, 46); x.globalCompositeOperation = 'source-over'; });
  $$('[data-lt]').forEach(c => { const L = st.layers.find(l => l.id === c.dataset.lt); const x = c.getContext('2d'); const s = Math.min(88 / L.cv.width, 68 / L.cv.height); x.drawImage(L.cv, (88 - L.cv.width * s) / 2, (68 - L.cv.height * s) / 2, L.cv.width * s, L.cv.height * s); });
  $$('[data-ppt]').forEach(c => partThumb(c, c.dataset.ppt));
}
const pb = $('#pbody');
pb.addEventListener('input', e => {
  const t = e.target, st = S.p.parts[S.pid];
  if (t.id === 'szIn') { S.size = +t.value; $('#szV').textContent = S.size + ' px'; hud(); }
  if (t.id === 'alIn') { S.alpha = +t.value; $('#alV').textContent = S.alpha + '%'; }
  if (t.id === 'msIn') { S.motifSize = +t.value; $('#msV').textContent = S.motifSize; }
  if (t.id === 'spIn') { S.spacing = +t.value; $('#spV').textContent = S.spacing + '%'; }
  if (t.id === 'shIn') { st.sheen = +t.value; $('#shV').textContent = st.sheen + '%'; draw(); dirty(); }
  if (t.id === 'loIn') { activeLayer().op = +t.value; $('#loV').textContent = t.value + '%'; draw(); dirty(); }
  if (t.id === 'c1In') { S.color = t.value; hud(); }
  if (t.id === 'c2In') { S.color2 = t.value; }
  if (t.dataset.lname) { const L = st.layers.find(l => l.id === t.dataset.lname); L.name = t.value; hud(); dirty(); }
});
pb.addEventListener('change', e => { if (['c1In', 'c2In', 'loIn'].includes(e.target.id)) renderPanel(); });
pb.addEventListener('click', e => {
  const t = e.target, st = S.p.parts[S.pid], q = s => t.closest(s);
  let b;
  if ((b = q('[data-c1]'))) { S.color = b.dataset.c1; renderPanel(); hud(); }
  else if ((b = q('[data-base]'))) { st.base = b.dataset.base; renderPanel(); draw(); dirty(); }
  else if ((b = q('[data-fs]'))) { S.fillShapes = b.dataset.fs === '1'; renderPanel(); }
  else if ((b = q('[data-motif]'))) { S.motif = b.dataset.motif; renderPanel(); setTool('stamp'); }
  else if ((b = q('[data-rep]'))) repeatPattern(b.dataset.rep);
  else if ((b = q('#upPat'))) $('#patIn').click();
  else if ((b = q('[data-fab]'))) { st.fabric = b.dataset.fab; renderPanel(); draw(); dirty(); }
  else if ((b = q('#fabAll'))) { for (const p of garment().parts) { ensurePart(S.p, p.id); S.p.parts[p.id].fabric = st.fabric; } toast(`${FABRICS[st.fabric]} on every part`); dirty(); }
  else if ((b = q('[data-vis]'))) { const L = st.layers.find(l => l.id === b.dataset.vis); L.vis = !L.vis; renderPanel(); draw(); dirty(); }
  else if ((b = q('[data-la]'))) layerAct(b.dataset.la);
  else if ((b = q('[data-lay]')) && !t.closest('input')) { st.active = b.dataset.lay; renderPanel(); hud(); }
  else if ((b = q('[data-lname]'))) { st.active = b.dataset.lname; $$('.layer').forEach(x => x.classList.toggle('on', x.dataset.lay === st.active)); hud(); }
  else if ((b = q('[data-part]'))) switchPart(b.dataset.part);
  else if ((b = q('[data-sug]'))) { $('#aiIn').value = b.dataset.sug; runAI(b.dataset.sug); }
  else if ((b = q('#aiGo'))) runAI($('#aiIn').value);
  else if ((b = q('#aiMic'))) toast('In the app you can speak your instruction. Here, type it.');
});
$('#patIn').onchange = e => { const f = e.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => { S.uploadImg = im; S.motif = 'upload'; renderPanel(); setTool('stamp'); toast('Your pattern is ready to stamp or repeat'); }; im.src = URL.createObjectURL(f); e.target.value = ''; };
function repeatPattern(mode) {
  const L = addLayer(S.p, S.pid, mode === 'all' ? 'All-over print' : 'Border repeat'); const x = L.cv.getContext('2d'), h = docH(S.pid), b = bbox(shapeOf(S.pid).d);
  const s = S.motifSize, step = s * S.spacing / 100; const sc = DOC / 1000;
  x.save(); x.clip(pathOf(S.pid));
  if (mode === 'all') { for (let j = 0, y = step / 2; y < h; y += step * .87, j++) for (let i = (j % 2) * step / 2; i < DOC + step; i += step) stampMotif(x, S.motif, i, y, s, S.color, S.color2); }
  else { const y = mode === 'border' ? (b.y + (shapeOf(S.pid).fold === 'band' ? b.h / 2 : s / 2 + 10)) * sc : (b.y + b.h) * sc - s * .7; for (let i = b.x * sc + s / 2; i < (b.x + b.w) * sc; i += step) stampMotif(x, S.motif, i, y, s, S.color, S.color2); }
  x.restore(); S.undo = []; S.redo = []; renderPanel(); draw(); dirty(); toast('Added on a new layer');
}
let clip = null;
function layerAct(a) {
  const st = S.p.parts[S.pid], L = activeLayer(), i = st.layers.indexOf(L), h = docH(S.pid);
  if (a === 'add') addLayer(S.p, S.pid);
  if (a === 'dup') { const n = addLayer(S.p, S.pid, L.name + ' copy', i + 1); n.cv.getContext('2d').drawImage(L.cv, 0, 0); }
  if (a === 'copy') { clip = mkCanvas(L.cv.width, L.cv.height); clip.getContext('2d').drawImage(L.cv, 0, 0); toast('Layer copied. Paste it on any part.'); return; }
  if (a === 'paste') { if (!clip) return toast('Copy a layer first'); const n = addLayer(S.p, S.pid, 'Pasted'); const s = Math.min(DOC / clip.width, h / clip.height); n.cv.getContext('2d').drawImage(clip, (DOC - clip.width * s) / 2, (h - clip.height * s) / 2, clip.width * s, clip.height * s); }
  if (a === 'del') { if (st.layers.length === 1) return toast('A part keeps at least one layer'); st.layers.splice(i, 1); st.active = st.layers[Math.max(0, i - 1)].id; S.undo = S.undo.filter(u => u.lid !== L.id); }
  if (a === 'up' && i < st.layers.length - 1) { st.layers.splice(i, 1); st.layers.splice(i + 1, 0, L); }
  if (a === 'down' && i > 0) { st.layers.splice(i, 1); st.layers.splice(i - 1, 0, L); }
  if (['rotl', 'rotr', 'grow', 'shrink', 'flip'].includes(a)) { snap(); const t = mkCanvas(L.cv.width, L.cv.height), x = t.getContext('2d'); x.translate(DOC / 2, h / 2); if (a === 'rotl') x.rotate(-Math.PI / 12); if (a === 'rotr') x.rotate(Math.PI / 12); if (a === 'grow') x.scale(1.1, 1.1); if (a === 'shrink') x.scale(1 / 1.1, 1 / 1.1); if (a === 'flip') x.scale(-1, 1); x.drawImage(L.cv, -DOC / 2, -h / 2); const lx = L.cv.getContext('2d'); lx.clearRect(0, 0, DOC, h); lx.drawImage(t, 0, 0); }
  if (a === 'export') { const c = composite(S.p, S.pid, { fold: 0 }); return dialog(`${partDef(S.pid).name} · PNG`, `<img src="${c.toDataURL('image/png')}" alt="Exported part"><p class="fine">In the app this saves to your phone or downloads. Here, right-click or long-press the picture to save it.</p>`, [['Done', null, true]]); }
  renderPanel(); draw(); hud(); dirty();
}

/* ------------------------------------------------------------ AI assistant (rule-based stand-in) */
function aiSuggestions() {
  const g = S.p.gid;
  if (G[g].cat === 'trad') return ['Make the saree border golden', 'Add floral embroidery to the blouse sleeves', 'Add traditional motifs to the pallu', 'Change only the back design'].map(s => g === 'saree' ? s : s.replace('saree border', 'border').replace('pallu', g === 'lehenga' || g === 'halfsaree' || g === 'salwar' ? 'dupatta' : 'hem'));
  if (g === 'hoodie') return ['Make the hoodie black with white typography', 'Add stars to the sleeves', 'Change only the back design'];
  return ['Create a modern Gen-Z oversized T-shirt', 'Make the front black with white typography', 'Add lightning bolts to the sleeves', 'Change only the back design'];
}
const AIC = { gold: '#D4AF37', golden: '#D4AF37', zari: '#D4AF37', silver: '#C0C0C8', black: '#151517', white: '#F5F2EC', red: '#B3122E', maroon: '#6E1230', pink: '#E85C9C', green: '#0E6B4F', emerald: '#0E5A44', blue: '#1F3A93', navy: '#1B2A57', purple: '#5B2A86', lilac: '#B07CFF', yellow: '#F2C230', orange: '#E8742C', teal: '#0F7C7A', cream: '#F3E9D6', ivory: '#F7F1E3', beige: '#D9C8A9' };
function runAI(text) {
  text = (text || '').trim(); if (!text) return toast('Type what you want to change');
  const t = text.toLowerCase(), parts = garment().parts, ids = parts.map(p => p.id);
  const colors = Object.keys(AIC).filter(c => new RegExp(`\\b${c}\\b`).test(t)).map(c => AIC[c]);
  const hit = (...w) => w.some(x => t.includes(x));
  let tgt = [];
  if (hit('border')) tgt = ids.filter(i => ['bup', 'blow', 'sborder', 'khem'].includes(i));
  if (hit('pallu', 'dupatta', 'voni')) tgt = ids.filter(i => ['pallu', 'dupatta'].includes(i));
  if (hit('hem') && !tgt.length) tgt = ids.filter(i => ['khem', 'hem', 'sborder', 'blow'].includes(i));
  if (hit('sleeve')) tgt = ids.filter(i => /sleeve/.test(i));
  if (hit('blouse') && !hit('sleeve')) tgt = ids.filter(i => ['bfront', 'bback', 'sleeves'].includes(i));
  if (hit('neck')) tgt = ids.filter(i => /neck/.test(i));
  if (hit('hood ') || t.endsWith('hood')) tgt = ids.filter(i => i === 'hood');
  if (hit('pocket')) tgt = ids.filter(i => /pock/.test(i));
  if (hit('collar')) tgt = ids.filter(i => i === 'collar');
  if (hit('back')) tgt = parts.filter(p => p.side === 'back').map(p => p.id);
  if (hit('front') && !hit('back')) tgt = parts.filter(p => p.side === 'front').map(p => p.id);
  if (hit('hoodie', 'whole', 'everything', 't-shirt', 'tshirt', 'oversized', 'outfit') && !tgt.length) tgt = ids.filter(i => !['zip', 'cuffs', 'collar', 'hem', 'pockets', 'neckline'].includes(i));
  if (!tgt.length) tgt = [S.pid];
  const before = tgt.map(pid => { ensurePart(S.p, pid); return { pid, base: S.p.parts[pid].base, layers: S.p.parts[pid].layers.map(l => l.id) }; });
  const did = [];
  const newL = (pid, name) => { const L = addLayer(S.p, pid, 'AI: ' + name); return L.cv.getContext('2d'); };
  const word = (text.match(/["“']([^"”']{1,20})["”']/) || [])[1];
  for (const pid of tgt) {
    const st = S.p.parts[pid], sh = SH[parts.find(p => p.id === pid).shape], h = Math.round(DOC * sh.h / 1000), path = new Path2D(); path.addPath(new Path2D(sh.d), new DOMMatrix().scale(DOC / 1000));
    const col = colors[0] || (G[S.p.gid].cat === 'trad' ? '#D4AF37' : '#F5F2EC'), col2 = colors[1] || (G[S.p.gid].cat === 'trad' ? '#6E1230' : '#E85C9C');
    const motif = hit('floral', 'flower') ? 'butti' : hit('paisley', 'traditional', 'motif', 'mango') ? 'paisley' : hit('star') ? 'star' : hit('bolt', 'lightning') ? 'bolt' : hit('heart') ? 'heart' : hit('stripe') ? 'stripe' : null;
    if (hit('typography', 'text', 'letters', 'word', 'oversized', 'gen-z') && /front|back|hood/.test(pid)) {
      if (hit('black', 'oversized')) { st.base = AIC.black; }
      const x = newL(pid, 'typography'); x.save(); x.clip(path); x.textAlign = 'center'; x.fillStyle = hit('white') || !colors.length ? '#F5F2EC' : col; x.font = `800 ${pid === 'back' ? 130 : 170}px Jakarta, sans-serif`; x.fillText((word || (pid === 'back' ? 'STUDIOS' : 'AURA')).toUpperCase(), 500, h * .45); if (hit('oversized', 'gen-z')) { stampMotif(x, 'star', 760, h * .25, 80, '#E85C9C'); stampMotif(x, 'bolt', 260, h * .62, 90, '#B07CFF'); } x.restore(); did.push(pid);
    } else if (motif === 'stripe') { const x = newL(pid, 'stripes'); x.save(); x.clip(path); x.fillStyle = col; for (let y = h * .55; y < h * .75; y += 60) x.fillRect(0, y, DOC, 26); x.restore(); did.push(pid); }
    else if (motif) {
      const x = newL(pid, MOTIFS[motif].name.toLowerCase()); x.save(); x.clip(path); const b = bbox(sh.d), sc = DOC / 1000;
      if (sh.fold === 'band') { for (let i = 40; i < DOC; i += 80) stampMotif(x, motif, i, (b.y + b.h / 2) * sc, 56, col, col2); }
      else for (let j = 0, y = 70; y < h; y += 130, j++) for (let i = 60 + (j % 2) * 65; i < DOC; i += 130) stampMotif(x, motif, i, y, motif === 'paisley' ? 70 : 46, col, col2, motif === 'paisley' ? (j % 2 ? .4 : -.4) : 0);
      x.restore(); did.push(pid);
    } else if (colors.length) {
      if (sh.fold === 'band' && hit('gold', 'zari', 'golden')) { st.base = '#6E1230'; const x = newL(pid, 'zari'); x.save(); x.clip(path); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#B8860B'); g.addColorStop(.5, '#F1D77A'); g.addColorStop(1, '#B8860B'); x.fillStyle = g; x.fillRect(0, 0, DOC, h); for (let i = 30; i < DOC; i += 62) stampMotif(x, 'temple', i, h / 2 + 10, 40, '#6E1230', '#F1D77A'); x.restore(); }
      else st.base = col;
      did.push(pid);
    }
  }
  if (!did.length) { before.forEach(b => { const st = S.p.parts[b.pid]; st.base = b.base; }); return toast('Try naming a colour, a pattern (floral, motifs, stars) or text'); }
  S.aiPending = before;
  $('#aiMsg').textContent = `Changed: ${did.map(pid => partDef(pid).name).join(', ')}.`;
  $('#aiBar').hidden = false;
  if (!did.includes(S.pid)) switchPartKeep(did[0]); else { renderPanel(); draw(); }
  $('#aiBar').hidden = false; if (app.className === 'phone') closeSheet();
  dirty();
}
$('#aiReject').onclick = () => { for (const b of S.aiPending || []) { const st = S.p.parts[b.pid]; st.base = b.base; st.layers = st.layers.filter(l => b.layers.includes(l.id)); st.active = st.layers[st.layers.length - 1].id; } S.aiPending = null; $('#aiBar').hidden = true; renderPanel(); draw(); dirty(); toast('Change undone'); };
$('#aiAccept').onclick = () => { S.aiPending = null; $('#aiBar').hidden = true; toast('Kept'); };

/* ------------------------------------------------------------ outfit */
function renderOutfit() {
  const g = garment(); $('#ofTitle').textContent = S.p.name;
  $('#ofParts').innerHTML = g.parts.map(q => `<button data-jump="${q.id}" class="${S.p.parts[q.id] && S.p.parts[q.id].layers.some(l => !isBlank(l.cv)) ? 'done' : ''}">${esc(q.name)}</button>`).join('');
  const fabs = [...new Set(g.parts.map(q => FABRICS[ensurePart(S.p, q.id).fabric]))];
  $('#ofFab').textContent = `Fabric: ${fabs.join(', ')}`;
  $$('#ofView button').forEach(b => b.classList.toggle('on', b.dataset.v === S.ofView));
  const x = $('#ocv').getContext('2d'); x.clearRect(0, 0, 900, 1200); drawFigure(x, S.p, S.ofView);
}
$('#ofParts').onclick = e => { const b = e.target.closest('[data-jump]'); if (b) { S.pid = b.dataset.jump; go('studio'); } };
$$('#ofView button').forEach(b => b.onclick = () => { S.ofView = b.dataset.v; renderOutfit(); });
$('#genBtn').onclick = () => { S.genDone = false; go('result'); };

/* ------------------------------------------------------------ generate + result */
const GEN = ['Collecting every garment part', 'Reading colours and fabric', 'Reading patterns, borders and embroidery', 'Combining all layers into one design', 'Sending design references to the image AI', 'Rendering a photo-real fashion image'];
function spec() {
  const g = garment();
  return JSON.stringify({ garment: g.name, category: g.cat === 'trad' ? 'Traditional' : 'Gen-Z and modern', keep_exactly: ['colours', 'patterns', 'embroidery', 'sleeve style', 'neckline', 'borders', 'fabric', 'proportions'], parts: g.parts.map(q => { const st = ensurePart(S.p, q.id); return { part: q.name, fabric: FABRICS[st.fabric], fabric_colour: st.base, layers: st.layers.filter(l => l.vis && !isBlank(l.cv)).map(l => l.name), reference_image: `${q.id}.png` }; }), views: ['front', 'back'], style: 'studio fashion photography, full body, soft light' }, null, 2);
}
function renderResult() {
  $('#resTitle').textContent = S.p.name; $('#specJson').textContent = spec();
  const x = $('#rcv').getContext('2d'); x.clearRect(0, 0, 900, 1200);
  if (S.genDone) { $('#genOv').hidden = true; drawFigure(x, S.p, 'front', { bg: true }); return; }
  $('#genOv').hidden = false; x.fillStyle = '#1a1a1d'; x.fillRect(0, 0, 900, 1200);
  $('#genSteps').innerHTML = GEN.map(s => `<li><i></i>${s}</li>`).join('');
  let i = 0; const lis = $$('#genSteps li');
  const tick = () => { lis.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'doing' : ''); $('#genBar').style.width = (i / GEN.length * 100) + '%'; if (i++ < GEN.length) setTimeout(tick, 650); else { S.genDone = true; setTimeout(() => { $('#genOv').hidden = true; drawFigure(x, S.p, 'front', { bg: true }); }, 300); } };
  tick();
}
$('#optView').onclick = () => { $('#optView').classList.add('on'); $('#optTry').classList.remove('on'); const c = $('#rcv'); dialog('Final outfit', `<img src="${c.toDataURL('image/jpeg', .9)}" alt="Final outfit">`, [['Close', null, true]]); };
$('#optTry').onclick = () => go('tryon');
$('#regen').onclick = () => { S.genDone = false; renderResult(); };
$('#saveImg').onclick = () => { saveProject(S.p, true); dialog('Saved to My designs', `<img src="${$('#rcv').toDataURL('image/jpeg', .9)}" alt="Final outfit"><p class="fine">In the app this also downloads a high-resolution PNG or a PDF with every part. Here, right-click or long-press to save the picture.</p>`, [['Open My designs', () => go('library')], ['Done', null, true]]); };

/* ------------------------------------------------------------ try-on */
const T = { img: null, x: 0, y: 0, s: 1, drag: null, done: false };
const tcv = $('#tcv'), tx = tcv.getContext('2d');
function renderTry() { T.done = false; $('#tryStep1').hidden = false; $('#tryStep2').hidden = true; $('#tryOv').hidden = true; $('#tryStamp').textContent = 'Position your photo'; $('#tryGo').disabled = !T.img; drawTry(); }
function drawTry(result) {
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, 900, 1200); tx.fillStyle = '#E6E1D8'; tx.fillRect(0, 0, 900, 1200);
  if (T.img) { const r = T.img.width / T.img.height, h = 1200 * T.s, w = h * r; tx.drawImage(T.img, 450 - w / 2 + T.x, 600 - h / 2 + T.y, w, h); }
  else { tx.fillStyle = '#9a958c'; tx.font = '600 34px DMSans, sans-serif'; tx.textAlign = 'center'; tx.fillText('Add a full-body photo', 450, 600); }
  if (result) {
    const g = mkCanvas(900, 1200), gx = g.getContext('2d'); drawFigure(gx, S.p, 'front', { model: false });
    tx.drawImage(g, 0, 0);
  } else {
    tx.save(); tx.setLineDash([10, 9]); tx.lineWidth = 3; tx.strokeStyle = 'rgba(217,180,90,.95)'; tx.fillStyle = 'rgba(217,180,90,.95)'; tx.font = '600 22px DMSans, sans-serif';
    tx.textAlign = 'left';
    for (const [y, n, x0, x1] of [[250, 'Shoulders', 320, 580], [470, 'Waist', 365, 535], [1150, 'Feet', 360, 540]]) { tx.beginPath(); tx.moveTo(x0, y); tx.lineTo(x1, y); tx.stroke(); tx.fillText(n, x1 + 14, y + 7); }
    tx.beginPath(); tx.ellipse(450, 120, 62, 82, 0, 0, 7); tx.stroke(); tx.restore();
  }
}
const loadImg = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
const pickPhoto = e => { const f = e.target.files[0]; if (!f) return; loadImg(URL.createObjectURL(f)).then(im => { T.img = im; T.x = T.y = 0; T.s = 1; $('#tScale').value = 100; $('#tryGo').disabled = false; drawTry(); }); e.target.value = ''; };
$('#camIn').onchange = pickPhoto; $('#galIn').onchange = pickPhoto;
$('#sampleBtn').onclick = () => { if (!model) return; T.img = model; T.x = T.y = 0; T.s = 1; $('#tScale').value = 100; $('#tryGo').disabled = false; drawTry(); };
$('#tScale').oninput = e => { T.s = e.target.value / 100; drawTry(T.done); };
tcv.addEventListener('pointerdown', e => { if (T.done) return; tcv.setPointerCapture(e.pointerId); const r = tcv.getBoundingClientRect(); T.drag = { x: e.clientX, y: e.clientY, k: 900 / r.width, ox: T.x, oy: T.y }; });
tcv.addEventListener('pointermove', e => { if (!T.drag) return; T.x = T.drag.ox + (e.clientX - T.drag.x) * T.drag.k; T.y = T.drag.oy + (e.clientY - T.drag.y) * T.drag.k; drawTry(); });
tcv.addEventListener('pointerup', () => T.drag = null);
const TRY = ['Finding your body pose', 'Finding the clothing area', 'Fitting your outfit to your shape', 'Adding folds, shadows and light', 'Keeping your face and pose as they are'];
$('#tryGo').onclick = () => { $('#s-tryon').querySelectorAll('*').forEach(el => { if (el.scrollTop) el.scrollTop = 0; });
  $('#tryOv').hidden = false; $('#trySteps').innerHTML = TRY.map(s => `<li><i></i>${s}</li>`).join(''); const lis = $$('#trySteps li'); let i = 0;
  const tick = () => { lis.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'doing' : ''); $('#tryBar').style.width = (i / TRY.length * 100) + '%'; if (i++ < TRY.length) setTimeout(tick, 600); else { $('#tryOv').hidden = true; T.done = true; drawTry(); drawTry(true); $('#tryStamp').textContent = 'Stand-in try-on'; $('#tryStep1').hidden = true; $('#tryStep2').hidden = false; } };
  tick();
};
$('#tryAgain').onclick = () => renderTry();
$('#trySave').onclick = () => { saveProject(S.p, true); toast('Saved to My designs'); };

/* ------------------------------------------------------------ library */
function renderLibrary() {
  $$('#libSeg button').forEach(b => b.classList.toggle('on', b.dataset.f === S.libFilter));
  const lib = libList().filter(e => S.libFilter === 'all' || e.cat === S.libFilter);
  $('#libGrid').innerHTML = lib.length ? lib.map(cardHtml).join('') : '<p class="sub">Nothing here yet.</p>';
}
$$('#libSeg button').forEach(b => b.onclick = () => { S.libFilter = b.dataset.f; renderLibrary(); });
document.addEventListener('click', async e => {
  const o = e.target.closest('[data-open]'), d = e.target.closest('[data-dup]'), del = e.target.closest('[data-del]'), ex = e.target.closest('[data-exp]');
  if (o) { const p = await loadProject(o.dataset.open); if (!p) return toast('This design could not be opened'); S.p = p; S.pid = G[p.gid].parts[0].id; S.undo = []; S.redo = []; go('parts'); }
  if (d) { const p = await loadProject(d.dataset.dup); if (!p) return; p.id = uid(); p.name += ' copy'; saveProject(p, true); renderLibrary(); toast('Duplicated'); }
  if (del) { const id = del.dataset.del; dialog('Delete this design?', '<p class="sub">It is removed from My designs on this device.</p>', [['Cancel'], ['Delete', () => { store.del('dm2d.p.' + id); store.set(LIB, libList().filter(x => x.id !== id)); renderLibrary(); }, true]]); }
  if (ex) { const p = await loadProject(ex.dataset.exp); if (!p) return; const c = mkCanvas(900, 1200); drawFigure(c.getContext('2d'), p, 'front', { bg: true }); dialog(`Export ${esc(p.name)}`, `<img src="${c.toDataURL('image/jpeg', .9)}" alt=""><div class="chips" style="margin-top:10px"><button class="on">PNG</button><button>PDF with all parts</button><button>Share link</button></div><p class="fine">In the app these download or share. The editable layers stay saved with the design.</p>`, [['Done', null, true]]); }
});
document.addEventListener('change', e => { const t = e.target; if (!t.dataset.rename) return; const lib = libList(); const it = lib.find(x => x.id === t.dataset.rename); if (!it) return; it.name = t.value.trim() || it.name; store.set(LIB, lib); const raw = store.get('dm2d.p.' + it.id); if (raw) { raw.name = it.name; store.set('dm2d.p.' + it.id, raw); } if (S.p && S.p.id === it.id) S.p.name = it.name; toast('Renamed'); });

/* ------------------------------------------------------------ dialogs */
function dialog(title, html, actions) {
  $('#dlgT').textContent = title; $('#dlgB').innerHTML = html; $('#scrim').hidden = false; $('#dlg').hidden = false;
  $('#dlgA').innerHTML = actions.map(([n, , pri], i) => `<button class="btn ${pri ? 'pri' : 'ghost'}" data-dlg="${i}">${n}</button>`).join('');
  $('#dlgA').onclick = e => { const b = e.target.closest('[data-dlg]'); if (!b) return; const fn = actions[+b.dataset.dlg][1]; closeDlg(); fn && fn(); };
}
function closeDlg() { $('#scrim').hidden = true; $('#dlg').hidden = true; }
$('#scrim').onclick = closeDlg;
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2200); }

/* ------------------------------------------------------------ device preview + layout */
function setDev(d) { S.dev = d; document.body.classList.remove('dev-phone', 'dev-tablet', 'dev-desktop'); document.body.classList.add('dev-' + d); $$('#devseg button').forEach(b => b.classList.toggle('on', b.dataset.dev === d)); }
$$('#devseg button').forEach(b => b.onclick = () => setDev(b.dataset.dev));
new ResizeObserver(() => {
  const w = app.clientWidth, cls = w < 700 ? 'phone' : w < 1100 ? 'tablet' : 'desktop';
  if (app.className !== cls) { app.className = cls; if (S.screen === 'studio') { renderTools(); renderPanel(); } closeSheet(); }
}).observe(app);
function solo() { const small = innerWidth < 760; document.body.classList.toggle('solo', small); }
addEventListener('resize', solo); solo();

/* ------------------------------------------------------------ boot */
const SAMPLES = {};
async function boot() {
  const q = new URLSearchParams(location.search); if (q.get('dev')) setDev(q.get('dev'));
  try { await document.fonts.load('800 40px Jakarta'); await document.fonts.load('600 40px DMSans'); await document.fonts.load('600 40px Cormorant'); } catch {}
  [model, modelBack] = await Promise.all([loadImg('model.webp'), loadImg('model-back.webp')]);
  let lib = libList();
  if (!store.get('dm2d.seeded') && (!lib.length || !lib.some(e => e.sample))) { store.set('dm2d.seeded', 1);
    const a = sampleSaree(), b = sampleTee(); saveProject(b, true); saveProject(a, true);
    lib = libList(); for (const e of lib) if (e.id === a.id || e.id === b.id) e.sample = true; store.set(LIB, lib);
    SAMPLES.saree = a; SAMPLES.tee = b;
  } else {
    const ids = lib.filter(e => e.sample); for (const e of ids) { const p = await loadProject(e.id); if (p) SAMPLES[p.gid === 'saree' ? 'saree' : 'tee'] = p; }
    if (!SAMPLES.saree) SAMPLES.saree = sampleSaree(); if (!SAMPLES.tee) SAMPLES.tee = sampleTee();
  }
  if (store.get('dm2d.v') !== 2) { lib = libList(); for (const e of lib) { const p = await loadProject(e.id); if (p) e.thumb = thumbOf(p); } store.set(LIB, lib); store.set('dm2d.v', 2); }
  const h = location.hash.slice(1);
  if (q.get('open')) { S.p = SAMPLES[q.get('open')] || SAMPLES.saree; S.pid = G[S.p.gid].parts.some(x => x.id === q.get('part')) ? q.get('part') : G[S.p.gid].parts[0].id; if (q.get('tab')) S.tab = q.get('tab'); if (q.get('tool')) S.tool = q.get('tool'); }
  go(SCREENS[h] ? h : 'home', false);
}
boot();
}
