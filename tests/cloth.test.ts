/// <reference types="node" />
/* Cloth engine tests — run with: npm run test:physics */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSheet, buildSkirt, Cloth, Collider, fabricPhysics, SimEnv } from '../src/studio/physics/cloth';
import { FABRIC_PRESETS } from '../src/studio/model';

const calm: SimEnv = { gravity: 9.81, wind: [0, 0, 0], gust: 0, floor: 0 };
const byName = (n: string) => FABRIC_PRESETS.find((f) => f.name.includes(n))!;
const run = (c: Cloth, secs: number, env = calm, cols: Collider[] = [], sub = 10) => {
  for (let t = 0; t < secs; t += 1 / 60) c.step(1 / 60, env, cols, sub);
};
const sheet = (fabric: string, top = 1.5) =>
  buildSheet({ cols: 10, rows: 16, width: 0.5, length: 0.8, top: (u) => [(u - 0.5) * 0.5, top, 0], phys: fabricPhysics(byName(fabric)) });

test('fabric library covers the required materials', () => {
  for (const n of ['Silk', 'Banarasi', 'Kanchipuram', 'Cotton', 'Linen', 'Satin', 'Velvet', 'Chiffon', 'Georgette', 'Organza', 'Net', 'Denim', 'Wool', 'Crepe', 'Brocade', 'Tissue', 'Tulle', 'Lace', 'Leather', 'Polyester'])
    assert.ok(FABRIC_PRESETS.some((f) => f.name.includes(n)), n);
});

test('a pinned sheet falls under gravity and hangs with its fabric length kept', () => {
  const { cloth, cols, rows } = sheet('Cotton');
  run(cloth, 3);
  const bottom = (rows - 1) * cols + Math.floor(cols / 2);
  const y = cloth.pos[bottom * 3 + 1];
  // hangs ~0.8 m below the 1.5 m pin line; low-stretch cotton barely extends
  assert.ok(y < 0.75 && y > 0.6, `bottom at ${y}`);
  for (let i = 0; i < cols; i++) assert.equal(cloth.pos[i * 3 + 1], 1.5, 'pins stay put');
  assert.ok(cloth.stats.maxSpeed < 0.5, `settles, max speed ${cloth.stats.maxSpeed}`);
});

test('pins follow their targets (the body moves the garment)', () => {
  const { cloth, cols } = sheet('Silk Chiffon');
  for (let i = 0; i < cols; i++) cloth.setPin(i, cloth.pos[i * 3] + 0.2, 1.5, 0);
  run(cloth, 0.5);
  assert.ok(Math.abs(cloth.pos[0] - (-0.25 + 0.2)) < 1e-5);
});

test('wind pushes light chiffon much further than heavy velvet', () => {
  const env: SimEnv = { ...calm, wind: [0, 0, 4], gust: 0 };
  const drift = (name: string) => {
    const { cloth, cols, rows } = sheet(name);
    run(cloth, 3, env);
    const i = (rows - 1) * cols + 5;
    return cloth.pos[i * 3 + 2];
  };
  const chiffon = drift('Chiffon'), velvet = drift('Velvet');
  assert.ok(chiffon > 0.05, `chiffon drift ${chiffon}`);
  assert.ok(chiffon > velvet * 2, `chiffon ${chiffon} vs velvet ${velvet}`);
});

test('the cloth never passes through a body collider or the floor', () => {
  const { cloth } = buildSheet({ cols: 12, rows: 12, width: 0.6, length: 0.6, top: (u) => [(u - 0.5) * 0.6, 1.0, 0.25], phys: fabricPhysics(byName('Georgette')) });
  // unpin so the sheet drops onto a sphere, then the floor
  const ball: Collider = { kind: 'sphere', c: [0, 0.4, 0.25], r: 0.15 };
  for (let i = 0; i < 12; i++) cloth.invMass[i] = cloth.invMass[20];
  run(cloth, 3, calm, [ball]);
  for (let i = 0; i < cloth.n; i++) {
    const x = cloth.pos[i * 3], y = cloth.pos[i * 3 + 1], z = cloth.pos[i * 3 + 2];
    const d = Math.hypot(x - 0, y - 0.4, z - 0.25);
    assert.ok(d >= 0.15 - 1e-4, `particle ${i} inside the body (${d})`);
    assert.ok(y >= 0 - 1e-6, `particle ${i} below the floor`);
  }
});

test('drape follows the fabric: stiff fabrics fold less and stand out wider than soft ones', () => {
  // the textile "drape coefficient" idea: a stiff fabric keeps a wider hem and bends less sharply
  const body: Collider[] = [
    { kind: 'ring', y0: 0.8, r0: 0.14, y1: 0.95, r1: 0.16 },
    { kind: 'capsule', a: [-0.07, 0.1, 0], b: [-0.07, 0.82, 0], r: 0.08 },
    { kind: 'capsule', a: [0.07, 0.1, 0], b: [0.07, 0.82, 0], r: 0.08 },
  ];
  const drape = (name: string) => {
    const { cloth, cols, rows } = buildSkirt({ rings: 20, segs: 72, waistY: 1.05, waistR: 0.13, hipR: 0.18, hemR: 0.5, length: 0.9, kalis: 8, phys: fabricPhysics(byName(name)) });
    run(cloth, 3, calm, body, 10);
    let hem = 0;
    for (let s = 0; s < cols; s++) { const i = (rows - 1) * cols + s; hem += Math.hypot(cloth.pos[i * 3], cloth.pos[i * 3 + 2]); }
    return { hem: hem / cols, fold: cloth.foldiness(), speed: cloth.stats.maxSpeed };
  };
  const soft = drape('Georgette'), denim = drape('Denim'), silk = drape('Kanchipuram');
  assert.ok(denim.hem > soft.hem * 1.04, `hem radius denim ${denim.hem} vs georgette ${soft.hem}`);
  assert.ok(soft.fold > denim.fold * 2 && soft.fold > silk.fold * 2, `fold sharpness georgette ${soft.fold} vs denim ${denim.fold}, silk ${silk.fold}`);
  for (const r of [soft, denim, silk]) assert.ok(r.speed < 2, `settles (max speed ${r.speed})`);
});

