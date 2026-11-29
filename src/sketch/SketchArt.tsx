/** Pure renderer for one view of a sketch. Used by the editor canvas, thumbnails and export. */
import React from 'react';
import Svg, { Defs, Ellipse, G, Mask, Path, Rect } from 'react-native-svg';
import { motifPath, MotifShape } from '@/studio/motifs';
import { buildGarment, CROQUIS } from './garment';
import { FabricOverlay, FillDefs, fabricOpacity } from './Fills';
import { ART_H, ART_W, Shape, SketchView } from './types';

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

export function SketchArt({ view, uid, width, height, showGuide = true, background = '#FBF9F6', children, svgRef }: {
  view: SketchView; uid: string; width?: number | string; height?: number | string; showGuide?: boolean; background?: string;
  children?: React.ReactNode; svgRef?: React.Ref<any>;
}) {
  const g = view.garment;
  const parts = view.showGarment ? buildGarment(g, uid.endsWith('back') ? 'back' : 'front') : [];
  return (
    <Svg ref={svgRef} width={width ?? '100%'} height={height ?? '100%'} viewBox={`0 0 ${ART_W} ${ART_H}`} preserveAspectRatio="xMidYMid meet">
      <FillDefs id={uid} g={g} />
      <Defs>
        {view.layers.filter((l) => l.erase.length).map((l) => (
          <Mask key={l.id} id={`${uid}-m-${l.id}`} maskUnits="userSpaceOnUse" x={0} y={0} width={ART_W} height={ART_H}>
            <Rect x={0} y={0} width={ART_W} height={ART_H} fill="#fff" />
            {l.erase.map((e, i) => <Path key={i} d={e.d} stroke="#000" strokeWidth={e.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
          </Mask>
        ))}
      </Defs>
      <Rect x={0} y={0} width={ART_W} height={ART_H} fill={background} />
      {showGuide && <Path d={CROQUIS.join(' ')} stroke="#B9B3A8" strokeWidth={1.2} strokeDasharray="4 5" fill="none" />}
      {parts.map((p) => (
        <G key={p.id} opacity={(p.opacity ?? 1) * (p.fabric ? fabricOpacity(g) : 1)}>
          <Path d={p.d} fill={p.fill} stroke={p.stroke ?? 'none'} strokeWidth={p.width ?? 1.4} strokeLinejoin="round" strokeLinecap="round" />
          {p.fabric && <FabricOverlay id={uid} g={g} d={p.d} />}
        </G>
      ))}
      {view.layers.filter((l) => l.visible).map((l) => (
        <G key={l.id} opacity={l.opacity} mask={l.erase.length ? `url(#${uid}-m-${l.id})` : undefined}>
          {l.shapes.map((s) => <ShapeNode key={s.id} s={s} />)}
        </G>
      ))}
      {children}
    </Svg>
  );
}
