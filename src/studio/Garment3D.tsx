/**
 * Real-time 3D garment stage (works on Android, iOS and Web through @react-three/fiber + expo-gl).
 *
 *  - Parametric avatar built from the shared Body measurements.
 *  - Skirt and dupatta are real cloth simulations (XPBD, src/studio/physics/cloth.ts): the skirt is cut
 *    from the pattern (kali count, flare, length) and pinned at the waist; the folds, the swing when walking
 *    and the flare when twirling all come from the physics, the fabric's weight and stiffness, and collision
 *    with the moving body (src/studio/physics/rig.ts). No keyframed or procedural cloth animation.
 *  - Strain heatmap mode colours the mesh with the fit strain values.
 */
import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import * as PathTracer from 'three-gpu-pathtracer';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildPieces, Design, Fabric, StrainPoint, strainColor } from './model';
import { blouseOutlines, buildSewnBlouse, tack } from './physics/sew';
import { partTexture } from './motifTexture';
import { BlouseConstruction, SleeveConstruction } from './Construction3D';
import { fabricNormal, weaveOf } from './weave';
import { buildSheet, buildSkirt, Cloth, Collider, fabricPhysics, FabricPhysics, Vec3 } from './physics/cloth';
import { Accessory, ACCESSORY_KINDS, buildRope, chainPhysics, METALS, samplePath } from './accessories';
import { clearLive, registerLive } from './export/live';
import { DEFAULT_RENDER, RenderSettings, cameraFor, rigOf, rotateY } from './render';
import { BodyDims, bodyColliders, bodyDims, Clip, clipAt, DEFAULT_SIM, hipJointY, kneeY, newPose, petticoatShape, Pose, PoseKey, SHEET_GRID, SimSettings, simEnv, SKIRT_GRID, stepPose, stool, SUBSTEPS, toStage } from './physics/rig';
import { artScale as artScaleOf } from './drawingTexture';
import { realHairGeometry, realHeadGeometry, realHeadInfo } from './realHead';
import { hasRealBody, realBodyMesh } from './realBody';
import { footGeometry, forearmGeometry, handGeometry, headGeometry, legGeometry, neckGeometry, torsoGeometry, upperArmGeometry } from './humanGeo';
export type { Clip } from './physics/rig';
export type { SimSettings } from './physics/rig';

export type Motion = 'drape' | 'walk' | 'twirl' | 'turn' | 'sit' | 'runway';
export type View3D = 'front' | 'back' | 'side' | '360';

export interface SimStatsOut { fps: number; frame: number; polys: number; time?: number; clip?: number; particles?: number; simMs?: number; substeps?: number; constraints?: number }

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
  wind?: number; // m/s (shorthand for sim.wind)
  /** cloth simulation settings (the Simulation panel); defaults to DEFAULT_SIM */
  sim?: Partial<SimSettings>;
  /** a motion timeline that loops; overrides `motion` while set */
  sequence?: Clip[];
  /** custom pose timeline (Pose studio); overrides motion and sequence */
  poseKeys?: PoseKey[];
  restartKey?: number;
  onStats?: (s: SimStatsOut) => void;
  background?: string;
  /** Render Studio: lighting rig, exposure, camera framing, turntable speed */
  render?: Partial<RenderSettings>;
  /** 3D garment tools on the sewn blouse: pin a point where it is, or tack two points together */
  clothTool?: ClothTool;
  /** called after a pin or tack is placed, with a short description */
  onToolUse?: (msg: string) => void;
  /** live 2D drawing: transparent SVGs of the front / back drawing layers, projected onto the garment */
  drawing?: { front?: string; back?: string; strength?: number };
}

export type ClothTool = 'off' | 'pin' | 'tack';

/* ---------------------------------------------------------------- live 2D drawing ("ink") */
/**
 * The 2D drawing layers are projected onto every garment surface in the body's own frame: front-facing
 * cloth takes the front drawing, back-facing cloth the back drawing (mirrored, as seen from behind).
 * Because the projection follows the body (turn, walk, twirl), a line drawn on the skirt stays on the skirt.
 */
interface InkUniforms {
  uInkF: { value: THREE.Texture };
  uInkB: { value: THREE.Texture };
  uInkOn: { value: number };
  uInkScale: { value: number };
  uInkBody: { value: THREE.Matrix4 };
}
const blankTex = (() => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
})();
const InkCtx = createContext<InkUniforms | null>(null);

const INK_VERT_DECL = 'uniform mat4 uInkBody;\nvarying vec3 vInkP;\nvarying vec3 vInkN;\n';
const INK_VERT = `
  vec4 inkW = modelMatrix * vec4(transformed, 1.0);
  vInkP = (uInkBody * inkW).xyz;
  vInkN = normalize(mat3(uInkBody) * normalize(mat3(modelMatrix) * objectNormal));
`;
const INK_FRAG_DECL = 'uniform sampler2D uInkF;\nuniform sampler2D uInkB;\nuniform float uInkOn;\nuniform float uInkScale;\nvarying vec3 vInkP;\nvarying vec3 vInkN;\n'
  + 'vec4 inkAt(sampler2D t, vec2 uv) { vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0)); return texture2D(t, clamp(uv, 0.0, 1.0)) * inside.x * inside.y; }\n';
const INK_FRAG = `
  if (uInkOn > 0.0) {
    float inkV = 1.0 - (778.0 - vInkP.y / uInkScale) / 800.0;
    vec4 inkF = inkAt(uInkF, vec2((300.0 + vInkP.x / uInkScale) / 600.0, inkV));
    vec4 inkB = inkAt(uInkB, vec2((300.0 - vInkP.x / uInkScale) / 600.0, inkV));
    float wF = smoothstep(-0.2, 0.25, vInkN.z) * inkF.a * uInkOn;
    float wB = smoothstep(-0.2, 0.25, -vInkN.z) * inkB.a * uInkOn;
    diffuseColor.rgb = mix(diffuseColor.rgb, inkF.rgb, clamp(wF, 0.0, 1.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, inkB.rgb, clamp(wB, 0.0, 1.0));
  }
`;

/** material props that add the live drawing to a cloth material (or nothing when no drawing is shown) */
function useInk(): { onBeforeCompile?: (sh: THREE.WebGLProgramParametersWithUniforms) => void; customProgramCacheKey?: () => string } {
  const u = useContext(InkCtx);
  return useMemo(() => {
    if (!u) return {};
    return {
      customProgramCacheKey: () => 'dm-ink-v1',
      onBeforeCompile: (sh: THREE.WebGLProgramParametersWithUniforms) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = INK_VERT_DECL + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + INK_VERT);
        sh.fragmentShader = INK_FRAG_DECL + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + INK_FRAG);
      },
    };
  }, [u]);
}

/** rasterise a drawing SVG into a texture (web); native builds keep the 3D window without the overlay */
function useInkTexture(svg: string | undefined): THREE.Texture | null {
  const [tex, setTex] = React.useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!svg || typeof document === 'undefined' || typeof Image === 'undefined') { setTex(null); return; }
    let dead = false;
    const img = new Image();
    img.onload = () => {
      if (dead) return;
      const c = document.createElement('canvas');
      c.width = img.width || 1024;
      c.height = img.height || 1365;
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      setTex((old) => { old?.dispose(); return t; });
    };
    img.onerror = () => { if (!dead) setTex(null); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return () => { dead = true; };
  }, [svg]);
  useEffect(() => () => { tex?.dispose(); }, [tex]);
  return tex;
}

/** keeps the projection locked to the body: world → body frame, updated every frame */
function InkTracker({ u, dims }: { u: InkUniforms; dims: BodyDims }) {
  const g = useRef<THREE.Group>(null);
  useEffect(() => { u.uInkScale.value = artScaleOf(dims.waistY); }, [u, dims.waistY]);
  useFrame(() => {
    if (!g.current) return;
    g.current.updateWorldMatrix(true, false);
    u.uInkBody.value.copy(g.current.matrixWorld).invert();
  });
  return <group ref={g} />;
}


/* ---------------------------------------------------------------- cloth shading */
/**
 * Physically based cloth: three.js "sheen" is the microfibre highlight real fabric shows at grazing angles
 * (velvet glow, silk lustre). Smooth fabrics get a tight bright sheen, matte cotton a broad soft one.
 */
/**
 * Physically based fabric: cloth is not metal or plastic. Base roughness stays high, the soft highlight comes
 * from sheen (fibres catching grazing light — strong on velvet and silk), and zari shows a little metallic glint.
 * The woven surface detail (normal map) is added per garment with fabricNormal().
 */
