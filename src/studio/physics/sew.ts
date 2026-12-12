/**
 * Sewing simulation: every blouse piece is real cloth.
 *
 * The flat pattern pieces (model.ts buildPieces) are meshed into triangles, placed around the avatar
 * (front and back wrapped on the torso, sleeves around the arms, like arrangement points in CLO or
 * Marvelous), and joined by seam links whose length shrinks to zero over the first part of the
 * simulation, which pulls the pieces together into a garment. After that the seams stay closed and the
 * blouse is an ordinary XPBD cloth that hangs, folds and collides.
 *
 * Pure TypeScript (no renderer), tested in tests/phase7.test.ts.
 */
import { Cloth, FabricPhysics, Link, Vec3 } from './cloth';
import { ARM_ANGLE, BodyDims } from './rig';
import type { Pt } from '../model';

const cm = (v: number) => v / 100;

/* ---------------------------------------------------------------- meshing */

export interface PieceMesh {
  /** vertices in the flat piece, cm */
  pts: Pt[];
  tris: [number, number, number][];
  /** boundary vertices in outline order */
  boundary: number[];
  /** outline vertex k → its position in `boundary` */
  corner: number[];
}

function inside(poly: Pt[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1e-12) + a.x) c = !c;
  }
  return c;
}

function segDist2(p: Pt, a: Pt, b: Pt) {
  const ex = b.x - a.x, ey = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / (ex * ex + ey * ey || 1e-12)));
  const dx = p.x - (a.x + ex * t), dy = p.y - (a.y + ey * t);
  return dx * dx + dy * dy;
}

/** Bowyer–Watson Delaunay triangulation of a point set */
function delaunay(pts: Pt[]): [number, number, number][] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const span = Math.max(maxX - minX, maxY - minY) * 20 + 1;
  const mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
  const P = [...pts, { x: mx - span, y: my - span }, { x: mx + span, y: my - span }, { x: mx, y: my + span }];
  const n = pts.length;
  type T = { a: number; b: number; c: number; x: number; y: number; r2: number };
  const circ = (a: number, b: number, c: number): T => {
    const A = P[a], B = P[b], C = P[c];
    const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y)) || 1e-12;
    const a2 = A.x * A.x + A.y * A.y, b2 = B.x * B.x + B.y * B.y, c2 = C.x * C.x + C.y * C.y;
    const x = (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / d;
    const y = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d;
    return { a, b, c, x, y, r2: (A.x - x) ** 2 + (A.y - y) ** 2 };
  };
  let tris: T[] = [circ(n, n + 1, n + 2)];
  for (let i = 0; i < n; i++) {
    const p = P[i];
    const bad: T[] = [], keep: T[] = [];
    for (const t of tris) ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 < t.r2 ? bad : keep).push(t);
    const edges = new Map<string, [number, number]>();
    for (const t of bad)
      for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]] as [number, number][]) {
        const key = u < v ? `${u},${v}` : `${v},${u}`;
        if (edges.has(key)) edges.delete(key); else edges.set(key, [u, v]);
      }
    for (const [u, v] of edges.values()) keep.push(circ(u, v, i));
    tris = keep;
  }
  return tris.filter((t) => t.a < n && t.b < n && t.c < n).map((t) => [t.a, t.b, t.c]);
}

/**
 * Triangle mesh of a flat piece: the outline resampled at ~h cm, a staggered grid of points inside,
 * Delaunay, and only the triangles whose centre is inside the piece. Outline corners are kept exactly.
 */
