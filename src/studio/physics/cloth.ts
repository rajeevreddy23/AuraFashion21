/**
 * ClothEngine — real cloth physics for the 3D studio (no prerecorded animation).
 *
 * Method: XPBD ("small steps", Macklin et al. 2019) on a particle mesh.
 *  - Constraints: stretch (structural edges), shear (diagonals) and bend (skip-one edges), each with its own
 *    compliance, so a fabric can be stiff to stretch but soft to bend (silk) or stiff to both (denim).
 *  - Forces: gravity, and air drag towards the moving air, which is how wind acts on cloth: light fabrics
 *    (chiffon) are pushed far more than heavy ones (velvet) because drag scales with area and not mass.
 *  - Damping, pinned particles (waistband, shoulders) that follow a moving body, collision with body capsules
 *    and spheres (with friction) and the floor.
 *  - Sub-steps with one constraint pass each: stable at any frame rate, cost grows linearly.
 * Pure TypeScript with no renderer dependency, so it is unit-tested on its own (tests/cloth.test.ts).
 */

export type Vec3 = [number, number, number];

export interface Capsule { kind: 'capsule'; a: Vec3; b: Vec3; r: number }
export interface Sphere { kind: 'sphere'; c: Vec3; r: number }
/** a vertical surface of revolution around the y axis between two heights (torso, hips, an inner skirt) */
export interface Ring { kind: 'ring'; y0: number; r0: number; y1: number; r1: number; cx?: number; cz?: number }
/** axis-aligned box (a stool, a table edge) */
export interface Box { kind: 'box'; min: Vec3; max: Vec3 }
export type Collider = Capsule | Sphere | Ring | Box;

/** physical behaviour of one fabric */
export interface FabricPhysics {
  /** areal density, kg/m² (gsm / 1000) */
  density: number;
  /** XPBD compliance (m/N, lower = stiffer) */
  stretchCompliance: number;
  shearCompliance: number;
  /** bending compliance relative to particle inertia (dimensionless, lower = stiffer, keep ≥ 0.5) */
  bendCompliance: number;
  /** velocity loss per second (0..1) */
  damping: number;
  /** air drag coefficient per unit area */
  drag: number;
  /** tangential friction against the body (0..1) */
  friction: number;
  /** collision margin = half the cloth thickness, metres */
  thickness: number;
}

export interface SimEnv {
  gravity: number; // m/s², positive = down
  wind: Vec3; // air velocity, m/s
  gust: number; // 0..1 turbulence on top of the wind
  floor: number; // y of the floor
}

/** a dynamic two-particle constraint: a seam being sewn, a tack stitch; compliance 0 = rigid */
export interface Link { a: number; b: number; rest: number; compliance: number; kind?: 'seam' | 'tack' }

export interface ClothStats { particles: number; constraints: number; substeps: number; ms: number; maxSpeed: number; resets: number }

/**
 * Map a fabric's catalogue values to physics. Inputs are the studio's Fabric fields:
 * gsm, bending 0..100, shear 0..100, warp/weft stretch %, friction μ, thickness mm.
 */
export function fabricPhysics(f: { gsm: number; bending: number; shear: number; warpStretch: number; weftStretch: number; friction: number; thickness: number }): FabricPhysics {
  const bend = Math.min(100, Math.max(0, f.bending)) / 100;
  const shear = Math.min(100, Math.max(0, f.shear)) / 100;
  const stretch = Math.min(40, Math.max(0, (f.warpStretch + f.weftStretch) / 2)) / 40;
  return {
    density: Math.max(0.015, f.gsm / 1000),
    // nearly inextensible for woven silk, a little give for stretch fabrics
    stretchCompliance: 1e-7 + stretch * 4e-4,
    shearCompliance: Math.pow(10, -2 - shear * 3),
    // bending is expressed relative to the particles' inertia (see Cloth.step): ~5 is floppy chiffon, ~0.6 is
    // leather; softer than ~6 makes a fine mesh crumple and jitter. Distance-based bending goes unstable when it is made stiffer than its own inertia (ratio < ~0.5),
    // so the stiff end stops there; a log scale makes the 0..100 bending value feel even.
    bendCompliance: Math.pow(10, 0.8 - bend * 1.1),
    damping: 0.04 + bend * 0.12,
    // linear air drag, kg/(m²·s): light fabric (low density) reaches the wind speed quickly, heavy fabric barely moves
    drag: 0.06,
    friction: Math.min(0.95, Math.max(0.05, f.friction)),
    thickness: Math.max(0.002, f.thickness / 1000 + 0.004),
  };
}

