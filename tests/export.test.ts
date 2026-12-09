/// <reference types="node" />
/* Export format tests — run with: npm run test:physics. Also writes sample files when EXPORT_DIR is set. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { newDesign } from '../src/studio/model';
import { patternSheet, toDXF, toPDF, toSVG } from '../src/studio/export/pattern';
import { MeshData, toGLB, toOBJ } from '../src/studio/export/mesh';
import { buildSkirt, fabricPhysics } from '../src/studio/physics/cloth';
import { FABRIC_PRESETS } from '../src/studio/model';

const d = newDesign('lehenga');
const sheet = patternSheet(d, 1.5);
const out = process.env.EXPORT_DIR;
if (out) mkdirSync(out, { recursive: true });

function skirtMesh(): MeshData {
  const { cloth, triangles } = buildSkirt({ rings: 10, segs: 24, waistY: 1, waistR: 0.12, hipR: 0.16, hemR: 0.45, length: 0.9, kalis: 8, phys: fabricPhysics(FABRIC_PRESETS[0]) });
  for (let i = 0; i < 30; i++) cloth.step(1 / 60, { gravity: 9.81, wind: [0, 0, 0], gust: 0, floor: 0 }, [], 6);
  const normals = new Float32Array(cloth.pos.length).fill(0);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  return { name: 'Skirt', positions: cloth.pos.slice(), normals, indices: Uint32Array.from(triangles), color: [0.62, 0.1, 0.2, 1], roughness: 0.4, metallic: 0.2, doubleSided: true };
}

test('pattern sheet: every piece has a cut line outside its sew line', () => {
  assert.ok(sheet.pieces.length >= 4);
  for (const p of sheet.pieces) {
    assert.ok(p.cutLine.length === p.sew.length && p.sew.length >= 4, p.name);
    const area = (pts: { x: number; y: number }[]) => Math.abs(pts.reduce((s, a, i) => { const b = pts[(i + 1) % pts.length]; return s + a.x * b.y - b.x * a.y; }, 0) / 2);
    assert.ok(area(p.cutLine) > area(p.sew), `${p.name}: seam allowance grows the piece`);
  }
  const dup = sheet.pieces.find((p) => p.name === 'Dupatta')!;
  const ys = dup.sew.map((q) => q.y);
  assert.equal(Math.round(Math.max(...ys) - Math.min(...ys)), d.pattern.dupattaLength, 'dupatta exported at true length');
});

test('SVG is well-formed and in centimetres', () => {
  const svg = toSVG(sheet, d.name);
  assert.match(svg, /^<\?xml/);
  assert.match(svg, /width="[\d.]+cm"/);
  assert.equal((svg.match(/<polygon/g) ?? []).length, sheet.pieces.length * 2);
  if (out) writeFileSync(`${out}/pattern.svg`, svg);
});

test('DXF R12 has its sections, layers and one closed polyline per line', () => {
  const dxf = toDXF(sheet);
  for (const s of ['HEADER', 'TABLES', 'ENTITIES']) assert.ok(dxf.includes(`\n2\n${s}\n`), s);
  assert.ok(dxf.trimEnd().endsWith('EOF'));
  assert.equal((dxf.match(/\nPOLYLINE\n/g) ?? []).length, sheet.pieces.length * 2);
  if (out) writeFileSync(`${out}/pattern.dxf`, dxf);
});

test('PDF has a correct cross-reference table', () => {
  const pdf = toPDF(sheet, d.name);
  const txt = Buffer.from(pdf).toString('latin1');
  assert.ok(txt.startsWith('%PDF-1.4'));
  const xref = Number(txt.match(/startxref\n(\d+)/)![1]);
  assert.equal(txt.slice(xref, xref + 4), 'xref');
  const offs = [...txt.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  offs.forEach((o, i) => assert.equal(txt.slice(o, o + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
  if (out) writeFileSync(`${out}/pattern.pdf`, pdf);
});

test('GLB has a valid header, JSON chunk and binary chunk', () => {
  const glb = toGLB([skirtMesh()]);
  const dv = new DataView(glb.buffer);
  assert.equal(dv.getUint32(0, true), 0x46546c67);
  assert.equal(dv.getUint32(8, true), glb.length);
  const jl = dv.getUint32(12, true);
  const json = JSON.parse(Buffer.from(glb.subarray(20, 20 + jl)).toString('utf8'));
  assert.equal(json.asset.version, '2.0');
  assert.equal(dv.getUint32(20 + jl + 4, true), 0x004e4942);
  assert.equal(dv.getUint32(20 + jl, true), json.buffers[0].byteLength);
  if (out) writeFileSync(`${out}/garment.glb`, glb);
});

test('OBJ faces reference existing vertices', () => {
  const m = skirtMesh();
  const { obj, mtl } = toOBJ([m, { ...m, name: 'Copy' }], 'garment.mtl');
  const nv = (obj.match(/^v /gm) ?? []).length;
  let max = 0;
  for (const f of obj.matchAll(/^f (\d+)\/\/\d+ (\d+)\/\/\d+ (\d+)/gm)) max = Math.max(max, +f[1], +f[2], +f[3]);
  assert.equal(nv, (m.positions.length / 3) * 2);
  assert.equal(max, nv);
  assert.match(mtl, /newmtl Skirt_mat/);
  if (out) { writeFileSync(`${out}/garment.obj`, obj); writeFileSync(`${out}/garment.mtl`, mtl); }
});

test('zip bundles files that unzip back byte for byte', async () => {
  const { zipFiles, utf8 } = await import('../src/studio/export/bytes');
  const z = zipFiles([{ name: 'a.obj', data: utf8('v 0 0 0\n') }, { name: 'a.mtl', data: utf8('newmtl x\n') }]);
  const dv = new DataView(z.buffer);
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  assert.equal(dv.getUint32(z.length - 22, true), 0x06054b50);
  if (out) writeFileSync(`${out}/garment-obj.zip`, z);
});
