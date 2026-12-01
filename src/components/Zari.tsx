/**
 * Stitch line — Dressmate's signature detail (kept under the old `Zari` name so every screen picks it up).
 * A tailor's running stitch in champagne thread: even dashes with a tiny knot every few stitches,
 * over an optional hairline, like the seam guide on a pattern sheet.
 */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';
import { colors } from '@/theme';

export function Zari({ height = 10, color = colors.gold, bg = 'transparent', flip = false, id = 'z', seam = true }: { height?: number; color?: string; bg?: string; flip?: boolean; id?: string; seam?: boolean }) {
  const h = Math.max(6, height);
  const dash = h * 1.1;
  const gap = h * 0.7;
  const unit = (dash + gap) * 4; // 4 stitches, then a knot
  const y = h * 0.55;
  return (
    <View style={{ height: h, width: '100%', backgroundColor: bg, transform: flip ? [{ scaleY: -1 }] : undefined }} pointerEvents="none">
      <Svg width="100%" height={h}>
        <Defs>
          <Pattern id={`stitch-${id}`} x={0} y={0} width={unit} height={h} patternUnits="userSpaceOnUse">
            {[0, 1, 2, 3].map((i) => (
              <Line key={i} x1={i * (dash + gap) + gap / 2} y1={y} x2={i * (dash + gap) + gap / 2 + dash} y2={y} stroke={color} strokeWidth={Math.max(1.2, h * 0.16)} strokeLinecap="round" />
            ))}
            <Circle cx={unit - gap / 4} cy={y} r={Math.max(1, h * 0.12)} fill={color} />
          </Pattern>
        </Defs>
        {seam ? <Line x1={0} y1={0.5} x2="100%" y2={0.5} stroke={color} strokeOpacity={0.35} strokeWidth={1} /> : null}
        <Rect x={0} y={0} width="100%" height={h} fill={`url(#stitch-${id})`} />
      </Svg>
    </View>
  );
}