const enum C { Stretch = 0, Shear = 1, Bend = 2 }

export class Cloth {
  readonly n: number;
  readonly pos: Float32Array;
  readonly prev: Float32Array;
  readonly vel: Float32Array;
  readonly invMass: Float32Array;
  /** target positions for pinned particles (invMass 0); move them to move the pins */
  readonly pinTarget: Float32Array;
  private ca: Uint32Array;
  private cb: Uint32Array;
  private rest: Float32Array;
  private kind: Uint8Array;
  private initial: Float32Array;
  private time = 0;
  /** keep the cloth from passing through itself (spatial-hash particle repulsion) */
  selfCollision = true;
  private selfDist = 0;
  /** mean inverse mass of the free particles (scales the bending compliance) */
  private wMean = 1;
  private restPos: Float32Array;
  private hashCount: Int32Array;
  private hashIds: Int32Array;
  private baseInvMass: Float32Array;
  stats: ClothStats;
  /** seams and tacks, solved after the fabric's own constraints every sub-step */
  links: Link[] = [];
  /** render triangles (needed when another cloth layers over this one) */
  tris: Uint32Array | null = null;
  /** cloths this one lies on top of (layer order): its particles stay on their outer side */
  under: Cloth[] = [];
  /** how far above an under-layer this cloth stays (m) */
  layerGap = 0.004;
  private normals: Float32Array | null = null;
  /** particle pairs allowed to touch despite self-collision (tacked or folded together) */
  private exempt = new Set<number>();

  constructor(
    positions: Float32Array,
    edges: { a: number; b: number; kind: 0 | 1 | 2; rest?: number }[],
    pinned: number[],
    public phys: FabricPhysics,
    /** mass per particle: density × the area each particle represents */
    particleArea: number,
  ) {
    this.n = positions.length / 3;
    this.pos = positions.slice();
    this.prev = positions.slice();
    this.initial = positions.slice();
    this.vel = new Float32Array(positions.length);
    this.invMass = new Float32Array(this.n);
    const m = Math.max(1e-6, phys.density * particleArea);
    this.invMass.fill(1 / m);
    this.pinTarget = new Float32Array(positions.length);
    for (const i of pinned) {
      this.invMass[i] = 0;
      this.pinTarget.set(positions.subarray(i * 3, i * 3 + 3), i * 3);
    }
    const k = edges.length;
    this.ca = new Uint32Array(k);
    this.cb = new Uint32Array(k);
    this.rest = new Float32Array(k);
    this.kind = new Uint8Array(k);
    edges.forEach((e, i) => {
      this.ca[i] = e.a;
      this.cb[i] = e.b;
      this.kind[i] = e.kind;
      this.rest[i] = e.rest ?? dist(positions, e.a, e.b);
    });
    this.stats = { particles: this.n, constraints: k, substeps: 0, ms: 0, maxSpeed: 0, resets: 0 };
    // self-collision distance: a little under the shortest structural edge, so neighbours never fight it
    let minEdge = Infinity;
    for (let i = 0; i < k; i++) if (this.kind[i] === C.Stretch && this.rest[i] > 1e-5) minEdge = Math.min(minEdge, this.rest[i]);
    this.selfDist = Number.isFinite(minEdge) ? minEdge * 0.55 : 0;
    this.restPos = positions.slice();
    let ws = 0, wn = 0;
    for (let i = 0; i < this.n; i++) if (this.invMass[i] > 0) { ws += this.invMass[i]; wn++; }
    this.wMean = wn ? ws / wn : 1;
    this.hashCount = new Int32Array(2 * this.n + 1);
    this.hashIds = new Int32Array(this.n);
    this.baseInvMass = this.invMass.slice();
  }

  /** pin a particle where it is now (the Pin tool); it then follows setPin targets */
  pin(i: number) {
    if (i < 0 || i >= this.n) return;
    this.invMass[i] = 0;
    this.pinTarget.set(this.pos.subarray(i * 3, i * 3 + 3), i * 3);
  }

  /** release a pinned particle back to its own mass */
  unpin(i: number) {
    if (i < 0 || i >= this.n) return;
    this.invMass[i] = this.baseInvMass[i];
    const ix = i * 3;
    this.prev[ix] = this.pos[ix]; this.prev[ix + 1] = this.pos[ix + 1]; this.prev[ix + 2] = this.pos[ix + 2];
    this.vel[ix] = this.vel[ix + 1] = this.vel[ix + 2] = 0;
  }

