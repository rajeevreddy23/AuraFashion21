import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Product } from '../src/data/mock';
import { familyOf } from '../src/smart/colour';
import { near, parseQuery, smartSearch, understood } from '../src/smart/search';
import { deckFor, picksFor, profileOf, weightsOf, whyFor } from '../src/smart/taste';
import { adviseSize } from '../src/smart/size';
import { goesWith, pairingFor } from '../src/smart/pairing';
import { addDays, countdown, daysUntil, EMPTY_PLAN, fromPreset, parseDay, planTotal, PRESETS, suggestFor, toIcs } from '../src/smart/planner';
import { cleanSaved, mergeSaved } from '../src/smart/saved';

const mk = (id: string, category: string, color: string, price: number, tags: string[] = [], fabric = 'Silk'): Product => ({ id, title: `${color} ${category}`, boutique: 'Aura', boutiqueId: 'a', price, category, fabric, color, tags, rating: 4.5, reviews: 10, image: '', sizes: ['S', 'M'], tryOnReady: true, description: '', variants: [], customizable: true } as unknown as Product);
const LIST = [
  mk('s1', 'Sarees', 'Maroon', 4500, ['Zari']), mk('s2', 'Sarees', 'Maroon', 9000, ['Zari']), mk('s3', 'Sarees', 'Navy', 3000, ['Organza']), mk('l1', 'Lehenga', 'Emerald', 7000, ['Bridal', 'Velvet']),
  mk('k1', 'Kurtis', 'Yellow', 1200, ['Daily Wear'], 'Cotton'), mk('g1', 'Grunge Layers', 'Black', 4500, ['Grunge']), mk('b1', 'Bodycon', 'Rose Gold', 3500, ['Sequin', 'Party Wear']),
];

test('colour names land in the right family', () => {
  assert.equal(familyOf('Rose Gold'), 'metallic'); assert.equal(familyOf('Dusty Rose'), 'pink'); assert.equal(familyOf('Teal Blue'), 'blue'); assert.equal(familyOf('Oxblood'), 'red'); assert.equal(familyOf('Tangerine zest'), 'multi');
});
test('a sentence becomes filters', () => {
  const q = parseQuery('Red saree under ₹5,000 for a wedding');
  assert.deepEqual([q.cats, q.families, q.max, q.occasion, q.words], [['Sarees'], ['red'], 5000, 'wedding', []]);
  assert.deepEqual(smartSearch(LIST, 'Red saree under 5000 for a wedding').hits.map((p) => p.id), ['s1']);
  assert.deepEqual(understood(q), ['Sarees', 'Reds & maroons', 'Wedding', 'Under ₹5,000']);
});
test('prices read the way people type them', () => {
  assert.equal(parseQuery('lehenga below 5k').max, 5000);
  assert.deepEqual([parseQuery('2k to 4k').min, parseQuery('2-4k').min, parseQuery('between 2,000 and 4,000').max], [2000, 2000, 4000]);
  assert.equal(parseQuery('rs. 3000 to 5000').max, 5000);
  assert.equal(parseQuery('gown above 8000').min, 8000);
  assert.equal(parseQuery('y2k top').max, undefined);
});
test('spelling slips still match, other words must be there', () => {
  assert.ok(near('organza', 'orgaza') && near('velvet', 'vlevet') && !near('silk', 'milky'));
  assert.deepEqual(smartSearch(LIST, 'orgnza saree').hits.map((p) => p.id), ['s3']);
  assert.equal(smartSearch(LIST, 'spaceship').hits.length, 0);
});
test('nothing found: one part is dropped and named', () => {
  const r = smartSearch(LIST, 'emerald lehenga under 1000');
  assert.equal(r.relaxed, 'the price'); assert.deepEqual(r.hits.map((p) => p.id), ['l1']);
});
test('odd input is safe', () => { for (const s of ['', '   ', '((((', '\\', '₹', 'a'.repeat(5000), '[-]']) assert.ok(Array.isArray(smartSearch(LIST, s).hits)); });

