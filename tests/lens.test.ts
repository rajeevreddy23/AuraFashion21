import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSimilarUrl, publicPhoto } from '../src/smart/lens';

const SITE = 'https://shop.example';
test('a bundled photo is looked up on the live site', () => {
  assert.equal(findSimilarUrl('/assets/a b.webp', 'Red dress', SITE), 'https://lens.google.com/uploadbyurl?url=https%3A%2F%2Fshop.example%2Fassets%2Fa%2520b.webp');
});
test('a web photo keeps its own address', () => {
  assert.equal(publicPhoto('https://cdn.example/a.jpg?w=1&h=2', SITE), 'https://cdn.example/a.jpg?w=1&h=2');
});
test('a photo Google cannot open falls back to a word search', () => {
  for (const u of [undefined, 'data:image/png;base64,AA', 'blob:x', 'file:///a.png', '//evil.example/a.png'])
    assert.equal(findSimilarUrl(u, 'Red mini & boots', SITE), 'https://www.google.com/search?tbm=shop&q=Red%20mini%20%26%20boots');
});
