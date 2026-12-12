/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDesign } from '../src/studio/model';
import { addSeam, cadSheet, checkSeam, edgeLength, emptyCad, insertPoint, mirrorPiece, nearestEdge, newPiece, openEdges, outline, pieceArea, reindexSeams, removePoint, toggleCurve } from '../src/studio/cad';
import { interlockPair, nest } from '../src/studio/nest';
import { buildMarker, DEFAULT_MARKER } from '../src/studio/pro/marker';
import { fabricConsumption } from '../src/studio/techpack';
import { sliceGirth, verticalExtent } from '../src/studio/measure3d';
import { toDXF } from '../src/studio/export/pattern';

test('CAD pieces: points, curves, mirror, area', () => {
  const p = newPiece('rect', { x: 0, y: 0 });
  assert.equal(pieceArea(p), 2400);
  assert.equal(edgeLength(p, 0), 40);
  const c = toggleCurve(p, 0);
  assert.ok(edgeLength(c, 0) > 40, 'a curved edge is longer than its chord');
  assert.equal(toggleCurve(c, 0).pts[0].c, undefined, 'tap again straightens');
  const ins = insertPoint(p, 0, 0.25);
  assert.equal(ins.pts.length, 5);
  assert.deepEqual([ins.pts[1].x, ins.pts[1].y], [10, 0]);
  const curvedSplit = insertPoint(c, 0, 0.5);
  assert.ok(Math.abs(edgeLength(curvedSplit, 0) + edgeLength(curvedSplit, 1) - edgeLength(c, 0)) < 0.2, 'splitting a curve keeps its length');
  assert.equal(removePoint(newPiece('rect', { x: 0, y: 0 }), 0)!.pts.length, 3);
  assert.equal(removePoint(removePoint(p, 0)!, 0), null, 'a piece keeps at least 3 points');
  const m = mirrorPiece(newPiece('pocket', { x: 0, y: 0 }));
  assert.ok(Math.abs(pieceArea(m) - pieceArea(newPiece('pocket', { x: 0, y: 0 }))) < 1e-6);
  assert.equal(nearestEdge(p, { x: 20, y: 1 }).edge, 0);
  assert.equal(nearestEdge(p, { x: 39, y: 30 }).edge, 1);
});

test('CAD seams: length check, kinds, open edges and re-indexing', () => {
  const a = newPiece('rect', { x: 0, y: 0 });
  const b = { ...newPiece('rect', { x: 50, y: 0 }), pts: [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 61 }, { x: 0, y: 61 }] };
  let doc = { ...emptyCad(), pieces: [a, b] };
  doc = addSeam(doc, { piece: a.id, edge: 1 }, { piece: b.id, edge: 3 });
  const c = checkSeam(doc, doc.seams[0])!;
  assert.equal(c.ok, false);
  assert.equal(Math.abs(c.diff), 1);
  doc = { ...doc, seams: [{ ...doc.seams[0], kind: 'ease' }] };
  assert.equal(checkSeam(doc, doc.seams[0])!.ok, true, '1 cm on 60 cm is acceptable ease');
  doc = { ...doc, seams: [{ ...doc.seams[0], kind: 'gather' }] };
  assert.equal(checkSeam(doc, doc.seams[0])!.ok, false, 'a gather needs real fullness');
  assert.deepEqual(openEdges(doc, a.id), [0, 2, 3]);
  const re = reindexSeams(doc, a.id, { insertedAfter: 0 });
  assert.equal(re[0].a.edge, 2, 'inserting a point before the seam shifts it');
  assert.equal(reindexSeams(doc, a.id, { removed: 2 }).length, 0, 'removing an end point of a sewn edge drops the seam');
  assert.equal(addSeam(doc, { piece: a.id, edge: 1 }, { piece: b.id, edge: 0 }).seams.length, 1, 're-sewing an edge replaces its seam');
});

test('CAD export sheet goes through the DXF writer at true scale', () => {
  const doc = { ...emptyCad(), pieces: [newPiece('kali', { x: 0, y: 0 }), newPiece('cuff', { x: 0, y: 0 })] };
  const sheet = cadSheet(doc, 1);
  assert.equal(sheet.pieces.length, 2);
  assert.ok(sheet.pieces[0].cutLine.length >= outline(doc.pieces[0]).length);
  const dxf = toDXF(sheet);
  assert.ok(dxf.includes('Kali - CUT 8') && dxf.includes('EOF'));
});

test('nesting: everything inside the width, interlocked pairs save fabric', () => {
  const kali = [{ x: 18, y: 0 }, { x: 30, y: 0 }, { x: 48, y: 100 }, { x: 0, y: 100 }];
  const pair = interlockPair(kali, 0.5);
  assert.ok(pair.saving > 0.15, `trapezoids interlock: ${pair.saving}`);
  const m = nest([{ name: 'kali', poly: kali, cut: 6 }, { name: 'sq', poly: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 20 }], cut: 3 }], 150);
  assert.equal(m.placements.length, 9);
  for (const p of m.placements) for (const q of p.poly) assert.ok(q.x >= -1e-6 && q.x <= 150 + 1e-6);
  assert.ok(m.efficiency > 0.3 && m.efficiency <= 1);
  assert.deepEqual(nest([{ name: 'wide', poly: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 5 }], cut: 1 }], 150).tooWide, ['wide']);
});

test('marker: interlocking never lowers utilisation and CAD pieces are included', () => {
  const d = newDesign('lehenga');
  const o = { ...DEFAULT_MARKER, fabricWidth: 150, parts: ['skirt' as const] };
  const flip = buildMarker(d, { ...o, allowFlip: true }), noflip = buildMarker(d, { ...o, allowFlip: false });
  assert.ok(flip.utilisation >= noflip.utilisation, `${flip.utilisation} vs ${noflip.utilisation}`);
  assert.equal(flip.items.length, d.pattern.kaliCount);
  d.cad = { pieces: [newPiece('pocket', { x: 0, y: 0 })], seams: [] };
  const withCad = buildMarker(d, { ...o, cad: true });
  assert.equal(withCad.items.filter((i) => i.key === 'cad').length, 2);
});

test('tech pack metres include CAD pieces on their fabric', () => {
  const d = newDesign('lehenga');
  const before = fabricConsumption(d).find((c) => c.slot === 'blouse')!.metres;
  d.cad = { pieces: [{ ...newPiece('rect', { x: 0, y: 0 }), fabric: 'blouse', cut: 4 }], seams: [] };
  assert.ok(fabricConsumption(d).find((c) => c.slot === 'blouse')!.metres > before);
  assert.equal(fabricConsumption(d).find((c) => c.slot === 'dupatta')!.metres, 2.5);
});

test('3D tape: girth of a cylinder slice and vertical extent', () => {
  const r = 0.12, pos: number[] = [];
  for (let y = 0; y <= 1; y += 0.01) for (let k = 0; k < 64; k++) { const a = (k / 64) * Math.PI * 2; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); }
  const s = sliceGirth([{ positions: new Float32Array(pos) }], 0.5)!;
  assert.ok(Math.abs(s.girth - 2 * Math.PI * 12) < 0.5, `girth ${s.girth}`);
  assert.equal(sliceGirth([{ positions: new Float32Array(pos) }], 3), null);
  assert.ok(Math.abs(verticalExtent([{ positions: new Float32Array(pos) }])!.length - 100) <= 1);
});
