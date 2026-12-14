/**
 * Export the realistic head (face with painted brows, lashes and lips, ears, scalp hair) for the live 3D avatar.
 * Same anatomy as the 2D studio model (tools/human/render.ts). Writes src/studio/realHead.json:
 * positions in metres relative to the eye midpoint, triangle indices, per-vertex face paint masks (0..255) and the hair shell.
 *
 *   npx tsx tools/human/export_head.ts
 */
import { writeFileSync } from 'fs';
import { join } from 'path';
import { bodyGeo, frame, hairShell, hairVolume, load, NA, paintFace, type Geo, type Look } from './render';

type V3 = [number, number, number];
const out: Record<string, unknown> = {};
for (const kind of ['female', 'male'] as const) {
  const male = kind === 'male';
  const m = load(kind);
  const body = bodyGeo(m, false);
  const fine = bodyGeo(m);
  const F = frame(m, fine.P, male);
  const n = body.P.length / 3;
  // head triangles: every corner mostly driven by the head bones (cuts across the upper neck, under the jaw)
  const keepTri = (T: Uint32Array, ok: (i: number) => boolean) => {
    const t: number[] = [];
    for (let j = 0; j < T.length; j += 3) if (ok(T[j]) && ok(T[j + 1]) && ok(T[j + 2])) t.push(T[j], T[j + 1], T[j + 2]);
    return t;
  };
  const isHead = (i: number) => body.attr[i * NA + 1] > 0.3 && body.P[i * 3 + 1] > F.eo[1] - 2.6 * F.iod;
  const tri = keepTri(body.T, isHead);
  const used = [...new Set(tri)].sort((a, b) => a - b);
  const remap = new Map(used.map((v, i) => [v, i]));
  // paint masks from the same face paint as the 2D render: probe each channel with pure colours
  const probe = (u: number, v: number, w: number) => {
    const look = (skin: V3): Look => ({ skin, mannequin: false, male, hair: [1, 0, 0], iris: [0, 0, 0], lip: [0, 1, 0], under: [0, 0, 0] });
    const r = paintFace(u, v, w, look([0, 0, 0]), F, [0, 0, 0]);
    return { brow: r.col[0] * r.a, lip: r.col[1] * r.a, dark: 0 };
  };
  const pos: number[] = [], mask: number[] = [];
  for (const i of used) {
    const x = body.P[i * 3] - F.eo[0], y = body.P[i * 3 + 1] - F.eo[1], z = body.P[i * 3 + 2] - F.eo[2];
    pos.push(+x.toFixed(4), +y.toFixed(4), +z.toFixed(4));
    const u = x / F.iod, v = y / F.iod, w = z / F.iod;
    const p = probe(u, v, w);
    // lash line and lid crease (dark), blush
    const e = Math.abs(u) - 0.5, er = Math.hypot(e / 0.3, v / 0.15);
    const lash = Math.exp(-(((er - 1) / 0.18) ** 2)) * (v > -0.02 ? 1 : 0.35) * Math.exp(-((e / 0.36) ** 2)) * (w > -0.9 ? 1 : 0);
    const blush = male ? 0 : 0.6 * Math.exp(-(((v + 0.55) / 0.32) ** 2)) * Math.exp(-(((Math.abs(u) - 0.78) / 0.3) ** 2)) * (w > -0.6 ? 1 : 0);
    mask.push(Math.round(255 * Math.min(1, p.brow * 1.1)), Math.round(255 * Math.min(1, p.lip)), Math.round(255 * Math.min(1, lash)), Math.round(255 * blush));
  }
  const pack = (hair: Geo) => {
    const htri = keepTri(hair.T, (i) => hair.attr[i * NA + 1] > 0.35);
    const hused = [...new Set(htri)].sort((x, y) => x - y);
    const hmap = new Map(hused.map((v, i) => [v, i]));
    const hpos: number[] = [];
    for (const i of hused) hpos.push(+(hair.P[i * 3] - F.eo[0]).toFixed(4), +(hair.P[i * 3 + 1] - F.eo[1]).toFixed(4), +(hair.P[i * 3 + 2] - F.eo[2]).toFixed(4));
    return { pos: hpos, tri: htri.map((v) => hmap.get(v)!) };
  };
  const hair = pack(male ? hairShell(fine, F, true, false) : hairVolume(fine, F, false, 0.5));
  const long = male ? null : pack(hairVolume(fine, F, true, 0.5));
  const rel = (p: V3): number[] => [p[0] - F.eo[0], p[1] - F.eo[1], p[2] - F.eo[2]].map((v) => +v.toFixed(4));
  const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  const q = (a: number[]) => b64(new Int16Array(a.map((v) => Math.round(v * 10000)))); // 0.1 mm steps
  out[kind] = {
    pos: q(pos), tri: b64(new Uint16Array(tri.map((v) => remap.get(v)!))), mask: b64(new Uint8Array(mask)),
    hair: { pos: q(hair.pos), tri: b64(new Uint16Array(hair.tri)) },
    long: long ? { pos: q(long.pos), tri: b64(new Uint16Array(long.tri)) } : null,
    eyes: m.eyes.map((e) => ({ c: rel(e.c), r: +e.r.toFixed(4) })),
    /** the skull base (top of the neck) and the body height the head was built for */
    neck: rel(m.joints.head), height: +F.headTop.toFixed(3), iod: +F.iod.toFixed(4),
    bun: rel(F.bun),
  };
  console.log(kind, used.length, 'verts', tri.length / 3, 'tris; hair', hair.pos.length / 3);
}
out.source = 'MakeHuman base mesh and targets (CC0 1.0), see tools/human';
writeFileSync(join(__dirname, '../../src/studio/realHead.json'), JSON.stringify(out));
