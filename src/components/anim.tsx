/** Small, cheap animations (react-native Animated, native driver where possible). */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from 'react-native';

const ND = Platform.OS !== 'web';

/** Fades and slides a section up when it first appears (stagger with `delay`). */
export function FadeInUp({ delay = 0, children, style }: { delay?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
  }, [v, delay]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Pressable that springs down a little when touched. */
export function PressScale({ children, style, ...rest }: PressableProps & { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (x: number) => Animated.spring(s, { toValue: x, useNativeDriver: ND, speed: 40, bounciness: 8 }).start();
  // Sizing from the caller (flex, a fixed width, alignSelf) also goes on the Pressable, or a tile inside a row collapses to zero width.
  const flat = StyleSheet.flatten(style) ?? {};
  const outer: { -readonly [K in keyof ViewStyle]: ViewStyle[K] } = {};
  (['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf'] as const).forEach((k) => { if (flat[k] !== undefined) (outer as Record<string, unknown>)[k] = flat[k]; });
  if (typeof flat.width === 'number') outer.width = flat.width;
  return (
    <Pressable {...rest} style={outer} onPressIn={() => to(0.94)} onPressOut={() => to(1)}>
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Gentle repeating pulse for badges like "₹9 try-on". */
export function Pulse({ children, style, scale = 1.06 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; scale?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      Animated.timing(v, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={[style, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, scale] }) }] }]}>{children}</Animated.View>;
}

/** Slow floating motion for illustrations. */
export function Float({ children, style, distance = 6, duration = 1800 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; distance?: number; duration?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, duration]);
  return <Animated.View style={[style, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] }) }] }]}>{children}</Animated.View>;
}

/** Soft glowing orb that drifts slowly — the "silk light" behind Dressmate heroes. */
export function Glow({ size = 180, color = 'rgba(235,203,158,0.28)', style, duration = 5200, dx = 18, dy = 12 }: { size?: number; color?: string; style?: StyleProp<ViewStyle>; duration?: number; dx?: number; dy?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, duration]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        Platform.OS === 'web' ? ({ filter: `blur(${Math.round(size / 5)}px)` } as object) : { opacity: 0.7 },
        style,
        {
          transform: [
            { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -dy] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
          ],
        },
      ]}
    />
  );
}

/** A thin light sweep that glides across its parent every few seconds (put inside an overflow:hidden box). */
export function Sheen({ width = 320, every = 3600 }: { width?: number; every?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      Animated.delay(every),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: ND }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, every]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', top: -20, bottom: -20, width: 36, backgroundColor: 'rgba(255,255,255,0.22)',
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-60, width + 60] }) }, { rotate: '18deg' }],
      }}
    />
  );
}

/** Playful back-and-forth tilt for stickers and badges. */
export function Wiggle({ children, style, deg = 4, duration = 1400, base = 0 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; deg?: number; duration?: number; base?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, duration]);
  return <Animated.View style={[style, { transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: [`${base - deg}deg`, `${base + deg}deg`] }) }] }]}>{children}</Animated.View>;
}

/** Endless ticker: renders `children` twice and slides left by `width` forever. */
export function Marquee({ children, width, speed = 40 }: { children: React.ReactNode; width: number; speed?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!width) return;
    v.setValue(0);
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: (width / speed) * 1000, easing: Easing.linear, useNativeDriver: ND }));
    loop.start();
    return () => loop.stop();
  }, [v, width, speed]);
  return (
    <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, -width] }) }] }}>
      {children}
      {children}
    </Animated.View>
  );
}
