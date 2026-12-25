/** Pure renderer for one view of a sketch. Used by the editor canvas, thumbnails and export. */
import React from 'react';
import { Platform } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, FeDisplacementMap, FeTurbulence, Filter, G, Line, LinearGradient, Mask, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { motifPath, MotifShape } from '@/studio/motifs';
import { libMotif } from './motifLib';
import { buildGarment, TEMPLATES } from './garment';
import { STREET_INK } from './street';
import { FabricOverlay, FillDefs, fabricOpacity } from './Fills';
import { ART_H, ART_W, GarmentSpec, PartKey, Shape, SketchView } from './types';

const GRAPHITE = '#2E2B28';

export function xfString(s: Shape) {
  const cx = s.box.x + s.box.w / 2, cy = s.box.y + s.box.h / 2;
  const { tx, ty, sx, sy, rot } = s.xf;
  return `translate(${cx + tx} ${cy + ty}) rotate(${rot}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;
}

export function ShapeNode({ s }: { s: Shape }) {
  const common = { stroke: s.stroke, strokeWidth: s.width, fill: s.fill, opacity: s.opacity, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  let el: React.ReactNode;
  if (s.kind === 'rect') el = <Rect x={s.box.x} y={s.box.y} width={s.box.w} height={s.box.h} rx={2} {...common} />;
  else if (s.kind === 'ellipse') el = <Ellipse cx={s.box.x + s.box.w / 2} cy={s.box.y + s.box.h / 2} rx={s.box.w / 2} ry={s.box.h / 2} {...common} />;
  else if (s.kind === 'stamp' && s.stamp?.startsWith('lib:')) {
    const m = libMotif(s.stamp);
    const k = Math.min(s.box.w, s.box.h) / 100;
    el = m ? <Path d={m.d} transform={`translate(${s.box.x + s.box.w / 2 - 50 * k} ${s.box.y + s.box.h / 2 - 50 * k}) scale(${k})`} fill={s.fill === 'none' ? s.stroke : s.fill} fillRule="evenodd" opacity={s.opacity} /> : null;
  }
  else if (s.kind === 'stamp') el = <Path d={motifPath((s.stamp || 'butti') as MotifShape, s.box.x + s.box.w / 2, s.box.y + s.box.h / 2, Math.min(s.box.w, s.box.h) / 2)} {...common} fill={s.fill === 'none' ? s.stroke : s.fill} strokeWidth={0} />;
  else el = <Path d={s.d || ''} {...common} />;
  return <G transform={xfString(s)}>{el}</G>;
}

/** Garment-wide spec with one piece's own look applied on top. */
export const lookOf = (g: GarmentSpec, part?: PartKey): GarmentSpec => {
  const l = part ? g.looks?.[part] : undefined;
  return l ? { ...g, ...Object.fromEntries(Object.entries(l).filter(([, x]) => x)) } as GarmentSpec : g;
};

/** The garment outline pieces that a designable part is drawn inside (its drawings are clipped to these). */
export const partShapes = (parts: ReturnType<typeof buildGarment>, k: PartKey) =>
  parts.filter((p) => p.part === k && !p.shade && p.fill !== 'none');

/**
 * Renders one view: the garment (no model figure: the studio is a clean flat drawing) plus the free drawing layers.
 * A shape drawn for one part (shape.part) is clipped to that part's outline, so parts drawn one by one combine into
 * the whole outfit. `focus` shows one part alone (others as faint dashed guides); `cad` draws a flat technical style.
 */
export function SketchArt({ view, uid, width, height, showGuide: _showGuide = true, background = '#FBF9F6', children, svgRef, highlight, focus, cad, viewBox, side, soft, pencil }: {
  view: SketchView; uid: string; width?: number | string; height?: number | string; showGuide?: boolean; background?: string;
  children?: React.ReactNode; svgRef?: React.Ref<any>; highlight?: PartKey | null; focus?: PartKey | null; cad?: boolean; viewBox?: string;
  /** hide the faint outlines of the other parts (thumbnails) */
  soft?: boolean;
  /** which side this view is (defaults to the uid ending in "back") */
  side?: 'front' | 'back';
  /** fashion-sketch look: graphite outlines, a light marker wash of the colour, hatched shading */
  pencil?: boolean;
}) {
  const g = view.garment;
  const street = !!TEMPLATES[g.template]?.street;
  const back = side ? side === 'back' : uid.endsWith('back');
  const all = view.showGarment ? buildGarment(g, back ? 'back' : 'front') : [];
  const parts = focus ? all.filter((p) => p.part === focus) : all;
  const ghosts = focus && !soft ? all.filter((p) => p.part !== focus && !p.shade && p.fill !== 'none') : [];
  const clipKeys = Array.from(new Set(view.layers.flatMap((l) => l.shapes.map((x) => x.part)).filter(Boolean))) as PartKey[];
  const styled = (Object.keys(g.looks ?? {}) as PartKey[]).filter((k) => g.looks?.[k] && Object.values(g.looks[k]!).some(Boolean));
  return (
    <Svg ref={svgRef} width={width ?? '100%'} height={height ?? '100%'} viewBox={viewBox ?? `0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="xMidYMid meet">
      <FillDefs id={uid} g={g} />
      {styled.map((k) => <FillDefs key={k} id={`${uid}-${k}`} g={lookOf(g, k)} />)}
      <Defs>
        {/* round-body shading: each piece darkens toward its edges as the cloth turns away from the light */}
        <LinearGradient id={`${uid}-round`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#120A05" stopOpacity={0.3} />
          <Stop offset="0.2" stopColor="#120A05" stopOpacity={0.04} />
          <Stop offset="0.42" stopColor="#FFFFFF" stopOpacity={0.1} />
          <Stop offset="0.7" stopColor="#120A05" stopOpacity={0.02} />
          <Stop offset="1" stopColor="#120A05" stopOpacity={0.34} />
        </LinearGradient>
        {/* studio backdrop: a soft key light behind the model and a floor that falls into shade */}
        <RadialGradient id={`${uid}-stage`} cx="0.46" cy="0.36" r="0.75">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.55} />
          <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="1" stopColor="#3A332C" stopOpacity={0.14} />
        </RadialGradient>
        <LinearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3A332C" stopOpacity={0} />
          <Stop offset="1" stopColor="#3A332C" stopOpacity={0.12} />
        </LinearGradient>
        {clipKeys.map((k) => (
          <ClipPath key={k} id={`${uid}-clip-${k}`}>
            {partShapes(all, k).map((p) => <Path key={p.id} d={p.d} />)}
          </ClipPath>
        ))}
        {view.layers.filter((l) => l.erase.length).map((l) => (
          <Mask key={l.id} id={`${uid}-m-${l.id}`} maskUnits="userSpaceOnUse" x={0} y={0} width={ART_W} height={ART_H}>
            <Rect x={0} y={0} width={ART_W} height={ART_H} fill="#fff" />
            {l.erase.map((e, i) => <Path key={i} d={e.d} stroke="#000" strokeWidth={e.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
          </Mask>
        ))}
      </Defs>
      {pencil ? (
        <Defs>
          <Pattern id={`${uid}-hatch`} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
            <Line x1={0} y1={0} x2={0} y2={5} stroke={GRAPHITE} strokeWidth={0.7} opacity={0.55} />
          </Pattern>
          {Platform.OS === 'web' ? (
            <Filter id={`${uid}-pencil`} x="-5%" y="-5%" width="110%" height="110%">
              <FeTurbulence type="fractalNoise" baseFrequency={0.04} numOctaves={2} seed={3} result="n" />
              <FeDisplacementMap in="SourceGraphic" in2="n" scale={2.2} xChannelSelector="R" yChannelSelector="G" />
            </Filter>
          ) : null}
        </Defs>
      ) : null}
      <Rect x={0} y={0} width={ART_W} height={ART_H} fill={background} />
      {ghosts.map((p) => <Path key={`gh-${p.id}`} d={p.d} fill="none" stroke="#A8A29A" strokeWidth={1.1} strokeDasharray="5 6" opacity={0.45} />)}
      <G>
      {pencil ? parts.map((p) => {
        // fashion sketch: hatched shadows, a light wash of the fabric colour with its print, graphite lines on top
        if (p.shade) return <Path key={p.id} d={p.d} fill={`url(#${uid}-hatch)`} opacity={0.5} />;
        const own = !!p.part && styled.includes(p.part);
        const lg = own ? lookOf(g, p.part) : g;
        const fill = own && g.looks![p.part!]!.colour && p.fill !== 'none' ? g.looks![p.part!]!.colour! : p.fill;
        const pid = own ? `${uid}-${p.part}` : uid;
        const flowing = p.part === 'bottom' || p.part === 'dupatta';
        return (
          <G key={p.id}>
            {p.fill !== 'none' ? <Path d={p.d} fill={fill} opacity={0.3} /> : null}
            {p.fill !== 'none' && lg.pattern !== 'solid' ? <Path d={p.d} fill={`url(#${pid}-${lg.pattern === 'butti' ? 'butti' : 'pat'})`} opacity={0.5} /> : null}
            {p.fill !== 'none' && flowing ? <Path d={p.d} fill={`url(#${uid}-hatch)`} opacity={0.12} /> : null}
          </G>
        );
      }) : null}
      {pencil ? (
        <G filter={Platform.OS === 'web' ? `url(#${uid}-pencil)` : undefined}>
          {parts.filter((p) => !p.shade).map((p) => (
            <G key={`pl-${p.id}`}>
              <Path d={p.d} fill="none" stroke={GRAPHITE} strokeWidth={p.fill === 'none' ? 0.9 : 1.6} strokeDasharray={p.dash} strokeLinejoin="round" strokeLinecap="round" opacity={0.92} />
              {p.fill !== 'none' && !p.dash ? <Path d={p.d} fill="none" stroke={GRAPHITE} strokeWidth={0.7} opacity={0.35} transform="translate(0.9 0.6)" /> : null}
            </G>
          ))}
        </G>
      ) : null}
      {!pencil && parts.map((p) => {
        if (p.shade) return <Path key={p.id} d={p.d} fill={p.fill} opacity={p.opacity ?? 1} stroke={p.stroke ?? 'none'} strokeWidth={p.width ?? 1} strokeLinecap="round" />;
        const own = !!p.part && styled.includes(p.part);
        const lg = own ? lookOf(g, p.part) : g;
        const look = own ? g.looks![p.part!]! : undefined;
        const fill = look?.colour && p.fill !== 'none' ? look.colour : p.fill;
        const stroke = look?.colour && p.fill === 'none' && p.id === 'waistline' ? look.colour : p.stroke;
        const fabric = p.fill !== 'none' && (p.fabric || !!(look && (look.pattern || look.fabric)));
        const hl = highlight && p.part === highlight && p.fill !== 'none';
        return (
          <G key={p.id} opacity={(p.opacity ?? 1) * (fabric ? fabricOpacity(lg) : 1)}>
            <Path d={p.d} fill={fill} stroke={cad && p.fill !== 'none' ? 'none' : street && p.fill !== 'none' && !p.dash ? STREET_INK : stroke ?? 'none'} strokeWidth={street && p.fill !== 'none' && !p.dash ? 2 : p.width ?? 1.4} strokeDasharray={p.dash} strokeLinejoin="round" strokeLinecap="round" />
            {fabric && <FabricOverlay id={own ? `${uid}-${p.part}` : uid} g={lg} d={p.d} part={cad ? 'border' : p.part} />}
            {!cad && !street && p.fill !== 'none' && p.id !== 'border' && p.id !== 'border2' && p.id !== 'keyhole' ? <Path d={p.d} fill={`url(#${uid}-round)`} /> : null}
            {hl ? <Path d={p.d} fill="none" stroke="#C0466F" strokeWidth={3.5} strokeDasharray="10 7" strokeLinejoin="round" /> : null}
          </G>
        );
      })}
      </G>
      {view.layers.filter((l) => l.visible).map((l) => (
        <G key={l.id} opacity={l.opacity} mask={l.erase.length ? `url(#${uid}-m-${l.id})` : undefined}>
          {l.shapes.filter((x) => !focus || x.part === focus).map((x) => (x.part ? (
            <G key={x.id} clipPath={`url(#${uid}-clip-${x.part})`}><ShapeNode s={x} /></G>
          ) : <ShapeNode key={x.id} s={x} />))}
        </G>
      ))}
      {cad ? parts.filter((p) => !p.shade && p.fill !== 'none').map((p) => (
        <Path key={`ol-${p.id}`} d={p.d} fill="none" stroke="#1E2530" strokeWidth={focus ? 2 : 1.6} strokeLinejoin="round" strokeLinecap="round" />
      )) : null}
      {children}
    </Svg>
  );
}
