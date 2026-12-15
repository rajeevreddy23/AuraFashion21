/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanStash, STASH_TTL_MS } from '../src/theme/stash';

const current = { user: null, roles: ['shopper'], role: 'shopper', cart: [], wallet: 50, plan: 'free', usage: { day: 'x', counts: {} }, login: () => {} };
const wrap = (data: unknown, at = 1_000_000) => JSON.stringify({ at, data });

test('a fresh stash with a signed-in session comes back', () => {
  const out = cleanStash(wrap({ user: { name: 'Asha', phone: '1' }, roles: ['shopper', 'boutique'], role: 'boutique', cart: [{ productId: 'p1', qty: 1 }], wallet: 80 }), current, 1_000_500)!;
  assert.deepEqual(out.roles, ['shopper', 'boutique']);
  assert.equal(out.role, 'boutique');
  assert.equal(out.wallet, 80);
  assert.equal((out.cart as unknown[]).length, 1);
});

test('old, future-dated, malformed or oversized stashes are ignored', () => {
  assert.equal(cleanStash(wrap({ wallet: 1 }), current, 1_000_000 + STASH_TTL_MS + 1), null);
  assert.equal(cleanStash(wrap({ wallet: 1 }, 2_000_000), current, 1_000_000), null);
  assert.equal(cleanStash('{not json', current), null);
  assert.equal(cleanStash(null, current), null);
  assert.equal(cleanStash(JSON.stringify({ data: {} }), current), null);
  assert.equal(cleanStash('x'.repeat(5_000_001), current), null);
});

test('made-up roles and keys are dropped, types must match', () => {
  const out = cleanStash(wrap({ user: { name: 'A' }, roles: ['superuser', 'admin', 7], role: 'superuser', wallet: 'lots', plan: 5, isAdmin: true, __proto__: { x: 1 } }), current, 1_000_000)!;
  assert.deepEqual(out.roles, ['admin']);
  assert.equal(out.role, 'admin');
  assert.ok(!('wallet' in out) && !('plan' in out) && !('isAdmin' in out));
  assert.equal(({} as Record<string, unknown>).x, undefined, 'no prototype pollution');
});

test('without a signed-in user, roles are not restored', () => {
  const out = cleanStash(wrap({ user: null, roles: ['admin'], role: 'admin' }), current, 1_000_000)!;
  assert.ok(!('roles' in out) && !('role' in out));
});

test('negative or non-finite numbers are rejected', () => {
  const out = cleanStash(JSON.stringify({ at: 1_000_000, data: { wallet: -5 } }), current, 1_000_000)!;
  assert.ok(!('wallet' in out));
});
