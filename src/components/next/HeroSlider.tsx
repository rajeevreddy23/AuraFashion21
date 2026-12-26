/**
 * A slide track for heroes: every slide sits side by side and the track slides from one to the next.
 * It follows a finger or a mouse while dragging, snaps to the nearest slide, and moves on by itself
 * until someone touches it. The slide that is showing is drawn again each time it comes in, so the
 * motion inside it (photos zooming, type rising) plays again on every visit.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { fonts } from '@/theme';
import { Icon } from '@/components/Icon';
import { useReducedMotion } from './kit';
import { fillBar } from './motion';

const ND = Platform.OS !== 'web';
const pad2 = (n: number) => String(n).padStart(2, '0');

export interface Slide { key: string; label?: string; render: (w: number, h: number) => React.ReactNode }
export interface SliderLook { dot: string; dotOff: string; text: string; chip: string; chipText: string }

export const DARK_LOOK: SliderLook = { dot: '#FFFFFF', dotOff: 'rgba(255,255,255,0.4)', text: '#FFFFFF', chip: 'rgba(0,0,0,0.38)', chipText: '#FFFFFF' };

export function useSlideIndex(count: number, every = 6500) {
  const still = useReducedMotion();
  const [i, setI] = useState(0);
  const touched = useRef(0);
  const set = (n: number) => { touched.current = Date.now(); setI(((n % count) + count) % count); };
  useEffect(() => {
    if (still || count < 2) return;
    const t = setInterval(() => { if (Date.now() - touched.current > 12000) setI((c) => (c + 1) % count); }, every);
    return () => clearInterval(t);
  }, [still, count, every]);
  return { i, set, still, every };
}

interface Props {
  slides: Slide[];
  height: number;
  index: number;
  onIndex: (n: number) => void;
  radius?: number;
  look?: SliderLook;
  controls?: 'overlay' | 'none';
  every?: number;
  style?: ViewStyle;
  label?: string;
}

export default function HeroSlider({ slides, height, index, onIndex, radius = 0, look = DARK_LOOK, controls = 'overlay', every = 6500, style, label }: Props) {
  const [w, setW] = useState(0);
  const still = useReducedMotion();
  const x = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const visits = useRef<Record<number, number>>({});
  const [, force] = useState(0);
  const n = slides.length;

  // count each visit so the slide is drawn fresh and its motion plays again
  const visit = useMemo(() => { visits.current[index] = (visits.current[index] ?? 0) + 1; return visits.current[index]; }, [index]);

  useEffect(() => {
    if (!w) return;
    if (still) { x.setValue(-index * w); return; }
    Animated.timing(x, { toValue: -index * w, duration: 640, easing: Easing.bezier(0.2, 0.75, 0.2, 1), useNativeDriver: ND }).start();
  }, [index, w, still, x]);

  const idxRef = useRef(index); idxRef.current = index;
  const wRef = useRef(w); wRef.current = w;
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_e, g) => {
      const atEdge = (idxRef.current === 0 && g.dx > 0) || (idxRef.current === n - 1 && g.dx < 0);
      drag.setValue(atEdge ? g.dx * 0.3 : g.dx);
    },
    onPanResponderRelease: (_e, g) => {
      const far = Math.abs(g.dx) > Math.min(90, wRef.current * 0.18) || Math.abs(g.vx) > 0.45;
      Animated.timing(drag, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
      if (far) onIndex(g.dx < 0 ? (idxRef.current + 1) % n : (idxRef.current - 1 + n) % n);
      else force((k) => k + 1);
    },
    onPanResponderTerminate: () => { Animated.timing(drag, { toValue: 0, duration: 200, useNativeDriver: ND }).start(); },
  }), [n, onIndex, drag]);

  const tx = Animated.add(x, drag);
  return (
    <View
      style={[{ height, borderRadius: radius, overflow: 'hidden' }, style]}
      onLayout={(e) => { const nw = Math.floor(e.nativeEvent.layout.width); if (nw && nw !== w) { setW(nw); x.setValue(-index * nw); } }}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: `Slide ${index + 1} of ${n}` }}
      {...pan.panHandlers}
    >
      {w ? (
        <Animated.View style={{ flexDirection: 'row', width: w * n, height, transform: [{ translateX: tx }] }}>
          {slides.map((sl, k) => {
            const near = Math.abs(k - index) <= 1 || (index === 0 && k === n - 1) || (index === n - 1 && k === 0);
            return (
              <View key={k === index ? `${sl.key}-${visit}` : sl.key} style={{ width: w, height, overflow: 'hidden' }} accessibilityElementsHidden={k !== index} importantForAccessibility={k === index ? 'auto' : 'no-hide-descendants'}>
                {near ? sl.render(w, height) : null}
              </View>
            );
          })}
        </Animated.View>
      ) : null}
      {controls === 'overlay' && n > 1 ? (
        <>
          <View pointerEvents="box-none" style={st.bar}>
            <View style={[st.count, { backgroundColor: look.chip }]}><Text style={[st.countT, { color: look.chipText }]}>{pad2(index + 1)} / {pad2(n)}</Text></View>
            <View style={[st.dots, { backgroundColor: look.chip }]}>
              {slides.map((sl, k) => (
                <Pressable key={sl.key} onPress={() => onIndex(k)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Show slide ${k + 1}${sl.label ? `, ${sl.label}` : ''}`} style={[st.dot, { backgroundColor: look.dotOff, width: k === index ? 26 : 7 }]}>
                  {k === index && !still ? <View key={`f${visit}`} style={[st.fill, { backgroundColor: look.dot }, fillBar(every)]} /> : k === index ? <View style={[st.fill, { backgroundColor: look.dot, width: '100%' }]} /> : null}
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable onPress={() => onIndex(index - 1 < 0 ? n - 1 : index - 1)} style={[st.arrow, { backgroundColor: look.chip }]} accessibilityRole="button" accessibilityLabel="Previous slide"><Icon name="chevron_left" size={18} color={look.chipText} /></Pressable>
              <Pressable onPress={() => onIndex((index + 1) % n)} style={[st.arrow, { backgroundColor: look.chip }]} accessibilityRole="button" accessibilityLabel="Next slide"><Icon name="chevron_right" size={18} color={look.chipText} /></Pressable>
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { position: 'absolute', left: 14, right: 14, bottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { borderRadius: 14, paddingHorizontal: 10, height: 28, justifyContent: 'center' },
  countT: { fontFamily: fonts.bodyBold, fontSize: 11.5, letterSpacing: 1 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 10, borderRadius: 14 },
  dot: { height: 7, borderRadius: 4, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  arrow: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
