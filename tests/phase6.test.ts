/// <reference types="node" />
/* Phase 6 tests: arm collision, AAMA DXF, tech pack PDF, share links. Run with: npm run test:physics */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { newDesign } from '../src/studio/model';
import { patternSheet } from '../src/studio/export/pattern';
import { notchPoints, toAAMA } from '../src/studio/export/aama';
import { buildTechPack } from '../src/studio/techpack';
import { jpegSize, techPackPDF } from '../src/studio/techpackPdf';
import { decodeShare, encodeShare, shareUrl } from '../src/studio/share';
import { armColliders, bodyColliders, bodyDims, newPose } from '../src/studio/physics/rig';
import { buildSheet, fabricPhysics } from '../src/studio/physics/cloth';
import { FABRIC_PRESETS } from '../src/studio/model';

const out = process.env.EXPORT_DIR;
if (out) mkdirSync(out, { recursive: true });
const d = newDesign('lehenga');

test('arm colliders follow the A-pose and the pose raise', () => {
  const dims = bodyDims(d.body, false);
  const p = newPose();
  const arms = armColliders(dims, p);
  assert.equal(arms.length, 4);
  // right figure arm (sgn -1) hangs out to -x and down from the shoulder
  const upperR = arms[0];
  assert.ok(upperR.b[0] < upperR.a[0], 'arm goes outwards');
  assert.ok(upperR.b[1] < upperR.a[1], 'arm hangs down');
  // raising the arms lifts the elbows
  const up = { ...newPose(), arms: [1.2, 1.2] as [number, number] };
  const raised = armColliders(dims, up);
  assert.ok(raised[0].b[1] > upperR.b[1] + 0.1);
  // part of the body colliders
  assert.ok(bodyColliders(dims, p, true).length >= 4 + arms.length);
});

test('a dupatta dropped over an arm rests on it instead of passing through', () => {
  const dims = bodyDims(d.body, false);
  const p = newPose();
  const [upper] = armColliders(dims, p);
  // a short strip pinned above the right elbow, hanging over the upper arm
  const mid = [(upper.a[0] + upper.b[0]) / 2, (upper.a[1] + upper.b[1]) / 2, (upper.a[2] + upper.b[2]) / 2];
  const sh = buildSheet({ cols: 6, rows: 14, width: 0.12, length: 0.5, top: (u) => [mid[0] - 0.06 + u * 0.12, mid[1] + 0.2, mid[2] + 0.01], phys: fabricPhysics(FABRIC_PRESETS[3]) });
  const cols = armColliders(dims, p);
  for (let i = 0; i < 120; i++) sh.cloth.step(1 / 60, { gravity: 9.81, wind: [0, 0, 0], gust: 0, floor: 0 }, cols, 8);
  let inside = 0;
  for (let i = 0; i < sh.cloth.n; i++) {
    const x = sh.cloth.pos[i * 3], y = sh.cloth.pos[i * 3 + 1], z = sh.cloth.pos[i * 3 + 2];
    for (const c of cols) {
      const ex = c.b[0] - c.a[0], ey = c.b[1] - c.a[1], ez = c.b[2] - c.a[2];
      const t = Math.max(0, Math.min(1, ((x - c.a[0]) * ex + (y - c.a[1]) * ey + (z - c.a[2]) * ez) / (ex * ex + ey * ey + ez * ez)));
      const dd = Math.hypot(x - c.a[0] - ex * t, y - c.a[1] - ey * t, z - c.a[2] - ez * t);
      if (dd < c.r * 0.9) inside++;
    }
  }
  assert.equal(inside, 0, 'no cloth particle ends up inside an arm');
});

