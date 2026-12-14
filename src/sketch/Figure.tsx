/** Human figure drawn behind a garment: a rendered studio mannequin for the standard tones, a vector figure for custom ones. */
import React, { useMemo } from 'react';
import { ClipPath, Defs, Ellipse, G, Image, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { buildFigure, DEFAULT_SKIN, FigureKind } from './figure';
import { modelImage } from './modelImages';
import { ART_H, ART_W } from './types';

function Ground({ id }: { id: string }) {
  return (
    <G>
      <Defs>
        <RadialGradient id={`${id}-gnd`} cx={300} cy={782} r={150} gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor="#1C1712" stopOpacity={0.32} />
          <Stop offset={0.55} stopColor="#1C1712" stopOpacity={0.1} />
          <Stop offset={1} stopColor="#1C1712" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={300} cy={782} rx={150} ry={16} fill={`url(#${id}-gnd)`} />
    </G>
  );
}

export function Figure({ kind = 'female', skin = DEFAULT_SKIN, back = false, uid }: { kind?: FigureKind; skin?: string; back?: boolean; uid: string }) {
  const id = `fg-${uid}`;
  const img = modelImage(kind, back, skin);
  const vec = useMemo(() => (img ? null : buildFigure(kind, skin, back, id)), [img, kind, skin, back, id]);
  if (img) {
    return (
      <G>
        <Ground id={id} />
        <Image href={img.body} x={0} y={0} width={ART_W} height={ART_H} preserveAspectRatio="none" />
      </G>
    );
  }
  const { grads, paths } = vec!;
  return (
    <G>
      <Defs>
        {grads.map((g) => {
          const units = g.units === 'box' ? 'objectBoundingBox' : 'userSpaceOnUse';
          const stops = g.stops.map(([o, c, op], i) => <Stop key={i} offset={o} stopColor={c} stopOpacity={op ?? 1} />);
          return g.kind === 'linear'
            ? <LinearGradient key={g.id} id={g.id} gradientUnits={units} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>{stops}</LinearGradient>
            : <RadialGradient key={g.id} id={g.id} gradientUnits={units} cx={g.cx} cy={g.cy} r={g.r}>{stops}</RadialGradient>;
        })}
      </Defs>
      {paths.map((p, i) => (
        <Path key={i} d={p.d} fill={p.fill} stroke={p.stroke} strokeWidth={p.sw} strokeLinecap="round" opacity={p.opacity} transform={p.tf} />
      ))}
    </G>
  );
}

/** The model's forearms and hands, drawn over the garment below `from` so hands rest in front of a skirt
 *  instead of disappearing behind it. */
export function FigureArms({ kind = 'female', skin = DEFAULT_SKIN, back = false, uid, from }: { kind?: FigureKind; skin?: string; back?: boolean; uid: string; from: number }) {
  const id = `fa-${uid}`;
  const img = modelImage(kind, back, skin);
  if (img) {
    return (
      <G>
        <Defs>
          <ClipPath id={`${id}-c`}><Rect x={0} y={from} width={ART_W} height={ART_H - from} /></ClipPath>
        </Defs>
        <G clipPath={`url(#${id}-c)`}>
          <Image href={img.arms} x={0} y={0} width={ART_W} height={ART_H} preserveAspectRatio="none" />
        </G>
      </G>
    );
  }
  return <VectorArms kind={kind} skin={skin} back={back} id={id} from={from} />;
}

function VectorArms({ kind, skin, back, id, from }: { kind: FigureKind; skin: string; back: boolean; id: string; from: number }) {
  const { grads, paths } = useMemo(() => buildFigure(kind, skin, back, id, 'arms'), [kind, skin, back, id]);
  return (
    <G>
      <Defs>
        {grads.map((g) => {
          const units = g.units === 'box' ? 'objectBoundingBox' : 'userSpaceOnUse';
          const stops = g.stops.map(([o, c, op], i) => <Stop key={i} offset={o} stopColor={c} stopOpacity={op ?? 1} />);
          return g.kind === 'linear'
            ? <LinearGradient key={g.id} id={g.id} gradientUnits={units} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>{stops}</LinearGradient>
            : <RadialGradient key={g.id} id={g.id} gradientUnits={units} cx={g.cx} cy={g.cy} r={g.r}>{stops}</RadialGradient>;
        })}
        <ClipPath id={`${id}-c`}><Rect x={0} y={from} width={ART_W} height={ART_H - from} /></ClipPath>
      </Defs>
      <G clipPath={`url(#${id}-c)`}>
        {paths.map((p, i) => (
          <Path key={i} d={p.d} fill={p.fill} stroke={p.stroke} strokeWidth={p.sw} strokeLinecap="round" opacity={p.opacity} transform={p.tf} />
        ))}
      </G>
    </G>
  );
}
