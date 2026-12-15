/**
 * Bridge between the live 3D stage and the exporters: the stage registers its renderer, camera and garment
 * group here, and the export sheet reads the current (simulated) geometry or takes a snapshot.
 */
import { Platform } from 'react-native';
import type * as THREE from 'three';

/** The 3D engine is loaded only with the 3D view, which hands it over in registerLive (keeps three.js off the other pages). */
let T3: typeof THREE | null = null;
type TracerMod = typeof import('three-gpu-pathtracer');
let loadTracer: (() => Promise<TracerMod>) | null = null;
const three = () => { if (!T3) throw new Error('Open the 3D view first'); return T3; };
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

type Frameloop = 'always' | 'demand' | 'never';
interface Live { group: THREE.Group | null; gl: THREE.WebGLRenderer | null; scene: THREE.Scene | null; camera: THREE.Camera | null; setFrameloop?: (v: Frameloop) => void }
const live: Live = { group: null, gl: null, scene: null, camera: null };

export function registerLive(v: Live, engine?: typeof THREE, tracer?: () => Promise<TracerMod>) { if (engine) T3 = engine; if (tracer) loadTracer = tracer; Object.assign(live, v); }
export function clearLive(group: THREE.Group | null) { if (live.group === group) Object.assign(live, { group: null, gl: null, scene: null, camera: null, setFrameloop: undefined }); }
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
  const inv = new (three()).Matrix4().copy(g.matrixWorld).invert();
  const out: MeshData[] = [];
  const m = new (three()).Matrix4(), nm = new (three()).Matrix3(), v = new (three()).Vector3();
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
    const mi = new (three()).Matrix4(), full = new (three()).Matrix4();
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
    const c = new (three()).Color(mesh.userData.color ?? tag.color ?? mat.color ?? '#cccccc');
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
      doubleSided: mat.side === three().DoubleSide,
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

/**
 * Photoreal still by path tracing the live scene in the browser (three-gpu-pathtracer): real soft shadows,
 * light bouncing between the folds, fabric sheen and metal reflections. The live view is paused while it
 * accumulates samples, then resumes. Web only (the WebGL path tracer needs a browser WebGL 2 context).
 */
export async function livePathTrace(samples = 160, onProgress?: (f: number) => void, cancelled?: () => boolean): Promise<string> {
  const { gl, scene, camera, setFrameloop } = live;
  if (!gl || !scene || !camera) throw new Error('Open the 3D view first');
  if (Platform.OS !== 'web') throw new Error('Photoreal tracing runs in the web app');
  if (!loadTracer) throw new Error('Open the 3D view first');
  const { WebGLPathTracer } = await loadTracer();
  setFrameloop?.('never');
  // the contact-shadow disc is a raster trick; the path tracer makes real shadows, so hide it while tracing
  const hidden: THREE.Object3D[] = [];
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if ((o as THREE.Mesh).isMesh && m && (m as THREE.ShadowMaterial).isShadowMaterial && o.visible) { o.visible = false; hidden.push(o); }
    if ((o as THREE.LineSegments).isLineSegments && o.visible) { o.visible = false; hidden.push(o); }
  });
  const pt = new WebGLPathTracer(gl);
  try {
    pt.renderDelay = 0;
    pt.fadeDuration = 0;
    pt.minSamples = 1;
    pt.dynamicLowRes = false;
    pt.bounces = 6;
    pt.filterGlossyFactor = 0.5;
    pt.tiles.set(2, 2);
    pt.renderToCanvas = true;
    pt.setScene(scene, camera);
    const raf = () => new Promise<void>((res) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => res()) : setTimeout(res, 16)));
    let url = '';
    while (pt.samples < samples) {
      if (cancelled?.()) throw new Error('Cancelled');
      pt.renderSample();
      onProgress?.(Math.min(1, pt.samples / samples));
      if (pt.samples >= samples) url = (gl.domElement as HTMLCanvasElement).toDataURL('image/png');
      else await raf();
    }
    if (!url) { pt.renderSample(); url = (gl.domElement as HTMLCanvasElement).toDataURL('image/png'); }
    return url.split(',')[1];
  } finally {
    pt.dispose();
    for (const o of hidden) o.visible = true;
    setFrameloop?.('always');
  }
}

/** the best video format this browser can record a canvas in */
export function videoFormat(): { mime: string; ext: 'mp4' | 'webm' } | null {
  const MR = (globalThis as { MediaRecorder?: { isTypeSupported(t: string): boolean } }).MediaRecorder;
  if (!MR) return null;
  for (const [mime, ext] of [['video/mp4;codecs=avc1', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm;codecs=vp8', 'webm'], ['video/webm', 'webm']] as const) {
    if (MR.isTypeSupported(mime)) return { mime, ext };
  }
  return null;
}

/**
 * Record the live 3D view as a video (turntable, walk or runway) for `seconds`. Web only: the canvas is
 * captured with captureStream and encoded by the browser's MediaRecorder (MP4 where supported, else WebM).
 */
export async function liveRecord(seconds: number, onProgress?: (f: number) => void): Promise<{ bytes: Uint8Array; ext: 'mp4' | 'webm'; mime: string }> {
  const { gl } = live;
  if (!gl) throw new Error('Open the 3D view first');
  if (Platform.OS !== 'web') throw new Error('Video recording runs in the web app');
  const fmt = videoFormat();
  const canvas = gl.domElement as HTMLCanvasElement & { captureStream?: (fps: number) => MediaStream };
  if (!fmt || !canvas.captureStream) throw new Error('This browser cannot record video');
  const stream = canvas.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((res) => { rec.onstop = () => res(); });
  rec.start(250);
  const t0 = Date.now();
  await new Promise<void>((res) => {
    const tick = () => {
      const f = (Date.now() - t0) / (seconds * 1000);
      onProgress?.(Math.min(1, f));
      if (f >= 1) res(); else setTimeout(tick, 200);
    };
    tick();
  });
  rec.stop();
  await done;
  stream.getTracks().forEach((t) => t.stop());
  const blob = new Blob(chunks, { type: fmt.mime.split(';')[0] });
  return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: fmt.ext, mime: fmt.mime.split(';')[0] };
}