function clothProps(f: Fabric, heat: boolean) {
  if (heat) return { roughness: 0.85, metalness: 0, sheen: 0, sheenRoughness: 1, sheenColor: '#ffffff', clearcoat: 0 } as const;
  const w = weaveOf(f);
  const smooth = 1 - Math.min(1, Math.max(0, f.roughness));
  const base = new THREE.Color(f.color);
  return {
    roughness: w === 'satin' ? 0.42 + f.roughness * 0.3 : w === 'leather' ? 0.5 : 0.62 + f.roughness * 0.35,
    metalness: Math.min(0.25, f.metallic * 0.22),
    sheen: w === 'velvet' ? 1 : w === 'satin' ? 0.6 : 0.25 + smooth * 0.25,
    sheenRoughness: w === 'velvet' ? 0.45 : w === 'satin' ? 0.35 : 0.7,
    sheenColor: w === 'velvet' ? base.clone().lerp(new THREE.Color('#ffffff'), 0.25) : base.clone().lerp(new THREE.Color('#ffffff'), 0.2),
    clearcoat: 0,
    specularIntensity: w === 'satin' ? 0.6 : w === 'leather' ? 0.5 : 0.25,
  };
}

/** Soft studio light from every side, so metallic zari and silk reflect something real (no image files needed). */
function StudioEnvironment({ intensity = 0.9 }: { intensity?: number }) {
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
const MANNEQUIN = '#D8D5D0'; // matte fashion mannequin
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

/** an eyeball for the realistic head: white, coloured iris, pupil and a wet cornea, looking straight ahead */
function RealEye({ c, r, iris }: { c: [number, number, number]; r: number; iris: string }) {
  const cap = (t: number): [number, number, number, number, number, number, number] => [1, 32, 16, 0, Math.PI * 2, 0, t];
  return (
    <group position={c}>
      <mesh scale={r}><sphereGeometry args={[1, 32, 24]} /><meshPhysicalMaterial color="#e9e2da" roughness={0.25} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={r * 1.004}><sphereGeometry args={cap(0.55)} /><meshPhysicalMaterial color={iris} roughness={0.35} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={r * 1.008}><sphereGeometry args={cap(0.21)} /><meshStandardMaterial color="#050403" roughness={0.3} /></mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={r * 1.03}><sphereGeometry args={cap(0.6)} /><meshPhysicalMaterial color="#ffffff" transparent opacity={0.06} roughness={0.02} clearcoat={1} clearcoatRoughness={0.02} depthWrite={false} /></mesh>
    </group>
  );
}

/** the realistic head (real face, painted brows and lips, scalp hair), scaled to the figure and set on the neck */
function RealHead({ male, k, hs, skin, hairColor, hairStyle, iris, wire, skinProps }: { male: boolean; k: number; hs: number; skin: string; hairColor: string; hairStyle: string; iris: string; wire: boolean; skinProps: Record<string, unknown> }) {
  const kind = male ? 'male' : 'female';
  const info = realHeadInfo(kind);
  const sc = (1.65 * k) / info.height;
  const head = useMemo(() => realHeadGeometry(kind, skin, hairColor), [kind, skin, hairColor]);
  const hair = useMemo(() => realHairGeometry(kind, hairStyle === 'long'), [kind, hairStyle]);
  const sheen = '#' + new THREE.Color(hairColor).lerp(new THREE.Color('#c9a27a'), 0.45).getHexString();
  const hairMat = <meshPhysicalMaterial color={hairColor} roughness={0.45} sheen={1} sheenRoughness={0.35} sheenColor={sheen} side={THREE.DoubleSide} wireframe={wire} />;
  // eye level matches the sculpted head's; the skull base sits over the neck
  const eyeY = 0.04 * hs;
  return (
    <group>
      <group position={[0, eyeY, -info.neck[2] * sc]} scale={sc}>
        <mesh geometry={head} castShadow><meshPhysicalMaterial vertexColors {...skinProps} wireframe={wire} /></mesh>
        {info.eyes.map((e, i) => <RealEye key={i} c={e.c} r={e.r * 0.98} iris={iris} />)}
        <mesh geometry={hair} castShadow>{hairMat}</mesh>
        {!male && hairStyle === 'bun' && (
          <mesh position={info.bun} scale={[0.062, 0.05, 0.048]} castShadow><sphereGeometry args={[1, 32, 24]} />{hairMat}</mesh>
        )}
      </group>
    </group>
  );
}

/** the realistic body (realBody.ts), fitted to the rig and measurements; its bones follow the same pose as ArmPivot / LegPivot */
function RealBody({ fit, material }: { fit: Parameters<typeof realBodyMesh>[0]; material: THREE.Material }) {
  const sim = useContext(SimCtx);
  const body = useMemo(() => realBodyMesh(fit, material), [fit, material]);
  useEffect(() => () => body.mesh.geometry.dispose(), [body]);
  useFrame(() => {
    const p = sim?.pose.current;
    const { upL, upR, thL, shL, thR, shR } = body.bones;
    upL.rotation.set(-(p?.armsFwd?.[0] ?? 0), 0, ARM_ANGLE + (p?.arms?.[0] ?? 0), 'XZY');
    upR.rotation.set(-(p?.armsFwd?.[1] ?? 0), 0, -(ARM_ANGLE + (p?.arms?.[1] ?? 0)), 'XZY');
    thL.rotation.x = -(p?.legs[1] ?? 0); shL.rotation.x = p?.knees[1] ?? 0;
    thR.rotation.x = -(p?.legs[0] ?? 0); shR.rotation.x = p?.knees[0] ?? 0;
  });
  return <primitive object={body.mesh} />;
}

function Avatar({ d, wire }: { d: Design; wire: boolean }) {
  const b = d.body;
  const male = d.sex === 'm';
  // a realistic person is the default; the dress-form mannequin is one tap away in the Avatar panel
  const mannequin = d.avatarStyle === 'mannequin';
  const skin = mannequin ? MANNEQUIN : d.skin ?? DEFAULT_SKIN_3D;
  const hairColor = d.hairColor ?? (male ? '#1d1511' : '#1f140e');
  const hairStyle = d.hairStyle ?? (male ? 'short' : 'long');
  const H = cm(b.height);
  const k = H / 1.65;
  const bustR = (cm(b.bust) / (2 * Math.PI)) * (male ? 1.0 : 1.05);
  const waistR = cm(b.waist) / (2 * Math.PI);
  const hipR = cm(b.hip) / (2 * Math.PI);
  const waistY = 1.02 * k;
  const sh = cm(b.shoulder) / 2;
  const torso = useMemo(() => torsoGeometry({ waistY, k, bustR, waistR, hipR, sh, male }), [bustR, waistR, hipR, waistY, k, sh, male]);
  const neck = useMemo(() => neckGeometry(waistY + 0.41 * k, k, male), [waistY, k, male]);
  // skin legs: same girths as the shared leg profile, with a real calf, knee and full upper thigh
  const legProf = useMemo(() => {
    const th = legProfile(k, hipR, male).slice(-1)[0][0];
    const pts: [number, number][] = [[0.04, 0.028], [0.1, 0.03], [0.2, 0.045], [0.31, 0.058], [0.4, 0.05], [0.46, 0.053], [0.52, 0.06], [0.62, 0.076], [0.74, 0.087], [0.82, 0.09], [0.9, 0.088]];
    return pts.map(([y, r]) => [r * th * 10, y * k] as [number, number]);
  }, [k, hipR, male]);
  const [shinGeo, thighGeo] = useMemo(() => splitProfile(legProf, 0.45 * k).map((pr) => legGeometry(pr)), [legProf, k]);
  const kneeR = splitProfile(legProf, 0.45 * k)[0].slice(-1)[0][0];
  const upperL = cm(b.armLength) * 0.8;
  const foreL = cm(b.armLength) * 0.72;
  const r0 = (cm(b.bicep) / (2 * Math.PI)) * 0.98; // shoulder radius
  const r1 = r0 * 0.78; // elbow
  const r2 = r0 * 0.56; // wrist
  const upperGeo = useMemo(() => upperArmGeometry(upperL, r0, r1), [upperL, r0, r1]);
  const foreGeo = useMemo(() => forearmGeometry(foreL, r1, r2), [foreL, r1, r2]);
  const hands = useMemo(() => [handGeometry(k, -1), handGeometry(k, 1)], [k]);
  const headY = waistY + 0.555 * k; // chin sits just above the collarbones, as on a real 1.65 m figure
  const hs = 0.105 * k;
  const head = useMemo(() => headGeometry(hs, male), [hs, male]);
  const foot = useMemo(() => footGeometry(k, cm(b.heel) * (male ? 0.4 : 0.8)), [k, b.heel, male]);
  // skin: soft sheen with a warm red edge (how light scatters under real skin), low clearcoat for the natural oil
  const skinMat = mannequin
    ? <meshPhysicalMaterial color={skin} roughness={0.55} metalness={0} sheen={0.3} sheenRoughness={0.6} sheenColor="#ffffff" clearcoat={0.15} clearcoatRoughness={0.4} wireframe={wire} />
    : <meshPhysicalMaterial color={skin} roughness={0.52} metalness={0} sheen={0.45} sheenRoughness={0.75} sheenColor="#ff8f78" clearcoat={0.06} clearcoatRoughness={0.45} specularIntensity={0.45} wireframe={wire} />;
  const shoeMat = <meshPhysicalMaterial color={mannequin ? MANNEQUIN : male ? '#26262b' : '#5E1A26'} roughness={male ? 0.35 : 0.42} clearcoat={0.5} clearcoatRoughness={0.25} />;
  const legX = hipR * 0.46;
  const headProps = { roughness: 0.5, metalness: 0, sheen: 0.45, sheenRoughness: 0.75, sheenColor: '#ff8f78', clearcoat: 0.05, clearcoatRoughness: 0.45, specularIntensity: 0.4 };
  const head3D = (
    <group position={[0, headY + 0.02 * k, 0.012]}>
      {mannequin ? (
        <mesh geometry={head} castShadow>{skinMat}</mesh>
      ) : (
        <RealHead male={male} k={k} hs={hs} skin={skin} hairColor={hairColor} hairStyle={hairStyle} iris={d.eyeColor ?? '#4a2b18'} wire={wire} skinProps={headProps} />
      )}
    </group>
  );
  // a real anatomical body under the real head (women for now); the dress form keeps its sculpted parts
  const real = !mannequin && hasRealBody(male ? 'male' : 'female');
  const bodyMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: skin, vertexColors: true, roughness: 0.52, metalness: 0, sheen: 0.2, sheenRoughness: 0.75, sheenColor: new THREE.Color('#e8a090'), clearcoat: 0.06, clearcoatRoughness: 0.45, specularIntensity: 0.45 }), [skin]);
  useEffect(() => () => bodyMat.dispose(), [bodyMat]);
  useEffect(() => { bodyMat.wireframe = wire; }, [bodyMat, wire]);
  const fit = useMemo(() => {
    if (!real) return null;
    const info = realHeadInfo('female');
    const sc = (1.65 * k) / info.height;
    const eye: [number, number, number] = [0, headY + 0.02 * k + 0.04 * hs, 0.012 - info.neck[2] * sc];
    return { k, eye, sc, waistY, sh, legX, hipJointY: 0.82 * k, kneeY: 0.45 * k, upperL, foreL, armAngle: ARM_ANGLE, armR: [r0, r1, r2] as [number, number, number], torso };
  }, [real, k, headY, hs, waistY, sh, legX, upperL, foreL, r0, r1, r2, torso]);
  if (real && fit) {
    return (
      <group>
        <RealBody fit={fit} material={bodyMat} />
        {head3D}
      </group>
    );
  }
  return (
    <group>
      <mesh geometry={torso} castShadow receiveShadow>{skinMat}</mesh>
      {/* legs */}
      {[-1, 1].map((sgn) => (
        <LegPivot key={'l' + sgn} side={sgn < 0 ? 0 : 1} x={sgn * legX} lower={
          <>
            <mesh geometry={shinGeo} position={[sgn * legX, 0, 0.005]} castShadow>{skinMat}</mesh>
            <mesh geometry={foot} position={[sgn * legX, 0, -0.03 * k]} castShadow>{mannequin ? skinMat : shoeMat}</mesh>
          </>
        }>
          <mesh geometry={thighGeo} position={[sgn * legX, 0, 0.005]} castShadow>{skinMat}</mesh>
          {/* knee: closes the joint when the leg bends */}
          <mesh position={[sgn * legX, 0.45 * k, 0.005]} scale={[0.98, 1.05, 1.02]}>
            <sphereGeometry args={[kneeR, 24, 16]} />
            {skinMat}
          </mesh>
        </LegPivot>
      ))}
      <mesh geometry={neck} position={[0, 0, 0.004]} castShadow>{skinMat}</mesh>
      {/* head */}
      <group position={[0, headY + 0.02 * k, 0.012]}>
        {mannequin ? (
          <mesh geometry={head} castShadow>{skinMat}</mesh>
        ) : (
          <RealHead male={male} k={k} hs={hs} skin={skin} hairColor={hairColor} hairStyle={hairStyle} iris={d.eyeColor ?? '#4a2b18'} wire={wire}
            skinProps={{ roughness: 0.5, metalness: 0, sheen: 0.45, sheenRoughness: 0.75, sheenColor: '#ff8f78', clearcoat: 0.05, clearcoatRoughness: 0.45, specularIntensity: 0.4 }} />
        )}
      </group>
      {/* arms: sculpted upper arm and forearm, a relaxed hand with fingers */}
      {[-1, 1].map((sgn) => (
        <ArmPivot key={sgn} sgn={sgn} position={[sgn * sh * 0.95, waistY + 0.36 * k, 0]}>
          <mesh geometry={upperGeo} castShadow>{skinMat}</mesh>
          <mesh position={[0, -upperL, 0]}>
            <sphereGeometry args={[r1 * 0.98, 20, 14]} />
            {skinMat}
          </mesh>
          <group position={[0, -upperL, 0]} rotation={[-0.16, 0, sgn * -0.05]}>
            <mesh geometry={foreGeo} castShadow>{skinMat}</mesh>
            <mesh geometry={hands[sgn < 0 ? 0 : 1]} position={[0, -foreL + 0.004 * k, 0]} castShadow>{skinMat}</mesh>
          </group>
        </ArmPivot>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- trousers */
function Pants({ d, wire }: { d: Design; wire: boolean }) {
  const ink = useInk();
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
    const [lo, hi] = splitProfile(prof, 0.45 * k);
    return { lo: lathe(lo, 32), hi: lathe(hi, 32), knee: lo[lo.length - 1][0] };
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
  const mat = <meshStandardMaterial color={color} roughness={f.roughness + 0.1} metalness={0} {...ink} side={THREE.DoubleSide} wireframe={wire} />;
  return (
    <group>
      <mesh geometry={hips} castShadow>{mat}</mesh>
      {[-1, 1].map((sgn) => (
        <LegPivot key={sgn} side={sgn < 0 ? 0 : 1} x={sgn * legX} lower={<mesh geometry={leg.lo} position={[sgn * legX, 0, 0.005]} castShadow>{mat}</mesh>}>
          <mesh geometry={leg.hi} position={[sgn * legX, 0, 0.005]} castShadow>{mat}</mesh>
          <mesh position={[sgn * legX, 0.45 * k, 0.005]}><sphereGeometry args={[leg.knee, 16, 12]} />{mat}</mesh>
        </LegPivot>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- blouse */
function Blouse({ d, heat, wire }: { d: Design; heat: StrainPoint[] | null; wire: boolean }) {
  const ink = useInk();
  const b = d.body;
  const k = cm(b.height) / 1.65;
  const ease = cm(d.pattern.ease);
  const bustR = cm(b.bust) / (2 * Math.PI) * 1.05 + 0.006 + ease / 6;
  const waistR = cm(b.waist) / (2 * Math.PI) + 0.006 + ease / 6;
  const waistY = 1.02 * k;
  const len = cm(d.pattern.blouseLength);
  const bottom = waistY + 0.38 * k - len;
  const profile = useMemo((): [number, number][] => [
    [waistR * 1.02, Math.max(bottom, waistY + 0.02)],
    [bustR * 0.92, waistY + 0.16 * k],
    [bustR, waistY + 0.24 * k],
    [bustR * 0.96, waistY + 0.3 * k],
    [cm(b.shoulder) / 2 * 0.76, waistY + 0.38 * k],
    [0.07, waistY + 0.415 * k],
  ], [bustR, waistR, bottom, waistY, k, b.shoulder]);
  const geo = useMemo(() => {
    const g = lathe(profile, 64);
    if (d.sex !== 'm') {
      // shape the bodice over the bust, as a fitted choli is darted, so the body never shows through it
      const br = cm(b.bust) / (2 * Math.PI) * 1.05;
      const by = waistY + 0.23 * k;
      const g2 = (t: number, s: number) => Math.exp(-(t * t) / (2 * s * s));
      const pa = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        if (z <= 0) continue;
        const bump = 0.16 * br * (g2(x - br * 0.42, br * 0.34) + g2(x + br * 0.42, br * 0.34)) * g2(y - by, 0.08 * k);
        pa.setZ(i, z + bump * Math.min(1, z / (br * 0.4)));
      }
      g.computeVertexNormals();
      // the lathe seam runs down the front: average the normals of its twin vertices so no line shows
      const nr = g.attributes.normal as THREE.BufferAttribute;
      const seen = new Map<string, number>();
      for (let i = 0; i < pa.count; i++) {
        const key = `${pa.getX(i).toFixed(5)},${pa.getY(i).toFixed(5)},${pa.getZ(i).toFixed(5)}`;
        const j = seen.get(key);
        if (j === undefined) { seen.set(key, i); continue; }
        const nx = nr.getX(i) + nr.getX(j), ny = nr.getY(i) + nr.getY(j), nz = nr.getZ(i) + nr.getZ(j);
        const l = Math.hypot(nx, ny, nz) || 1;
        nr.setXYZ(i, nx / l, ny / l, nz / l);
        nr.setXYZ(j, nx / l, ny / l, nz / l);
      }
    }
    return g;
  }, [profile, d.sex, b.bust, waistY, k]);
  const frame = useMemo(() => ({ profile, hemY: profile[0][1], neckY: waistY + 0.405 * k, waistY, k }), [profile, waistY, k]);
  const f = d.fabrics.blouse;
  const tex = useMemo(() => (heat ? null : partTexture(d, 'blouse')), [d, heat]);
  const sleeveTex = useMemo(() => (heat ? null : partTexture(d, 'sleeve')), [d, heat]);
  const weave = useMemo(() => (heat ? null : fabricNormal(f, cm(d.body.bust) * 1.1, cm(d.pattern.blouseLength) * 1.2)), [f, d.body.bust, d.pattern.blouseLength, heat]);
  const sleeveWeave = useMemo(() => (heat ? null : fabricNormal(f, cm(d.body.bicep) * 1.3, Math.max(0.1, cm(d.pattern.sleeveLength)))), [f, d.body.bicep, d.pattern.sleeveLength, heat]);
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
        <meshPhysicalMaterial map={tex ?? undefined} color={tex ? '#ffffff' : color} {...clothProps(f, !!heat)} {...(weave ?? {})} {...ink} side={THREE.DoubleSide} wireframe={wire} />
      </mesh>
      {sleeveLen > 0.01 &&
        [-1, 1].map((sgn) => (
          <ArmPivot key={sgn} sgn={sgn} position={[sgn * sh * 0.95, waistY + 0.36 * k, 0]}>
            <mesh position={[0, -sleeveLen / 2 + 0.02, 0]} castShadow>
              <cylinderGeometry args={[cm(b.bicep) / (2 * Math.PI) * 1.18, cm(b.bicep) / (2 * Math.PI) * 1.12, sleeveLen, 24, 1, true]} />
              <meshPhysicalMaterial map={sleeveTex ?? undefined} color={armpitHeat ? strainColor(armpitHeat.kpa) : sleeveTex ? '#ffffff' : color} {...clothProps(f, !!heat)} {...(sleeveWeave ?? {})} {...ink} side={THREE.DoubleSide} wireframe={wire} />
            </mesh>
            {!heat ? <SleeveConstruction d={d} hemY={-sleeveLen + 0.02} r={cm(b.bicep) / (2 * Math.PI) * 1.12} /> : null}
          </ArmPivot>
        ))}
      {!heat ? <BlouseConstruction d={d} frame={frame} /> : null}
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

/* ---------------------------------------------------------------- simulation context */
interface SimShared {
  pose: React.MutableRefObject<Pose>;
  dims: BodyDims;
  settings: SimSettings;
  playing: boolean;
  /** inner skirt surface the dupatta rests on: [y, mean radius] from waist to hem, updated each frame */
  skirtProfile: React.MutableRefObject<[number, number][]>;
  simStats: React.MutableRefObject<{ particles: number; ms: number; substeps: number; constraints: number }>;
  /** the dupatta's cloth, so tassels can hang from its corners */
  dupattaCloth: React.MutableRefObject<{ cloth: Cloth; cols: number; rows: number } | null>;
  /** the sewn blouse's cloth (when the blouse is simulated), so the dupatta layers over it */
  blouseCloth: React.MutableRefObject<Cloth | null>;
}
const SimCtx = createContext<SimShared | null>(null);
const useSim = () => useContext(SimCtx)!;

/** the fabric's physics with the panel's multipliers applied */
function tuned(base: FabricPhysics, s: SimSettings): FabricPhysics {
  return { ...base, stretchCompliance: base.stretchCompliance * s.stretch, bendCompliance: base.bendCompliance * s.bend, damping: base.damping * s.damping };
}

/** advances the body pose once per frame; mounted first so the cloth reads this frame's pose */
function RigDriver({ motion, sequence, poseKeys, timeRef, clipRef }: { motion: Motion; sequence?: Clip[]; poseKeys?: PoseKey[]; timeRef: React.MutableRefObject<number>; clipRef: React.MutableRefObject<number> }) {
  const { pose, playing, settings, dims } = useSim();
  useFrame((_s, dt) => {
    if (!playing) return;
    const h = Math.min(dt, 1 / 20) * settings.speed;
    timeRef.current += h;
    let m: Motion = motion;
    if (sequence && sequence.length) {
      const c = clipAt(sequence, timeRef.current);
      clipRef.current = c.index;
      if (c.index >= 0) m = sequence[c.index].motion;
    } else clipRef.current = -1;
    stepPose(pose.current, m, h, dims, poseKeys);
  });
  return null;
}

/** the net petticoat (can-can) the skirt rests on; it is a collider, drawn faintly so sheer fabrics show it */
function Petticoat({ d }: { d: Design }) {
  const { pose, dims, settings } = useSim();
  const g = useRef<THREE.Mesh>(null);
  const length = Math.min(cm(d.pattern.skirtLength) + cm(d.body.heel) * 0.4, dims.waistY - 0.01);
  const pet = petticoatShape(dims, d.type, d.pattern.flare, length);
  const geo = useMemo(() => lathe([[pet.r1, pet.bottom], [pet.r0, pet.top], [dims.waistR + 0.005, dims.waistY - 0.02]], 48), [pet.r0, pet.r1, pet.top, pet.bottom, dims.waistR, dims.waistY]);
  useFrame(() => { if (g.current) g.current.visible = settings.petticoat && pose.current.sit < 0.3; });
  return (
    <mesh ref={g} geometry={geo}>
      <meshStandardMaterial color="#F4F0EA" transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} roughness={0.9} />
    </mesh>
  );
}

/** the stool appears when the figure sits */
function Stool() {
  const { pose, dims } = useSim();
  const g = useRef<THREE.Group>(null);
  const s = stool(dims);
  useFrame(() => {
    if (!g.current) return;
    const v = Math.min(1, pose.current.sit * 1.5);
    g.current.visible = v > 0.02;
    g.current.scale.set(1, Math.max(0.001, v), 1);
  });
  const h = s.top;
  return (
    <group ref={g} visible={false}>
      <mesh position={[0, h - 0.02, (s.back + s.front - 0.13) / 2]} castShadow receiveShadow>
        <boxGeometry args={[s.half * 2, 0.04, s.front - 0.08 - s.back + 0.05]} />
        <meshStandardMaterial color="#6B4A35" roughness={0.6} />
      </mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x * (s.half - 0.03), (h - 0.04) / 2, (s.back + s.front - 0.13) / 2 + z * ((s.front - s.back - 0.03) / 2 - 0.03)]}>
          <cylinderGeometry args={[0.018, 0.018, h - 0.04, 10]} />
          <meshStandardMaterial color="#5A3D2B" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/** an arm (avatar arm or sleeve) hinged at the shoulder: A-pose plus the pose's raise and forward swing */
function ArmPivot({ sgn, position, children }: { sgn: number; position: [number, number, number]; children: React.ReactNode }) {
  const sim = useContext(SimCtx);
  const g = useRef<THREE.Group>(null);
  const side = sgn < 0 ? 1 : 0; // sgn -1 is the figure's right arm (screen left from the front)
  useFrame(() => {
    if (!g.current) return;
    const p = sim?.pose.current;
    g.current.rotation.set(-(p?.armsFwd?.[side] ?? 0), 0, sgn * (ARM_ANGLE + (p?.arms?.[side] ?? 0)), 'XZY');
  });
  return <group ref={g} position={position} rotation={[0, 0, sgn * ARM_ANGLE]}>{children}</group>;
}

/** the avatar, blouse and trousers follow the body's turn and hip sway */
function BodyGroup({ children }: { children: React.ReactNode }) {
  const { pose } = useSim();
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    g.current.rotation.y = pose.current.spin;
    g.current.position.set(pose.current.root[0], pose.current.root[1], pose.current.root[2]);
  });
  return <group ref={g}>{children}</group>;
}

/** a leg that swings at the hip and bends at the knee (avatar legs, shoes and trouser legs) */
function LegPivot({ side, x, children, lower }: { side: 0 | 1; x: number; children?: React.ReactNode; lower?: React.ReactNode }) {
  const { pose, dims } = useSim();
  const g = useRef<THREE.Group>(null);
  const kg = useRef<THREE.Group>(null);
  const hj = hipJointY(dims);
  const ky = kneeY(dims);
  useFrame(() => {
    if (g.current) g.current.rotation.x = -pose.current.legs[side];
    if (kg.current) kg.current.rotation.x = pose.current.knees[side];
  });
  return (
    <group ref={g} position={[x, hj, 0]}>
      <group position={[-x, -hj, 0]}>
        {children}
        <group ref={kg} position={[x, ky, 0]}>
          <group position={[-x, -ky, 0]}>{lower}</group>
        </group>
      </group>
    </group>
  );
}

/** split a lathe profile (ankle → hip) at a height: [below, above] */
function splitProfile(prof: [number, number][], y: number): [[number, number][], [number, number][]] {
  const lo: [number, number][] = [], hi: [number, number][] = [];
  for (let i = 0; i < prof.length; i++) {
    const [r, py] = prof[i];
    if (py <= y) lo.push([r, py]);
    if (py >= y) hi.push([r, py]);
    const nx = prof[i + 1];
    if (nx && py < y && nx[1] > y) {
      const t = (y - py) / (nx[1] - py);
      const at: [number, number] = [r + (nx[0] - r) * t, y];
      lo.push(at);
      hi.push(at);
    }
  }
  return [lo, hi];
}

/* ---------------------------------------------------------------- skirt (XPBD cloth) */
function Skirt({ d, heat, wire, restartKey }: { d: Design; heat: StrainPoint[] | null; wire: boolean; restartKey: number }) {
  const ink = useInk();
  const { pose, dims, settings, playing, skirtProfile, simStats } = useSim();
  const b = d.body;
  const p = d.pattern;
  const k = dims.k;
  const waistY = dims.waistY;
  // ease: the waistband sits just outside the body and the hip line clears the petticoat
  const waistR = dims.waistR + 0.02;
  const hipR = dims.hipR + 0.035;
  const length = Math.min(cm(p.skirtLength) + cm(b.heel) * 0.4, waistY - 0.01);
  // kali skirts carry a lot of fabric at the hem; the extra width is what falls into folds over the petticoat
  const hemR = hipR + 0.1 + p.flare * 0.62;
  const pet = settings.petticoat && !d.hidden.includes('lining') ? petticoatShape(dims, d.type, p.flare, length) : null;
  const colliders = (ps: Pose) => {
    const c = bodyColliders(dims, ps, false);
    if (pet && ps.sit < 0.3) c.push({ kind: 'ring', y0: pet.bottom + ps.root[1], r0: pet.r1, y1: pet.top + ps.root[1], r1: pet.r0, cx: ps.root[0], cz: ps.root[2] });
    return c;
  };
  const f = d.fabrics.skirt;
  const { rings, segs } = SKIRT_GRID[settings.resolution];
  const base = useMemo(() => fabricPhysics(f), [f]);

  const sim = useMemo(() => {
    const sk = buildSkirt({ rings, segs, waistY, waistR, hipR, hemR, length, kalis: p.kaliCount, phys: tuned(base, settings) });
    const pinRest = sk.cloth.pos.slice(0, segs * 3);
    // pre-roll one second of real simulation so the skirt appears already hanging instead of as a cone
    sk.cloth.selfCollision = settings.selfCollision;
    const warm = colliders(newPose());
    const env = simEnv({ ...settings, wind: 0, gust: 0 });
    for (let i = 0; i < 60; i++) sk.cloth.step(1 / 60, env, warm, 6);
    // render mesh: one extra column duplicates the first so the fabric texture wraps without a seam
    const cols = segs + 1, nV = (rings + 1) * cols;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(nV * 3), col = new Float32Array(nV * 3), uv = new Float32Array(nV * 2);
    const idx: number[] = [];
    for (let r = 0; r <= rings; r++)
      for (let s = 0; s < cols; s++) {
        const i = r * cols + s;
        uv[i * 2] = s / segs;
        uv[i * 2 + 1] = r / rings;
        if (r < rings && s < segs) idx.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1);
      }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return { ...sk, pinRest, g, pos, col, cols };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rings, segs, waistY, waistR, hipR, hemR, length, p.kaliCount, base, dims, restartKey, !!pet]);
  useEffect(() => () => sim.g.dispose(), [sim]);
  // slider changes retune the running cloth without restarting it
  useEffect(() => { sim.cloth.phys = tuned(base, settings); sim.cloth.selfCollision = settings.selfCollision; }, [sim, base, settings]);

  const waistHeat = heat?.find((h) => h.id === 'waistband')?.kpa ?? 0;
  const flareHeat = heat?.find((h) => h.id === 'skirt')?.kpa ?? 0;
  const tmp = useMemo(() => new THREE.Color(), []);

  const writeMesh = () => {
    const { cloth, pos, col, cols, g } = sim;
    const P = cloth.pos;
    const ox = pose.current.root[0], oz = pose.current.root[2];
    for (let r = 0; r <= rings; r++) {
      // ring mean radius → how far each point sits out (crest) or in (valley) of a fold, for shading
      let mean = 0;
      for (let s = 0; s < segs; s++) { const i = (r * segs + s) * 3; mean += Math.hypot(P[i] - ox, P[i + 2] - oz); }
      mean /= segs;
      const v = r / rings;
      if (heat) tmp.set(strainColor(waistHeat * (1 - v) * (1 - v) + flareHeat * v));
      for (let s = 0; s < cols; s++) {
        const src = (r * segs + (s % segs)) * 3, dst = (r * cols + s) * 3;
        pos[dst] = P[src]; pos[dst + 1] = P[src + 1]; pos[dst + 2] = P[src + 2];
        if (heat) { col[dst] = tmp.r; col[dst + 1] = tmp.g; col[dst + 2] = tmp.b; }
        else {
          const crest = (Math.hypot(P[src] - ox, P[src + 2] - oz) - mean) / Math.max(0.01, mean * 0.12);
          const ao = Math.min(1, Math.max(0.55, 0.9 + crest * 0.14)) * (1 - 0.14 * Math.max(0, 1 - v / 0.12));
          col[dst] = col[dst + 1] = col[dst + 2] = ao;
        }
      }
    }
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
    // publish the skirt's outer surface for the dupatta
    const prof: [number, number][] = [];
    for (let r = 0; r <= rings; r += 3) {
      let m = 0, y = 0;
      for (let s = 0; s < segs; s++) { const i = (r * segs + s) * 3; m += Math.hypot(P[i] - ox, P[i + 2] - oz); y += P[i + 1]; }
      prof.push([y / segs, (m / segs) * 0.9]);
    }
    skirtProfile.current = prof;
  };
  useEffect(writeMesh); // show the pre-rolled shape even while paused

  useFrame((_s, dt) => {
    if (!playing) return;
    const { cloth, pinRest } = sim;
    const ps = pose.current;
    for (let i = 0; i < segs; i++) cloth.setPin(i, ...toStage(ps, pinRest[i * 3], pinRest[i * 3 + 1], pinRest[i * 3 + 2]));
    const sub = SUBSTEPS[settings.quality];
    cloth.step(dt * settings.speed, simEnv(settings), colliders(ps), sub);
    simStats.current = { particles: cloth.n, ms: cloth.stats.ms, substeps: sub, constraints: cloth.stats.constraints };
    writeMesh();
  });

  const tex = useMemo(() => (heat ? null : partTexture(d, 'skirt')), [d, heat]);
  const weave = useMemo(() => (heat ? null : fabricNormal(f, 2 * Math.PI * hemR, length)), [f, hemR, length, heat]);
  void k;
  return (
    <mesh geometry={sim.g} castShadow receiveShadow frustumCulled={false} userData={{ part: 'garment', name: d.type === 'saree' ? 'Saree' : 'Skirt', color: f.color }}>
      <meshPhysicalMaterial vertexColors map={tex ?? undefined} {...clothProps(f, !!heat)} {...(weave ?? {})} {...ink} side={THREE.DoubleSide} wireframe={wire} />
    </mesh>
  );
}

/* ---------------------------------------------------------------- sewn blouse (every piece is cloth) */
/**
 * The blouse made the way a tailor makes it: front halves, back halves and sleeves cut from the pattern,
 * placed around the avatar and pulled together by their seams (the first 1.5 s happen before it shows),
 * then simulated as one cloth. Pin and tack tools act on it with a click.
 */
function SewnBlouse({ d, wire, restartKey, tool, onToolUse }: { d: Design; wire: boolean; restartKey: number; tool: ClothTool; onToolUse?: (msg: string) => void }) {
  const ink = useInk();
  const { pose, dims, settings, playing, simStats, blouseCloth } = useSim();
  const f = d.fabrics.blouse;
  const base = useMemo(() => fabricPhysics(f), [f]);
  const h = settings.resolution === 'high' ? 2.2 : settings.resolution === 'low' ? 4 : 3;
  const sim = useMemo(() => {
    const o = blouseOutlines(buildPieces(d), d.body, d.pattern);
    if (!o) return null;
    const g = buildSewnBlouse(o, dims, tuned(base, settings), h);
    const warm = bodyColliders(dims, newPose(), true);
    const env = simEnv({ ...settings, wind: 0, gust: 0 });
    // sew without gravity (the pieces float into place), then let it hang
    for (let i = 0; i < 150; i++) {
      g.sew(Math.min(1, i / 90));
      g.cloth.step(1 / 60, { ...env, gravity: i < 90 ? 0 : env.gravity }, warm, 8);
    }
    g.cloth.selfCollision = settings.selfCollision;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(g.cloth.pos, 3));
    const uv = new Float32Array(g.uv.length);
    for (let i = 0; i < uv.length; i++) uv[i] = g.uv[i] / 40; // pattern cm → texture repeats
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(g.tris, 1));
    geo.computeVertexNormals();
    // markers for pins (gold) and tacks (white)
    const mk = new THREE.BufferGeometry();
    mk.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 64), 3));
    mk.setDrawRange(0, 0);
    return { ...g, geo, mk, pins: [] as number[], tacked: [] as number[], pending: -1 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.pattern, d.body, dims, base, h, restartKey]);
  useEffect(() => () => { sim?.geo.dispose(); sim?.mk.dispose(); }, [sim]);
  useEffect(() => { if (sim) { sim.cloth.phys = tuned(base, settings); sim.cloth.selfCollision = settings.selfCollision; } }, [sim, base, settings]);
  useEffect(() => {
    blouseCloth.current = sim?.cloth ?? null;
    return () => { blouseCloth.current = null; };
  }, [sim, blouseCloth]);

  const writeMarkers = () => {
    if (!sim) return;
    const ids = [...sim.pins, ...sim.tacked, ...(sim.pending >= 0 ? [sim.pending] : [])].slice(0, 64);
    const a = sim.mk.attributes.position as THREE.BufferAttribute;
    ids.forEach((i, k) => a.setXYZ(k, sim.cloth.pos[i * 3], sim.cloth.pos[i * 3 + 1], sim.cloth.pos[i * 3 + 2]));
    a.needsUpdate = true;
    sim.mk.setDrawRange(0, ids.length);
  };

  useFrame((_s, dt) => {
    if (!sim || !playing) return;
    const ps = pose.current;
    sim.cloth.step(dt * settings.speed, simEnv(settings), bodyColliders(dims, ps, true), SUBSTEPS[settings.quality]);
    const s = simStats.current;
    simStats.current = { ...s, particles: s.particles + sim.cloth.n, ms: s.ms + sim.cloth.stats.ms, constraints: s.constraints + sim.cloth.stats.constraints + sim.cloth.links.length };
    (sim.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    sim.geo.computeVertexNormals();
    sim.geo.computeBoundingSphere();
    writeMarkers();
  });

  const tex = useMemo(() => partTexture(d, 'blouse'), [d]);
  const weave = useMemo(() => fabricNormal(f, 0.4, 0.4), [f]);
  if (!sim) return null;
  const onDown = (e: { stopPropagation: () => void; face?: { a: number; b: number; c: number } | null; point: THREE.Vector3; object: THREE.Object3D }) => {
    if (tool === 'off' || !e.face) return;
    e.stopPropagation();
    const p = e.object.worldToLocal(e.point.clone());
    const c = sim.cloth;
    const pick = [e.face.a, e.face.b, e.face.c].reduce((best, i) => {
      const di = (c.pos[i * 3] - p.x) ** 2 + (c.pos[i * 3 + 1] - p.y) ** 2 + (c.pos[i * 3 + 2] - p.z) ** 2;
      const db = (c.pos[best * 3] - p.x) ** 2 + (c.pos[best * 3 + 1] - p.y) ** 2 + (c.pos[best * 3 + 2] - p.z) ** 2;
      return di < db ? i : best;
    });
    if (tool === 'pin') {
      if (c.isPinned(pick)) { c.unpin(pick); sim.pins = sim.pins.filter((i) => i !== pick); onToolUse?.('Pin removed'); }
      else { c.pin(pick); sim.pins.push(pick); onToolUse?.('Pinned: that point now holds where it is'); }
    } else if (sim.pending < 0) {
      sim.pending = pick;
      onToolUse?.('Tack: now click the second point');
    } else if (sim.pending !== pick) {
      tack(c, sim.pending, pick);
      sim.tacked.push(sim.pending, pick);
      sim.pending = -1;
      onToolUse?.('Tacked: the two points are stitched together');
    }
    writeMarkers();
  };
  return (
    <group>
      <mesh geometry={sim.geo} castShadow receiveShadow frustumCulled={false} onPointerDown={onDown} userData={{ part: 'garment', name: 'Blouse', color: f.color }}>
        <meshPhysicalMaterial map={tex} color="#ffffff" {...clothProps(f, false)} {...weave} {...ink} side={THREE.DoubleSide} wireframe={wire} />
      </mesh>
      <points geometry={sim.mk} frustumCulled={false}>
        <pointsMaterial color="#E8C77A" size={0.018} sizeAttenuation depthTest={false} />
      </points>
    </group>
  );
}

/* ---------------------------------------------------------------- dupatta (XPBD cloth) */
function Dupatta({ d, wire, restartKey }: { d: Design; wire: boolean; restartKey: number }) {
  const ink = useInk();
  const { pose, dims, settings, playing, skirtProfile, simStats, dupattaCloth, blouseCloth } = useSim();
  const shoulderY = dims.waistY + 0.38 * dims.k;
  const len = Math.min(cm(d.pattern.dupattaLength) * 0.55, 1.35);
  const wid = cm(d.pattern.dupattaWidth) * 0.42; // gathered across the shoulders
  const f = d.fabrics.dupatta;
  const { cols, rows } = SHEET_GRID[settings.resolution];
  const base = useMemo(() => fabricPhysics(f), [f]);
  const R = dims.sh * 0.78 + 0.02;

  const sim = useMemo(() => {
    // worn over the back: the top edge runs behind the neck from shoulder to shoulder
    const top = (u: number): Vec3 => {
      const x = (u - 0.5) * wid;
      const z = -Math.max(0.05, Math.sqrt(Math.max(0, R * R - x * x)));
      return [x, shoulderY + 0.012 - Math.max(0, Math.abs(x) - 0.06) * 0.22, z];
    };
    const sh = buildSheet({ cols, rows, width: wid, length: len, top, phys: tuned(base, settings) });
    sh.cloth.selfCollision = settings.selfCollision;
    const pinRest = sh.cloth.pos.slice(0, cols * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sh.cloth.pos, 3));
    const uv = new Float32Array(cols * rows * 2);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) { uv[(j * cols + i) * 2] = i / (cols - 1); uv[(j * cols + i) * 2 + 1] = j / (rows - 1); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(sh.triangles);
    const warm = bodyColliders(dims, newPose(), true);
    const env = simEnv({ ...settings, wind: 0, gust: 0 });
    for (let i = 0; i < 45; i++) sh.cloth.step(1 / 60, env, warm, 6);
    g.computeVertexNormals();
    return { ...sh, pinRest, g };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cols, rows, wid, len, shoulderY, R, base, dims, restartKey]);
  useEffect(() => () => sim.g.dispose(), [sim]);
  useEffect(() => { sim.cloth.phys = tuned(base, settings); sim.cloth.selfCollision = settings.selfCollision; }, [sim, base, settings]);
  useEffect(() => {
    dupattaCloth.current = { cloth: sim.cloth, cols, rows };
    return () => { dupattaCloth.current = null; };
  }, [sim, cols, rows, dupattaCloth]);

  useFrame((_s, dt) => {
    if (!playing) return;
    const { cloth, pinRest, g } = sim;
    const ps = pose.current;
    for (let i = 0; i < cols; i++) cloth.setPin(i, ...toStage(ps, pinRest[i * 3], pinRest[i * 3 + 1], pinRest[i * 3 + 2]));
    const colliders: Collider[] = bodyColliders(dims, ps, true);
    // layer order: the dupatta lies over the sewn blouse
    cloth.under = blouseCloth.current ? [blouseCloth.current] : [];
    const prof = skirtProfile.current;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [ya, ra] = prof[i], [yb, rb] = prof[i + 1];
      colliders.push({ kind: 'ring', y0: Math.min(ya, yb), r0: ya < yb ? ra : rb, y1: Math.max(ya, yb), r1: ya < yb ? rb : ra, cx: ps.root[0], cz: ps.root[2] });
    }
    cloth.step(dt * settings.speed, simEnv(settings), colliders, SUBSTEPS[settings.quality]);
    const s = simStats.current;
    simStats.current = { ...s, particles: s.particles + cloth.n, ms: s.ms + cloth.stats.ms, constraints: s.constraints + cloth.stats.constraints };
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
  });

  const tex = useMemo(() => partTexture(d, 'dupatta'), [d]);
  const weave = useMemo(() => fabricNormal(f, wid, len), [f, wid, len]);
  return (
    <mesh geometry={sim.g} castShadow frustumCulled={false} userData={{ part: 'garment', name: d.type === 'saree' ? 'Pallu' : 'Dupatta', color: f.color }}>
      <meshPhysicalMaterial map={tex} color="#ffffff" {...clothProps(f, false)} {...weave} transparent opacity={Math.max(0.35, f.opacity / 100)} depthWrite={false} {...ink} side={THREE.DoubleSide} wireframe={wire} />
    </mesh>
  );
}

