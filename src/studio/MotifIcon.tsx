import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { colors } from '@/theme';
import { MotifShape, motifPath } from './motifs';

export function MotifIcon({ shape, size = 28, color = colors.secondary }: { shape: MotifShape; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size}>
      <Path d={motifPath(shape, size / 2, size / 2, size / 2 - 1)} fill={color} />
    </Svg>
  );
}
