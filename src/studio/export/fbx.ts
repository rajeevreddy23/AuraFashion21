/**
 * Binary FBX 7.4 writer for the simulated garment (meshes with normals, UVs and a Phong material each).
 * Units are metres (UnitScaleFactor 100), y up — opens in Blender, Maya, 3ds Max, Unity and Unreal.
 * Written from the published binary layout (node records, typed properties, arrays, footer).
 */
import type { MeshData } from './mesh';

type Prop =
  | { t: 'S'; v: string } | { t: 'L'; v: bigint } | { t: 'I'; v: number } | { t: 'D'; v: number } | { t: 'C'; v: boolean } | { t: 'Y'; v: number }
  | { t: 'd'; v: ArrayLike<number> } | { t: 'i'; v: ArrayLike<number> };
interface FNode { name: string; props: Prop[]; children: FNode[] }

const S = (v: string): Prop => ({ t: 'S', v });
const L = (v: number | bigint): Prop => ({ t: 'L', v: BigInt(v) });
const I = (v: number): Prop => ({ t: 'I', v });
const D = (v: number): Prop => ({ t: 'D', v });
const node = (name: string, props: Prop[] = [], children: FNode[] = []): FNode => ({ name, props, children });
/** a Properties70 "P" entry */
const P = (name: string, type: string, label: string, flags: string, ...vals: Prop[]) => node('P', [S(name), S(type), S(label), S(flags), ...vals]);

class Writer {
  buf = new Uint8Array(1 << 16);
  len = 0;
  private dv = new DataView(this.buf.buffer);
  private grow(n: number) {
    if (this.len + n <= this.buf.length) return;
    let cap = this.buf.length;
    while (cap < this.len + n) cap *= 2;
    const nb = new Uint8Array(cap);
    nb.set(this.buf.subarray(0, this.len));
    this.buf = nb;
    this.dv = new DataView(nb.buffer);
  }
  u8(v: number) { this.grow(1); this.buf[this.len++] = v; }
  u32(v: number) { this.grow(4); this.dv.setUint32(this.len, v, true); this.len += 4; }
  setU32(at: number, v: number) { this.dv.setUint32(at, v, true); }
  i16(v: number) { this.grow(2); this.dv.setInt16(this.len, v, true); this.len += 2; }
  i32(v: number) { this.grow(4); this.dv.setInt32(this.len, v, true); this.len += 4; }
  i64(v: bigint) { this.grow(8); this.dv.setBigInt64(this.len, v, true); this.len += 8; }
  f64(v: number) { this.grow(8); this.dv.setFloat64(this.len, v, true); this.len += 8; }
  bytes(b: Uint8Array) { this.grow(b.length); this.buf.set(b, this.len); this.len += b.length; }
}

const enc = (s: string) => new TextEncoder().encode(s);

function writeProp(w: Writer, p: Prop) {
  w.u8(p.t.charCodeAt(0));
  switch (p.t) {
    case 'S': { const b = enc(p.v); w.u32(b.length); w.bytes(b); break; }
    case 'L': w.i64(p.v); break;
    case 'I': w.i32(p.v); break;
    case 'D': w.f64(p.v); break;
    case 'C': w.u8(p.v ? 1 : 0); break;
    case 'Y': w.i16(p.v); break;
    case 'd': { const n = p.v.length; w.u32(n); w.u32(0); w.u32(n * 8); for (let i = 0; i < n; i++) w.f64(p.v[i]); break; }
    case 'i': { const n = p.v.length; w.u32(n); w.u32(0); w.u32(n * 4); for (let i = 0; i < n; i++) w.i32(p.v[i]); break; }
  }
}

function writeNode(w: Writer, n: FNode) {
  const start = w.len;
  w.u32(0); // end offset, patched below
  w.u32(n.props.length);
  w.u32(0); // property list length, patched below
  const name = enc(n.name);
  w.u8(name.length);
  w.bytes(name);
  const p0 = w.len;
  for (const p of n.props) writeProp(w, p);
  w.setU32(start + 8, w.len - p0);
  if (n.children.length) {
    for (const c of n.children) writeNode(w, c);
    for (let i = 0; i < 13; i++) w.u8(0); // null record closes the child list
  }
  w.setU32(start, w.len);
}

