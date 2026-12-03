/**
 * Real-time 3D garment stage (works on Android, iOS and Web through @react-three/fiber + expo-gl).
 *
 *  - Parametric avatar built from the shared Body measurements.
 *  - Kali skirt mesh generated from the Pattern (kali count, flare, length) with animated folds:
 *      drape  → gravity settle (damped spring)
 *      walk   → stride sway
 *      twirl  → centrifugal flare (radius grows with ω²)
 *  - Dupatta is a true Verlet mass-spring cloth (gravity, wind, stiffness from the Fabric's
 *    bending value, collision with the body/skirt).
 *  - Strain heatmap mode colours the mesh with the fit strain values.
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Design, Fabric, StrainPoint, strainColor } from './model';
import { partTexture } from './motifs';

export type Motion = 'drape' | 'walk' | 'twirl';
export type View3D = 'front' | 'back' | 'side' | '360';

export interface Garment3DProps {
  design: Design;
  motion: Motion;
  playing: boolean;
  view: View3D;
  yaw?: number; // extra user drag rotation (radians)
  heatmap?: StrainPoint[] | null;
  wireframe?: boolean;
  showAvatar?: boolean;
  showGarment?: boolean;
  wind?: number; // m/s
  restartKey?: number;
  onStats?: (s: { fps: number; frame: number; polys: number }) => void;
  background?: string;
}


/* ---------------------------------------------------------------- cloth shading */
/**
 * Physically based cloth: three.js "sheen" is the microfibre highlight real fabric shows at grazing angles
 * (velvet glow, silk lustre). Smooth fabrics get a tight bright sheen, matte cotton a broad soft one.
 */
function clothProps(f: Fabric, heat: boolean) {
  if (heat) return { roughness: 0.85, metalness: 0, sheen: 0, sheenRoughness: 1, sheenColor: '#ffffff', clearcoat: 0 } as const;
  const smooth = 1 - Math.min(1, Math.max(0, f.roughness));
  return {
    roughness: Math.min(1, f.roughness + 0.08),
    metalness: f.metallic * 0.45,
    sheen: 0.35 + smooth * 0.55,
    sheenRoughness: 0.85 - smooth * 0.5,
    sheenColor: new THREE.Color(f.color).lerp(new THREE.Color('#ffffff'), 0.55),
    clearcoat: smooth > 0.6 ? 0.12 : 0, // satin / silk surface gloss
    clearcoatRoughness: 0.6,
  };
}

/** Soft studio light from every side, so metallic zari and silk reflect something real (no image files needed). */
function StudioEnvironment({ intensity = 0.55 }: { intensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    let tex: THREE.Texture | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(gl);
      tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = tex;
      scene.environmentIntensity = intensity;
    } catch {
      // some mobile GPUs cannot build the environment map: the direct lights still light the scene
    }
    return () => { scene.environment = null; tex?.dispose(); pmrem?.dispose(); };
  }, [gl, scene, intensity]);
  return null;
}

/* ---------------------------------------------------------------- helpers */
function lathe(profile: [number, number][], segs = 48) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}
const cm = (v: number) => v / 100;

/* ---------------------------------------------------------------- avatar */
const DEFAULT_SKIN_3D = '#E5B58E';
const MANNEQUIN = '#E9EAEE';
/** A-pose arm angle (rad) shared by the avatar and sleeves */
const ARM_ANGLE = 0.52;

/** Leg radius profile [radius, y] from ankle (bottom) to hip (top). Shared by the avatar and the trousers. */
function legProfile(k: number, hipR: number, male: boolean, ease = 0, hem?: 'wide' | 'tight' | 'flare'): [number, number][] {
  const th = Math.min(hipR * 0.58, 0.1 * k) * (male ? 1.02 : 1);
  const pts: [number, number, number][] = [
    // y(k), skin radius(k units), trouser radius multiplier at that height by hem style
    [0.06, 0.03, 0], [0.12, 0.033, 0], [0.2, 0.046, 0], [0.3, 0.054, 0], [0.42, 0.05, 0], [0.5, 0.058, 0], [0.62, 0.08, 0], [0.74, 0.096, 0], [0.82, 0.1, 0],
  ];
  return pts.map(([y, r]) => {
    const rr = r * k * (th / (0.1 * k));
    let add = ease;
    if (hem === 'wide') add += Math.max(0, 0.5 - y) * 0.2 * k; // palazzo flare
    if (hem === 'flare') add += Math.max(0, 0.4 - y) * 0.12 * k;
    if (hem === 'tight') add = y < 0.3 ? ease * 0.3 : add;
    return [rr + add, y * k] as [number, number];
  });
}

