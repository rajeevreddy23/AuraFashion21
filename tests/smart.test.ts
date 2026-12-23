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
import { boutiqueNotices, changed, CustomOrder, earnings, milestones, noticesFor } from '../src/smart/orders';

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

/* ---- orders ---- */
const order = (p: Partial<CustomOrder> = {}): CustomOrder => ({ id: 'REQ-1', source: 'bid', title: 'Silk lehenga', boutiqueId: '', boutiqueName: 'Naina Luxe', customer: 'A', status: 'requested', material: { status: 'not_set', note: '' }, createdAt: 1000, log: [{ at: 1000, kind: 'requested' }], ...p });
const STAGES = [{ key: 'cut', label: 'Cut', pct: 20 }, { key: 'trial', label: 'Trial', pct: 40 }, { key: 'delivery', label: 'Delivery', pct: 40 }] as const;
const states = (o: CustomOrder) => milestones(o, STAGES).map((m) => m.state).join(' ');

test('a payment can only be approved once the boutique has reached that stage, in order', () => {
  const paid = order({ status: 'paid', quote: 10000 });
  assert.equal(states(paid), 'waiting waiting waiting');
  assert.equal(states({ ...paid, status: 'in_production' }), 'ready waiting waiting');
  assert.equal(states({ ...paid, status: 'delivered' }), 'ready waiting waiting');
  assert.equal(states({ ...paid, status: 'delivered', released: ['cut', 'trial'] }), 'approved approved ready');
  assert.equal(states({ ...paid, status: 'trial', released: ['cut'], issue: { at: 1, category: 'Fit', details: 'x', open: true } }), 'approved waiting waiting');
  assert.deepEqual(earnings([{ ...paid, status: 'trial', released: ['cut'] }, order()], STAGES, 10), { released: 1800, held: 7200 });
});
test('changes to an order are written down once and become notifications', () => {
  let o = changed(order(), { status: 'quoted', quote: 8000 }, 2000);
  o = changed(o, { status: 'quoted' }, 3000);
  o = changed(o, { status: 'paid' }, 4000);
  o = changed(o, { material: { status: 'needed', note: '3 m silk' } }, 5000);
  assert.deepEqual(o.log!.map((e) => e.kind), ['requested', 'quoted', 'paid', 'material_needed']);
  const n = noticesFor({ custom: [o], bought: [], txns: [{ id: 't', at: 4500, amount: -9, label: 'Try-on', status: 'refunded' }, { id: 'u', at: 4600, amount: -9, label: 'Try-on', status: 'charged' }] }, 6000);
  assert.deepEqual(n.map((x) => x.title), ['The boutique needs your fabric', 'Money back in your wallet', 'Payment held in escrow', 'You have a quote']);
  assert.equal(n[0].body, '3 m silk');
  assert.deepEqual(noticesFor({ custom: [], bought: [], txns: [] }), []);
  assert.deepEqual(boutiqueNotices([o]).map((x) => x.id), ['REQ-1-paid']);
});
test('an occasion shows up a week before and leaves after the day', () => {
  const plan = { title: '', budget: 0, events: [{ id: 'e', name: 'Sangeet', kind: 'sangeet' as const, date: '2027-02-10' }] };
  const on = (d: string) => noticesFor({ custom: [], bought: [], txns: [], plan }, parseDay(d)!.getTime() + 36e5).length;
  assert.deepEqual([on('2027-02-01'), on('2027-02-03'), on('2027-02-10'), on('2027-02-12')], [0, 1, 1, 0]);
});
test('saved orders are checked, and join the account on sign-in', () => {
  const bought = { id: 'DM-1', at: 5, items: [{ productId: 'p1', variantId: 'v', title: 'Saree', image: 'x', size: 'M', qty: 1, price: 900 }], shipping: 0, total: 900, test: true, to: { name: 'A', line: 'Street 1', pin: '500001' } };
  const good = cleanSaved(JSON.stringify({ custom: [order({ quote: 9000, status: 'paid', released: ['cut'] }), { ...order(), id: 'bad', status: 'free' }, { ...order(), id: 'n', quote: -5 }], bought: [bought, { ...bought, id: 'x', total: 'free' }], body: { bust: 92, evil: 1, waist: 'a' }, readAt: 7 }));
  assert.deepEqual(good.custom.map((o) => [o.id, o.quote]), [['REQ-1', 9000], ['n', undefined]]);
  assert.deepEqual(good.bought, [bought]);
  assert.deepEqual([good.body, good.readAt], [{ bust: 92 }, 7]);
  const old = cleanSaved('{"cart":[]}'); // saved by the version before orders were kept
  assert.deepEqual([old.custom, old.bought, old.body, old.readAt], [[], [], null, 0]);
  assert.equal(mergeSaved(good, cleanSaved(JSON.stringify({ custom: [order({ id: 'REQ-2' }), order()] }))).custom.length, 3);
});