test('taste ranks what is like the liked pieces and explains it', () => {
  const taste = { likes: ['s1'], passes: ['g1'] };
  const picks = picksFor(LIST, taste);
  assert.equal(picks[0].id, 's2'); assert.ok(!picks.some((p) => p.id === 's1' || p.id === 'g1'));
  assert.match(whyFor(LIST[1], weightsOf(LIST, taste))!, /^Because you like/);
  assert.deepEqual(picksFor(LIST, { likes: [], passes: [] }), []);
  assert.equal(profileOf(LIST, taste), null);
  assert.ok(profileOf(LIST, { likes: ['s1', 's2', 'l1'], passes: [] })!.colours.includes('red'));
  assert.ok(!deckFor(LIST, taste).some((p) => p.id === 's1')); assert.equal(deckFor(LIST, { likes: [], passes: [] }).length, LIST.length);
});

test('size finder follows the larger of bust and waist', () => {
  const all = ['S', 'M', 'L', 'XL'];
  assert.equal(adviseSize({ bust: 88, waist: 72 }, all).size, 'M');
  assert.equal(adviseSize({ bust: 84, waist: 80 }, all).size, 'L');
  assert.equal(adviseSize({ bust: 78, waist: 64 }, all).size, 'S');
  assert.equal(adviseSize({ bust: 130, waist: 120 }, [...all, 'Custom']).size, 'Custom');
  assert.equal(adviseSize({ bust: 130, waist: 120 }, all).size, null);
  assert.equal(adviseSize({ bust: 88, waist: 72 }, ['Free', 'Custom']).kind, 'free');
  assert.equal(adviseSize({ bust: 0, waist: NaN }, all).size, null);
});
test('pairing gives advice and leaves out the piece itself', () => {
  assert.ok(pairingFor(LIST[0]).length >= 3); assert.ok(!goesWith(LIST[0], LIST).some((p) => p.id === 's1'));
});

test('plan dates cross months and years, and count whole days', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01'); assert.equal(addDays('2027-03-01', -1), '2027-02-28'); assert.equal(parseDay('2026-02-31'), null);
  assert.equal(daysUntil('2026-12-25', new Date(2026, 11, 23, 23, 59)), 2); assert.equal(countdown('2026-12-23', new Date(2026, 11, 23)), 'Today'); assert.equal(countdown('2026-12-01', new Date(2026, 11, 23)), 'Done');
});
test('plan total, budget and suggestions', () => {
  const events = fromPreset(PRESETS.classic[0].rows, '2027-02-10');
  assert.equal(events[0].date, '2027-02-08');
  const wed = events.find((e) => e.kind === 'wedding')!;
  wed.productId = 'l1';
  const plan = { ...EMPTY_PLAN, budget: 20000, events };
  assert.deepEqual(planTotal(plan, (id) => LIST.find((p) => p.id === id)?.price), { spent: 7000, done: 1, left: 13000 });
  assert.ok(!suggestFor(events.find((e) => e.kind === 'sangeet')!, plan, LIST).some((p) => p.id === 'l1'));
  assert.ok(suggestFor(wed, plan, LIST).some((p) => p.id === 'l1'));
  const ics = toIcs(plan, () => 'Emerald, velvet; set');
  assert.equal(ics.split('BEGIN:VEVENT').length - 1, 5); assert.match(ics, /DTSTART;VALUE=DATE:20270210/); assert.match(ics, /Emerald\\, velvet\\; set/);
});

test('saved data is checked before use', () => {
  for (const bad of [null, '', '{', '[]', '"x"', 'null', '{"cart":{},"plan":[],"taste":4}']) assert.deepEqual(cleanSaved(bad).cart, []);
  const s = cleanSaved(JSON.stringify({ cart: [{ productId: 'a', variantId: 'v', size: 'M', qty: 2 }, { productId: 'a', variantId: 'v', size: 'M', qty: -4 }, { productId: 'a', variantId: 'v', size: 'M', qty: 1e9 }], wishlist: ['a', 'a', 5, null], plan: { budget: -5, events: [{ id: 'e', name: 'X', kind: 'haldi', date: '2026-02-31' }, { id: 'e', name: 'X', kind: 'haldi', date: '2026-02-20' }] } }));
  assert.deepEqual([s.cart.length, s.wishlist, s.plan.budget, s.plan.events.length], [1, ['a'], 0, 1]);
  const m = mergeSaved(s, { ...cleanSaved(null), wishlist: ['b'], cart: s.cart });
  assert.deepEqual([m.wishlist, m.cart.length, m.plan.events.length], [['b', 'a'], 1, 1]);
});
