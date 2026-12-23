import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { byPrice, fromText, HIDE_PRICES, lowestPrice, NO_PRICE, priceText, priceWithin, withoutPrice } from '../src/data/price';
import type { Product } from '../src/data/mock';
import { GENZ_DROP, GENZ_DROP_SWATCH } from '../src/data/genzDrop';

const registry = readFileSync('src/data/images.drop.ts', 'utf8');
const shopCats = readFileSync('src/data/mock.ts', 'utf8').match(/genz: \[(.*)\]/)![1];

test('every dress has its own id, title and swatch', () => {
  assert.equal(GENZ_DROP.length, 142);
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
test('the newer dresses have no price, and the older ones keep theirs', () => {
  const isNew = (id: string) => Number(id.slice(2)) > 200;
  assert.equal(GENZ_DROP.filter((p) => isNew(p.id)).length, 41);
  for (const p of GENZ_DROP) assert.equal(p.price === undefined, isNew(p.id), p.id);
});
test('a dress with no price never reads as free or cheap', () => {
  const none = { price: undefined }, a = { price: 900 }, b = { price: 3000 };
  assert.equal(priceText(none), NO_PRICE);
  assert.ok(!priceWithin(none, { max: 1999 }) && !priceWithin(none, { min: 1 }) && priceWithin(none, {}));
  assert.ok(priceWithin(a, { max: 900 }) && !priceWithin(b, { max: 1999 }));
  assert.deepEqual([none, b, a].sort(byPrice('low')), [a, b, none]);
  assert.deepEqual([none, a, b].sort(byPrice('high')), [b, a, none]);
  assert.equal(lowestPrice([none, b]), 3000);
  assert.equal(fromText([none]), '1 style');
});
test('Gen Z hides prices, Classic shows them, and hiding leaves the catalogue numbers alone', () => {
  assert.deepEqual(HIDE_PRICES, { genz: true, classic: false });
  const p = { id: 'x', price: 1299, mrp: 1999, variants: [{ id: 'v', extra: 500 }] } as unknown as Product;
  const shown = withoutPrice(p);
  assert.equal(priceText(shown), NO_PRICE);
  assert.equal(shown.mrp, undefined);
  assert.equal(shown.variants[0].extra, 0);
  assert.equal(p.price, 1299);
  assert.equal(p.variants[0].extra, 500);
});