  isPinned(i: number) { return this.invMass[i] === 0; }

  /** let two particles touch (a tack), or stop letting them */
  exemptPair(a: number, b: number, on: boolean) {
    const key = Math.min(a, b) * this.n + Math.max(a, b);
    if (on) this.exempt.add(key); else this.exempt.delete(key);
  }

  /**
   * Treat the current shape as the "flat" reference for self-collision. A garment sewn from separate pieces
   * calls this once its seams are closed, so particles on the two sides of a seam count as neighbours.
   */
  snapshotRest() { this.restPos.set(this.pos); }

  /** per-vertex normals from `tris` (winding decides which side is outside) */
  vertexNormals(): Float32Array | null {
    const t = this.tris;
    if (!t) return null;
    const n = (this.normals ??= new Float32Array(this.n * 3));
    n.fill(0);
    const p = this.pos;
    for (let q = 0; q < t.length; q += 3) {
      const a = t[q] * 3, b = t[q + 1] * 3, c = t[q + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
    }
    for (let i = 0; i < this.n; i++) {
      const k = i * 3, l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1;
      n[k] /= l; n[k + 1] /= l; n[k + 2] /= l;
    }
    return n;
  }

  /** mean length of the stretch edges (the mesh spacing) */
  spacing(): number {
    let s = 0, k = 0;
    for (let c = 0; c < this.ca.length; c++) if (this.kind[c] === C.Stretch) { s += this.rest[c]; k++; }
    return k ? s / k : 0.02;
  }

  /** back to the starting shape (the Reset button) */
  reset() {
    this.pos.set(this.initial);
    this.prev.set(this.initial);
    this.vel.fill(0);
    this.time = 0;
  }

  /** move a pinned particle (e.g. the waistband following the hips) */
  setPin(i: number, x: number, y: number, z: number) {
    this.pinTarget[i * 3] = x;
    this.pinTarget[i * 3 + 1] = y;
    this.pinTarget[i * 3 + 2] = z;
  }

  /**
   * Advance the simulation by dt seconds in `substeps` small steps.
   * Pinned particles move to their targets smoothly over the frame.
   */
  step(dt: number, env: SimEnv, colliders: Collider[], substeps = 10) {
    const t0 = now();
    dt = Math.min(Math.max(dt, 0), 1 / 20); // never jump more than 50 ms (tab switch, slow frame)
    if (dt === 0) return;
    const h = dt / substeps;
    const { pos, prev, vel, invMass, pinTarget, phys } = this;
    const n = this.n;
    const pinStart = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) if (invMass[i] === 0) pinStart.set(pos.subarray(i * 3, i * 3 + 3), i * 3);
    const damp = Math.max(0, 1 - phys.damping * h);
    const alphaS = phys.stretchCompliance / (h * h);
    const alphaH = phys.shearCompliance / (h * h);
    const alphaB = Math.max(0.5, phys.bendCompliance) * this.wMean;
    // drag acceleration per unit relative velocity: area / mass = 1 / density
    const dragK = phys.drag / phys.density;
    // layers underneath: their normals and a hash of their particles, once per frame (they move little within one)
    const layerData = this.under.map((u) => layerHash(u)).filter((x): x is LayerHash => !!x);

    for (let s = 1; s <= substeps; s++) {
      this.time += h;
      const gx = env.wind[0], gy = env.wind[1], gz = env.wind[2];
      // turbulence: two slow sine gusts, different per axis
      const tt = this.time;
      const gust = 1 + env.gust * (0.55 * Math.sin(tt * 1.3) + 0.35 * Math.sin(tt * 3.7 + 1.1));
      const wx = gx * gust, wy = gy * gust, wz = gz * gust + env.gust * 0.3 * Math.sin(tt * 2.3) * Math.hypot(gx, gz);
      // 1. predict
      for (let i = 0; i < n; i++) {
        const ix = i * 3;
        prev[ix] = pos[ix]; prev[ix + 1] = pos[ix + 1]; prev[ix + 2] = pos[ix + 2];
        if (invMass[i] === 0) {
          const k = s / substeps;
          pos[ix] = pinStart[ix] + (pinTarget[ix] - pinStart[ix]) * k;
          pos[ix + 1] = pinStart[ix + 1] + (pinTarget[ix + 1] - pinStart[ix + 1]) * k;
          pos[ix + 2] = pinStart[ix + 2] + (pinTarget[ix + 2] - pinStart[ix + 2]) * k;
          continue;
        }
        let vx = vel[ix], vy = vel[ix + 1], vz = vel[ix + 2];
        // air: drag towards the wind velocity (this is what makes light fabric fly and heavy fabric hang)
        const kd = Math.min(1, dragK * h);
        vx += (wx - vx) * kd; vy += (wy - vy) * kd - env.gravity * h; vz += (wz - vz) * kd;
        vx *= damp; vy *= damp; vz *= damp;
        vel[ix] = vx; vel[ix + 1] = vy; vel[ix + 2] = vz;
        pos[ix] += vx * h; pos[ix + 1] += vy * h; pos[ix + 2] += vz * h;
      }
      // 2. constraints (one XPBD pass per sub-step)
      const ca = this.ca, cb = this.cb, rest = this.rest, kind = this.kind;
      for (let c = 0; c < ca.length; c++) {
        const a = ca[c], b = cb[c];
        const wa = invMass[a], wb = invMass[b];
        const w = wa + wb;
        if (w === 0) continue;
        const ax = a * 3, bx = b * 3;
        const dx = pos[bx] - pos[ax], dy = pos[bx + 1] - pos[ax + 1], dz = pos[bx + 2] - pos[ax + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len < 1e-9) continue;
        const k = kind[c];
        const alpha = k === C.Stretch ? alphaS : k === C.Shear ? alphaH : alphaB;
        const lambda = -(len - rest[c]) / (w + alpha);
        const sx = (dx / len) * lambda, sy = (dy / len) * lambda, sz = (dz / len) * lambda;
        pos[ax] -= sx * wa; pos[ax + 1] -= sy * wa; pos[ax + 2] -= sz * wa;
        pos[bx] += sx * wb; pos[bx + 1] += sy * wb; pos[bx + 2] += sz * wb;
      }
      // 2b. seams and tacks
      const links = this.links;
      for (let c = 0; c < links.length; c++) {
        const L = links[c];
        const wa = invMass[L.a], wb = invMass[L.b];
        const w = wa + wb;
        if (w === 0) continue;
        const ax = L.a * 3, bx = L.b * 3;
        const dx = pos[bx] - pos[ax], dy = pos[bx + 1] - pos[ax + 1], dz = pos[bx + 2] - pos[ax + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len < 1e-9 || len <= L.rest) continue; // a seam pulls together; it never pushes apart
        const lambda = -(len - L.rest) / (w + L.compliance / (h * h));
        const sx = (dx / len) * lambda, sy = (dy / len) * lambda, sz = (dz / len) * lambda;
        pos[ax] -= sx * wa; pos[ax + 1] -= sy * wa; pos[ax + 2] -= sz * wa;
        pos[bx] += sx * wb; pos[bx + 1] += sy * wb; pos[bx + 2] += sz * wb;
      }
      // 3. collisions (body + floor), with friction; self-collision every third sub-step and on the last one
      if (this.selfCollision && this.selfDist > 0 && (s % 3 === 0 || s === substeps)) this.selfCollide();
      this.collide(colliders, env.floor);
      if (layerData.length && (s % 3 === 0 || s === substeps)) for (const L of layerData) this.layerCollide(L);
      // 4. velocity from the positional change (capped at 12 m/s: real garments never move faster, and a cap
      //    stops a single over-corrected particle from feeding energy back into the cloth)
      for (let i = 0; i < n; i++) {
        const ix = i * 3;
        let vx = (pos[ix] - prev[ix]) / h, vy = (pos[ix + 1] - prev[ix + 1]) / h, vz = (pos[ix + 2] - prev[ix + 2]) / h;
        const sp = vx * vx + vy * vy + vz * vz;
        if (sp > 144) { const k = 12 / Math.sqrt(sp); vx *= k; vy *= k; vz *= k; }
        vel[ix] = vx; vel[ix + 1] = vy; vel[ix + 2] = vz;
      }
    }
    // safety: a blown-up simulation never reaches the screen; it restarts from the rest shape
    let maxV = 0;
    for (let i = 0; i < n * 3; i++) {
      const v = vel[i];
      if (!Number.isFinite(v) || !Number.isFinite(pos[i])) { this.reset(); this.stats.resets++; break; }
      const av = Math.abs(v);
      if (av > maxV) maxV = av;
    }
    this.stats.substeps = substeps;
    this.stats.maxSpeed = maxV;
    this.stats.ms = now() - t0;
  }