test('every fabric in the library stays stable at every resolution', () => {
  for (const [rings, segs, sub] of [[14, 48, 5], [28, 112, 18]]) {
    for (const f of FABRIC_PRESETS) {
      const { cloth } = buildSkirt({ rings, segs, waistY: 1.05, waistR: 0.13, hipR: 0.18, hemR: 0.5, length: 0.9, kalis: 8, phys: fabricPhysics(f) });
      run(cloth, 1.5, { gravity: 9.81, wind: [0.4, 0, -1.5], gust: 0.4, floor: 0 }, [{ kind: 'capsule', a: [0, 0.3, 0], b: [0, 1.1, 0], r: 0.15 }], sub);
      assert.ok(Array.from(cloth.pos).every(Number.isFinite), f.name);
      assert.equal(cloth.stats.resets, 0, `${f.name} never needed a reset`);
    }
  }
});

test('the simulation is stable at a low frame rate and recovers from bad input', () => {
  const { cloth } = sheet('Satin');
  for (let i = 0; i < 40; i++) cloth.step(1 / 5, calm, [], 4); // dt is clamped
  assert.ok(Array.from(cloth.pos).every(Number.isFinite));
  cloth.pos[50] = NaN;
  cloth.step(1 / 60, calm, [], 4);
  assert.ok(Array.from(cloth.pos).every(Number.isFinite));
  assert.equal(cloth.stats.resets, 1);
});

test('reset returns the cloth to its starting shape', () => {
  const { cloth } = sheet('Linen');
  const start = cloth.pos.slice();
  run(cloth, 1);
  cloth.reset();
  assert.deepEqual(Array.from(cloth.pos), Array.from(start));
});

test('a full skirt simulates in real time', () => {
  const { cloth } = buildSkirt({ rings: 22, segs: 72, waistY: 1.05, waistR: 0.12, hipR: 0.16, hemR: 0.55, length: 0.95, kalis: 8, phys: fabricPhysics(byName('Kanchipuram')) });
  const t0 = performance.now();
  run(cloth, 1, calm, [{ kind: 'capsule', a: [0, 0.3, 0], b: [0, 1.1, 0], r: 0.16 }], 8);
  const perFrame = (performance.now() - t0) / 60;
  assert.ok(perFrame < 12, `${perFrame.toFixed(2)} ms per frame`);
});

test('self-collision: cloth piling on the floor does not pass through itself', () => {
  const pile = (self: boolean) => {
    const { cloth } = buildSheet({ cols: 10, rows: 40, width: 0.4, length: 1.6, top: (u) => [(u - 0.5) * 0.4, 0.7, 0], phys: fabricPhysics(byName('Georgette')) });
    cloth.selfCollision = self;
    // a little side wind makes the excess fold over onto itself
    run(cloth, 3, { gravity: 9.81, wind: [0, 0, 1.2], gust: 0.6, floor: 0 }, [], 10);
    return cloth.interpenetrations();
  };
  const off = pile(false), on = pile(true);
  assert.ok(on <= off * 0.25, `with self-collision ${on} vs without ${off}`);
});

test('a box collider (stool) holds the cloth up', () => {
  const { cloth } = buildSheet({ cols: 10, rows: 10, width: 0.4, length: 0.4, top: (u) => [(u - 0.5) * 0.4, 0.9, 0], phys: fabricPhysics(byName('Cotton')) });
  for (let i = 0; i < 10; i++) cloth.invMass[i] = cloth.invMass[30];
  run(cloth, 2, calm, [{ kind: 'box', min: [-0.3, 0, -0.5], max: [0.3, 0.45, 0.5] }]);
  for (let i = 0; i < cloth.n; i++) assert.ok(cloth.pos[i * 3 + 1] > 0.45 - 1e-4 || Math.abs(cloth.pos[i * 3]) > 0.3, `particle ${i} inside the stool`);
});

test('a necklace chain hangs with gravity and rests on the body instead of passing through', async () => {
  const { buildRope, chainPhysics, samplePath } = await import('../src/studio/accessories');
  const pts = samplePath([[-0.06, 1.45, 0], [-0.08, 1.45, 0.2], [0, 1.45, 0.3], [0.08, 1.45, 0.2], [0.06, 1.45, 0]], 40);
  const rope = buildRope(pts, [0, 39], chainPhysics(5), 0.012);
  const chest: Collider = { kind: 'ring', y0: 1.1, r0: 0.14, y1: 1.45, r1: 0.1 };
  run(rope, 3, calm, [chest], 12);
  const mid = rope.pos[20 * 3 + 1];
  assert.ok(mid < 1.4, `the middle drops (${mid})`);
  for (let i = 0; i < rope.n; i++) {
    const y = rope.pos[i * 3 + 1];
    if (y < 1.1 || y > 1.45) continue;
    const R = 0.14 + ((0.1 - 0.14) * (y - 1.1)) / 0.35;
    assert.ok(Math.hypot(rope.pos[i * 3], rope.pos[i * 3 + 2]) >= R - 1e-3, `bead ${i} inside the chest`);
  }
});