export function meshPiece(outline: Pt[], h = 2.5): PieceMesh {
  const pts: Pt[] = [];
  const boundary: number[] = [];
  const corner: number[] = [];
  const m = outline.length;
  for (let k = 0; k < m; k++) {
    const a = outline[k], b = outline[(k + 1) % m];
    corner.push(boundary.length);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.round(len / h));
    for (let s = 0; s < steps; s++) {
      // skip repeated points (curves sampled densely, zero-length edges)
      const t = s / steps;
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      const last = pts[pts.length - 1];
      if (s > 0 && last && Math.hypot(p.x - last.x, p.y - last.y) < h * 0.35) continue;
      if (s === 0 && last && Math.hypot(p.x - last.x, p.y - last.y) < 1e-6) { corner[k] = boundary.length - 1; continue; }
      boundary.push(pts.length);
      pts.push(p);
    }
  }
  // a near-duplicate first/last point (closing the loop)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of outline) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const rowH = h * 0.866;
  for (let r = 0, y = minY + rowH * 0.5; y < maxY; r++, y += rowH)
    for (let x = minX + (r % 2 ? h * 0.5 : 0) + h * 0.25; x < maxX; x += h) {
      if (!inside(outline, x, y)) continue;
      let near = Infinity;
      for (let k = 0; k < m; k++) near = Math.min(near, segDist2({ x, y }, outline[k], outline[(k + 1) % m]));
      if (near < (h * 0.55) ** 2) continue;
      pts.push({ x, y });
    }
  const tris = delaunay(pts).filter(([a, b, c]) => {
    const cx = (pts[a].x + pts[b].x + pts[c].x) / 3, cy = (pts[a].y + pts[b].y + pts[c].y) / 3;
    if (!inside(outline, cx, cy)) return false;
    // drop slivers along concave parts of the outline (e.g. across a dart opening)
    const e = Math.max(Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y), Math.hypot(pts[b].x - pts[c].x, pts[b].y - pts[c].y), Math.hypot(pts[c].x - pts[a].x, pts[c].y - pts[a].y));
    return e < h * 3;
  }).map(([a, b, c]) => {
    // counter-clockwise in pattern space (y down → visually clockwise); fixed per piece later
    const cr = (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x);
    return (cr < 0 ? [a, c, b] : [a, b, c]) as [number, number, number];
  });
  return { pts, tris, boundary, corner };
}

/** boundary vertex ids walking the outline from corner `from` to corner `to` (forward or backward) */
export function chain(m: PieceMesh, from: number, to: number, dir: 1 | -1 = 1): number[] {
  const B = m.boundary, L = B.length;
  const i0 = m.corner[from], i1 = m.corner[to];
  const out: number[] = [];
  let i = i0;
  for (let guard = 0; guard <= L; guard++) {
    out.push(B[i]);
    if (i === i1) break;
    i = (i + dir + L) % L;
  }
  return out;
}

/* ---------------------------------------------------------------- the sewn blouse */

export interface SewnPieceInfo { name: string; start: number; count: number }
export interface SewnGarment {
  cloth: Cloth;
  /** render triangles (outward winding) */
  tris: Uint32Array;
  /** flat pattern coordinates per particle (cm), for texturing */
  uv: Float32Array;
  pieces: SewnPieceInfo[];
  /** seam links with their starting lengths, to animate the sewing */
  seams: { link: Link; start: number }[];
  /** shrink every seam to `1 - t` of its starting length (t: 0..1) */
  sew: (t: number) => void;
  /** seam pairs per seam line, for drawing stitch lines and for tests */
  seamLines: { name: string; pairs: [number, number][] }[];
}

interface BlouseOutlines { front: Pt[]; back: Pt[]; sleeve: Pt[]; L: number; armDepth: number; capH: number; sw: number; dart: boolean }

/** the blouse outlines and the numbers the placement needs, from the design (mirrors model.ts buildPieces) */
export function blouseOutlines(pieces: { key: string; outline: Pt[] }[], body: { bust: number; bicep: number }, p: { blouseLength: number; armholeEase: number; dartIntake?: number }): BlouseOutlines | null {
  const front = pieces.find((x) => x.key === 'front')?.outline;
  const back = pieces.find((x) => x.key === 'back')?.outline;
  const sleeve = pieces.find((x) => x.key === 'sleeve')?.outline;
  if (!front || !back || !sleeve) return null;
  const armDepth = body.bust / 8 + 5 + p.armholeEase;
  const dart = Math.max(0, Math.min(4, p.dartIntake ?? 2.4)) > 0 && front.length >= 26;
  return { front, back, sleeve, L: p.blouseLength, armDepth, capH: armDepth * 0.6, sw: body.bicep / 2 + 2.5, dart };
}

