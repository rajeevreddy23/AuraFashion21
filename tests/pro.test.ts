/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPieces, newDesign } from '../src/studio/model';
import { checkSeams, IDX, seamLengths } from '../src/studio/pro/seams';
import { buildMarker, DEFAULT_MARKER, markerSVG } from '../src/studio/pro/marker';
import { fitMap } from '../src/studio/pro/fitMap';
import { recommendSize, SIZE_CHART } from '../src/studio/pro/sizing';
import { applyColorway, contrast, generateColorways, hexToHsl, hslToHex } from '../src/studio/pro/colorways';
import { buildTechPack, techPackCSV } from '../src/studio/pro/techPack';

test('seam walking reads the right outline points', () => {
  const d = newDesign('lehenga');
  const f = buildPieces(d).find((p) => p.key === 'front')!.outline;
  assert.equal(f[IDX.neckShoulder].y, 0, 'vertex 10 is the neck/shoulder point at the top');
  assert.equal(f[IDX.shoulderTip].y, 4, 'vertex 11 is the shoulder tip');
  const L = seamLengths(d);
  for (const v of Object.values(L)) assert.ok(v > 0 && Number.isFinite(v));
  const c = checkSeams(d);
  assert.ok(c.find((x) => x.id === 'skirtSides')!.status === 'ok', 'kali panels are symmetric');
  assert.ok(Math.abs(c.find((x) => x.id === 'waistband')!.diff) < 0.6, 'skirt waist matches waistband with no pleats');
  d.pattern.pleats = 2;
  assert.ok(Math.abs(checkSeams(d).find((x) => x.id === 'waistband')!.diff) < 0.6, 'pleats are folded out before comparing');
});

test('marker places every piece inside the fabric width and costs it', () => {
  const d = newDesign('lehenga');
  const r = buildMarker(d, { ...DEFAULT_MARKER, sizes: ['S', 'M', 'L'] });
  const pieces = buildPieces(d).filter((p) => DEFAULT_MARKER.parts.includes(p.key));
  const perSize = pieces.reduce((s, p) => s + p.cut, 0);
  assert.equal(r.items.length + r.tooWide.length, perSize * 3);
  for (const i of r.items) assert.ok(i.x + i.w <= DEFAULT_MARKER.fabricWidth + 1e-6);
  assert.ok(r.utilisation > 30 && r.utilisation <= 100, `utilisation ${r.utilisation}`);
  assert.ok(r.metres > 0 && r.cost === Math.round(r.metres * DEFAULT_MARKER.pricePerMetre));
  const wider = buildMarker(d, { ...DEFAULT_MARKER, sizes: ['S', 'M', 'L'], fabricWidth: 150 });
  assert.ok(wider.length <= r.length, 'wider fabric never needs more length');
  assert.ok(markerSVG(r, 112, 'x').startsWith('<?xml'));
});

test('fit map flags tight zones and stretch absorbs some negative ease', () => {
  const d = newDesign('lehenga');
  const z = fitMap(d);
  assert.equal(z.length, 5);
  d.pattern.ease = -2;
  const bust = fitMap(d).find((x) => x.id === 'bust')!;
  assert.equal(bust.status, 'tight');
  assert.ok(bust.pressure > 0);
  d.fabrics.blouse.weftStretch = 40;
  assert.notEqual(fitMap(d).find((x) => x.id === 'bust')!.status, 'tight', 'a stretch fabric can take -8 cm');
});

test('size recommender picks the chart size for chart measurements', () => {
  for (const r of SIZE_CHART) assert.equal(recommendSize(r).size, r.size);
  assert.equal(recommendSize({ bust: 97, waist: 79, hip: 105 }).size, 'XL');
});

test('colorways round-trip colours and apply to all four fabrics', () => {
  const [h, s, l] = hexToHsl('#9E1B32');
  assert.equal(hslToHex(h, s, l), '#9E1B32');
  let n = 0;
  const cws = generateColorways('#0B5D3F', () => `c${n++}`);
  assert.equal(cws.length, 6);
  const d = newDesign();
  applyColorway(d, cws[0]);
  assert.equal(d.fabrics.skirt.color, cws[0].skirt);
  assert.equal(contrast('#000000', '#FFFFFF'), 21);
});

test('tech pack grades every point of measure and exports CSV', () => {
  const d = newDesign('lehenga');
  const tp = buildTechPack(d);
  assert.ok(tp.poms.length >= 10);
  const chest = tp.poms.find((p) => p.code === 'A')!;
  assert.equal(chest.values.L - chest.values.M, 4, 'chest grades 4 cm per size');
  assert.ok(tp.bom.some((b) => b.item === 'Skirt fabric' && b.qty > 0));
  const csv = techPackCSV(tp);
  assert.ok(csv.includes('POINTS OF MEASURE') && csv.includes('BILL OF MATERIALS'));
  assert.ok(buildTechPack(newDesign('blouse')).poms.every((p) => !['C', 'K', 'M'].includes(p.code)));
});
