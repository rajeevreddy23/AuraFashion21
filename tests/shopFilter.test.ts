import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Product } from '../src/data/mock';
const mk = (id: string, fabric: string, color: string, rating: number, price: number, mrp?: number, tryOnReady = true): Product => ({ id, title: id, boutique: 'B' + (id.length % 2), boutiqueId: 'b', price, mrp, category: 'Sarees', fabric, color, tags: [], rating, reviews: 10, image: '', sizes: [], tryOnReady, description: '', variants: [], customizable: false } as unknown as Product);
const PRODUCTS = [mk('a', 'Silk', 'Peach', 4.8, 3000, 5000), mk('bb', 'Silk', 'Red', 3.5, 2000, 2100), mk('c', 'Cotton', 'Peach', 4.2, 900), mk('dd', 'Silk', 'Blue', 4.6, 4000, 4400, false)];
import { activeChips, applyFilter, deliveryBy, facets, filterCount, NO_FILTER } from '../src/data/shopFilter';

test('no filter keeps everything', () => {
  assert.equal(applyFilter(PRODUCTS, NO_FILTER).length, PRODUCTS.length);
});
test('fabric, rating and discount narrow the list', () => {
  const fab = facets(PRODUCTS).fabrics[0].value;
  const f = { ...NO_FILTER, fabrics: [fab], rating: 4 as const, discount: 20 as const };
  const out = applyFilter(PRODUCTS, f);
  assert.ok(out.every((p) => p.fabric === fab && p.rating >= 4 && p.mrp! > p.price!));
  assert.equal(filterCount(f), 3);
});
test('each active chip removes its own filter', () => {
  const f = { ...NO_FILTER, colors: ['Peach'], tryOn: true };
  const chips = activeChips(f);
  assert.equal(chips.length, 2);
  assert.equal(filterCount(chips[0].clear(f)), 1);
});
test('delivery date never lands on a Sunday', () => {
  for (let i = 0; i < 7; i++) assert.ok(!deliveryBy(new Date(2026, 11, 14 + i)).startsWith('Sun'));
});
