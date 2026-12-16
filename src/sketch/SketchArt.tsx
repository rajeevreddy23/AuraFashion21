/** Pure renderer for one view of a sketch. Used by the editor canvas, thumbnails and export. */
import React from 'react';
import Svg, { Defs, Ellipse, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { motifPath, MotifShape } from '@/studio/motifs';
import { buildGarment, sleeveBottom } from './garment';
import { Figure, FigureArms } from './Figure';
import { FabricOverlay, FillDefs, fabricOpacity } from './Fills';
import { ART_H, ART_W, GarmentSpec, PartKey, Shape, SketchView } from './types';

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
  else if (s.kind === 'stamp') el = <Path d={motifPath((s.stamp || 'butti') as MotifShape, s.box.x + s.box.w / 2, s.box.y + s.box.h / 2, Math.min(s.box.w, s.box.h) / 2)} {...common} fill={s.fill === 'none' ? s.stroke : s.fill} strokeWidth={0} />;
  else el = <Path d={s.d || ''} {...common} />;
  return <G transform={xfString(s)}>{el}</G>;
}

/** Garment-wide spec with one piece's own look applied on top. */
export const lookOf = (g: GarmentSpec, part?: PartKey): GarmentSpec => {
  const l = part ? g.looks?.[part] : undefined;
  return l ? { ...g, ...Object.fromEntries(Object.entries(l).filter(([, x]) => x)) } as GarmentSpec : g;
};

export function SketchArt({ view, uid, width, height, showGuide = true, background = '#FBF9F6', children, svgRef, highlight }: {
  view: SketchView; uid: string; width?: number | string; height?: number | string; showGuide?: boolean; background?: string;
  children?: React.ReactNode; svgRef?: React.Ref<any>; highlight?: PartKey | null;
}) {
  const g = view.garment;
  const male = view.figure === 'male';
  const parts = view.showGarment ? buildGarment(g, uid.endsWith('back') ? 'back' : 'front') : [];
  const fig = view.figure === 'none' ? null : (view.figure ?? 'female');
  const withFigure = showGuide && !!fig;
  const back = uid.endsWith('back');
  const sb = sleeveBottom(g);
  // hands and forearms come back in front of the garment below the sleeve cuff (or the armhole when sleeveless)
  const armsFrom = sb == null ? 236 : Math.max(262, sb + 4);
  const styled = (Object.keys(g.looks ?? {}) as PartKey[]).filter((k) => g.looks?.[k] && Object.values(g.looks[k]!).some(Boolean));
  return (
    <Svg ref={svgRef} width={width ?? '100%'} height={height ?? '100%'} viewBox={`0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="xMidYMid meet">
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
        {view.layers.filter((l) => l.erase.length).map((l) => (
          <Mask key={l.id} id={`${uid}-m-${l.id}`} maskUnits="userSpaceOnUse" x={0} y={0} width={ART_W} height={ART_H}>
            <Rect x={0} y={0} width={ART_W} height={ART_H} fill="#fff" />
            {l.erase.map((e, i) => <Path key={i} d={e.d} stroke="#000" strokeWidth={e.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
          </Mask>
        ))}
      </Defs>
      <Rect x={0} y={0} width={ART_W} height={ART_H} fill={background} />
      {withFigure && (
        <G>
          <Rect x={0} y={0} width={ART_W} height={ART_H} fill={`url(#${uid}-stage)`} />
          <Rect x={0} y={ART_H * 0.84} width={ART_W} height={ART_H * 0.16} fill={`url(#${uid}-floor)`} />
        </G>
      )}
      {withFigure && <Figure kind={fig!} skin={view.skin} back={back} uid={uid} />}
      <G transform={male ? `translate(${ART_W / 2} 0) scale(1.1 1) translate(${-ART_W / 2} 0)` : undefined}>
      {withFigure && parts.length > 0 && (
        // soft contact shadow the garment casts on the body and the backdrop (key light is upper-left)
        <G>
          {parts.filter((p) => p.fill !== 'none' && !p.shade).map((p) => <Path key={`sh2-${p.id}`} d={p.d} fill="#1B1510" opacity={0.05} transform="translate(9 13)" />)}
          {parts.filter((p) => p.fill !== 'none' && !p.shade).map((p) => <Path key={`sh1-${p.id}`} d={p.d} fill="#1B1510" opacity={0.08} transform="translate(4 6)" />)}
        </G>
      )}
      {parts.map((p) => {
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
            <Path d={p.d} fill={fill} stroke={stroke ?? 'none'} strokeWidth={p.width ?? 1.4} strokeLinejoin="round" strokeLinecap="round" />
            {fabric && <FabricOverlay id={own ? `${uid}-${p.part}` : uid} g={lg} d={p.d} part={p.part} />}
            {p.fill !== 'none' && p.id !== 'border' && p.id !== 'border2' && p.id !== 'keyhole' ? <Path d={p.d} fill={`url(#${uid}-round)`} /> : null}
            {hl ? <Path d={p.d} fill="none" stroke="#C0466F" strokeWidth={3.5} strokeDasharray="10 7" strokeLinejoin="round" /> : null}
          </G>
        );
      })}
      </G>
      {withFigure && parts.length > 0 && <FigureArms kind={fig!} skin={view.skin} back={back} uid={uid} from={armsFrom} />}
      {view.layers.filter((l) => l.visible).map((l) => (
        <G key={l.id} opacity={l.opacity} mask={l.erase.length ? `url(#${uid}-m-${l.id})` : undefined}>
          {l.shapes.map((s) => <ShapeNode key={s.id} s={s} />)}
        </G>
      ))}
      {children}
    </Svg>
  );
}
