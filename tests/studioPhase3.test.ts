import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyFromPhoto, ellipseGirth, patternFromPhoto, segment, surfaceFromSwatch, runAt, verticalSpan, RELIEF_N } from '../src/studio/photoAI';
import { scanNormalData } from '../src/studio/weave';
import { b64ToBytes } from '../src/studio/tiles';
import { cleanVision } from '../src/studio/visionRead';

type RGB = [number, number, number];
/** draws a figure on a plain backdrop: halfWidth(fy) gives the half-width in px at fraction fy of the figure height */
function figure(w: number, h: number, top: number, bottom: number, halfWidth: (fy: number) => number, color: (fy: number) => RGB, bg: RGB = [235, 232, 226]) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const fy = (y - top) / (bottom - top);
      const inside = fy >= 0 && fy <= 1 && Math.abs(x - w / 2) <= halfWidth(fy);
      const c = inside ? color(fy) : bg;
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
    }
  return { w, h, data };
}

test('ellipse girth: circle and flat ellipse', () => {
  assert.ok(Math.abs(ellipseGirth(10, 10) - Math.PI * 10) < 1e-6);
  assert.ok(Math.abs(ellipseGirth(30, 20) - 79.33) < 0.05);
});

test('segmentation finds the figure on a plain backdrop and fills holes', () => {
  const img = figure(120, 200, 20, 180, () => 20, () => [120, 20, 40]);
  // a backdrop-coloured window inside the figure (a cut-out in the dress) and a speck of noise in a corner
  for (let y = 90; y < 100; y++) for (let x = 55; x < 65; x++) { const i = (y * 120 + x) * 4; img.data[i] = 235; img.data[i + 1] = 232; img.data[i + 2] = 226; }
  for (let y = 2; y < 5; y++) for (let x = 2; x < 5; x++) { const i = (y * 120 + x) * 4; img.data[i] = 10; img.data[i + 1] = 10; img.data[i + 2] = 10; }
  const m = segment(img);
  const span = verticalSpan(m)!;
  assert.ok(Math.abs(span.top - 20) <= 1 && Math.abs(span.bottom - 180) <= 1, JSON.stringify(span));
  assert.ok(Math.abs(runAt(m, 95, 60)!.w - 41) <= 2, 'the window is filled');
  assert.equal(m.m[3 * 120 + 3], 0, 'noise outside the figure is dropped');
});

test('body from photo: scale from height, waist narrower than hip, side photo gives depth', () => {
  // stylised torso: shoulders 0.16-0.2, bust 0.27, waist 0.38, hip 0.5 (px half-widths for a 400 px tall figure)
  const hw = (fy: number) => {
    if (fy < 0.12) return 12; // head
    if (fy < 0.15) return 6; // neck
    const pts: [number, number][] = [[0.15, 48], [0.2, 51], [0.27, 42], [0.33, 37], [0.38, 32], [0.5, 48], [0.6, 42], [1, 10]];
    for (let i = 1; i < pts.length; i++) if (fy <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + ((fy - a) / (b - a)) * (vb - va); }
    return 8;
  };
  const front = segment(figure(200, 440, 20, 420, hw, () => [60, 60, 70]), 440);
  const r = bodyFromPhoto(front, 160)!;
  assert.ok(r, 'estimate');
  assert.ok(r.body.waist! < r.body.hip! && r.body.waist! < r.body.bust!, JSON.stringify(r.body));
  const cmPerPx = 160 / 401;
  assert.ok(Math.abs(r.widths.waist.front - 65 * cmPerPx) < 1.2, `waist width ${r.widths.waist.front}`);
  assert.ok(r.warnings.some((w) => w.includes('side photo')));
  const side = segment(figure(200, 440, 20, 420, (fy) => hw(fy) * 0.6, () => [60, 60, 70]), 440);
  const r2 = bodyFromPhoto(front, 160, side)!;
  assert.ok(r2.widths.hip.side! > 0 && r2.body.hip! < r.body.hip!, 'a thinner side view lowers the girth');
  assert.equal(bodyFromPhoto(segment(figure(100, 100, 45, 55, () => 5, () => [0, 0, 0])), 160), null, 'too small to be a person');
});

