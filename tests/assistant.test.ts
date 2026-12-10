/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySpec, parseDescription } from '../src/studio/designAssistant';
import { newDesign } from '../src/studio/model';

test('the assistant reads a description into a spec and says where each value came from', () => {
  const s = parseDescription('Emerald sangeet lehenga in georgette with mirror work, flared, full sleeves, deep neck, latkans and a necklace');
  assert.equal(s.type.value, 'lehenga');
  assert.equal(s.occasion.value, 'Sangeet');
  assert.equal(s.colour.value.name, 'Emerald');
  assert.equal(s.fabric.value, 'Georgette');
  assert.equal(s.work.value, 'mirror');
  assert.equal(s.silhouette.value, 'flared');
  assert.equal(s.sleeve.value, 'full');
  assert.equal(s.neckline.value, 'deep');
  assert.deepEqual([...s.accessories.value].sort(), ['latkan', 'necklace']);
  assert.equal(s.fabric.from, 'georgette');
  const blank = parseDescription('something nice');
  assert.equal(blank.colour.from, null, 'defaults are marked as defaults');
  const d = newDesign('lehenga');
  applySpec(d, s, () => Math.random().toString(36));
  assert.equal(d.fabrics.skirt.name, 'Georgette');
  assert.equal(d.pattern.sleeveLength, 52);
  assert.equal(d.accessories!.length, 2);
});