  private collide(colliders: Collider[], floor: number) {
    const { pos, prev, invMass, phys } = this;
    const th = phys.thickness;
    const fr = phys.friction;
    for (let i = 0; i < this.n; i++) {
      if (invMass[i] === 0) continue;
      const ix = i * 3;
      for (const col of colliders) {
        let cx: number, cy: number, cz: number, r: number;
        if (col.kind === 'ring') {
          const y = pos[ix + 1];
          if (y < col.y0 || y > col.y1) continue;
          const R = col.r0 + ((col.r1 - col.r0) * (y - col.y0)) / (col.y1 - col.y0 || 1) + th;
          const ox = col.cx ?? 0, oz = col.cz ?? 0;
          const dx = pos[ix] - ox, dz = pos[ix + 2] - oz;
          const d = Math.hypot(dx, dz);
          if (d < R && d > 1e-9) {
            const nx = dx / d, nz = dz / d;
            pos[ix] = ox + nx * R; pos[ix + 2] = oz + nz * R;
            const mx = pos[ix] - prev[ix], my = pos[ix + 1] - prev[ix + 1], mz = pos[ix + 2] - prev[ix + 2];
            const mn = mx * nx + mz * nz;
            pos[ix] -= (mx - mn * nx) * fr; pos[ix + 1] -= my * fr; pos[ix + 2] -= (mz - mn * nz) * fr;
          }
          continue;
        }
        if (col.kind === 'box') {
          const th2 = th;
          const x = pos[ix], y = pos[ix + 1], z = pos[ix + 2];
          const lo = col.min, hi = col.max;
          if (x > lo[0] - th2 && x < hi[0] + th2 && y > lo[1] - th2 && y < hi[1] + th2 && z > lo[2] - th2 && z < hi[2] + th2) {
            // push out through the nearest face
            const d = [x - (lo[0] - th2), hi[0] + th2 - x, y - (lo[1] - th2), hi[1] + th2 - y, z - (lo[2] - th2), hi[2] + th2 - z];
            let k = 0;
            for (let q = 1; q < 6; q++) if (d[q] < d[k]) k = q;
            const axis = k >> 1, sign = k & 1 ? 1 : -1;
            pos[ix + axis] += sign * d[k];
            for (let a = 0; a < 3; a++) if (a !== axis) pos[ix + a] -= (pos[ix + a] - prev[ix + a]) * fr;
          }
          continue;
        }
        if (col.kind === 'sphere') { cx = col.c[0]; cy = col.c[1]; cz = col.c[2]; r = col.r; } else {
          // closest point on the capsule's segment
          const [ax, ay, az] = col.a, [bx, by, bz] = col.b;
          const ex = bx - ax, ey = by - ay, ez = bz - az;
          const ee = ex * ex + ey * ey + ez * ez || 1e-12;
          let t = ((pos[ix] - ax) * ex + (pos[ix + 1] - ay) * ey + (pos[ix + 2] - az) * ez) / ee;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          cx = ax + ex * t; cy = ay + ey * t; cz = az + ez * t; r = col.r;
        }
        const dx = pos[ix] - cx, dy = pos[ix + 1] - cy, dz = pos[ix + 2] - cz;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const R = r + th;
        if (d < R && d > 1e-9) {
          const nx = dx / d, ny = dy / d, nz = dz / d;
          pos[ix] = cx + nx * R; pos[ix + 1] = cy + ny * R; pos[ix + 2] = cz + nz * R;
          // friction: remove part of the sliding (tangential) motion of this step
          const mx = pos[ix] - prev[ix], my = pos[ix + 1] - prev[ix + 1], mz = pos[ix + 2] - prev[ix + 2];
          const mn = mx * nx + my * ny + mz * nz;
          const tx = mx - mn * nx, ty = my - mn * ny, tz = mz - mn * nz;
          pos[ix] -= tx * fr; pos[ix + 1] -= ty * fr; pos[ix + 2] -= tz * fr;
        }
      }
      if (pos[ix + 1] < floor + th) {
        pos[ix + 1] = floor + th;
        pos[ix] -= (pos[ix] - prev[ix]) * 0.8; pos[ix + 2] -= (pos[ix + 2] - prev[ix + 2]) * 0.8; // floor friction
      }
    }
  }

