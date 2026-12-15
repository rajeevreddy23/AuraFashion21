/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDesign } from '../src/studio/model';
import { motifCount } from '../src/studio/motifs';
import { partTexture } from '../src/studio/motifTexture';

test('a hand-placed motif is painted exactly where it was dropped', () => {
  const d = newDesign('lehenga');
  d.motifs = [];
  d.fabrics.skirt.embellishDensity = 0;
  const plain = partTexture(d, 'skirt');
  const m = { uid: 'm1', shape: 'butti' as const, zone: 'skirt-allover' as const, technique: 'print' as const, sizeCm: 10, spacingCm: 12, color: '#00FF00', at: { u: 0.25, v: 0.4 } };
  d.motifs = [m];
  assert.equal(motifCount(d, m), 1);
  const tex = partTexture(d, 'skirt');
  const W = tex.image.width, H = tex.image.height;
  const px = (u: number, v: number, t = tex) => { const i = (Math.round(v * (H - 1)) * W + Math.round(u * (W - 1))) * 4; return Array.from((t.image.data as Uint8Array).slice(i, i + 3)); };
  assert.deepEqual(px(0.25, 0.4), [0, 255, 0], 'motif colour at the drop point');
  assert.deepEqual(px(0.6, 0.4), px(0.6, 0.4, plain), 'fabric elsewhere is untouched');
});
