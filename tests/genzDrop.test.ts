import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GENZ_DROP, GENZ_DROP_SWATCH } from '../src/data/genzDrop';

const registry = readFileSync('src/data/images.drop.ts', 'utf8');
const shopCats = readFileSync('src/data/mock.ts', 'utf8').match(/genz: \[(.*)\]/)![1];

test('every dress has its own id, title and swatch', () => {
  assert.equal(GENZ_DROP.length, 101);
  assert.equal(new Set(GENZ_DROP.map((p) => p.id)).size, GENZ_DROP.length);
  assert.equal(new Set(GENZ_DROP.map((p) => p.title)).size, GENZ_DROP.length);
  for (const p of GENZ_DROP) assert.match(GENZ_DROP_SWATCH[p.id], /^#[0-9A-F]{6}$/i, p.id);
});
test('every photo exists and is registered', () => {
  for (const p of GENZ_DROP) for (const k of [p.image, ...p.gallery]) {
    assert.ok(existsSync(`assets/images/genz-drop/${k}.webp`), k);
    assert.ok(registry.includes(`'${k}': require(`), k);
  }
});
test('every dress type has a shop filter', () => {
  for (const p of GENZ_DROP) assert.ok(shopCats.includes(`'${p.category}'`), p.category);
});
test('nothing claims a discount or a rating it does not have', () => {
  for (const p of GENZ_DROP) { assert.equal(p.rating, 0); assert.ok(!('mrp' in p)); }
});