  /**
   * Particle-particle self-collision with a dense spatial hash (Müller, "Ten Minute Physics" #11):
   * any two particles closer than selfDist that were not already that close in the flat cloth are pushed apart,
   * so folds stack instead of passing through each other.
   */
  private selfCollide() {
    const { pos, prev, invMass, restPos } = this;
    const n = this.n, d = this.selfDist, d2 = d * d;
    const size = this.hashCount.length - 1;
    const cell = (x: number) => Math.floor(x / d);
    const hash = (xi: number, yi: number, zi: number) => Math.abs((xi * 92837111) ^ (yi * 689287499) ^ (zi * 283923481)) % size;
    const cnt = this.hashCount, ids = this.hashIds;
    cnt.fill(0);
    for (let i = 0; i < n; i++) cnt[hash(cell(pos[i * 3]), cell(pos[i * 3 + 1]), cell(pos[i * 3 + 2]))]++;
    let start = 0;
    for (let i = 0; i < size; i++) { start += cnt[i]; cnt[i] = start; }
    cnt[size] = start;
    for (let i = 0; i < n; i++) { const h = hash(cell(pos[i * 3]), cell(pos[i * 3 + 1]), cell(pos[i * 3 + 2])); ids[--cnt[h]] = i; }
    for (let i = 0; i < n; i++) {
      const wi = invMass[i];
      if (wi === 0) continue;
      const ix = i * 3;
      const cx = cell(pos[ix]), cy = cell(pos[ix + 1]), cz = cell(pos[ix + 2]);
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++)
          for (let oz = -1; oz <= 1; oz++) {
            const h = hash(cx + ox, cy + oy, cz + oz);
            for (let q = cnt[h]; q < cnt[h + 1]; q++) {
              const j = ids[q];
              if (j <= i) continue;
              const jx = j * 3;
              const dx = pos[jx] - pos[ix], dy = pos[jx + 1] - pos[ix + 1], dz = pos[jx + 2] - pos[ix + 2];
              const dd = dx * dx + dy * dy + dz * dz;
              if (dd >= d2 || dd < 1e-14) continue;
              // particles that are neighbours in the flat fabric are allowed to be close
              const rx = restPos[jx] - restPos[ix], ry = restPos[jx + 1] - restPos[ix + 1], rz = restPos[jx + 2] - restPos[ix + 2];
              const rd2 = rx * rx + ry * ry + rz * rz;
              if (rd2 < d2 * 4.84) continue;
              if (this.exempt.size && this.exempt.has(i * n + j)) continue;
              const wj = invMass[j];
              const w = wi + wj;
              if (w === 0) continue;
              const dist = Math.sqrt(dd);
              const corr = (d - dist) / (dist * w);
              // move prev with pos: the separation removes the overlap without adding velocity (no jitter)
              const ax = dx * corr * wi, ay = dy * corr * wi, az = dz * corr * wi;
              const bx = dx * corr * wj, by = dy * corr * wj, bz = dz * corr * wj;
              pos[ix] -= ax; pos[ix + 1] -= ay; pos[ix + 2] -= az; prev[ix] -= ax; prev[ix + 1] -= ay; prev[ix + 2] -= az;
              pos[jx] += bx; pos[jx + 1] += by; pos[jx + 2] += bz; prev[jx] += bx; prev[jx + 1] += by; prev[jx + 2] += bz;
            }
          }
    }
  }

  /**
   * Keep this cloth on the outer side of a cloth underneath it (one-way: the under layer is not pushed).
   * For each particle, the nearest under-particle's normal says which way is out; a particle closer than
   * layerGap to that surface (or behind it) moves out along the normal.
   */
  private layerCollide(L: LayerHash) {
    const { pos, prev, invMass } = this;
    const gap = this.layerGap + L.cloth.phys.thickness * 0.5;
    const r = L.cell, r2 = r * r;
    const up = L.cloth.pos, nrm = L.normals;
    for (let i = 0; i < this.n; i++) {
      if (invMass[i] === 0) continue;
      const ix = i * 3;
      const px = pos[ix], py = pos[ix + 1], pz = pos[ix + 2];
      const cx = Math.floor(px / r), cy = Math.floor(py / r), cz = Math.floor(pz / r);
      let best = -1, bestD = r2;
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++)
          for (let oz = -1; oz <= 1; oz++) {
            const h = L.hash(cx + ox, cy + oy, cz + oz);
            for (let q = L.cnt[h]; q < L.cnt[h + 1]; q++) {
              const j = L.ids[q] * 3;
              const dx = px - up[j], dy = py - up[j + 1], dz = pz - up[j + 2];
              const dd = dx * dx + dy * dy + dz * dz;
              if (dd < bestD) { bestD = dd; best = j; }
            }
          }
      if (best < 0) continue;
      const nx = nrm[best], ny = nrm[best + 1], nz = nrm[best + 2];
      const d = (px - up[best]) * nx + (py - up[best + 1]) * ny + (pz - up[best + 2]) * nz;
      // behind by more than one cell: a different part of the garment (e.g. the inside of the far side), leave it
      if (d >= gap || d < -r) continue;
      const k = gap - d;
      pos[ix] += nx * k; pos[ix + 1] += ny * k; pos[ix + 2] += nz * k;
      prev[ix] += nx * k * 0.5; prev[ix + 1] += ny * k * 0.5; prev[ix + 2] += nz * k * 0.5;
    }
  }

  /** count particle pairs closer than the self-collision distance that are far apart in the fabric (tests) */
  interpenetrations(): number {
    let bad = 0;
    const { pos, restPos } = this, d2 = (this.selfDist * 0.5) ** 2;
    for (let i = 0; i < this.n; i++)
      for (let j = i + 1; j < this.n; j++) {
        const dx = pos[j * 3] - pos[i * 3], dy = pos[j * 3 + 1] - pos[i * 3 + 1], dz = pos[j * 3 + 2] - pos[i * 3 + 2];
        if (dx * dx + dy * dy + dz * dz >= d2) continue;
        const rx = restPos[j * 3] - restPos[i * 3], ry = restPos[j * 3 + 1] - restPos[i * 3 + 1], rz = restPos[j * 3 + 2] - restPos[i * 3 + 2];
        if (rx * rx + ry * ry + rz * rz > this.selfDist ** 2 * 4.84) bad++;
      }
    return bad;
  }

  /** mean squared curvature along the mesh's bend constraints: how much the cloth folds (used by tests) */
  foldiness(): number {
    let s = 0, k = 0;
    for (let c = 0; c < this.ca.length; c++) {
      if (this.kind[c] !== C.Bend) continue;
      const d = dist(this.pos, this.ca[c], this.cb[c]);
      const r = this.rest[c];
      s += ((r - d) / r) ** 2;
      k++;
    }
    return k ? s / k : 0;
  }
}

