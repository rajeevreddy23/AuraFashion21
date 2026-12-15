/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artScale, drawingCount, drawingSvg } from '../src/studio/drawingTexture';
import type { SketchView } from '../src/sketch/types';

const view = (shapes: any[], erase: any[] = [], visible = true): SketchView => ({
  garment: {} as any, showGarment: true, figure: 'female',
  layers: [{ id: 'l1', name: 'Layer 1', visible, locked: false, opacity: 1, shapes, erase }],
});
const pen = { id: 'a', kind: 'path', d: 'M 210 480 L 430 470 L 470 580 L 350 640 Z', box: { x: 210, y: 470, w: 260, h: 170 }, stroke: '#1A1A1A', width: 3, fill: 'none', opacity: 1, xf: { tx: 0, ty: 0, sx: 1, sy: 1, rot: 0 } };

test('a pen stroke on the 2D sketch becomes a transparent SVG for the 3D model', () => {
  const svg = drawingSvg(view([pen]));
  assert.match(svg, /^<svg /);
  assert.match(svg, /viewBox="0 0 600 800"/);
  assert.match(svg, /M 210 480 L 430 470/);
  assert.doesNotMatch(svg, /<rect x="0" y="0" width="600" height="800" fill="#FBF9F6"/); // no backdrop
  assert.equal(drawingCount(view([pen])), 1);
});

test('nothing is drawn: no overlay; hidden layers stay off the model', () => {
  assert.equal(drawingSvg(view([])), '');
  assert.equal(drawingSvg(view([pen], [], false)), '');
});

test('eraser strokes cut the drawing on the model too', () => {
  const svg = drawingSvg(view([pen], [{ d: 'M 300 500 L 320 520', width: 12 }]));
  assert.match(svg, /<mask id="m0"/);
  assert.match(svg, /mask="url\(#m0\)"/);
});

test('stored values cannot inject markup into the overlay', () => {
  const bad = { ...pen, d: 'M 0 0"/><script>alert(1)</script>', stroke: 'red" onload="x' };
  const svg = drawingSvg(view([bad, { ...pen, id: 'b', kind: 'rect' }]));
  assert.doesNotMatch(svg, /script|onload/);
});

test('the croquis maps onto the body: waist line to waist height, floor to the ground', () => {
  const s = artScale(1.02); // 165 cm figure
  assert.ok(Math.abs((778 - 322) * s - 1.02) < 1e-9);
  const neck = (778 - 132) * s; // neck base on the artboard
  assert.ok(neck > 1.38 && neck < 1.5, `neck at ${neck}`);
});