/* ---------------------------------------------------------------- accessories (simulated chains & tassels) */
function ellipseHalf(a: number, L: number) {
  // semi-axis b of a half-ellipse (semi-axis a across) whose half perimeter is L (Ramanujan), by bisection
  let lo = 0.001, hi = 2;
  for (let i = 0; i < 40; i++) {
    const b = (lo + hi) / 2;
    const half = (Math.PI / 2) * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    if (half > L) hi = b; else lo = b;
  }
  return (lo + hi) / 2;
}

/** what jewellery rests on: the outside of the blouse and of the skirt (computed once per frame, shared by all ropes) */
const accCache = new WeakMap<Pose, { t: number; prof: [number, number][]; cols: Collider[] }>();
function accessoryColliders(dims: BodyDims, ps: Pose, prof: [number, number][]): Collider[] {
  const hit = accCache.get(ps);
  if (hit && hit.t === ps.t && hit.prof === prof) return hit.cols;
  const cols = bodyColliders(dims, ps, true, 0.022);
  for (let i = 0; i + 1 < prof.length; i++) {
    // the profile is stored at 90% of the skirt's mean radius (for the dupatta); jewellery sits on the outside
    const [ya, ra] = prof[i], [yb, rb] = prof[i + 1];
    cols.push({ kind: 'ring', y0: Math.min(ya, yb), r0: (ya < yb ? ra : rb) / 0.9 + 0.006, y1: Math.max(ya, yb), r1: (ya < yb ? rb : ra) / 0.9 + 0.006, cx: ps.root[0], cz: ps.root[2] });
  }
  accCache.set(ps, { t: ps.t, prof, cols });
  return cols;
}