/* ---------------------------------------------------------------- layers */
interface LayerHash { cloth: Cloth; normals: Float32Array; cell: number; cnt: Int32Array; ids: Int32Array; hash: (x: number, y: number, z: number) => number }
const hashStore = new WeakMap<Cloth, { cnt: Int32Array; ids: Int32Array }>();
function layerHash(u: Cloth): LayerHash | null {
  const normals = u.vertexNormals();
  if (!normals) return null;
  const n = u.n, p = u.pos;
  const cell = Math.max(0.008, u.spacing() * 1.5);
  let st = hashStore.get(u);
  if (!st) { st = { cnt: new Int32Array(2 * n + 1), ids: new Int32Array(n) }; hashStore.set(u, st); }
  const { cnt, ids } = st;
  const size = cnt.length - 1;
  const hash = (x: number, y: number, z: number) => Math.abs((x * 92837111) ^ (y * 689287499) ^ (z * 283923481)) % size;
  const hp = (i: number) => hash(Math.floor(p[i * 3] / cell), Math.floor(p[i * 3 + 1] / cell), Math.floor(p[i * 3 + 2] / cell));
  cnt.fill(0);
  for (let i = 0; i < n; i++) cnt[hp(i)]++;
  let start = 0;
  for (let i = 0; i < size; i++) { start += cnt[i]; cnt[i] = start; }
  cnt[size] = start;
  for (let i = 0; i < n; i++) ids[--cnt[hp(i)]] = i;
  return { cloth: u, normals, cell, cnt, ids, hash };
}

