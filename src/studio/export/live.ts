/**
 * Bridge between the live 3D stage and the exporters: the stage registers its renderer, camera and garment
 * group here, and the export sheet reads the current (simulated) geometry or takes a snapshot.
 */
import { Platform } from 'react-native';
import * as THREE from 'three';
import type { MeshData } from './mesh';
import { encodePNG } from './png';

const pngCache = new WeakMap<object, Uint8Array>();
function texturePNG(tex: THREE.Texture | null | undefined): Uint8Array | null {
  const img = tex?.image as { data?: ArrayLike<number>; width?: number; height?: number } | undefined;
  if (!tex || !img?.data || !img.width || !img.height) return null;
  let png = pngCache.get(tex);
  if (!png) { png = encodePNG(img.data, img.width, img.height); pngCache.set(tex, png); }
  return png;
}

interface Live { group: THREE.Group | null; gl: THREE.WebGLRenderer | null; scene: THREE.Scene | null; camera: THREE.Camera | null }
const live: Live = { group: null, gl: null, scene: null, camera: null };

export function registerLive(v: Live) { Object.assign(live, v); }
export function clearLive(group: THREE.Group | null) { if (live.group === group) Object.assign(live, { group: null, gl: null, scene: null, camera: null }); }
export const hasLive = () => !!live.group;

const tagOf = (o: THREE.Object3D, stop: THREE.Object3D) => {
  let cur: THREE.Object3D | null = o;
  while (cur && cur !== stop) {
    if (cur.userData?.part) return cur.userData as { part: 'avatar' | 'garment'; color?: string; name?: string };
    cur = cur.parent;
  }
  return null;
};

/** the meshes currently on stage, in the figure's own frame (the view rotation is removed) */
export function liveMeshes(includeAvatar: boolean): MeshData[] {
  const g = live.group;
  if (!g) throw new Error('Open the 3D view first');
  g.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const out: MeshData[] = [];
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  let n = 0;
  g.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const tag = tagOf(mesh, g);
    if (!tag || (tag.part === 'avatar' && !includeAvatar)) return;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const P = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!P) return;
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    const N = geo.getAttribute('normal') as THREE.BufferAttribute;
    const UV = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
    m.multiplyMatrices(inv, mesh.matrixWorld);
    // instanced meshes (chain beads) are written out as one mesh with every instance baked in
    const im = mesh as THREE.InstancedMesh;
    const copies = im.isInstancedMesh ? im.count : 1;
    const count = P.count;
    const positions = new Float32Array(count * 3 * copies), normals = new Float32Array(count * 3 * copies);
    const uvs = UV ? new Float32Array(count * 2 * copies) : undefined;
    const baseIdx = geo.index ? Array.from(geo.index.array as ArrayLike<number>) : Array.from({ length: count }, (_, i) => i);
    const indices = new Uint32Array(baseIdx.length * copies);
    const mi = new THREE.Matrix4(), full = new THREE.Matrix4();
    for (let c = 0; c < copies; c++) {
      if (im.isInstancedMesh) { im.getMatrixAt(c, mi); full.multiplyMatrices(m, mi); } else full.copy(m);
      nm.getNormalMatrix(full);
      const o = c * count;
      for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(full);
        positions[(o + i) * 3] = v.x; positions[(o + i) * 3 + 1] = v.y; positions[(o + i) * 3 + 2] = v.z;
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        normals[(o + i) * 3] = v.x; normals[(o + i) * 3 + 1] = v.y; normals[(o + i) * 3 + 2] = v.z;
        if (UV && uvs) { uvs[(o + i) * 2] = UV.getX(i); uvs[(o + i) * 2 + 1] = UV.getY(i); }
      }
      for (let t = 0; t < baseIdx.length; t++) indices[c * baseIdx.length + t] = baseIdx[t] + o;
    }
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const c = new THREE.Color(mesh.userData.color ?? tag.color ?? mat.color ?? '#cccccc');
    const meshName = mesh.userData.name ?? `${tag.name ?? tag.part}_${++n}`;
    const png = uvs ? texturePNG(mat.map) : null;
    out.push({
      name: meshName,
      part: tag.part,
      texture: png ? { png, name: `${String(meshName).replace(/[^A-Za-z0-9_-]+/g, '_')}.png` } : undefined,
      positions, normals, uvs, indices,
      color: [c.r, c.g, c.b, mat.transparent ? mat.opacity : 1],
      roughness: mat.roughness ?? 0.8,
      metallic: mat.metalness ?? 0,
      doubleSided: mat.side === THREE.DoubleSide,
    });
  });
  if (!out.length) throw new Error('Nothing to export');
  return out;
}

/** a picture of the 3D view: base64 PNG or JPEG */
export async function liveSnapshot(format: 'png' | 'jpeg'): Promise<string> {
  const { gl, scene, camera } = live;
  if (!gl || !scene || !camera) throw new Error('Open the 3D view first');
  gl.render(scene, camera);
  if (Platform.OS === 'web') {
    return (gl.domElement as HTMLCanvasElement).toDataURL(`image/${format}`, 0.92).split(',')[1];
  }
  const { GLView } = await import('expo-gl');
  const FileSystem = await import('expo-file-system/legacy');
  const snap = await GLView.takeSnapshotAsync(gl.getContext() as never, { format, compress: 0.92 });
  const uri = typeof snap.uri === 'string' ? snap.uri : '';
  if (!uri) throw new Error('Snapshot failed');
  return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
}