const smooth = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

/**
 * Build the sewn blouse: right and left fronts, right and left backs, two sleeves, all one cloth.
 * `h` is the mesh spacing in cm (smaller = finer, slower).
 */
export function buildSewnBlouse(o: BlouseOutlines, dims: BodyDims, phys: FabricPhysics, h = 3): SewnGarment {
  const shY = dims.waistY + 0.36 * dims.k;
  const topY = shY + 0.045 * dims.k;
  const gap = 0.012 + phys.thickness;
  // torso radius at a given drop from the neck (cm): neck → bust → waist
  const torsoR = (yCm: number) => {
    const bust = dims.bustR + gap;
    const waist = dims.waistR + gap + 0.01;
    const tb = smooth((yCm - o.armDepth) / Math.max(1, o.L - o.armDepth));
    return bust + (waist - bust) * tb;
  };
  // toward the neck the front and back come together over the shoulder
  const depth = (yCm: number) => 0.5 + 0.5 * smooth((yCm - 2) / Math.max(4, o.armDepth * 0.7));
  // the shoulder line starts above the shoulders so the seam closes over them, not under them
  const lift = (yCm: number) => 0.06 * dims.k * (1 - smooth(yCm / o.armDepth));

  const meshes = { front: meshPiece(o.front, h), back: meshPiece(o.back, h), sleeve: meshPiece(o.sleeve, h) };
  const positions: number[] = [];
  const uv: number[] = [];
  const tris: number[] = [];
  const pieces: SewnPieceInfo[] = [];
  const edges = new Map<string, { a: number; b: number; kind: 0 | 2; rest: number }>();
  const pieceStart: Record<string, number> = {};
  let area = 0;

  const addPiece = (name: string, m: PieceMesh, place: (p: Pt) => Vec3, outward: (p: Vec3) => Vec3) => {
    const start = positions.length / 3;
    pieceStart[name] = start;
    for (const p of m.pts) { positions.push(...place(p)); uv.push(p.x, p.y); }
    // winding: make the triangle normals point away from the body
    let dot = 0;
    for (const [a, b, c] of m.tris) {
      const A = place(m.pts[a]), B = place(m.pts[b]), C = place(m.pts[c]);
      const n = cross(sub(B, A), sub(C, A));
      dot += n[0] * outward(A)[0] + n[1] * outward(A)[1] + n[2] * outward(A)[2];
    }
    const flip = dot < 0;
    // stretch edges at flat (pattern) length, bend edges across each shared edge
    const opp = new Map<string, number[]>();
    for (const [a0, b0, c0] of m.tris) {
      const [a, b, c] = flip ? [a0, c0, b0] : [a0, b0, c0];
      tris.push(start + a, start + b, start + c);
      const pa = m.pts[a], pb = m.pts[b], pc = m.pts[c];
      area += Math.abs((pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x)) / 2;
      for (const [u, v, w] of [[a, b, c], [b, c, a], [c, a, b]] as [number, number, number][]) {
        const key = u < v ? `${start + u},${start + v}` : `${start + v},${start + u}`;
        if (!edges.has(key)) edges.set(key, { a: start + u, b: start + v, kind: 0, rest: cm(Math.hypot(m.pts[u].x - m.pts[v].x, m.pts[u].y - m.pts[v].y)) });
        (opp.get(key) ?? opp.set(key, []).get(key)!).push(w);
      }
    }
    for (const [key, ws] of opp) {
      if (ws.length !== 2) continue;
      const [u, v] = ws;
      const k2 = `b${key}`;
      edges.set(k2, { a: start + u, b: start + v, kind: 2, rest: cm(Math.hypot(m.pts[u].x - m.pts[v].x, m.pts[u].y - m.pts[v].y)) });
    }
    pieces.push({ name, start, count: m.pts.length });
  };

  for (const sgn of [1, -1] as const) {
    const side = sgn > 0 ? 'R' : 'L';
    // front: x = cm from centre front, wrapped from +z around the side
    addPiece(`front${side}`, meshes.front, (p) => {
      const R = torsoR(p.y), th = cm(p.x) / R;
      return [sgn * R * Math.sin(th), topY - cm(p.y) + lift(p.y), R * Math.cos(th) * depth(p.y)];
    }, (q) => [q[0], 0, q[2]]);
    addPiece(`back${side}`, meshes.back, (p) => {
      const R = torsoR(p.y) * 0.98, th = cm(p.x) / R;
      return [sgn * R * Math.sin(th), topY - cm(p.y) + lift(p.y), -R * Math.cos(th) * depth(p.y)];
    }, (q) => [q[0], 0, q[2]]);
    // sleeve: wrapped round the A-pose arm; the cap top (x = sw) on top of the arm, x > sw towards the front
    const th = sgn * ARM_ANGLE;
    const axis: Vec3 = [Math.sin(th), -Math.cos(th), 0];
    const upv: Vec3 = [Math.cos(th) * sgn, Math.sin(th) * sgn, 0]; // perpendicular, pointing up/out
    const fwd: Vec3 = [0, 0, 1];
    const shoulder: Vec3 = [sgn * dims.sh * 0.95, shY + 0.03 * dims.k, 0];
    const ra = cm(o.sw * 2) / (2 * Math.PI) + 0.006;
    addPiece(`sleeve${side}`, meshes.sleeve, (p) => {
      const phi = ((p.x - o.sw) / (2 * o.sw)) * Math.PI * 2;
      const t = cm(p.y) - cm(o.capH) * 0.35;
      // the cap opens out a little so it starts outside the shoulder
      const r = ra * (1 + 0.6 * Math.max(0, 1 - p.y / o.capH));
      const c = Math.cos(phi) * r, s = Math.sin(phi) * r;
      return [shoulder[0] + axis[0] * t + upv[0] * c + fwd[0] * s, shoulder[1] + axis[1] * t + upv[1] * c + fwd[1] * s, shoulder[2] + axis[2] * t + upv[2] * c + fwd[2] * s];
    }, (q) => {
      const v = sub(q, shoulder);
      const along = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2];
      return [v[0] - axis[0] * along, v[1] - axis[1] * along, v[2] - axis[2] * along];
    });
  }

  // seams: pair the two chains by arc length (each vertex on either side is linked to the matching one)
  const pos = new Float32Array(positions);
  const seamLines: SewnGarment['seamLines'] = [];
  const seams: SewnGarment['seams'] = [];
  const seen = new Set<string>();
  const flatLen = (m: PieceMesh, ids: number[]) => {
    const acc = [0];
    for (let i = 1; i < ids.length; i++) acc.push(acc[i - 1] + Math.hypot(m.pts[ids[i]].x - m.pts[ids[i - 1]].x, m.pts[ids[i]].y - m.pts[ids[i - 1]].y));
    const T = acc[acc.length - 1] || 1;
    return acc.map((a) => a / T);
  };
  const sewLine = (name: string, pa: string, ma: PieceMesh, ca: number[], pb: string, mb: PieceMesh, cb: number[]) => {
    const ta = flatLen(ma, ca), tb = flatLen(mb, cb);
    const pairs: [number, number][] = [];
    const nearest = (t: number, ts: number[]) => { let best = 0; for (let i = 1; i < ts.length; i++) if (Math.abs(ts[i] - t) < Math.abs(ts[best] - t)) best = i; return best; };
    ca.forEach((v, i) => pairs.push([pieceStart[pa] + v, pieceStart[pb] + cb[nearest(ta[i], tb)]]));
    cb.forEach((v, i) => pairs.push([pieceStart[pa] + ca[nearest(tb[i], ta)], pieceStart[pb] + v]));
    const uniq: [number, number][] = [];
    for (const [a, b] of pairs) {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (seen.has(key) || a === b) continue;
      seen.add(key);
      uniq.push([a, b]);
      const start = Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
      const link: Link = { a, b, rest: start, compliance: 1e-7, kind: 'seam' };
      seams.push({ link, start });
    }
    seamLines.push({ name, pairs: uniq });
  };

  const F = meshes.front, B = meshes.back, S = meshes.sleeve;
  const fLast = o.front.length - 1, bLast = o.back.length - 1;
  for (const side of ['R', 'L']) {
    sewLine(`Shoulder ${side}`, `front${side}`, F, chain(F, 10, 11), `back${side}`, B, chain(B, 10, 11));
    sewLine(`Side ${side}`, `front${side}`, F, chain(F, 21, 22), `back${side}`, B, chain(B, 21, 22));
    sewLine(`Armhole front ${side}`, `front${side}`, F, chain(F, 11, 21), `sleeve${side}`, S, chain(S, 5, 10));
    sewLine(`Armhole back ${side}`, `back${side}`, B, chain(B, 11, 21), `sleeve${side}`, S, chain(S, 5, 0, -1));
    sewLine(`Sleeve underarm ${side}`, `sleeve${side}`, S, chain(S, 10, 11), `sleeve${side}`, S, chain(S, 0, 12, -1));
    if (o.dart) sewLine(`Dart ${side}`, `front${side}`, F, chain(F, 23, 24), `front${side}`, F, chain(F, 25, 24, -1));
  }
  sewLine('Centre front', 'frontR', F, chain(F, fLast, 0), 'frontL', F, chain(F, fLast, 0));
  sewLine('Centre back', 'backR', B, chain(B, bLast, 0), 'backL', B, chain(B, bLast, 0));

  const n = pos.length / 3;
  const cloth = new Cloth(pos, [...edges.values()], [], phys, cm(cm(area)) / n);
  cloth.links = seams.map((s) => s.link);
  cloth.tris = new Uint32Array(tris);
  cloth.selfCollision = false; // switched on once the seams are closed (see sew)
  let snapped = false;
  const sew = (t: number) => {
    const k = Math.max(0, 1 - t);
    for (const s of seams) s.link.rest = s.start * k;
    if (t >= 1 && !snapped) { snapped = true; cloth.snapshotRest(); }
  };
  return { cloth, tris: cloth.tris, uv: new Float32Array(uv), pieces, seams, sew, seamLines };
}

