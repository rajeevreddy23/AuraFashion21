/**
 * Accessories and jewellery. Chains, necklaces and tassels are simulated ropes (same XPBD engine as the cloth):
 * they hang with gravity, swing when the body moves and rest on the body or the garment. Buttons are fixed.
 */
import { Cloth, FabricPhysics, gridEdges } from './physics/cloth';

export type AccessoryKind = 'necklace' | 'waist-chain' | 'latkan' | 'back-dori' | 'buttons';
export type Metal = 'gold' | 'antique' | 'silver' | 'rose' | 'pearl';

export interface Accessory {
  uid: string;
  kind: AccessoryKind;
  metal: Metal;
  /** length in cm (chains / tassel strings), or count for buttons */
  size: number;
  /** bead size in mm */
  bead: number;
}

export const ACCESSORY_KINDS: { kind: AccessoryKind; name: string; icon: string; sub: string; size: [number, number, number]; unit: string }[] = [
  { kind: 'necklace', name: 'Necklace (haar)', icon: 'diamond', sub: 'Hangs from the neck and rests on the chest', size: [36, 70, 48], unit: 'cm' },
  { kind: 'waist-chain', name: 'Waist chain (kamarbandh)', icon: 'link', sub: 'Drapes across the front of the waist', size: [20, 45, 30], unit: 'cm swag' },
  { kind: 'latkan', name: 'Latkans (tassels)', icon: 'water_drop', sub: 'Hang from the dupatta corners and swing', size: [6, 25, 12], unit: 'cm' },
  { kind: 'back-dori', name: 'Blouse back dori', icon: 'gesture', sub: 'Tie strings with tassels at the back', size: [15, 40, 26], unit: 'cm' },
  { kind: 'buttons', name: 'Buttons (back opening)', icon: 'radio_button_checked', sub: 'A row down the blouse back', size: [3, 10, 6], unit: 'buttons' },
];

export const METALS: { metal: Metal; name: string; color: string; metalness: number; roughness: number }[] = [
  { metal: 'gold', name: 'Gold', color: '#D4AF37', metalness: 1, roughness: 0.25 },
  { metal: 'antique', name: 'Antique gold', color: '#A8843A', metalness: 0.9, roughness: 0.45 },
  { metal: 'silver', name: 'Silver', color: '#C8CCD2', metalness: 1, roughness: 0.22 },
  { metal: 'rose', name: 'Rose gold', color: '#D79C82', metalness: 1, roughness: 0.3 },
  { metal: 'pearl', name: 'Pearl', color: '#F3EEE4', metalness: 0.05, roughness: 0.18 },
];

/** a metal chain: heavy for its size, almost no stretch, bends freely, little air drag */
export function chainPhysics(beadMm: number): FabricPhysics {
  return {
    density: 2 + beadMm * 0.4, // kg per m² of the notional strip, giving ~2–6 g per link
    stretchCompliance: 1e-7,
    shearCompliance: 1e-6,
    bendCompliance: 8,
    damping: 0.25,
    drag: 0.01,
    friction: 0.5,
    thickness: Math.max(0.003, beadMm / 2000),
  };
}

/** a rope through the given points; `pinned` lists particle indices that follow targets */
export function buildRope(points: [number, number, number][], pinned: number[], phys: FabricPhysics, linkLen: number) {
  const n = points.length;
  const p = new Float32Array(n * 3);
  points.forEach((q, i) => p.set(q, i * 3));
  const edges = gridEdges(n, 1, false).filter((e) => e.kind !== 1);
  const rope = new Cloth(p, edges, pinned, phys, linkLen * 0.004);
  rope.selfCollision = false;
  return rope;
}

/** sample a smooth path through control points into n evenly spaced points */
export function samplePath(ctrl: [number, number, number][], n: number): [number, number, number][] {
  const seg: number[] = [0];
  for (let i = 1; i < ctrl.length; i++) seg.push(seg[i - 1] + Math.hypot(ctrl[i][0] - ctrl[i - 1][0], ctrl[i][1] - ctrl[i - 1][1], ctrl[i][2] - ctrl[i - 1][2]));
  const total = seg[seg.length - 1] || 1;
  const out: [number, number, number][] = [];
  for (let k = 0; k < n; k++) {
    const t = (k / (n - 1)) * total;
    let i = 1;
    while (i < seg.length - 1 && seg[i] < t) i++;
    const f = (t - seg[i - 1]) / (seg[i] - seg[i - 1] || 1);
    out.push([0, 1, 2].map((a) => ctrl[i - 1][a] + (ctrl[i][a] - ctrl[i - 1][a]) * f) as [number, number, number]);
  }
  return out;
}