function Avatar({ d, wire }: { d: Design; wire: boolean }) {
  const b = d.body;
  const male = d.sex === 'm';
  const mannequin = d.avatarStyle !== 'human';
  const skin = mannequin ? MANNEQUIN : d.skin ?? DEFAULT_SKIN_3D;
  const H = cm(b.height);
  const k = H / 1.65;
  const bustR = (cm(b.bust) / (2 * Math.PI)) * (male ? 1.0 : 1.05);
  const waistR = cm(b.waist) / (2 * Math.PI);
  const hipR = cm(b.hip) / (2 * Math.PI);
  const waistY = 1.02 * k;
  const sh = cm(b.shoulder) / 2;
  const torso = useMemo(
    () =>
      lathe(
        [
          [0.001, waistY - 0.22 * k],
          [hipR * 0.92, waistY - 0.2 * k],
          [hipR, waistY - 0.12 * k],
          [waistR * 1.04, waistY - 0.02 * k],
          [waistR, waistY + 0.04 * k],
          [bustR * (male ? 0.98 : 0.9), waistY + 0.16 * k],
          [bustR, waistY + 0.24 * k],
          [bustR * (male ? 1.02 : 0.95), waistY + 0.3 * k],
          [sh * 0.72, waistY + 0.38 * k],
          [0.06, waistY + 0.42 * k],
          [0.052, waistY + 0.5 * k],
          [0.001, waistY + 0.5 * k],
        ],
        56
      ),
    [bustR, waistR, hipR, waistY, k, sh, male]
  );
  const legGeo = useMemo(() => lathe(legProfile(k, hipR, male), 28), [k, hipR, male]);
  const skinMat = (
    mannequin
      ? <meshStandardMaterial color={skin} roughness={0.7} metalness={0} wireframe={wire} />
      : <meshPhysicalMaterial color={skin} roughness={0.58} sheen={0.55} sheenRoughness={0.55} sheenColor="#ffd8c2" clearcoat={0.08} wireframe={wire} />
  );
  const hair = male ? '#1d1511' : '#25160f';
  const upperL = cm(b.armLength) * 0.8;
  const foreL = cm(b.armLength) * 0.72;
  const r0 = (cm(b.bicep) / (2 * Math.PI)) * 0.98; // shoulder radius
  const r1 = r0 * 0.82; // elbow
  const r2 = r0 * 0.62; // wrist
  const headY = waistY + 0.6 * k;
  const hs = 0.105 * k;
  const legX = hipR * 0.46;
  return (
    <group>
      <mesh geometry={torso} castShadow scale={male ? [1.06, 1, 0.9] : [1, 1, 0.94]}>{skinMat}</mesh>
      {/* legs */}
      {[-1, 1].map((sgn) => (
        <mesh key={'l' + sgn} geometry={legGeo} position={[sgn * legX, 0, 0.005]} castShadow>{skinMat}</mesh>
      ))}
      {/* neck */}
      <mesh position={[0, waistY + 0.5 * k + 0.02, 0.005]} castShadow>
        <cylinderGeometry args={[0.046 * k * (male ? 1.18 : 1), 0.054 * k * (male ? 1.18 : 1), 0.1 * k, 20]} />
        {skinMat}
      </mesh>
      {/* head */}
      <group position={[0, headY + 0.02 * k, 0.008]}>
        <mesh castShadow scale={[0.86 * (male ? 1.05 : 1), 1.12, 0.98]}>
          <sphereGeometry args={[hs, 36, 28]} />
          {skinMat}
        </mesh>
        {/* jaw */}
        <mesh position={[0, -0.05 * k, 0.012 * k]} scale={[male ? 0.82 : 0.72, 0.78, 0.86]}>
          <sphereGeometry args={[hs, 28, 20]} />
          {skinMat}
        </mesh>
        {/* ears */}
        {!mannequin && [-1, 1].map((sgn) => (
          <mesh key={'e' + sgn} position={[sgn * hs * 0.86, -0.004, -0.005]} scale={[0.35, 0.75, 0.5]}>
            <sphereGeometry args={[hs * 0.28, 12, 10]} />
            {skinMat}
          </mesh>
        ))}
        {/* eyes + brows */}
        {!mannequin && [-1, 1].map((sgn) => (
          <group key={'ey' + sgn}>
            <mesh position={[sgn * hs * 0.34, 0.01 * k, hs * 0.9]} scale={[1.3, 0.8, 0.6]}>
              <sphereGeometry args={[hs * 0.12, 14, 10]} />
              <meshStandardMaterial color="#fbf7f2" roughness={0.3} />
            </mesh>
            <mesh position={[sgn * hs * 0.34, 0.01 * k, hs * 0.96]}>
              <sphereGeometry args={[hs * 0.065, 12, 10]} />
              <meshStandardMaterial color="#2a1a12" roughness={0.2} />
            </mesh>
            <mesh position={[sgn * hs * 0.34, 0.032 * k, hs * 0.92]} rotation={[0, 0, sgn * -0.12]} scale={[1, 0.22, 0.35]}>
              <sphereGeometry args={[hs * (male ? 0.22 : 0.19), 10, 8]} />
              <meshStandardMaterial color={hair} roughness={0.9} />
            </mesh>
          </group>
        ))}
        {/* nose + lips */}
        {!mannequin && <><mesh position={[0, -0.014 * k, hs * 1.0]} scale={[0.6, 1.1, 0.9]}>
          <sphereGeometry args={[hs * 0.13, 12, 10]} />
          {skinMat}
        </mesh>
        <mesh position={[0, -0.056 * k, hs * 0.9]} scale={[1.5, 0.45, 0.55]}>
          <sphereGeometry args={[hs * 0.13, 14, 10]} />
          <meshStandardMaterial color={male ? '#a8665a' : '#b5485a'} roughness={0.45} />
        </mesh></>}
        {!mannequin && <mesh position={[0, hs * (male ? 0.1 : 0.12), -hs * 0.08]} scale={[0.93 * (male ? 1.05 : 1), male ? 1.05 : 1.12, 1.0]}>
          <sphereGeometry args={[hs * 1.07, 32, 24, 0, Math.PI * 2, 0, male ? Math.PI * 0.46 : Math.PI * 0.58]} />
          <meshStandardMaterial color={hair} roughness={0.55} side={THREE.DoubleSide} wireframe={wire} />
        </mesh>}
        {!male && !mannequin && (
          <>
            <mesh position={[0, -hs * 1.15, -hs * 0.55]} scale={[0.95, 1.7, 0.45]}>
              <sphereGeometry args={[hs * 0.95, 24, 20]} />
              <meshStandardMaterial color={hair} roughness={0.55} wireframe={wire} />
            </mesh>
            <mesh position={[0, hs * 0.55, -hs * 0.95]}>
              <sphereGeometry args={[hs * 0.38, 18, 14]} />
              <meshStandardMaterial color={hair} roughness={0.55} wireframe={wire} />
            </mesh>
          </>
        )}
      </group>
      {/* arms: upper + forearm + hand, slightly bent */}
      {[-1, 1].map((sgn) => (
        <group key={sgn} position={[sgn * sh * 0.95, waistY + 0.36 * k, 0]} rotation={[0, 0, sgn * ARM_ANGLE]}>
          <mesh position={[0, -upperL / 2, 0]} castShadow>
            <cylinderGeometry args={[r0, r1, upperL, 20]} />
            {skinMat}
          </mesh>
          <mesh position={[0, -upperL, 0]}>
            <sphereGeometry args={[r1, 16, 12]} />
            {skinMat}
          </mesh>
          <group position={[0, -upperL, 0]} rotation={[-0.16, 0, sgn * -0.05]}>
            <mesh position={[0, -foreL / 2, 0]} castShadow>
              <cylinderGeometry args={[r1, r2, foreL, 18]} />
              {skinMat}
            </mesh>
            <mesh position={[0, -foreL - 0.045 * k, 0]} scale={[0.55, 1, 0.3]} castShadow>
              <sphereGeometry args={[0.052 * k, 16, 12]} />
              {skinMat}
            </mesh>
            <mesh position={[sgn * -0.026 * k, -foreL - 0.02 * k, 0.012 * k]} scale={[0.3, 0.8, 0.3]} rotation={[0, 0, sgn * 0.3]}>
              <sphereGeometry args={[0.03 * k, 10, 8]} />
              {skinMat}
            </mesh>
          </group>
        </group>
      ))}
      {/* feet / shoes */}
      {[-1, 1].map((sgn) => (
        <mesh key={'f' + sgn} position={[sgn * legX, 0.03 + cm(b.heel) * 0.3, 0.05]} scale={[1, 0.8, 1]} castShadow>
          <capsuleGeometry args={[0.032 * k, 0.12 * k, 6, 12]} />
          <meshStandardMaterial color={mannequin ? MANNEQUIN : male ? '#2b2b30' : '#6B1E2A'} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- trousers */
function Pants({ d, wire }: { d: Design; wire: boolean }) {
  const b = d.body;
  const male = d.sex === 'm';
  const k = cm(b.height) / 1.65;
  const hipR = cm(b.hip) / (2 * Math.PI);
  const waistR = cm(b.waist) / (2 * Math.PI);
  const waistY = 1.02 * k;
  const style = d.pants ?? 'straight';
  const color = d.pantsColor ?? d.fabrics.skirt.color;
  const f = d.fabrics.skirt;
  const legX = hipR * 0.46;
  const leg = useMemo(() => {
    const hem = style === 'palazzo' ? 'wide' : style === 'churidar' ? 'tight' : style === 'salwar' ? 'tight' : 'flare';
    const ease = style === 'palazzo' ? 0.022 * k : style === 'salwar' ? 0.04 * k : style === 'churidar' ? 0.004 * k : 0.012 * k;
    const prof = legProfile(k, hipR, male, ease, hem);
    if (style === 'salwar') for (let i = 3; i < prof.length; i++) prof[i][0] += 0.03 * k * (i / prof.length);
    return lathe(prof, 32);
  }, [style, k, hipR, male]);
  const hips = useMemo(
    () =>
      lathe([
        [0.001, waistY - 0.2 * k],
        [hipR * 1.0 + 0.008, waistY - 0.19 * k],
        [hipR * 1.03 + 0.008, waistY - 0.12 * k],
        [waistR + 0.012, waistY - 0.0 * k],
        [waistR + 0.012, waistY + 0.03 * k],
        [0.001, waistY + 0.03 * k],
      ], 48),
    [hipR, waistR, waistY, k]
  );
  const mat = <meshStandardMaterial color={color} roughness={f.roughness + 0.1} metalness={0} side={THREE.DoubleSide} wireframe={wire} />;
  return (
    <group>
      <mesh geometry={hips} castShadow>{mat}</mesh>
      {[-1, 1].map((sgn) => (
        <mesh key={sgn} geometry={leg} position={[sgn * legX, 0, 0.005]} castShadow>{mat}</mesh>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- blouse */
function Blouse({ d, heat, wire }: { d: Design; heat: StrainPoint[] | null; wire: boolean }) {
  const b = d.body;
  const k = cm(b.height) / 1.65;
  const ease = cm(d.pattern.ease);
  const bustR = cm(b.bust) / (2 * Math.PI) * 1.05 + 0.006 + ease / 6;
  const waistR = cm(b.waist) / (2 * Math.PI) + 0.006 + ease / 6;
  const waistY = 1.02 * k;
  const len = cm(d.pattern.blouseLength);
  const bottom = waistY + 0.38 * k - len;
  const geo = useMemo(
    () =>
      lathe([
        [waistR * 1.02, Math.max(bottom, waistY + 0.02)],
        [bustR * 0.92, waistY + 0.16 * k],
        [bustR, waistY + 0.24 * k],
        [bustR * 0.96, waistY + 0.3 * k],
        [cm(b.shoulder) / 2 * 0.76, waistY + 0.38 * k],
        [0.07, waistY + 0.415 * k],
      ], 64),
    [bustR, waistR, bottom, waistY, k, b.shoulder]
  );
  const f = d.fabrics.blouse;
  const tex = useMemo(() => (heat ? null : partTexture(d, 'blouse')), [d, heat]);
  const sleeveTex = useMemo(() => (heat ? null : partTexture(d, 'sleeve')), [d, heat]);
  let color = f.color;
  if (heat) {
    const max = Math.max(...heat.filter((h) => h.id !== 'skirt').map((h) => h.kpa));
    color = strainColor(max);
  }
  const sleeveLen = cm(d.pattern.sleeveLength) * 1.3;
  const sh = cm(b.shoulder) / 2;
  const armpitHeat = heat?.find((h) => h.id === 'armhole');
  return (
    <group>
      <mesh geometry={geo} castShadow>
        <meshPhysicalMaterial map={tex ?? undefined} color={tex ? '#ffffff' : color} {...clothProps(f, !!heat)} side={THREE.DoubleSide} wireframe={wire} />
      </mesh>
      {sleeveLen > 0.01 &&
        [-1, 1].map((sgn) => (
          <group key={sgn} position={[sgn * sh * 0.95, waistY + 0.36 * k, 0]} rotation={[0, 0, sgn * ARM_ANGLE]}>
            <mesh position={[0, -sleeveLen / 2 + 0.02, 0]} castShadow>
              <cylinderGeometry args={[cm(b.bicep) / (2 * Math.PI) * 1.18, cm(b.bicep) / (2 * Math.PI) * 1.12, sleeveLen, 24, 1, true]} />
              <meshPhysicalMaterial map={sleeveTex ?? undefined} color={armpitHeat ? strainColor(armpitHeat.kpa) : sleeveTex ? '#ffffff' : color} {...clothProps(f, !!heat)} side={THREE.DoubleSide} wireframe={wire} />
            </mesh>
          </group>
        ))}
      {/* zari neckline trim */}
      {!heat && d.trims.length > 0 && (
        <mesh position={[0, waistY + 0.385 * k, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.072, 0.006, 8, 48]} />
          <meshPhysicalMaterial color={f.zari} metalness={1} roughness={0.32} clearcoat={0.4} />
        </mesh>
      )}
    </group>
  );
}

/* ---------------------------------------------------------------- skirt */
const RINGS = 26;
const SEGS = 112;

function Skirt({ d, motion, timeRef, heat, wire }: { d: Design; motion: Motion; timeRef: React.MutableRefObject<number>; heat: StrainPoint[] | null; wire: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const b = d.body;
  const p = d.pattern;
  const k = cm(b.height) / 1.65;
  const waistY = 1.02 * k;
  const waistR = cm(b.waist) / (2 * Math.PI) + 0.012;
  const hipR = cm(b.hip) / (2 * Math.PI) + 0.02;
  const length = Math.min(cm(p.skirtLength) + cm(b.heel) * 0.4, waistY - 0.01);
  const hemR = hipR + 0.08 + p.flare * 0.42;
  const f = d.fabrics.skirt;
  const stiffness = f.bending / 100;

  const { geo, base, colorsArr } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = (RINGS + 1) * (SEGS + 1);
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const idx: number[] = [];
    for (let r = 0; r <= RINGS; r++)
      for (let s = 0; s <= SEGS; s++) {
        const i = r * (SEGS + 1) + s;
        uv[i * 2] = s / SEGS;
        uv[i * 2 + 1] = r / RINGS;
        if (r < RINGS && s < SEGS) {
          const a = i, bb = i + 1, c = i + SEGS + 1, dd = i + SEGS + 2;
          idx.push(a, c, bb, bb, c, dd);
        }
      }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return { geo: g, base: pos, colorsArr: col };
  }, []);

  // vertex colours are only used for the strain heatmap; the normal look comes from the fabric texture
  useMemo(() => {
    const c = new THREE.Color();
    const waistHeat = heat?.find((h) => h.id === 'waistband')?.kpa ?? 0;
    const flareHeat = heat?.find((h) => h.id === 'skirt')?.kpa ?? 0;
    for (let r = 0; r <= RINGS; r++)
      for (let s = 0; s <= SEGS; s++) {
        const i = r * (SEGS + 1) + s;
        const v = r / RINGS;
        if (heat) c.set(strainColor(waistHeat * (1 - v) * (1 - v) + flareHeat * v));
        else c.setRGB(1, 1, 1);
        colorsArr[i * 3] = c.r;
        colorsArr[i * 3 + 1] = c.g;
        colorsArr[i * 3 + 2] = c.b;
      }
    (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }, [heat, geo, colorsArr]);

  const spring = useRef({ x: 0.35, v: 0 }); // drape settle state
  const lastMotion = useRef(motion);
  const omega = useRef(0);

  useFrame((_s, dt) => {
    const t = timeRef.current;
    dt = Math.min(dt, 1 / 20);
    if (lastMotion.current !== motion) { lastMotion.current = motion; if (motion === 'drape') spring.current = { x: 0.35, v: 0 }; }
    // drape settle: damped spring towards 0 (stiffer fabric settles faster)
    const sp = spring.current;
    const kS = 18 + stiffness * 30, damp = 3.5 + stiffness * 3;
    sp.v += (-kS * sp.x - damp * sp.v) * dt;
    sp.x += sp.v * dt;
    // twirl angular velocity
    const targetW = motion === 'twirl' ? 7 : 0;
    omega.current += (targetW - omega.current) * Math.min(1, dt * 1.8);
    const w = omega.current;
    const centrifugal = (w * w) / 49; // 0..1
    const sway = motion === 'walk' ? Math.sin(t * 5.2) : 0;

    for (let r = 0; r <= RINGS; r++) {
      const v = r / RINGS;
      const y = waistY - v * length;
      const hipT = Math.min(1, v / 0.22);
      let rad = v < 0.22 ? waistR + (hipR - waistR) * Math.sin((hipT * Math.PI) / 2) : hipR + (hemR - hipR) * Math.pow((v - 0.22) / 0.78, 1.15);
      rad *= 1 + (motion === 'drape' ? sp.x * v * 0.6 : 0);
      rad += centrifugal * v * v * (0.55 - stiffness * 0.2);
      const lift = centrifugal * v * v * 0.28;
      const foldAmp = (0.012 + p.flare * 0.03) * v * (1 - centrifugal * 0.6);
      for (let s = 0; s <= SEGS; s++) {
        const i = r * (SEGS + 1) + s;
        const th = (s / SEGS) * Math.PI * 2 - w * t * 0.15 * v;
        const fold = Math.sin(th * p.kaliCount * 2) * foldAmp + Math.sin(th * p.kaliCount * 4 + v * 3) * foldAmp * 0.3;
        const rr = rad + fold;
        const swing = sway * v * v * 0.07;
        if (!heat) {
          // ambient occlusion in the folds: valleys between kalis are darker, crests catch the light;
          // the cloth just under the waistband sits in the blouse's shadow
          const crest = foldAmp > 0 ? fold / (foldAmp * 1.3) : 0;
          const ao = Math.min(1, 0.9 + crest * 0.1) * (1 - 0.12 * Math.max(0, 1 - v / 0.12));
          colorsArr[i * 3] = colorsArr[i * 3 + 1] = colorsArr[i * 3 + 2] = ao;
        }
        base[i * 3] = Math.sin(th) * rr + swing * 0.3;
        base[i * 3 + 1] = y + lift - Math.abs(Math.cos(th)) * 0.004 * v;
        base[i * 3 + 2] = Math.cos(th) * rr + swing;
      }
    }
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    if (!heat) (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    geo.computeVertexNormals();
    if (meshRef.current) meshRef.current.rotation.y = motion === 'twirl' ? meshRef.current.rotation.y + w * dt * 0.12 : 0;
  });

  const tex = useMemo(() => (heat ? null : partTexture(d, 'skirt')), [d, heat]);
  return (
    <mesh ref={meshRef} geometry={geo} castShadow receiveShadow>
      <meshPhysicalMaterial vertexColors map={tex ?? undefined} {...clothProps(f, !!heat)} side={THREE.DoubleSide} wireframe={wire} />
    </mesh>
  );
}

/* ---------------------------------------------------------------- dupatta (Verlet cloth) */
const CW = 12;
const CH = 30;

function Dupatta({ d, motion, wind, timeRef, wire, restartKey }: { d: Design; motion: Motion; wind: number; timeRef: React.MutableRefObject<number>; wire: boolean; restartKey: number }) {
  const b = d.body;
  const k = cm(b.height) / 1.65;
  const waistY = 1.02 * k;
  const shoulderY = waistY + 0.38 * k;
  const len = Math.min(cm(d.pattern.dupattaLength) * 0.55, 1.35);
  const wid = cm(d.pattern.dupattaWidth) * 0.42;
  const f = d.fabrics.dupatta;
  const sh = cm(b.shoulder) / 2;
  const restX = wid / (CW - 1);
  const restY = len / (CH - 1);
  const hipR = cm(b.hip) / (2 * Math.PI) + 0.06;
  const hemR = hipR + 0.08 + d.pattern.flare * 0.42;

  const sim = useMemo(() => {
    const n = CW * CH;
    const p = new Float32Array(n * 3);
    const prev = new Float32Array(n * 3);
    const pin: [number, number, number][] = [];
    for (let j = 0; j < CH; j++)
      for (let i = 0; i < CW; i++) {
        const id = j * CW + i;
        // worn over the back: top row runs across shoulders, behind the neck
        const u = i / (CW - 1);
        const x = (u - 0.5) * sh * 2.3;
        const z = -0.11 - Math.cos((u - 0.5) * Math.PI) * 0.02;
        p[id * 3] = x;
        p[id * 3 + 1] = shoulderY - j * restY;
        p[id * 3 + 2] = z - j * 0.004;
        if (j === 0) pin.push([x, shoulderY + 0.01, z]);
      }
    prev.set(p);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const uv = new Float32Array(CW * CH * 2);
    for (let j = 0; j < CH; j++)
      for (let i = 0; i < CW; i++) {
        uv[(j * CW + i) * 2] = i / (CW - 1);
        uv[(j * CW + i) * 2 + 1] = j / (CH - 1);
      }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx: number[] = [];
    for (let j = 0; j < CH - 1; j++)
      for (let i = 0; i < CW - 1; i++) {
        const a = j * CW + i;
        idx.push(a, a + CW, a + 1, a + 1, a + CW, a + CW + 1);
      }
    g.setIndex(idx);
    g.computeVertexNormals();
    return { p, prev, pin, g };
  }, [sh, shoulderY, restY, restartKey]);

  useFrame((_s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const { p, prev, pin, g } = sim;
    const t = timeRef.current;
    const gravity = -9.8 * (0.5 + f.gsm / 600);
    const windZ = -(wind * (0.6 + 0.4 * Math.sin(t * 1.7))) * 0.6 * (motion === 'walk' ? 1.6 : 1);
    const twirl = motion === 'twirl' ? 1 : 0;
    const damping = 0.985 - f.bending / 3000;
    const dt2 = dt * dt;
    for (let id = 0; id < CW * CH; id++) {
      const ix = id * 3;
      const x = p[ix], y = p[ix + 1], z = p[ix + 2];
      const vx = (x - prev[ix]) * damping;
      const vy = (y - prev[ix + 1]) * damping;
      const vz = (z - prev[ix + 2]) * damping;
      prev[ix] = x; prev[ix + 1] = y; prev[ix + 2] = z;
      // centrifugal outward push when twirling
      const rad = Math.hypot(x, z) || 1;
      const cf = twirl * 3.2;
      p[ix] = x + vx + ((x / rad) * cf) * dt2;
      p[ix + 1] = y + vy + gravity * dt2;
      p[ix + 2] = z + vz + (windZ + (z / rad) * cf) * dt2;
    }
    const stiffIters = 3 + Math.round(f.bending / 25);
    for (let it = 0; it < stiffIters; it++) {
      for (let j = 0; j < CH; j++)
        for (let i = 0; i < CW; i++) {
          const a = j * CW + i;
          if (i < CW - 1) satisfy(p, a, a + 1, restX);
          if (j < CH - 1) satisfy(p, a, a + CW, restY);
          if (i < CW - 1 && j < CH - 1) satisfy(p, a, a + CW + 1, Math.hypot(restX, restY));
        }
      // pins
      for (let i = 0; i < CW; i++) {
        p[i * 3] = pin[i][0]; p[i * 3 + 1] = pin[i][1]; p[i * 3 + 2] = pin[i][2];
      }
      // body / skirt collision (vertical capsule + cone)
      for (let id = CW; id < CW * CH; id++) {
        const ix = id * 3;
        const y = p[ix + 1];
        let minR: number;
        if (y > waistY) minR = 0.16; // torso & back
        else {
          const v = Math.min(1, (waistY - y) / (waistY * 0.95));
          minR = hipR + (hemR - hipR) * v + 0.02;
        }
        const rr = Math.hypot(p[ix], p[ix + 2]);
        if (rr < minR) {
          const s = minR / (rr || 1);
          p[ix] *= s; p[ix + 2] *= s;
        }
        if (p[ix + 1] < 0.01) p[ix + 1] = 0.01;
      }
    }
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    g.computeVertexNormals();
  });

  const tex = useMemo(() => partTexture(d, 'dupatta'), [d]);
  return (
    <mesh geometry={sim.g} castShadow>
      <meshPhysicalMaterial map={tex} color="#ffffff" {...clothProps(f, false)} transparent opacity={Math.max(0.35, f.opacity / 100)} depthWrite={false} side={THREE.DoubleSide} wireframe={wire} />
    </mesh>
  );
}

function satisfy(p: Float32Array, a: number, b: number, rest: number) {
  const ax = a * 3, bx = b * 3;
  const dx = p[bx] - p[ax], dy = p[bx + 1] - p[ax + 1], dz = p[bx + 2] - p[ax + 2];
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
  const diff = ((dist - rest) / dist) * 0.5;
  p[ax] += dx * diff; p[ax + 1] += dy * diff; p[ax + 2] += dz * diff;
  p[bx] -= dx * diff; p[bx + 1] -= dy * diff; p[bx + 2] -= dz * diff;
}

/* ---------------------------------------------------------------- rig & stage */
function Stage(props: Garment3DProps) {
  const { design: d, motion, playing, view, yaw = 0, heatmap, wireframe = false, showAvatar = true, showGarment = true, wind = 1.2, onStats, restartKey = 0 } = props;
  const group = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const auto = useRef(0);
  const stats = useRef({ frames: 0, acc: 0, fps: 60 });
  const baseYaw = { front: 0, back: Math.PI, side: Math.PI / 2, '360': 0 }[view];
  const { camera, size } = useThree();
  useEffect(() => {
    // frame the full figure (1.75 m incl. head) regardless of viewport aspect ratio
    const aspect = size.width / Math.max(1, size.height);
    const dist = aspect < 0.8 ? 5.0 : 4.3;
    camera.position.set(0, 0.95, dist);
    camera.lookAt(0, 0.82, 0);
  }, [camera, size.width, size.height]);

  useFrame((state, dt) => {
    if (playing) timeRef.current += dt;
    if (view === '360') auto.current += dt * 0.6;
    else auto.current = 0;
    if (group.current) {
      const target = baseYaw + yaw + auto.current;
      group.current.rotation.y += (target - group.current.rotation.y) * Math.min(1, dt * 8);
    }
    const st = stats.current;
    st.frames++;
    st.acc += dt;
    if (st.acc > 0.5) {
      st.fps = Math.round(st.frames / st.acc);
      st.frames = 0;
      st.acc = 0;
      onStats?.({ fps: st.fps, frame: Math.floor((timeRef.current * 30) % 120), polys: state.gl.info.render.triangles });
    }
  });

  const hide = (id: string) => d.hidden.includes(id);
  useEffect(() => {
    group.current?.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  });
  return (
    <group ref={group}>
      {showAvatar && <Avatar d={d} wire={wireframe} />}
      {showGarment && !hide('blouse') && <Blouse d={d} heat={heatmap ?? null} wire={wireframe} />}
      {showGarment && d.pants && d.pants !== 'none' && !hide('skirt') && <Pants d={d} wire={wireframe} />}
      {showGarment && d.type !== 'blouse' && !hide('skirt') && <Skirt d={d} motion={motion} timeRef={timeRef} heat={heatmap ?? null} wire={wireframe} />}
      {showGarment && !hide('dupatta') && !heatmap && (
        <Dupatta key={restartKey} d={d} motion={playing ? motion : 'drape'} wind={playing ? wind : 0} timeRef={timeRef} wire={wireframe} restartKey={restartKey} />
      )}
    </group>
  );
}

export default function Garment3D(props: Garment3DProps) {
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      camera={{ position: [0, 1.0, 3.4], fov: 36 }}
      style={{ flex: 1, backgroundColor: props.background ?? '#EDEBE6' }}
    >
      <color attach="background" args={[props.background ?? '#EDEBE6']} />
      <StudioEnvironment />
      <hemisphereLight args={['#fffaf0', '#cfc6b8', 0.45]} />
      {/* key light: warm, high front-right, soft shadows */}
      <directionalLight
        position={[2.2, 4.2, 3]} intensity={1.7} color="#fff4e6" castShadow
        shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={4}
        shadow-camera-left={-1.4} shadow-camera-right={1.4} shadow-camera-top={2.2} shadow-camera-bottom={-0.2} shadow-camera-near={0.5} shadow-camera-far={12}
      />
      {/* fill (cool, left) and rim (warm, behind) lights separate the figure from the background */}
      <directionalLight position={[-3, 2, 1.5]} intensity={0.45} color="#e6eeff" />
      <directionalLight position={[0, 3, -4]} intensity={0.8} color="#ffe2c6" />
      <gridHelper args={[6, 30, '#cdc7bc', '#e0dbd3']} position={[0, 0, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <circleGeometry args={[1.4, 64]} />
        <shadowMaterial opacity={0.22} />
      </mesh>
      <Stage {...props} />
    </Canvas>
  );
}