test('AAMA DXF has one block per piece with the standard layers and annotations', () => {
  const sheet = patternSheet(d, 1.5);
  const dxf = toAAMA(sheet, { style: d.name, size: 'M' });
  const blocks = dxf.match(/\n0\nBLOCK\n/g)?.length ?? 0;
  assert.equal(blocks, sheet.pieces.length);
  assert.equal(dxf.match(/\n0\nINSERT\n/g)?.length, sheet.pieces.length);
  for (const layer of ['1', '14', '7', '4']) assert.ok(dxf.includes(`\n8\n${layer}\n`), `layer ${layer} used`);
  assert.ok(dxf.includes('Piece Name: Blouse Front'));
  assert.ok(dxf.includes('Size: M'));
  assert.ok(dxf.includes('Quantity: 2'));
  assert.ok(dxf.trim().endsWith('EOF'));
  assert.ok(/^[\x00-\x7E]*$/.test(dxf), 'plain ASCII');
  if (out) writeFileSync(`${out}/aama.dxf`, dxf);
});

test('AAMA graded export writes a block per piece per size', () => {
  const sheet = patternSheet(d, 1.5, 150, true);
  const dxf = toAAMA(sheet, { style: d.name, size: 'M', graded: true });
  const blocks = dxf.match(/\n0\nBLOCK\n/g)?.length ?? 0;
  assert.equal(blocks, sheet.pieces.length * 6);
  for (const s of ['XS', 'S', 'M', 'L', 'XL', 'XXL']) assert.ok(dxf.includes(`Size: ${s}\n`));
});

test('notches sit at the corners of a sew line, not along straight runs', () => {
  const sq = [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  assert.equal(notchPoints(sq).length, 4);
});

test('tech pack PDF is a valid multi-page PDF with exact xref offsets', () => {
  const t = buildTechPack(d);
  // a tiny 1×1 baseline JPEG
  const jpg = Uint8Array.from(Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64'));
  assert.deepEqual(jpegSize(jpg), { w: 1, h: 1 });
  const pdf = techPackPDF(t, [{ label: 'Front', jpeg: jpg }]);
  const s = Buffer.from(pdf).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4'));
  assert.ok(s.trimEnd().endsWith('%%EOF'));
  const pages = s.match(/\/Type \/Page /g)?.length ?? 0;
  assert.ok(pages >= 2, `${pages} pages`);
  assert.ok(s.includes('/Filter /DCTDecode'));
  assert.ok(s.includes('POINTS OF MEASURE'));
  // every xref entry points at "N 0 obj"
  const xref = Number(/startxref\n(\d+)/.exec(s)![1]);
  const table = s.slice(xref).split('\n').slice(3).filter((l) => / 00000 n $/.test(l)).map((l) => Number(l.slice(0, 10)));
  table.forEach((off, i) => assert.ok(s.startsWith(`${i + 1} 0 obj`, off), `object ${i + 1} at ${off}`));
  if (out) writeFileSync(`${out}/techpack.pdf`, pdf);
});

test('share links round-trip a design and leave big pictures out', () => {
  const x = newDesign('lehenga', 'Share test');
  x.pattern.kaliCount = 12;
  x.fabrics.skirt.color = '#123456';
  (x as unknown as { serverId: string }).serverId = 'secret-server-id';
  (x.fabrics.skirt as unknown as { image: string }).image = 'data:image/png;base64,' + 'A'.repeat(5000);
  const code = encodeShare(x);
  assert.ok(code.length < 4000, `short link (${code.length})`);
  assert.ok(/^[A-Za-z0-9_-]+$/.test(code));
  const back = decodeShare(code)!;
  assert.equal(back.name, 'Share test');
  assert.equal(back.pattern.kaliCount, 12);
  assert.equal(back.fabrics.skirt.color, '#123456');
  assert.equal((back as unknown as { serverId?: string }).serverId, undefined);
  assert.equal((back.fabrics.skirt as unknown as { image?: string }).image, undefined);
  assert.ok(shareUrl('https://example.app/', x).startsWith('https://example.app/studio/view#d='));
});

test('a damaged or hostile share link can only show a sane garment', () => {
  assert.equal(decodeShare('not-a-real-link'), null);
  assert.equal(decodeShare(''), null);
  const evil = newDesign('lehenga');
  (evil.pattern as unknown as Record<string, number>).kaliCount = 1e9;
  evil.body.height = -50;
  const back = decodeShare(encodeShare(evil))!;
  assert.equal(back.pattern.kaliCount, 64);
  assert.equal(back.body.height, 120);
});