/** mean and max gap across all seams (m) */
export function seamGap(g: SewnGarment) {
  let s = 0, mx = 0;
  const p = g.cloth.pos;
  for (const { link } of g.seams) {
    const d = Math.hypot(p[link.a * 3] - p[link.b * 3], p[link.a * 3 + 1] - p[link.b * 3 + 1], p[link.a * 3 + 2] - p[link.b * 3 + 2]);
    s += d;
    mx = Math.max(mx, d);
  }
  return { mean: g.seams.length ? s / g.seams.length : 0, max: mx };
}

/* ---------------------------------------------------------------- tools */

/** a tack stitch: holds two points of the garment together (or a fold, when both sides are the same piece) */
export function tack(c: Cloth, a: number, b: number): Link {
  const L: Link = { a, b, rest: Math.max(0.002, c.phys.thickness * 2), compliance: 1e-6, kind: 'tack' };
  c.links.push(L);
  c.exemptPair(a, b, true);
  return L;
}

export function removeTack(c: Cloth, L: Link) {
  c.links = c.links.filter((x) => x !== L);
  c.exemptPair(L.a, L.b, false);
}

/** the particle nearest a point (picking) */
export function nearestParticle(c: Cloth, p: Vec3, among?: number[]) {
  let best = -1, bd = Infinity;
  const ids = among ?? Array.from({ length: c.n }, (_, i) => i);
  for (const i of ids) {
    const d = (c.pos[i * 3] - p[0]) ** 2 + (c.pos[i * 3 + 1] - p[1]) ** 2 + (c.pos[i * 3 + 2] - p[2]) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function sub(a: Vec3, b: Vec3): Vec3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a: Vec3, b: Vec3): Vec3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
