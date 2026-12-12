/// <reference types="node" />
/* Phase 7 tests: pieces meshed and sewn into a blouse, cloth-on-cloth layers, pin and tack tools. Run with: npm run test:physics */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPieces, newDesign } from '../src/studio/model';
import { bodyColliders, bodyDims, newPose } from '../src/studio/physics/rig';
import { buildSheet, Cloth, Collider, fabricPhysics, SimEnv } from '../src/studio/physics/cloth';
import { blouseOutlines, buildSewnBlouse, chain, meshPiece, nearestParticle, removeTack, seamGap, tack } from '../src/studio/physics/sew';

const d = newDesign('lehenga');
const dims = bodyDims(d.body, false);
const env: SimEnv = { gravity: 9.81, wind: [0, 0, 0], gust: 0, floor: 0 };
const cols = bodyColliders(dims, newPose(), true);

function sewn() {
  const o = blouseOutlines(buildPieces(d), d.body, d.pattern)!;
  const g = buildSewnBlouse(o, dims, fabricPhysics(d.fabrics.blouse), 3);
  for (let i = 0; i < 150; i++) {
    g.sew(Math.min(1, i / 90));
    g.cloth.step(1 / 60, { ...env, gravity: i < 90 ? 0 : env.gravity }, cols, 8);
  }
  return g;
}

/** deepest a particle sits inside any capsule or ring of the body (m, positive = inside) */
function depthInside(c: Cloth, colliders: Collider[]) {
  let worst = 0;
  for (let i = 0; i < c.n; i++) {
    const x = c.pos[i * 3], y = c.pos[i * 3 + 1], z = c.pos[i * 3 + 2];
    for (const col of colliders) {
      if (col.kind === 'capsule') {
        const [ax, ay, az] = col.a, [bx, by, bz] = col.b;
        const ex = bx - ax, ey = by - ay, ez = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / (ex * ex + ey * ey + ez * ez)));
        worst = Math.max(worst, col.r - Math.hypot(x - ax - ex * t, y - ay - ey * t, z - az - ez * t));
      } else if (col.kind === 'ring' && y > col.y0 && y < col.y1) {
        const R = col.r0 + ((col.r1 - col.r0) * (y - col.y0)) / (col.y1 - col.y0);
        worst = Math.max(worst, R - Math.hypot(x - (col.cx ?? 0), z - (col.cz ?? 0)));
      }
    }
  }
  return worst;
}

test('a pattern piece meshes into triangles that cover it exactly', () => {
  const front = buildPieces(d).find((p) => p.key === 'front')!.outline;
  const m = meshPiece(front, 2.5);
  let area = 0;
  for (const [a, b, c] of m.tris) area += Math.abs((m.pts[b].x - m.pts[a].x) * (m.pts[c].y - m.pts[a].y) - (m.pts[b].y - m.pts[a].y) * (m.pts[c].x - m.pts[a].x)) / 2;
  let poly = 0;
  for (let i = 0; i < front.length; i++) { const a = front[i], b = front[(i + 1) % front.length]; poly += a.x * b.y - b.x * a.y; }
  poly = Math.abs(poly) / 2;
  assert.ok(Math.abs(area - poly) / poly < 0.04, `mesh area ${area.toFixed(1)} vs piece ${poly.toFixed(1)} cm²`);
  // every outline corner is a mesh vertex, and the shoulder chain runs from corner 10 to 11
  for (let k = 0; k < front.length; k++) {
    const p = m.pts[m.boundary[m.corner[k]]];
    assert.ok(Math.hypot(p.x - front[k].x, p.y - front[k].y) < 1.5, `corner ${k}`);
  }
  const sh = chain(m, 10, 11);
  assert.equal(sh[0], m.boundary[m.corner[10]]);
  assert.equal(sh[sh.length - 1], m.boundary[m.corner[11]]);
});

test('the six blouse pieces sew together into a blouse that stays on the body', () => {
  const g = sewn();
  assert.equal(g.pieces.length, 6);
  assert.ok(g.seamLines.length >= 12, `${g.seamLines.length} seam lines`);
  assert.equal(g.cloth.stats.resets, 0, 'the simulation never blew up');
  for (let i = 0; i < g.cloth.n * 3; i++) assert.ok(Number.isFinite(g.cloth.pos[i]));
  const gap = seamGap(g);
  assert.ok(gap.mean < 0.005, `seams closed (mean gap ${(gap.mean * 100).toFixed(2)} cm)`);
  assert.ok(gap.max < 0.02, `no seam left open (max gap ${(gap.max * 100).toFixed(2)} cm)`);
  // hanging from the shoulders: the top above the shoulder line, nothing below the hips
  let top = -1, low = 9;
  for (let i = 0; i < g.cloth.n; i++) { top = Math.max(top, g.cloth.pos[i * 3 + 1]); low = Math.min(low, g.cloth.pos[i * 3 + 1]); }
  const shY = dims.waistY + 0.36 * dims.k;
  assert.ok(top > shY, `rests on the shoulders (top ${top.toFixed(3)} m, shoulders ${shY.toFixed(3)} m)`);
  assert.ok(low > dims.waistY - 0.15, `did not slide down (lowest ${low.toFixed(3)} m)`);
  assert.ok(depthInside(g.cloth, cols) < 0.01, 'no part of the blouse sinks into the body');
});