test('pattern from photo: flared two-colour lehenga with a contrast border', () => {
  const hw = (fy: number) => (fy < 0.12 ? 10 : fy < 0.38 ? 22 : fy < 0.42 ? 16 : 16 + ((fy - 0.42) / 0.58) * 46);
  const color = (fy: number): [number, number, number] => (fy < 0.4 ? [200, 160, 40] : fy > 0.95 ? [230, 200, 90] : [150, 20, 40]);
  const img = figure(200, 400, 10, 390, hw, color);
  const r = patternFromPhoto(img, segment(img, 400), { type: 'gown', body: { height: 160 } as never, pattern: { skirtLength: 100 } as never }, true)!;
  assert.ok(r, 'read');
  assert.equal(r.type, 'lehenga');
  assert.ok(['flared', 'ball'].includes(r.silhouette), r.silhouette);
  assert.ok(r.colors.border, 'border found');
  assert.ok(r.pattern.skirtLength! > 70 && r.pattern.skirtLength! < 105, `skirt ${r.pattern.skirtLength}`);
  const straight = figure(200, 400, 10, 390, () => 25, () => [20, 60, 120]);
  assert.equal(patternFromPhoto(straight, segment(straight, 400), { type: 'gown', body: { height: 160 } as never, pattern: {} as never })!.silhouette, 'straight');
});

test('fabric relief: tileable, normalised, builds a normal map; flat photo has no detail', () => {
  const w = 256, data = new Uint8Array(w * w * 4);
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const v = 128 + 50 * Math.sin((x / w) * Math.PI * 16) * Math.sin((y / w) * Math.PI * 16) + (x / w) * 60; // weave + lighting gradient
      const i = (y * w + x) * 4; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
    }
  const r = surfaceFromSwatch({ w, h: w, data });
  const hgt = b64ToBytes(r.height);
  assert.equal(hgt.length, RELIEF_N * RELIEF_N);
  assert.ok(r.detail > 20, `detail ${r.detail}`);
  // seam: opposite edges are close (wraps)
  let edge = 0;
  for (let y = 0; y < RELIEF_N; y++) edge += Math.abs(hgt[y * RELIEF_N] - hgt[y * RELIEF_N + RELIEF_N - 1]);
  assert.ok(edge / RELIEF_N < 60, `edge diff ${edge / RELIEF_N}`);
  const n = scanNormalData(r.height)!;
  assert.equal(n.n, RELIEF_N);
  assert.ok(n.data[2] > 128, 'normals point out');
  const flat = new Uint8Array(64 * 64 * 4).fill(140);
  assert.equal(surfaceFromSwatch({ w: 64, h: 64, data: flat }).detail, 0);
  assert.equal(scanNormalData('AAAA'), null);
});

test('vision answers are checked against the app lists', () => {
  const v = cleanVision({ type: 'lehenga', silhouette: 'mermaid', sleeve: 'elbow', colour: { hex: '#aa0033' }, accent: { hex: 'gold' }, kali_count: 40, skirt_length_ratio: 0.6, notes: 'x'.repeat(500) });
  assert.deepEqual(Object.keys(v).sort(), ['colour', 'notes', 'skirtLengthRatio', 'sleeve', 'type']);
  assert.equal(v.colour, '#AA0033');
  assert.equal(v.notes!.length, 240);
});

import { along, constructionNotions, constructionOf, DEFAULT_CONSTRUCTION, openingPath, pathLength, radiusAt, ringDashes } from '../src/studio/construction';
import { newDesign } from '../src/studio/model';
import { bom } from '../src/studio/techpack';

