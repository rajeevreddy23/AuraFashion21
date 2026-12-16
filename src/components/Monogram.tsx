/**
 * Dressmate's DP monogram (Ribbon script): a wine italic D whose upright doubles as a P,
 * shown only by a rose curve inside the D. The same artwork makes the app icon, the splash
 * and this animated version for the opening screen.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleProp, View, ViewStyle } from 'react-native';
import { fonts } from '@/theme';

const D_IMG = require('../../assets/brand/logo-d.png');
const P_IMG = require('../../assets/brand/logo-p.png');
const D_LIGHT = require('../../assets/brand/logo-d-light.png');

export const LOGO_MAROON = '#6E1C3A';
export const LOGO_ROSE = '#D67892';

/** The still mark. */
/** `light` draws the D in ivory for dark backgrounds. */
export function Monogram({ size = 64, light = false }: { size?: number; light?: boolean }) {
  return (
    <View style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel="Dressmate">
      <Image source={light ? D_LIGHT : D_IMG} style={{ position: 'absolute', width: size, height: size }} />
      <Image source={P_IMG} style={{ position: 'absolute', width: size, height: size }} />
    </View>
  );
}

/**
 * The opening animation: the D rises and settles, the P slides into it, a soft light passes over,
 * then the name appears letter by letter. Loops gently while the app is getting ready.
 */
export function AnimatedMonogram({ size = 112, showName = true, light = false, style }: { size?: number; showName?: boolean; light?: boolean; style?: StyleProp<ViewStyle> }) {
  const d = useRef(new Animated.Value(0)).current;
  const p = useRef(new Animated.Value(0)).current;
  const name = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    Animated.sequence([
      Animated.timing(d, { toValue: 1, duration: 650, easing: ease, useNativeDriver: true }),
      Animated.timing(p, { toValue: 1, duration: 520, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
      Animated.timing(name, { toValue: 1, duration: 600, easing: ease, useNativeDriver: true }),
    ]).start(() => {
      Animated.loop(Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])).start();
    });
  }, [d, p, name, breathe]);
  const dStyle = {
    opacity: d,
    transform: [
      { translateY: d.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
      { scale: Animated.add(d.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }), breathe.interpolate({ inputRange: [0, 1], outputRange: [0, 0.03] })) },
    ],
  };
  const pStyle = {
    opacity: p,
    transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [size * 0.12, 0] }) }],
  };
  const letters = 'DRESSMATE'.split('');
  return (
    <View style={[{ alignItems: 'center' }, style]} accessibilityRole="image" accessibilityLabel="Dressmate">
      <Animated.View style={[{ width: size, height: size }, dStyle]}>
        <Image source={light ? D_LIGHT : D_IMG} style={{ position: 'absolute', width: size, height: size }} />
        <Animated.View style={[{ position: 'absolute', width: size, height: size }, pStyle]}>
          <Image source={P_IMG} style={{ width: size, height: size }} />
        </Animated.View>
      </Animated.View>
      {showName ? (
        <View style={{ flexDirection: 'row', marginTop: 18 }}>
          {letters.map((ch, i) => {
            const a = name.interpolate({ inputRange: [i / letters.length * 0.7, Math.min(1, i / letters.length * 0.7 + 0.3)], outputRange: [0, 1], extrapolate: 'clamp' });
            return (
              <Animated.Text key={i} style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }], fontFamily: fonts.bodySemi, fontSize: 13, letterSpacing: 5, color: light ? '#C9CDD3' : LOGO_MAROON }}>
                {ch}
              </Animated.Text>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
