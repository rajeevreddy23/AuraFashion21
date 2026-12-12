/**
 * 3D exports of the simulated garment, written by hand so they work the same on web, Android and iOS
 * (no Blob/FileReader dependencies):
 *  - OBJ (+ MTL text) — universal mesh interchange
 *  - GLB (glTF 2.0 binary) — positions, normals, UVs, indices, PBR material colour/roughness/metalness
 * Units are metres, y up, the figure faces +z. Pure functions, unit-tested in tests/export.test.ts.
 */
export interface MeshData {
  name: string;
  positions: Float32Array; // xyz
  normals: Float32Array; // xyz, same length
  uvs?: Float32Array; // uv
  indices: Uint32Array;
  color: [number, number, number, number]; // linear-ish RGBA 0..1
  roughness: number;
  metallic: number;
  doubleSided: boolean;
  /** the fabric texture (motifs, zari, print) as PNG, when the mesh has one */
  texture?: { png: Uint8Array; name: string };
  /** which part of the stage it came from (live meshes only) */
  part?: 'avatar' | 'garment';
}

const clean = (s: string) => s.replace(/[^A-Za-z0-9_-]+/g, '_');

export function toOBJ(meshes: MeshData[], mtlName = 'garment.mtl'): { obj: string; mtl: string; textures: { name: string; png: Uint8Array }[] } {
  const textures: { name: string; png: Uint8Array }[] = [];
  const o: string[] = ['# Dressmate Studio garment export (metres, y up)', `mtllib ${mtlName}`];
  const m: string[] = ['# Dressmate Studio materials'];
  let base = 1;
  for (const mesh of meshes) {
    const name = clean(mesh.name);
    o.push(`o ${name}`, `usemtl ${name}_mat`);
    const n = mesh.positions.length / 3;
    for (let i = 0; i < n; i++) o.push(`v ${mesh.positions[i * 3].toFixed(5)} ${mesh.positions[i * 3 + 1].toFixed(5)} ${mesh.positions[i * 3 + 2].toFixed(5)}`);
    for (let i = 0; i < n; i++) o.push(`vn ${mesh.normals[i * 3].toFixed(4)} ${mesh.normals[i * 3 + 1].toFixed(4)} ${mesh.normals[i * 3 + 2].toFixed(4)}`);
    const uv = mesh.uvs;
    if (uv) for (let i = 0; i < n; i++) o.push(`vt ${uv[i * 2].toFixed(5)} ${(1 - uv[i * 2 + 1]).toFixed(5)}`);
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const a = mesh.indices[t] + base, b = mesh.indices[t + 1] + base, c = mesh.indices[t + 2] + base;
      o.push(uv ? `f ${a}/${a}/${a} ${b}/${b}/${b} ${c}/${c}/${c}` : `f ${a}//${a} ${b}//${b} ${c}//${c}`);
    }
    base += n;
    const [r, g, bl, al] = mesh.color;
    if (mesh.texture) textures.push({ name: mesh.texture.name, png: mesh.texture.png });
    m.push(`newmtl ${name}_mat`, ...(mesh.texture ? [`map_Kd ${mesh.texture.name}`] : []), `Kd ${mesh.texture ? '1.0000 1.0000 1.0000' : `${r.toFixed(4)} ${g.toFixed(4)} ${bl.toFixed(4)}`}`, `Ks ${(0.04 + mesh.metallic * 0.5).toFixed(3)} ${(0.04 + mesh.metallic * 0.5).toFixed(3)} ${(0.04 + mesh.metallic * 0.5).toFixed(3)}`, `Ns ${Math.round((1 - mesh.roughness) * 200 + 4)}`, `d ${al.toFixed(3)}`, 'illum 2', '');
  }
  return { obj: o.join('\n') + '\n', mtl: m.join('\n'), textures };
}