test('construction: ring stitches follow the stitch length, zip path sits on the surface', () => {
  const dashes = ringDashes(0.1, 1, 3);
  assert.ok(Math.abs(dashes.length - Math.round((2 * Math.PI * 0.1) / 0.006)) <= 1, `${dashes.length}`);
  assert.ok(dashes.every((d) => Math.abs(Math.hypot(d.p[0], d.p[2]) - 0.1015) < 1e-9 && d.p[1] === 1));
  const profile: [number, number][] = [[0.12, 1.0], [0.15, 1.2], [0.07, 1.4]];
  assert.equal(radiusAt(profile, 1.1), 0.135);
  const back = openingPath(profile, Math.PI, 1.0, 1.35, 0.002);
  assert.ok(back.every((p) => p[2] < 0 && Math.abs(p[0]) < 1e-9), 'centre back is -z');
  assert.ok(Math.abs(Math.hypot(back[0][0], back[0][2]) - 0.122) < 1e-9);
  const teeth = along(back, 0.0035);
  assert.ok(Math.abs(teeth.length - pathLength(back) / 0.0035) <= 2);
});

test('construction: defaults, notions and the tech pack', () => {
  const d = newDesign();
  assert.deepEqual(constructionOf(d), DEFAULT_CONSTRUCTION);
  const hooks = bom(d).find((l) => l.item.includes('hooks'));
  assert.ok(hooks && hooks.qty >= 6);
  d.construction = { zip: { kind: 'metal' }, piping: { on: true }, topstitch: { on: true, rows: 2 } };
  const lines = bom(d);
  assert.ok(!lines.some((l) => l.item.includes('hooks')), 'a zip replaces the hooks');
  assert.ok(lines.some((l) => l.item.startsWith('Metal-teeth zip')));
  assert.ok(lines.some((l) => l.item.startsWith('Piping cord')));
  const ts = constructionNotions(constructionOf(d), { neck: 50, hem: 80, sleeveHem: 30, opening: 30 }).find((l) => l.item.startsWith('Topstitch'))!;
  assert.equal(ts.qty, Math.ceil(((50 + 80 + 60) * 2) / 100 * 3.5));
});

import { newPose, POSE_PRESETS, sampleKeys, stepPose, bodyDims, type PoseKey } from '../src/studio/physics/rig';

test('pose keyframes: eased in between, loop back to the first key, drive the rig', () => {
  const a: PoseKey = { t: 0, legs: [0, 0], knees: [0, 0], spin: 0, sway: 0, sit: 0 };
  const b: PoseKey = { t: 2, legs: [0.4, -0.2], knees: [0.2, 0], spin: 90, sway: 0.02, sit: 0 };
  assert.equal(sampleKeys([a, b], 1).spin, 45, 'half way');
  assert.equal(sampleKeys([a, b], 2).spin, 90);
  assert.ok(sampleKeys([a, b], 0.5).spin < 22.5, 'eases in');
  assert.equal(sampleKeys([a, b], 2.5).spin, 45, 'blends back over 1 s');
  assert.equal(sampleKeys([a, b], 3).spin, 0, 'loop restarts');
  assert.deepEqual(sampleKeys([b], 7), { arms: [0, 0], armsFwd: [0, 0], ...b }, 'one key is a still');
  const p = newPose(), dims = bodyDims({ height: 165, waist: 72, hip: 98, bust: 88, shoulder: 38 }, false);
  stepPose(p, 'drape', 1 / 60, dims, [{ t: 0, ...POSE_PRESETS.find((x) => x.id === 'seated')!.v }]);
  assert.equal(p.sit, 1);
  assert.ok(p.root[1] < -0.1, 'seated pose lowers the body');
  stepPose(p, 'drape', 1 / 60, dims, [{ t: 0, ...POSE_PRESETS.find((x) => x.id === 'profile')!.v }]);
  assert.ok(Math.abs(p.spin - Math.PI / 2) < 1e-9 && (p.sit as number) === 0);
});