test('the sewn blouse keeps its sleeves on the arms and its seams closed for a few more seconds', () => {
  const g = sewn();
  g.cloth.selfCollision = true;
  for (let i = 0; i < 120; i++) g.cloth.step(1 / 60, env, cols, 8);
  assert.equal(g.cloth.stats.resets, 0);
  assert.ok(seamGap(g).mean < 0.006);
  const sleeve = g.pieces.find((p) => p.name === 'sleeveR')!;
  let sx = 0;
  for (let i = sleeve.start; i < sleeve.start + sleeve.count; i++) sx += g.cloth.pos[i * 3];
  assert.ok(sx / sleeve.count > dims.sh * 0.8, 'right sleeve is still out on the right arm');
});

test('layer order: a dupatta dropped on the blouse stays on its outside', () => {
  const g = sewn();
  // a strip draped over the right shoulder, front to back, falling onto the blouse
  const sh = buildSheet({
    cols: 8, rows: 30, width: 0.14, length: 0.6,
    top: (u) => [0.12 + (u - 0.5) * 0.14, 1.55, 0.02],
    phys: fabricPhysics(d.fabrics.dupatta),
  });
  const dup = sh.cloth;
  dup.under = [g.cloth];
  for (let i = 0; i < 120; i++) dup.step(1 / 60, env, cols, 8);
  // measure: each dupatta particle against the nearest blouse particle's outward normal
  const nrm = g.cloth.vertexNormals()!;
  let behind = 0, near = 0;
  for (let i = 0; i < dup.n; i++) {
    const j = nearestParticle(g.cloth, [dup.pos[i * 3], dup.pos[i * 3 + 1], dup.pos[i * 3 + 2]]);
    const dx = dup.pos[i * 3] - g.cloth.pos[j * 3], dy = dup.pos[i * 3 + 1] - g.cloth.pos[j * 3 + 1], dz = dup.pos[i * 3 + 2] - g.cloth.pos[j * 3 + 2];
    if (Math.hypot(dx, dy, dz) > 0.04) continue;
    near++;
    if (dx * nrm[j * 3] + dy * nrm[j * 3 + 1] + dz * nrm[j * 3 + 2] < -0.001) behind++;
  }
  assert.ok(near > 20, `the dupatta lies on the blouse (${near} particles touching)`);
  assert.ok(behind <= near * 0.05, `${behind} of ${near} touching particles went under the blouse`);
});

test('pin holds a point in place and unpin lets it fall again', () => {
  const sh = buildSheet({ cols: 6, rows: 6, width: 0.3, length: 0.3, top: (u) => [u * 0.3, 1.5, 0], phys: fabricPhysics(d.fabrics.dupatta) });
  const c = sh.cloth;
  const corner = 35; // bottom far corner
  for (let i = 0; i < 60; i++) c.step(1 / 60, env, [], 6);
  const y0 = c.pos[corner * 3 + 1];
  c.pin(corner);
  // lift the pinned corner 15 cm, the way the Pin tool drags a point
  c.setPin(corner, c.pos[corner * 3], y0 + 0.15, c.pos[corner * 3 + 2]);
  for (let i = 0; i < 60; i++) c.step(1 / 60, env, [], 6);
  assert.ok(Math.abs(c.pos[corner * 3 + 1] - (y0 + 0.15)) < 1e-4, 'pinned point stays where it was put');
  c.unpin(corner);
  for (let i = 0; i < 90; i++) c.step(1 / 60, env, [], 6);
  assert.ok(c.pos[corner * 3 + 1] < y0 + 0.05, 'released point falls back');
});

test('tack pulls two points together and removing it lets them part', () => {
  const sh = buildSheet({ cols: 8, rows: 8, width: 0.4, length: 0.4, top: (u) => [u * 0.4, 1.5, 0], phys: fabricPhysics(d.fabrics.dupatta) });
  const c = sh.cloth;
  const a = 7 * 8, b = 3 * 8; // two points down the left edge: a fold
  const L = tack(c, a, b);
  for (let i = 0; i < 120; i++) c.step(1 / 60, env, [], 8);
  const dist = () => Math.hypot(c.pos[a * 3] - c.pos[b * 3], c.pos[a * 3 + 1] - c.pos[b * 3 + 1], c.pos[a * 3 + 2] - c.pos[b * 3 + 2]);
  assert.ok(dist() < 0.02, `tacked corners held together (${(dist() * 100).toFixed(1)} cm)`);
  removeTack(c, L);
  assert.equal(c.links.length, 0);
  for (let i = 0; i < 120; i++) c.step(1 / 60, env, [], 8);
  assert.ok(dist() > 0.08, 'points part once the tack is removed');
});