/* ---------------------------------------------------------------- builders */

/** grid edges for a (cols × rows) particle grid; wrapX joins the last column to the first (a tube) */
export function gridEdges(cols: number, rows: number, wrapX: boolean) {
  const e: { a: number; b: number; kind: 0 | 1 | 2 }[] = [];
  const id = (c: number, r: number) => r * cols + ((c + cols) % cols);
  const cmax = wrapX ? cols : cols - 1;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (c < cmax) e.push({ a: id(c, r), b: id(c + 1, r), kind: 0 });
      if (r < rows - 1) e.push({ a: id(c, r), b: id(c, r + 1), kind: 0 });
      if (c < cmax && r < rows - 1) {
        e.push({ a: id(c, r), b: id(c + 1, r + 1), kind: 1 });
        e.push({ a: id(c + 1, r), b: id(c, r + 1), kind: 1 });
      }
      if ((wrapX || c < cols - 2)) e.push({ a: id(c, r), b: id(c + 2, r), kind: 2 });
      if (r < rows - 2) e.push({ a: id(c, r), b: id(c, r + 2), kind: 2 });
    }
  return e;
}

/** triangle indices for a grid (wrapX = tube) */
export function gridTriangles(cols: number, rows: number, wrapX: boolean) {
  const idx: number[] = [];
  const id = (c: number, r: number) => r * cols + ((c + cols) % cols);
  const cmax = wrapX ? cols : cols - 1;
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cmax; c++) {
      const a = id(c, r), b = id(c + 1, r), d = id(c, r + 1), e = id(c + 1, r + 1);
      idx.push(a, d, b, b, d, e);
    }
  return idx;
}