type RopeSpec = { pts: [number, number, number][]; pins: number[]; pinLocal?: [number, number, number][]; corner?: 'left' | 'right'; tassel?: boolean; pendant?: boolean };

function ropeSpecs(a: Accessory, dims: BodyDims): RopeSpec[] {
  const k = dims.k;
  const L = a.size / 100;
  const link = Math.max(0.008, (a.bead / 1000) * 1.4);
  const n = (len: number) => Math.min(90, Math.max(6, Math.round(len / link)));
  if (a.kind === 'necklace') {
    const y = dims.waistY + 0.43 * k, za = -0.015, ax = 0.055 * k;
    const b = ellipseHalf(ax, L);
    const ctrl: [number, number, number][] = Array.from({ length: 24 }, (_, i) => { const t = (i / 23) * Math.PI; return [-ax * Math.cos(t), y, za + b * Math.sin(t)]; });
    const pts = samplePath(ctrl, n(L));
    return [{ pts, pins: [0, pts.length - 1], pinLocal: [pts[0], pts[pts.length - 1]], pendant: true }];
  }
  if (a.kind === 'waist-chain') {
    const y = dims.waistY - 0.03 * k, ax = dims.waistR + 0.035;
    const b = ellipseHalf(ax, L);
    const ctrl: [number, number, number][] = Array.from({ length: 24 }, (_, i) => { const t = (i / 23) * Math.PI; return [-ax * Math.cos(t), y, b * Math.sin(t)]; });
    const pts = samplePath(ctrl, n(L));
    return [{ pts, pins: [0, pts.length - 1], pinLocal: [pts[0], pts[pts.length - 1]] }];
  }
  if (a.kind === 'latkan') {
    return (['left', 'right'] as const).map((corner) => {
      const m = n(L);
      return { pts: Array.from({ length: m }, (_, i) => [0, -i * (L / (m - 1)), 0] as [number, number, number]), pins: [0], corner, tassel: true };
    });
  }
  // back-dori: two strings from the back neckline opening
  const y = dims.waistY + 0.27 * k, z = -(dims.bustR * 0.9 + 0.01);
  return [-1, 1].map((s) => {
    const m = n(L);
    const pts = Array.from({ length: m }, (_, i) => [s * (0.012 + i * 0.002), y - i * (L / (m - 1)), z - 0.01] as [number, number, number]);
    return { pts, pins: [0], pinLocal: [pts[0]], tassel: true };
  });
}