export function toFBX(meshes: MeshData[], creator = 'Dressmate Studio'): Uint8Array {
  let nextId = 1000000;
  const objects: FNode[] = [];
  const conns: FNode[] = [];
  for (const m of meshes) {
    const gid = nextId++, mid = nextId++, matId = nextId++;
    const nVert = m.positions.length / 3;
    const tri = m.indices.length / 3;
    const pvi = new Int32Array(m.indices.length);
    const nrm = new Float64Array(m.indices.length * 3);
    for (let t = 0; t < tri; t++)
      for (let k = 0; k < 3; k++) {
        const v = m.indices[t * 3 + k];
        // the last corner of each polygon is stored as −(index + 1)
        pvi[t * 3 + k] = k === 2 ? -v - 1 : v;
        nrm.set([m.normals[v * 3], m.normals[v * 3 + 1], m.normals[v * 3 + 2]], (t * 3 + k) * 3);
      }
    const layerEls: FNode[] = [
      node('LayerElementNormal', [I(0)], [node('Version', [I(101)]), node('Name', [S('')]), node('MappingInformationType', [S('ByPolygonVertex')]), node('ReferenceInformationType', [S('Direct')]), node('Normals', [{ t: 'd', v: nrm }])]),
    ];
    const layer: FNode[] = [node('Version', [I(100)]), node('LayerElement', [], [node('Type', [S('LayerElementNormal')]), node('TypedIndex', [I(0)])])];
    if (m.uvs) {
      layerEls.push(node('LayerElementUV', [I(0)], [
        node('Version', [I(101)]), node('Name', [S('UVMap')]), node('MappingInformationType', [S('ByPolygonVertex')]), node('ReferenceInformationType', [S('IndexToDirect')]),
        node('UV', [{ t: 'd', v: Array.from({ length: nVert * 2 }, (_, i) => (i % 2 ? 1 - m.uvs![i] : m.uvs![i])) }]),
        node('UVIndex', [{ t: 'i', v: m.indices }]),
      ]));
      layer.push(node('LayerElement', [], [node('Type', [S('LayerElementUV')]), node('TypedIndex', [I(0)])]));
    }
    layerEls.push(node('LayerElementMaterial', [I(0)], [node('Version', [I(101)]), node('Name', [S('')]), node('MappingInformationType', [S('AllSame')]), node('ReferenceInformationType', [S('IndexToDirect')]), node('Materials', [{ t: 'i', v: [0] }])]));
    layer.push(node('LayerElement', [], [node('Type', [S('LayerElementMaterial')]), node('TypedIndex', [I(0)])]));
    const name = m.name.replace(/[^\x20-\x7E]/g, '');
    objects.push(node('Geometry', [L(gid), S(`${name}\u0000\u0001Geometry`), S('Mesh')], [
      node('Properties70'),
      node('GeometryVersion', [I(124)]),
      node('Vertices', [{ t: 'd', v: m.positions }]),
      node('PolygonVertexIndex', [{ t: 'i', v: pvi }]),
      ...layerEls,
      node('Layer', [I(0)], layer),
    ]));
    objects.push(node('Model', [L(mid), S(`${name}\u0000\u0001Model`), S('Mesh')], [
      node('Version', [I(232)]),
      node('Properties70', [], [P('DefaultAttributeIndex', 'int', 'Integer', '', I(0)), P('Lcl Scaling', 'Lcl Scaling', '', 'A', D(1), D(1), D(1))]),
      node('Shading', [{ t: 'C', v: true }]),
      node('Culling', [S(m.doubleSided ? 'CullingOff' : 'CullingOnCCW')]),
    ]));
    const [r, g, b, a] = m.color;
    objects.push(node('Material', [L(matId), S(`${name} fabric\u0000\u0001Material`), S('')], [
      node('Version', [I(102)]),
      node('ShadingModel', [S('phong')]),
      node('MultiLayer', [I(0)]),
      node('Properties70', [], [
        P('DiffuseColor', 'Color', '', 'A', D(r), D(g), D(b)),
        P('DiffuseFactor', 'Number', '', 'A', D(1)),
        P('SpecularColor', 'Color', '', 'A', D(0.04 + m.metallic * 0.6), D(0.04 + m.metallic * 0.6), D(0.04 + m.metallic * 0.6)),
        P('Shininess', 'Number', '', 'A', D((1 - m.roughness) * 100)),
        P('Opacity', 'Number', '', 'A', D(a)),
        P('TransparencyFactor', 'Number', '', 'A', D(1 - a)),
      ]),
    ]));
    conns.push(node('C', [S('OO'), L(mid), L(0)]), node('C', [S('OO'), L(gid), L(mid)]), node('C', [S('OO'), L(matId), L(mid)]));
  }
  const now = new Date();
  const root: FNode[] = [
    node('FBXHeaderExtension', [], [
      node('FBXHeaderVersion', [I(1003)]),
      node('FBXVersion', [I(7400)]),
      node('CreationTimeStamp', [], [node('Version', [I(1000)]), node('Year', [I(now.getUTCFullYear())]), node('Month', [I(now.getUTCMonth() + 1)]), node('Day', [I(now.getUTCDate())]), node('Hour', [I(now.getUTCHours())]), node('Minute', [I(now.getUTCMinutes())]), node('Second', [I(now.getUTCSeconds())]), node('Millisecond', [I(0)])]),
      node('Creator', [S(creator)]),
    ]),
    node('GlobalSettings', [], [
      node('Version', [I(1000)]),
      node('Properties70', [], [
        P('UpAxis', 'int', 'Integer', '', I(1)), P('UpAxisSign', 'int', 'Integer', '', I(1)),
        P('FrontAxis', 'int', 'Integer', '', I(2)), P('FrontAxisSign', 'int', 'Integer', '', I(1)),
        P('CoordAxis', 'int', 'Integer', '', I(0)), P('CoordAxisSign', 'int', 'Integer', '', I(1)),
        P('OriginalUpAxis', 'int', 'Integer', '', I(1)), P('OriginalUpAxisSign', 'int', 'Integer', '', I(1)),
        P('UnitScaleFactor', 'double', 'Number', '', D(100)), P('OriginalUnitScaleFactor', 'double', 'Number', '', D(100)),
      ]),
    ]),
    node('Documents', [], [node('Count', [I(1)]), node('Document', [L(999999), S(''), S('Scene')], [node('RootNode', [L(0)])])]),
    node('References'),
    node('Definitions', [], [
      node('Version', [I(100)]),
      node('Count', [I(1 + meshes.length * 3)]),
      node('ObjectType', [S('GlobalSettings')], [node('Count', [I(1)])]),
      node('ObjectType', [S('Model')], [node('Count', [I(meshes.length)])]),
      node('ObjectType', [S('Geometry')], [node('Count', [I(meshes.length)])]),
      node('ObjectType', [S('Material')], [node('Count', [I(meshes.length)])]),
    ]),
    node('Objects', [], objects),
    node('Connections', [], conns),
  ];
  const w = new Writer();
  w.bytes(enc('Kaydara FBX Binary  '));
  w.u8(0); w.u8(0x1a); w.u8(0);
  w.u32(7400);
  for (const n of root) writeNode(w, n);
  for (let i = 0; i < 13; i++) w.u8(0); // end of the top-level list
  // footer
  w.bytes(new Uint8Array([0xfa, 0xbc, 0xab, 0x09, 0xd0, 0xc8, 0xd4, 0x66, 0xb1, 0x76, 0xfb, 0x83, 0x1c, 0xf7, 0x26, 0x7e]));
  w.u32(0);
  const pad = ((w.len + 15) & ~15) - w.len || 16;
  for (let i = 0; i < pad; i++) w.u8(0);
  w.u32(7400);
  for (let i = 0; i < 120; i++) w.u8(0);
  w.bytes(new Uint8Array([0xf8, 0x5a, 0x8c, 0x6a, 0xde, 0xf5, 0xd9, 0x7e, 0xec, 0xe9, 0x0c, 0xe3, 0x75, 0x8f, 0x29, 0x0b]));
  return w.buf.slice(0, w.len);
}
