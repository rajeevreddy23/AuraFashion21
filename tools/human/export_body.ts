/**
 * Export the realistic body (everything below the head of tools/human/export_head.ts) for the live 3D avatar.
 * Writes src/studio/realBody.json: positions in metres relative to the eye midpoint (the same frame as realHead.json,
 * so the neck meets the head exactly), triangle indices, two skinning bones per vertex and the joint landmarks that
 * src/studio/realBody.ts uses to fit the body onto the avatar rig and the garment measurements.
 *
 *   python3 tools/human/build_body.py && npx tsx tools/human/export_body.ts
 */
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { bodyGeo, frame, load, NA } from './render';

type V3 = [number, number, number];
const out: Record<string, unknown> = {};
for (const kind of ['female'] as const) {
  const m = load(kind);
  const raw = JSON.parse(readFileSync(join(__dirname, `${kind}.json`), 'utf8')) as { skin: Record<string, number[]> };
  const body = bodyGeo(m, false);
  const fine = bodyGeo(m);
  const F = frame(m, fine.P, false);
  // the head's triangles go to realHead.json; keep every other one
  const isHead = (i: number) => body.attr[i * NA + 1] > 0.3 && body.P[i * 3 + 1] > F.eo[1] - 2.6 * F.iod;
  const tri: number[] = [];
  for (let j = 0; j < body.T.length; j += 3) {
    const [a, b, c] = [body.T[j], body.T[j + 1], body.T[j + 2]];
    if (!(isHead(a) && isHead(b) && isHead(c))) tri.push(a, b, c);
  }
  const used = [...new Set(tri)].sort((a, b) => a - b);
  const remap = new Map(used.map((v, i) => [v, i]));
  // bones: 0 torso, 1 upper arm L(+x), 2 forearm L, 3 upper arm R(-x), 4 forearm R, 5 thigh L, 6 shin L, 7 thigh R, 8 shin R
  const groups = ['uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR'].map((k) => raw.skin[k]);
  const pos: number[] = [], bones: number[] = [];
  for (const i of used) {
    pos.push(body.P[i * 3] - F.eo[0], body.P[i * 3 + 1] - F.eo[1], body.P[i * 3 + 2] - F.eo[2]);
    const w = groups.map((g) => g[i]);
    const limbs = w.reduce((s, v) => s + v, 0);
    const all = [Math.max(0, 1 - limbs), ...w].map((v, b) => [b, v] as [number, number]).sort((x, y) => y[1] - x[1]);
    const [a, b] = all;
    const sum = a[1] + b[1] || 1;
    bones.push(a[0], b[0], Math.round((255 * a[1]) / sum));
  }
  const rel = (p: number[]): number[] => [p[0] - F.eo[0], p[1] - F.eo[1], p[2] - F.eo[2]].map((v) => +v.toFixed(4));
  const J = m.joints as Record<string, V3>;
  const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  out[kind] = {
    pos: b64(new Int16Array(pos.map((v) => Math.round(v * 10000)))),
    tri: b64(new Uint16Array(tri.map((v) => remap.get(v)!))),
    bones: b64(new Uint8Array(bones)),
    joints: {
      shoulder: rel(J['upperarm01.L']), elbow: rel(J['lowerarm01.L']), wrist: rel(J['wrist.L']),
      shoulderR: rel(J['upperarm01.R']), elbowR: rel(J['lowerarm01.R']), wristR: rel(J['wrist.R']),
      hip: rel(J['upperleg01.L']), knee: rel(J['lowerleg01.L']), ankle: rel(J['foot.L']),
      hipR: rel(J['upperleg01.R']), kneeR: rel(J['lowerleg01.R']), ankleR: rel(J['foot.R']),
      neck: rel(J['neck01']),
    },
    /** heights relative to the eyes */
    y: {
      floor: +(-F.eo[1]).toFixed(4), crotch: +(F.crotchY - F.eo[1]).toFixed(4), waist: +(F.waistY - F.eo[1]).toFixed(4),
      bust: +(F.bustY - F.eo[1]).toFixed(4), shoulder: +(F.shoulderY - F.eo[1]).toFixed(4), neck: +(F.neckY - F.eo[1]).toFixed(4),
    },
  };
  console.log(kind, used.length, 'verts', tri.length / 3, 'tris');
}
out.source = 'MakeHuman base mesh, targets and default rig weights (CC0 1.0), see tools/human';
writeFileSync(join(__dirname, '../../src/studio/realBody.json'), JSON.stringify(out));
