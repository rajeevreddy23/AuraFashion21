import React, { Suspense, lazy, useRef, useState } from 'react';
import { ActivityIndicator, PanResponder, StyleProp, View, ViewStyle } from 'react-native';
import type { Garment3DProps } from './Garment3D';

/** The 3D engine (three.js) downloads only when a 3D view first opens, so other pages open fast. */
const Garment3D = lazy(() => import('./Garment3D'));
import { Safe3D } from './Safe3D';

/** Garment3D + drag-to-rotate (works with touch and mouse). */
export default function Viewport3D({ style, ...props }: Omit<Garment3DProps, 'yaw'> & { style?: StyleProp<ViewStyle> }) {
  const [yaw, setYaw] = useState(0);
  const start = useRef(0);
  const yawRef = useRef(0);
  yawRef.current = yaw;
  const pr = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 4,
      onPanResponderGrant: () => { start.current = yawRef.current; },
      onPanResponderMove: (_e, g) => setYaw(start.current + g.dx * 0.012),
    })
  ).current;
  return (
    <View style={[{ overflow: 'hidden' }, style]} {...pr.panHandlers}>
      <Safe3D>
        <Suspense fallback={<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#8C1D2C" /></View>}>
          <Garment3D {...props} yaw={yaw} />
        </Suspense>
      </Safe3D>
    </View>
  );
}
