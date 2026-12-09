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

test('drape follows the fabric: stiff denim and leather stand out wider than soft georgette', () => {
  // the textile "drape coefficient" test: a stiff fabric keeps a wider hem, a soft one falls close to the body
  const capsule: Collider = { kind: 'capsule', a: [0, 0.3, 0], b: [0, 1.1, 0], r: 0.16 };
  const drape = (name: string) => {
    const { cloth, cols, rows } = buildSkirt({ rings: 16, segs: 64, waistY: 1.05, waistR: 0.12, hipR: 0.16, hemR: 0.5, length: 0.9, kalis: 8, phys: fabricPhysics(byName(name)) });
    run(cloth, 3, calm, [capsule], 8);
    const r: number[] = [];
    for (let s = 0; s < cols; s++) { const i = (rows - 1) * cols + s; r.push(Math.hypot(cloth.pos[i * 3], cloth.pos[i * 3 + 2])); }
    const mean = r.reduce((x, y) => x + y) / r.length;
    let folds = 0;
    for (let s = 0; s < cols; s++) if ((r[s] - mean) * (r[(s + 1) % cols] - mean) < 0) folds++;
    return { hem: mean, folds: folds / 2 };
  };
  const soft = drape('Georgette'), stiff = drape('Denim'), leather = drape('Leather');
  assert.ok(stiff.hem > soft.hem * 1.15, `hem radius denim ${stiff.hem} vs georgette ${soft.hem}`);
  assert.ok(leather.hem > soft.hem * 1.1, `hem radius leather ${leather.hem} vs georgette ${soft.hem}`);
  assert.ok(soft.folds >= 2, `georgette breaks into folds (${soft.folds})`);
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
