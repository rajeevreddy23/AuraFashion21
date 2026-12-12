/**
 * Construction details on the 3D blouse: topstitch rows, piping cords, zip (metal teeth or invisible) and hooks.
 * Placed on the blouse's own lathe profile so they sit exactly on the cloth surface.
 */
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Design } from './model';
import { along, constructionOf, Dash, OPENING_ANGLE, openingPath, radiusAt, ringDashes } from './construction';

function Dashes({ dashes, color, lenM }: { dashes: Dash[]; color: string; lenM: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    dashes.forEach((d, i) => {
      o.position.set(...d.p);
      o.rotation.set(0, d.rotY, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [dashes]);
  if (!dashes.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, dashes.length]} key={dashes.length}>
      <boxGeometry args={[lenM, 0.0014, 0.0014]} />
      <meshStandardMaterial color={color} roughness={0.7} />
    </instancedMesh>
  );
}

function Points({ pts, color, size, metal }: { pts: [number, number, number][]; color: string; size: [number, number, number]; metal?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    pts.forEach((p, i) => {
      o.position.set(...p);
      o.lookAt(0, p[1], 0); // face the garment's axis, so teeth lie on the surface
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [pts]);
  if (!pts.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, pts.length]} key={pts.length}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} metalness={metal ? 1 : 0} roughness={metal ? 0.3 : 0.6} />
    </instancedMesh>
  );
}

function Ring({ r, y, sizeMm, color }: { r: number; y: number; sizeMm: number; color: string }) {
  return (
    <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[r + sizeMm / 2000, sizeMm / 2000, 8, 96]} />
      <meshPhysicalMaterial color={color} roughness={0.45} sheen={0.6} />
    </mesh>
  );
}

function Tube({ path, radius, color, metal }: { path: [number, number, number][]; radius: number; color: string; metal?: boolean }) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))), Math.max(8, path.length * 2), radius, 6, false), [path, radius]);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial color={color} metalness={metal ? 1 : 0} roughness={metal ? 0.3 : 0.7} />
    </mesh>
  );
}

const darker = (hex: string, k = 0.75) => {
  const c = new THREE.Color(hex);
  return '#' + c.multiplyScalar(k).getHexString();
};

export interface BlouseFrame { profile: [number, number][]; hemY: number; neckY: number; waistY: number; k: number }

/** details on the blouse body */
export function BlouseConstruction({ d, frame }: { d: Design; frame: BlouseFrame }) {
  const c = constructionOf(d);
  const { profile, hemY, neckY, waistY, k } = frame;
  const fabric = d.fabrics.blouse.color;
  const rings = useMemo(() => {
    const out: { y: number; r: number }[] = [];
    const ts = c.topstitch;
    if (!ts.on) return out;
    const off = ts.offsetCm / 100;
    for (let row = 0; row < ts.rows; row++) {
      const extra = row * 0.006;
      if (ts.hem) out.push({ y: hemY + off + extra, r: radiusAt(profile, hemY + off + extra) });
      if (ts.neck) out.push({ y: neckY - off - extra, r: radiusAt(profile, neckY - off - extra) });
    }
    return out;
  }, [c.topstitch, profile, hemY, neckY]);
  const dashes = useMemo(() => rings.flatMap((g) => ringDashes(g.r, g.y, c.topstitch.stitchMm)), [rings, c.topstitch.stitchMm]);
  const phi = OPENING_ANGLE[c.zip.where];
  const top = c.zip.where === 'side' ? waistY + 0.2 * k : neckY - 0.012;
  const path = useMemo(() => (c.zip.kind === 'none' ? [] : openingPath(profile, phi, hemY + 0.004, top)), [c.zip.kind, profile, phi, hemY, top]);
  const teeth = useMemo(() => (c.zip.kind === 'metal' ? along(openingPath(profile, phi, hemY + 0.004, top, 0.0035), 0.0035) : []), [c.zip.kind, profile, phi, hemY, top]);
  const hooks = useMemo(() => (c.zip.kind === 'hooks' ? along(openingPath(profile, phi, hemY + 0.012, top, 0.003), 0.03) : []), [c.zip.kind, profile, phi, hemY, top]);
  const tab = path.length ? path[path.length - 1] : null;
  return (
    <group>
      <Dashes dashes={dashes} color={c.topstitch.color} lenM={c.topstitch.stitchMm / 1000} />
      {c.piping.on && c.piping.hem ? <Ring r={radiusAt(profile, hemY)} y={hemY} sizeMm={c.piping.sizeMm} color={c.piping.color} /> : null}
      {c.piping.on && c.piping.neck ? <Ring r={radiusAt(profile, neckY)} y={neckY} sizeMm={c.piping.sizeMm} color={c.piping.color} /> : null}
      {c.zip.kind === 'metal' && path.length ? (
        <>
          <Tube path={openingPath(profile, phi, hemY + 0.004, top, 0.0015)} radius={0.004} color={darker(fabric, 0.6)} />
          <Points pts={teeth} color={c.zip.color} size={[0.0065, 0.0026, 0.0026]} metal />
        </>
      ) : null}
      {c.zip.kind === 'invisible' && path.length ? <Tube path={path} radius={0.0007} color={darker(fabric)} /> : null}
      {(c.zip.kind === 'metal' || c.zip.kind === 'invisible') && tab ? (
        <mesh position={[tab[0], tab[1] - 0.008, tab[2]]} rotation={[0, phi, 0]}>
          <boxGeometry args={[0.006, 0.016, 0.0025]} />
          <meshStandardMaterial color={c.zip.kind === 'metal' ? c.zip.color : darker(fabric, 0.9)} metalness={c.zip.kind === 'metal' ? 1 : 0.2} roughness={0.35} />
        </mesh>
      ) : null}
      {hooks.length ? <Points pts={hooks} color="#C8C8C8" size={[0.007, 0.003, 0.002]} metal /> : null}
    </group>
  );
}

/** details at a sleeve hem (inside the sleeve's own group: the sleeve hangs down its local -Y axis) */
export function SleeveConstruction({ d, hemY, r }: { d: Design; hemY: number; r: number }) {
  const c = constructionOf(d);
  const dashes = useMemo(() => {
    if (!c.topstitch.on || !c.topstitch.sleeve) return [];
    const out: Dash[] = [];
    for (let row = 0; row < c.topstitch.rows; row++) out.push(...ringDashes(r, hemY + c.topstitch.offsetCm / 100 + row * 0.006, c.topstitch.stitchMm));
    return out;
  }, [c.topstitch, hemY, r]);
  return (
    <group>
      <Dashes dashes={dashes} color={c.topstitch.color} lenM={c.topstitch.stitchMm / 1000} />
      {c.piping.on && c.piping.sleeve ? <Ring r={r} y={hemY} sizeMm={c.piping.sizeMm} color={c.piping.color} /> : null}
    </group>
  );
}
