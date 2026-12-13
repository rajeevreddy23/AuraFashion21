import React, { useRef, useState } from 'react';
import { PanResponder, StyleProp, View, ViewStyle } from 'react-native';
import Garment3D, { Garment3DProps } from './Garment3D';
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
      <Safe3D><Garment3D {...props} yaw={yaw} /></Safe3D>
    </View>
  );
}
