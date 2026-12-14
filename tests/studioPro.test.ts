/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, SIZES } from '../src/studio/model';
import { applyColorway, captureColorway, contrast, harmony, hexToHsl, hslToHex, HARMONIES, syncActive } from '../src/studio/colorways';
import { bom, buildTechPack, fabricConsumption, polygonArea, pomTable, techPackCSV, techPackHTML } from '../src/studio/techpack';
import { fitOn, recommendSize, sizeRun, verdictFor } from '../src/studio/fitRun';
import { analyzeSwatch, fabricFromScan } from '../src/studio/fabricScan';
import { cameraFor, DEFAULT_RENDER, LIGHT_RIGS, rigOf, rotateY } from '../src/studio/render';

test('colour maths round-trips and harmonies give distinct, readable colorways', () => {
  for (const h of ['#9E1B32', '#0F5E6B', '#F2B90C', '#111111', '#FFFFFF']) assert.equal(hslToHex(...hexToHsl(h)), h);
  for (const k of HARMONIES) {
    const cw = harmony('#9E1B32', k.id);
    assert.match(cw.colors.blouse, /^#[0-9A-F]{6}$/);
    assert.ok(contrast(cw.zari, cw.colors.skirt) >= 1.2, `${k.id}: zari should stand out from the skirt`);
  }
  assert.notEqual(harmony('#9E1B32', 'complementary').colors.blouse, '#9E1B32');
});

test('colorways capture, apply and stay in sync with direct edits', () => {
  const d = newDesign('lehenga');
  const original = captureColorway(d, 'Original');
  const alt = harmony('#0F5E6B', 'analogous', 'Teal');
  applyColorway(d, alt);
  assert.equal(d.fabrics.skirt.color, alt.colors.skirt);
  assert.equal(d.activeColorway, alt.id);
  const gsm = d.fabrics.skirt.gsm;
  applyColorway(d, original);
  assert.equal(d.fabrics.skirt.color, original.colors.skirt);
  assert.equal(d.fabrics.skirt.gsm, gsm, 'colour changes never touch physics');
  d.colorways = [alt];
  applyColorway(d, alt);
  d.fabrics.blouse.color = '#123456';
  syncActive(d);
  assert.equal(d.colorways[0].colors.blouse, '#123456');
});

test('tech pack: graded POM, fabric metres from pattern area, BOM, cost and safe exports', () => {
  const d = newDesign('lehenga', 'Test, "quoted" <b>');
  assert.equal(polygonArea([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]), 100);
  const poms = pomTable(d);
  const bust = poms.find((p) => p.code === 'A')!;
  for (let i = 1; i < SIZES.length; i++) assert.ok(bust.values[SIZES[i]] > bust.values[SIZES[i - 1]], 'bust grows with size');
  assert.equal(bust.values.L - bust.values.M, 4, 'grade rule: 4 cm per size');
  const cons = fabricConsumption(d);
  const skirt = cons.find((c) => c.slot === 'skirt')!;
  assert.ok(skirt.metres > 2 && skirt.metres < 25, `skirt metres plausible: ${skirt.metres}`);
  const fuller = newDesign('lehenga');
  fuller.pattern.flare = 1;
  assert.ok(fabricConsumption(fuller).find((c) => c.slot === 'skirt')!.metres > skirt.metres, 'more flare needs more fabric');
  assert.equal(cons.find((c) => c.slot === 'dupatta')!.metres, 2.5);
  assert.ok(bom(d).some((l) => l.section === 'Notion' && /zip/i.test(l.item)));
  const t = buildTechPack(d);
  assert.ok(t.cost.total > t.cost.materials && t.cost.suggestedRetail > t.cost.total);
  const html = techPackHTML(t);
  assert.ok(!html.includes('"quoted" <b>') && html.includes('"quoted" &lt;b&gt;'), 'names are escaped');
  const csv = techPackCSV(t);
  assert.ok(csv.includes('"Test, ""quoted"" <b>"'), 'csv quoting');
  const evil = newDesign('blouse', '=HYPERLINK("x")');
  assert.ok(techPackCSV(buildTechPack(evil)).includes(`"'=HYPERLINK(""x"")"`), 'formula injection guarded');
  assert.equal(fabricConsumption(newDesign('blouse')).some((c) => c.slot === 'skirt'), false);
});

test('size run: verdicts, a tight size is never recommended, own size fits', () => {
  assert.equal(verdictFor('Bust', -1), 'tight');
  assert.equal(verdictFor('Bust', 4), 'good');
  const d = newDesign('lehenga');
  const rows = sizeRun(d);
  assert.equal(rows.length, SIZES.length);
  const rec = recommendSize(rows);
  assert.ok(!rows.find((r) => r.size === rec)!.cells.some((c) => c.verdict === 'tight'));
  assert.ok(rows[0].cells.some((c) => c.verdict === 'tight'), 'XS is too small for an M body');
  assert.ok(fitOn(d, d.body).every((c) => c.ease >= -0.5));
});

test('fabric scan reads colour, gloss and print from pixels', () => {
  const w = 32, h = 32;
  const solid = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) solid.set([158, 27, 50, 255], i * 4);
  const a = analyzeSwatch(solid, w, h);
  assert.equal(a.color, '#9E1B32');
  assert.equal(a.printed, false);
  assert.ok(a.roughness > 0.8, 'flat colour reads as matte');
  const stripes = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) stripes.set(x % 8 < 4 ? [20, 40, 120, 255] : [230, 190, 90, 255], (y * w + x) * 4);
  const b = analyzeSwatch(stripes, w, h);
  assert.equal(b.printed, true);
  assert.ok(b.normalDepth > a.normalDepth);
  const f = fabricFromScan(b, 'heavy', 'Blue gold brocade');
  assert.equal(f.name, 'Blue gold brocade');
  assert.ok(f.gsm >= 250, 'weight class sets physics');
  assert.match(f.sku, /^SCAN-/);
});

test('render settings: default rig is the photo-real softbox, camera zooms', () => {
  assert.equal(rigOf('nope').id, 'softbox');
  assert.equal(LIGHT_RIGS[0].lights[0].intensity, 1.9); // stronger key over less ambient, so cloth and skin keep their colour
  const base = cameraFor(1, DEFAULT_RENDER);
  assert.deepEqual(base.pos, [0, 0.95, 4.3]);
  assert.ok(cameraFor(1, { zoom: 2, height: 0 }).pos[2] < base.pos[2]);
  const r = rotateY([1, 0, 0], 90);
  assert.ok(Math.abs(r[0]) < 1e-9 && Math.abs(r[2] + 1) < 1e-9);
});