export function toGLB(meshes: MeshData[], sceneName = 'Dressmate garment'): Uint8Array {
  const views: { buffer: number; byteOffset: number; byteLength: number; target?: number }[] = [];
  const accessors: Record<string, unknown>[] = [];
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const images: Record<string, unknown>[] = [];
  const textures: Record<string, unknown>[] = [];
  const addView = (arr: Float32Array | Uint32Array | Uint8Array, target?: number) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? { target } : {}) });
    chunks.push(bytes);
    if (pad) chunks.push(new Uint8Array(pad));
    offset += bytes.length + pad;
    return views.length - 1;
  };
  const gMeshes: Record<string, unknown>[] = [];
  const materials: Record<string, unknown>[] = [];
  const nodes: Record<string, unknown>[] = [];
  meshes.forEach((mesh, mi) => {
    const n = mesh.positions.length / 3;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) { const v = mesh.positions[i * 3 + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    const pos = accessors.push({ bufferView: addView(mesh.positions, 34962), componentType: 5126, count: n, type: 'VEC3', min, max }) - 1;
    const nor = accessors.push({ bufferView: addView(mesh.normals, 34962), componentType: 5126, count: n, type: 'VEC3' }) - 1;
    const attributes: Record<string, number> = { POSITION: pos, NORMAL: nor };
    if (mesh.uvs) attributes.TEXCOORD_0 = accessors.push({ bufferView: addView(mesh.uvs, 34962), componentType: 5126, count: n, type: 'VEC2' }) - 1;
    const idx = accessors.push({ bufferView: addView(mesh.indices, 34963), componentType: 5125, count: mesh.indices.length, type: 'SCALAR' }) - 1;
    let tex: number | undefined;
    if (mesh.texture && mesh.uvs) {
      images.push({ name: mesh.texture.name, mimeType: 'image/png', bufferView: addView(mesh.texture.png) });
      tex = textures.push({ source: images.length - 1, sampler: 0 }) - 1;
    }
    materials.push({
      name: `${mesh.name} fabric`,
      pbrMetallicRoughness: {
        baseColorFactor: tex !== undefined ? [1, 1, 1, mesh.color[3]] : mesh.color, metallicFactor: mesh.metallic, roughnessFactor: mesh.roughness,
        ...(tex !== undefined ? { baseColorTexture: { index: tex } } : {}),
      },
      doubleSided: mesh.doubleSided,
      ...(mesh.color[3] < 0.999 ? { alphaMode: 'BLEND' } : {}),
    });
    gMeshes.push({ name: mesh.name, primitives: [{ attributes, indices: idx, material: mi, mode: 4 }] });
    nodes.push({ name: mesh.name, mesh: mi });
  });
  const json = {
    asset: { version: '2.0', generator: 'Dressmate Studio' },
    scene: 0,
    scenes: [{ name: sceneName, nodes: nodes.map((_, i) => i) }],
    nodes, meshes: gMeshes, materials, accessors,
    ...(images.length ? { images, textures, samplers: [{ magFilter: 9729, minFilter: 9729, wrapS: 10497, wrapT: 33071 }] } : {}),
    bufferViews: views,
    buffers: [{ byteLength: offset }],
  };
  let js = JSON.stringify(json);
  while (js.length % 4) js += ' ';
  const jsonBytes = new TextEncoder().encode(js);
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const jsonLen = jsonBytes.length + jsonPad;
  const total = 12 + 8 + jsonLen + 8 + offset;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); // 'glTF'
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true);
  dv.setUint32(16, 0x4e4f534a, true); // 'JSON'
  out.set(jsonBytes, 20);
  for (let i = 0; i < jsonPad; i++) out[20 + jsonBytes.length + i] = 0x20;
  let p = 20 + jsonLen;
  dv.setUint32(p, offset, true);
  dv.setUint32(p + 4, 0x004e4942, true); // 'BIN\0'
  p += 8;
  for (const c of chunks) { out.set(c, p); p += c.length; }
  return out;
}
