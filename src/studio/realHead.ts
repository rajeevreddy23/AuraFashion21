/**
 * Realistic head for the 3D avatar: a real human head and face (anatomy from the MakeHuman base mesh and targets,
 * CC0, built by tools/human/export_head.ts) with painted brows, lash line, lips and blush, and a scalp hair shell.
 * The same face as the 2D studio model. Coordinates are metres relative to the eye midpoint, face toward +z.
 */
import * as THREE from 'three';
import { Buffer } from 'buffer';
import data from './realHead.json';

type Kind = 'female' | 'male';
interface Raw {
  pos: string; tri: string; mask: string;
  hair: { pos: string; tri: string };
  long: { pos: string; tri: string } | null;
  eyes: { c: [number, number, number]; r: number }[];
  neck: [number, number, number]; height: number; iod: number; bun: [number, number, number];
}
const RAW = data as unknown as Record<Kind, Raw>;

const bytes = (b64: string) => { const b = Buffer.from(b64, 'base64'); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); };
const i16 = (b64: string) => { const u = bytes(b64); const c = new Uint8Array(u); return new Int16Array(c.buffer); };
const u16 = (b64: string) => { const u = bytes(b64); const c = new Uint8Array(u); return new Uint16Array(c.buffer); };
const positions = (b64: string) => Float32Array.from(i16(b64), (v) => v / 10000);

const cache = new Map<string, { head: THREE.BufferGeometry; hair: THREE.BufferGeometry; long: THREE.BufferGeometry | null; mask: Uint8Array }>();
const mesh = (m: { pos: string; tri: string }) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions(m.pos), 3));
  g.setIndex(new THREE.BufferAttribute(u16(m.tri), 1));
  g.computeVertexNormals();
  return g;
};
function base(kind: Kind) {
  let c = cache.get(kind);
  if (!c) {
    const r = RAW[kind];
    const head = new THREE.BufferGeometry();
    head.setAttribute('position', new THREE.BufferAttribute(positions(r.pos), 3));
    head.setIndex(new THREE.BufferAttribute(u16(r.tri), 1));
    head.computeVertexNormals();
    c = { head, hair: mesh(r.hair), long: r.long ? mesh(r.long) : null, mask: new Uint8Array(bytes(r.mask)) };
    cache.set(kind, c);
  }
  return c;
}

/** facts about the head: eye centres and radius, skull base, the body height it was modelled for, bun position */
export function realHeadInfo(kind: Kind) {
  const r = RAW[kind];
  return { eyes: r.eyes, neck: r.neck, height: r.height, iod: r.iod, bun: r.bun };
}

/** the head with the face painted for a skin tone and hair colour (vertex colours) */
export function realHeadGeometry(kind: Kind, skin: string, hair: string): THREE.BufferGeometry {
  const b = base(kind);
  const g = b.head.clone();
  const male = kind === 'male';
  const s = new THREE.Color(skin), h = new THREE.Color(hair);
  const lip = s.clone().lerp(new THREE.Color(male ? '#8f5048' : '#9c3a4a'), male ? 0.25 : 0.45);
  const lash = new THREE.Color('#0d0806');
  const blush = s.clone().lerp(new THREE.Color('#c0525a'), 0.35);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [brow, lp, ls, bl] = [b.mask[i * 4] / 255, b.mask[i * 4 + 1] / 255, b.mask[i * 4 + 2] / 255, b.mask[i * 4 + 3] / 255];
    c.copy(s).lerp(blush, bl * 0.5).lerp(lip, lp * (male ? 0.5 : 0.85)).lerp(h, Math.min(0.7, brow * 0.6)).lerp(lash, Math.min(1, ls * (male ? 0.4 : 0.6)));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** scalp hair: a smooth hull over the skull (ends at the jaw, like a bob); `long` adds the fall to the shoulder blades */
export function realHairGeometry(kind: Kind, long = false): THREE.BufferGeometry {
  const b = base(kind);
  return long && b.long ? b.long : b.hair;
}