/**
 * A skirt as a cloth tube cut from its pattern: the waist ring is the waist circumference and each ring below
 * has the circumference the pattern gives it (the kali flare). It starts held open as a cone; gravity and the
 * body then make the extra width fall into real folds. A small ripple seeds one fold per kali seam.
 */
export function buildSkirt(o: {
  rings: number; segs: number; waistY: number; waistR: number; hipR: number; hemR: number; length: number; kalis: number;
  phys: FabricPhysics;
}) {
  const { rings, segs, waistY, waistR, hipR, hemR, length, kalis } = o;
  const n = (rings + 1) * segs;
  const p = new Float32Array(n * 3);
  const radiusAt = (v: number) => (v < 0.2 ? waistR + (hipR - waistR) * Math.sin((v / 0.2) * Math.PI / 2) : hipR + (hemR - hipR) * Math.pow((v - 0.2) / 0.8, 1.1));
  // place the rings so the distance measured down the cloth (the slant) equals the pattern's skirt length
  const ys: number[] = [waistY];
  const seg = length / rings;
  for (let r = 1; r <= rings; r++) {
    const dr = radiusAt(r / rings) - radiusAt((r - 1) / rings);
    ys.push(ys[r - 1] - Math.sqrt(Math.max(seg * seg - dr * dr, seg * seg * 0.05)));
  }
  for (let r = 0; r <= rings; r++) {
    const v = r / rings;
    const rad = radiusAt(v);
    for (let s = 0; s < segs; s++) {
      const th = (s / segs) * Math.PI * 2;
      // godets: the hem carries extra fabric as soft waves, which gravity turns into the deep folds of a kali skirt
      const ripple = 1 + 0.085 * Math.pow(v, 1.3) * Math.cos(th * Math.max(10, kalis));
      const i = r * segs + s;
      p[i * 3] = Math.sin(th) * rad * ripple;
      p[i * 3 + 1] = ys[r];
      p[i * 3 + 2] = Math.cos(th) * rad * ripple;
    }
  }
  const edges = gridEdges(segs, rings + 1, true);
  const pins = Array.from({ length: segs }, (_, s) => s); // the waistband ring
  const area = ((2 * Math.PI * (waistR + hemR)) / 2 / segs) * (length / rings);
  const cloth = new Cloth(p, edges, pins, o.phys, area);
  return { cloth, cols: segs, rows: rings + 1, triangles: gridTriangles(segs, rings + 1, true), radiusAt };
}

/** a rectangular sheet (dupatta / pallu) hanging from its top row */
export function buildSheet(o: { cols: number; rows: number; width: number; length: number; top: (u: number) => Vec3; phys: FabricPhysics }) {
  const { cols, rows, width, length } = o;
  const p = new Float32Array(cols * rows * 3);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [x, y, z] = o.top(c / (cols - 1));
      const i = r * cols + c;
      p[i * 3] = x; p[i * 3 + 1] = y - (r / (rows - 1)) * length; p[i * 3 + 2] = z - r * 0.002;
    }
  const edges = gridEdges(cols, rows, false);
  // rest lengths come from the flat fabric, not the curved starting shape
  const dx = width / (cols - 1), dy = length / (rows - 1);
  for (const e of edges) {
    const ca = e.a % cols, ra = Math.floor(e.a / cols), cb = e.b % cols, rb = Math.floor(e.b / cols);
    (e as { rest?: number }).rest = Math.hypot((cb - ca) * dx, (rb - ra) * dy);
  }
  const pins = Array.from({ length: cols }, (_, c) => c);
  return { cloth: new Cloth(p, edges, pins, o.phys, dx * dy), cols, rows, triangles: gridTriangles(cols, rows, false) };
}

function dist(p: Float32Array, a: number, b: number) {
  return Math.hypot(p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]);
}
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
