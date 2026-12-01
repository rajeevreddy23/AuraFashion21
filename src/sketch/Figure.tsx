/** Shaded human figure (female / male) drawn behind a garment. Geometry lives in figure.ts. */
import React, { useMemo } from 'react';
import { Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { buildFigure, DEFAULT_SKIN, FigureKind } from './figure';

export function Figure({ kind = 'female', skin = DEFAULT_SKIN, back = false, uid }: { kind?: FigureKind; skin?: string; back?: boolean; uid: string }) {
  const id = `fg-${uid}`;
  const { grads, paths } = useMemo(() => buildFigure(kind, skin, back, id), [kind, skin, back, id]);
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