function AccessoryRope({ a, spec, restartKey }: { a: Accessory; spec: RopeSpec; restartKey: number }) {
  const { pose, dims, settings, playing, skirtProfile, dupattaCloth } = useSim();
  const metal = METALS.find((m) => m.metal === a.metal) ?? METALS[0];
  const beadR = Math.max(0.0015, a.bead / 2000);
  const rope = useMemo(() => buildRope(spec.pts, spec.pins, chainPhysics(a.bead), a.size / 100 / spec.pts.length), [spec, a.bead, a.size, restartKey]);
  const inst = useRef<THREE.InstancedMesh>(null);
  const tassel = useRef<THREE.Mesh>(null);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const big = spec.pendant ? Math.floor(spec.pts.length / 2) : -1;
  const write = () => {
    const P = rope.pos;
    if (inst.current) {
      for (let i = 0; i < rope.n; i++) {
        const s = i === big ? 3.2 : 1;
        m4.makeScale(s, s, s).setPosition(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        inst.current.setMatrixAt(i, m4);
      }
      inst.current.instanceMatrix.needsUpdate = true;
      inst.current.computeBoundingSphere();
    }
    if (tassel.current) {
      const e = rope.n - 1;
      const dx = P[e * 3] - P[(e - 1) * 3], dy = P[e * 3 + 1] - P[(e - 1) * 3 + 1], dz = P[e * 3 + 2] - P[(e - 1) * 3 + 2];
      tassel.current.position.set(P[e * 3], P[e * 3 + 1], P[e * 3 + 2]);
      tassel.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(dx, dy, dz).normalize());
    }
  };
  const pinsNow = (ps: Pose) => {
    if (spec.corner) {
      const dc = dupattaCloth.current;
      if (!dc) return false;
      const idx = (dc.rows - 1) * dc.cols + (spec.corner === 'left' ? 0 : dc.cols - 1);
      rope.setPin(0, dc.cloth.pos[idx * 3], dc.cloth.pos[idx * 3 + 1], dc.cloth.pos[idx * 3 + 2]);
      return true;
    }
    spec.pins.forEach((pi, j) => rope.setPin(pi, ...toStage(ps, ...spec.pinLocal![j])));
    return true;
  };
  useEffect(() => {
    // settle before showing (and snap latkans to the dupatta corner)
    if (spec.corner && dupattaCloth.current) {
      const dc = dupattaCloth.current;
      const idx = (dc.rows - 1) * dc.cols + (spec.corner === 'left' ? 0 : dc.cols - 1);
      const [x, y, z] = [dc.cloth.pos[idx * 3], dc.cloth.pos[idx * 3 + 1], dc.cloth.pos[idx * 3 + 2]];
      for (let i = 0; i < rope.n; i++) { rope.pos[i * 3] = x; rope.pos[i * 3 + 1] = y - (i * a.size) / 100 / rope.n; rope.pos[i * 3 + 2] = z; rope.prev.set(rope.pos.subarray(i * 3, i * 3 + 3), i * 3); }
      rope.setPin(0, x, y, z);
    }
    const cols = accessoryColliders(dims, pose.current, skirtProfile.current);
    for (let i = 0; i < 40; i++) { pinsNow(pose.current); rope.step(1 / 60, simEnv({ ...settings, wind: 0, gust: 0 }), cols, 8); }
    write();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rope]);
  useFrame((_s, dt) => {
    if (!playing) return;
    const ps = pose.current;
    if (!pinsNow(ps)) return;
    rope.step(dt * settings.speed, simEnv(settings), accessoryColliders(dims, ps, skirtProfile.current), 8);
    write();
  });
  const name = ACCESSORY_KINDS.find((x) => x.kind === a.kind)?.name ?? a.kind;
  return (
    <group userData={{ part: 'garment', name: name.split(' (')[0], color: metal.color }}>
      <instancedMesh ref={inst} args={[undefined, undefined, rope.n]} castShadow frustumCulled={false}>
        <sphereGeometry args={[beadR, 10, 8]} />
        <meshStandardMaterial color={metal.color} metalness={metal.metalness} roughness={metal.roughness} />
      </instancedMesh>
      {spec.tassel && (
        <mesh ref={tassel} castShadow>
          <coneGeometry args={[beadR * 3.2, 0.035, 12, 1, true]} />
          <meshStandardMaterial color={metal.metal === 'pearl' ? '#9E1B32' : metal.color} metalness={metal.metalness * 0.6} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

/** buttons are fixed to the blouse back opening (they turn with the body) */
function Buttons({ a }: { a: Accessory }) {
  const { dims } = useSim();
  const metal = METALS.find((m) => m.metal === a.metal) ?? METALS[0];
  const n = Math.max(1, Math.round(a.size));
  const y0 = dims.waistY + 0.08 * dims.k, y1 = dims.waistY + 0.3 * dims.k;
  return (
    <group userData={{ part: 'garment', name: 'Buttons', color: metal.color }}>
      {Array.from({ length: n }, (_, i) => {
        const y = n === 1 ? (y0 + y1) / 2 : y0 + ((y1 - y0) * i) / (n - 1);
        const t = (y - dims.waistY - 0.04 * dims.k) / (0.2 * dims.k);
        const r = (dims.waistR + (dims.bustR - dims.waistR) * Math.min(1, Math.max(0, t))) * 1.04 + 0.012;
        return (
          <mesh key={i} position={[0, y, -r]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[a.bead / 2000, a.bead / 2000, 0.003, 16]} />
            <meshStandardMaterial color={metal.color} metalness={metal.metalness} roughness={metal.roughness} />
          </mesh>
        );
      })}
    </group>
  );
}

function Accessories({ d, restartKey }: { d: Design; restartKey: number }) {
  const { dims } = useSim();
  const list = (d.accessories ?? []).filter((a) => a.kind !== 'buttons');
  return (
    <>
      {list.map((a) => ropeSpecs(a, dims).map((spec, j) => <AccessoryRope key={`${a.uid}-${j}-${a.size}-${a.bead}`} a={a} spec={spec} restartKey={restartKey} />))}
    </>
  );
}

/* ---------------------------------------------------------------- rig & stage */
function Stage(props: Garment3DProps) {
  const { design: d, motion, playing, view, yaw = 0, heatmap, wireframe = false, showAvatar = true, showGarment = true, onStats, restartKey = 0 } = props;
  const { camera, size, gl, scene, setFrameloop } = useThree();
  // larger screens get a finer cloth mesh by default (more, smaller wrinkles) unless the panel says otherwise
  const big = size.width >= 700;
  const settings = useMemo<SimSettings>(() => ({ ...DEFAULT_SIM, ...(big ? { resolution: 'high' as const } : null), ...(props.wind !== undefined ? { wind: props.wind } : null), ...props.sim }), [props.sim, props.wind, big]);
  const group = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const clipRef = useRef(-1);
  const auto = useRef(0);
  const stats = useRef({ frames: 0, acc: 0, fps: 60 });
  const pose = useRef<Pose>(newPose());
  const skirtProfile = useRef<[number, number][]>([]);
  const simStats = useRef({ particles: 0, ms: 0, substeps: 0, constraints: 0 });
  const dupattaCloth = useRef<{ cloth: Cloth; cols: number; rows: number } | null>(null);
  const blouseCloth = useRef<Cloth | null>(null);
  const b = d.body;
  const dims = useMemo(() => bodyDims(b, d.sex === 'm'), [b, d.sex]);
  useEffect(() => { pose.current = newPose(); timeRef.current = 0; }, [restartKey]);
  const shared = useMemo<SimShared>(() => ({ pose, dims, settings, playing, skirtProfile, simStats, dupattaCloth, blouseCloth }), [dims, settings, playing]);
  const baseYaw = { front: 0, back: Math.PI, side: Math.PI / 2, '360': 0 }[view];
  // live 2D drawing projected onto the garment
  const inkF = useInkTexture(props.drawing?.front);
  const inkB = useInkTexture(props.drawing?.back);
  const ink = useMemo<InkUniforms>(() => ({ uInkF: { value: blankTex }, uInkB: { value: blankTex }, uInkOn: { value: 0 }, uInkScale: { value: 0.0022 }, uInkBody: { value: new THREE.Matrix4() } }), []);
  const inkStrength = props.drawing?.strength ?? 1;
  useEffect(() => {
    ink.uInkF.value = inkF ?? blankTex;
    ink.uInkB.value = inkB ?? blankTex;
    ink.uInkOn.value = inkF || inkB ? Math.max(0, Math.min(1, inkStrength)) : 0;
  }, [ink, inkF, inkB, inkStrength]);
  useEffect(() => {
    const g = group.current;
    registerLive({ group: g, gl, scene, camera, setFrameloop }, THREE, () => Promise.resolve(PathTracer));
    return () => clearLive(g);
  }, [gl, scene, camera, setFrameloop]);
  const rz = props.render?.zoom ?? 1, rh = props.render?.height ?? 0, rf = props.render?.fov ?? DEFAULT_RENDER.fov;
  const rx = props.render?.exposure ?? DEFAULT_RENDER.exposure;
  const spin = props.render?.turntable ? (props.render.turntable * Math.PI * 2) / 60 : 0.6;
  useEffect(() => {
    // frame the full figure (1.75 m incl. head) regardless of viewport aspect ratio; Render Studio can zoom/raise it
    const aspect = size.width / Math.max(1, size.height);
    const { pos, look } = cameraFor(aspect, { zoom: rz, height: rh });
    camera.position.set(...pos);
    camera.lookAt(...look);
    const pc = camera as THREE.PerspectiveCamera;
    if (pc.isPerspectiveCamera && pc.fov !== rf) { pc.fov = rf; pc.updateProjectionMatrix(); }
  }, [camera, size.width, size.height, rz, rh, rf]);
  useEffect(() => { gl.toneMappingExposure = rx; }, [gl, rx]);

  useFrame((state, dt) => {
    if (view === '360') auto.current += dt * spin;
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
      const ss = simStats.current;
      onStats?.({ fps: st.fps, frame: Math.floor((timeRef.current * 30) % 120), polys: state.gl.info.render.triangles, time: timeRef.current, clip: clipRef.current, particles: ss.particles, simMs: +ss.ms.toFixed(2), substeps: ss.substeps, constraints: ss.constraints });
    }
    // the cloth components add their numbers to this each frame
    simStats.current = { particles: 0, ms: 0, substeps: simStats.current.substeps, constraints: 0 };
  });

  const hide = (id: string) => d.hidden.includes(id);
  useEffect(() => {
    group.current?.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  });
  return (
    <SimCtx.Provider value={shared}>
      <InkCtx.Provider value={heatmap ? null : ink}>
      <group ref={group}>
        <RigDriver motion={motion} sequence={props.sequence} poseKeys={props.poseKeys} timeRef={timeRef} clipRef={clipRef} />
        <Stool />
        <BodyGroup>
          <InkTracker u={ink} dims={dims} />
          {showAvatar && <group userData={{ part: 'avatar', name: 'Avatar' }}><Avatar d={d} wire={wireframe} /></group>}
          {showGarment && !heatmap && !hide('accessories') && (d.accessories ?? []).filter((a) => a.kind === 'buttons').map((a) => <Buttons key={a.uid} a={a} />)}
          {showGarment && !hide('blouse') && !(settings.sewn && !heatmap) && <group userData={{ part: 'garment', name: 'Blouse', color: d.fabrics.blouse.color }}><Blouse d={d} heat={heatmap ?? null} wire={wireframe} /></group>}
          {showGarment && d.type !== 'blouse' && (!d.pants || d.pants === 'none') && !hide('skirt') && !hide('lining') && !heatmap && <Petticoat d={d} />}
          {showGarment && d.pants && d.pants !== 'none' && !hide('skirt') && <group userData={{ part: 'garment', name: 'Trousers', color: d.pantsColor ?? d.fabrics.skirt.color }}><Pants d={d} wire={wireframe} /></group>}
        </BodyGroup>
        {showGarment && d.type !== 'blouse' && !hide('skirt') && <Skirt d={d} heat={heatmap ?? null} wire={wireframe} restartKey={restartKey} />}
        {showGarment && !hide('blouse') && settings.sewn && !heatmap && <SewnBlouse d={d} wire={wireframe} restartKey={restartKey} tool={props.clothTool ?? 'off'} onToolUse={props.onToolUse} />}
        {showGarment && !hide('dupatta') && !heatmap && <Dupatta d={d} wire={wireframe} restartKey={restartKey} />}
        {showGarment && !heatmap && !hide('accessories') && <Accessories d={d} restartKey={restartKey} />}
      </group>
      </InkCtx.Provider>
    </SimCtx.Provider>
  );
}

export default function Garment3D(props: Garment3DProps) {
  const r = { ...DEFAULT_RENDER, ...props.render };
  const rig = rigOf(r.rig);
  const bg = props.background ?? r.background ?? rig.background;
  const floor = r.floor ?? rig.floor;
  return (
    <Canvas
      shadows="soft"
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping, toneMappingExposure: r.exposure }}
      camera={{ position: [0, 1.0, 3.4], fov: r.fov }}
      style={{ flex: 1, backgroundColor: bg }}
    >
      <color attach="background" args={[bg]} />
      <StudioEnvironment intensity={0.5} />
      <hemisphereLight args={[rig.ambient.sky, rig.ambient.ground, rig.ambient.intensity]} />
      {/* lights of the chosen rig; the default (softbox) is key high front-right with soft shadows, cool fill, rim behind */}
      {rig.lights.map((l, i) => (l.shadow ? (
        <directionalLight
          key={`${rig.id}-${i}`}
          position={rotateY(l.position, r.keyAngle)} intensity={l.intensity} color={l.color} castShadow
          shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={6}
          shadow-camera-left={-1.4} shadow-camera-right={1.4} shadow-camera-top={2.2} shadow-camera-bottom={-0.2} shadow-camera-near={0.5} shadow-camera-far={12}
        />
      ) : (
        <directionalLight key={`${rig.id}-${i}`} position={l.position} intensity={l.intensity} color={l.color} />
      )))}
      {floor === 'grid' && <gridHelper args={[6, 30, '#cdc7bc', '#e0dbd3']} position={[0, 0, 0]} />}
      {floor === 'plain' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
          <circleGeometry args={[4, 64]} />
          <meshStandardMaterial color={new THREE.Color(bg).multiplyScalar(0.82)} roughness={0.95} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <circleGeometry args={[1.4, 64]} />
        <shadowMaterial opacity={rig.shadowOpacity} />
      </mesh>
      <Stage {...props} />
    </Canvas>
  );
}
