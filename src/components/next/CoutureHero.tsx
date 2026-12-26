/**
 * Classic home opener: a quiet couture campaign. One saree at a time in a tall photo with a fine silver frame,
 * its pallu in a second photo, and a strip of the other sarees to pick from. Moves on by itself until someone touches it.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { fonts } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { useWide } from '@/components/Nav';
import { rupee } from '@/config/pricing';
import { priceText } from '@/data/price';
import { FromTop, Pill, useReducedMotion } from './kit';

const SILVER = '#C9CDD4';
const SOFT = 'rgba(255,255,255,0.72)';
const LOOKS = [
  { id: 'sr001', name: 'Emerald Zardozi', front: 'emerald-zardozi-front', fr: 1.939, side: 'emerald-zardozi-pallu', sideR: 1.934, line: 'Zardozi borders on fluid georgette' },
  { id: 'sr004', name: 'Royal Purple Silk', front: 'purple-silk-front', fr: 2.433, side: 'purple-silk-pallu', sideR: 2.423, line: 'Royal silk, zari from hem to shoulder' },
  { id: 'sr003', name: 'Rose Gold Tissue', front: 'rosegold-crystal-front', fr: 2.346, side: 'rosegold-crystal-pallu', sideR: 2.34, line: 'Tissue that glows, edged in crystal' },
  { id: 'sr002', name: 'Black Sequin', front: 'black-sequin-front', fr: 2.346, side: 'black-sequin-pallu', sideR: 2.34, line: 'Sequin checks and a silver border' },
];
const ND = Platform.OS !== 'web';
const pad2 = (n: number) => String(n).padStart(2, '0');

export default function CoutureHero() {
  const products = useApp((s) => s.products);
  const startTryOn = useApp((s) => s.startTryOn);
  const looks = useMemo(() => LOOKS.flatMap((l) => { const p = products.find((x) => x.id === l.id); return p ? [{ ...l, p }] : []; }), [products]);
  const { width } = useWindowDimensions();
  const wide = useWide();
  const still = useReducedMotion();
  const [i, setI] = useState(0);
  const touched = useRef(0);
  const [box, setBox] = useState(0);
  const enter = useRef(new Animated.Value(1)).current;

  const go = useCallback((n: number) => { touched.current = Date.now(); setI(((n % looks.length) + looks.length) % looks.length); }, [looks.length]);
  useEffect(() => {
    if (still) { enter.setValue(1); return; }
    enter.setValue(0);
    const a = Animated.timing(enter, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [i, still, enter]);
  useEffect(() => {
    if (still || looks.length < 2) return;
    const t = setInterval(() => { if (Date.now() - touched.current > 14000) setI((c) => (c + 1) % looks.length); }, 7000);
    return () => clearInterval(t);
  }, [still, looks.length]);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderRelease: (_e, g) => { if (Math.abs(g.dx) > 40) { touched.current = Date.now(); setI((c) => (c + (g.dx < 0 ? 1 : looks.length - 1)) % looks.length); } },
  }), [looks.length]);

  const l = looks[i];
  if (!l) return null;
  const w = box || Math.min(width, 1240);
  const tryIt = () => { startTryOn({ mode: 'normal', productId: l.p.id }); router.push('/tryon/upload'); };
  const fade = { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] };

  const picker = (
    <Row gap={10} style={{ flexWrap: 'wrap' }}>
      {looks.map((x, n) => (
        <Pressable key={x.id} onPress={() => go(n)} accessibilityRole="button" accessibilityLabel={`Show the ${x.name} saree`} accessibilityState={{ selected: n === i }} style={[s.thumb, n === i && s.thumbOn]}>
          <View style={s.thumbImg}><FromTop src={x.front} ratio={x.fr} shift={0.004} /></View>
        </Pressable>
      ))}
    </Row>
  );
  const words = (
    <Animated.View style={fade}>
      <Text style={s.name}>{l.p.title}</Text>
      <Text style={s.line}>{l.line}</Text>
      <Row gap={10} style={{ marginTop: 10, alignItems: 'baseline' }}>
        <Text style={s.price}>{priceText(l.p)}</Text>
        {l.p.mrp ? <Text style={s.mrp}>{rupee(l.p.mrp)}</Text> : null}
      </Row>
    </Animated.View>
  );
  const actions = (
    <Row gap={10} style={{ flexWrap: 'wrap' }}>
      <Pill label="Try it on" onPress={tryIt} icon="checkroom" bg="#FFFFFF" fg="#111111" a11y={`Try on ${l.p.title}`} />
      <Pill label="See the saree" onPress={() => router.push(`/product/${l.p.id}`)} bg="transparent" fg="#FFFFFF" line="rgba(255,255,255,0.4)" />
    </Row>
  );
  const counter = (
    <Row gap={12} style={{ alignItems: 'center' }}>
      <Text style={s.count}>{pad2(i + 1)}</Text>
      <View style={s.track}><View style={[s.trackOn, { width: (90 * (i + 1)) / looks.length }]} /></View>
      <Text style={[s.count, { color: 'rgba(255,255,255,0.45)' }]}>{pad2(looks.length)}</Text>
      <Pressable onPress={() => go(i - 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Previous saree" style={s.arrow}><Icon name="arrow_back" size={18} color="#fff" /></Pressable>
      <Pressable onPress={() => go(i + 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Next saree" style={s.arrow}><Icon name="arrow_forward" size={18} color="#fff" /></Pressable>
    </Row>
  );

  if (wide) {
    const mainW = Math.min(390, w * 0.3);
    const mainH = 548;
    const sideW = Math.min(230, w * 0.18);
    return (
      <View {...pan.panHandlers} onLayout={(e) => setBox(e.nativeEvent.layout.width)} accessibilityLabel="The Festive Collection">
        <LinearGradient colors={['#09090B', '#141417', '#211F22']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 640, flexDirection: 'row', paddingHorizontal: 56, alignItems: 'center', overflow: 'hidden' }}>
          <View style={{ flex: 1, paddingRight: 40, gap: 22 }}>
            <View>
              <Text style={s.kick}>AURA STUDIOS · THE FESTIVE COLLECTION</Text>
              <Text style={[s.h1, { fontSize: Math.min(64, w * 0.052), lineHeight: Math.min(68, w * 0.056) }]} accessibilityRole="header">Draped in light,{'\n'}made to be remembered</Text>
              <View style={s.rule} />
            </View>
            {words}
            {actions}
            <View style={{ gap: 16, marginTop: 6 }}>{picker}{counter}</View>
          </View>
          <View style={{ width: mainW + sideW * 0.62 + 18, height: mainH }}>
            <View style={[s.frame, { width: mainW, height: mainH }]} />
            <Animated.View style={[s.photo, { width: mainW, height: mainH, opacity: enter }]}>
              <FromTop src={l.front} ratio={l.fr} shift={0.005} />
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.45)']} style={s.shade} />
              <Text style={s.cap}>{l.name.toUpperCase()}</Text>
            </Animated.View>
            <Animated.View style={[s.side, { width: sideW, height: sideW * 1.5, left: mainW - sideW * 0.38, opacity: enter }]}>
              <FromTop src={l.side} ratio={l.sideR} shift={0.01} />
            </Animated.View>
          </View>
        </LinearGradient>
      </View>
    );
  }

  const photoH = Math.round(Math.min(w * 1.22, 640));
  return (
    <View {...pan.panHandlers} onLayout={(e) => setBox(e.nativeEvent.layout.width)} style={{ backgroundColor: '#0B0B0D' }} accessibilityLabel="The Festive Collection">
      <View style={{ height: photoH, overflow: 'hidden' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: enter }]}>
          <FromTop src={l.front} ratio={l.fr} shift={0.004} />
        </Animated.View>
        <LinearGradient colors={['rgba(11,11,13,0)', 'rgba(11,11,13,0.25)', 'rgba(11,11,13,0.96)']} locations={[0.45, 0.68, 1]} style={StyleSheet.absoluteFill} />
        <View style={s.phoneSide}>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: enter }]}><FromTop src={l.side} ratio={l.sideR} shift={0.01} /></Animated.View>
        </View>
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 18 }}>
          <Text style={s.kick}>THE FESTIVE COLLECTION</Text>
          <Text style={[s.h1, { fontSize: Math.min(40, w * 0.095), lineHeight: Math.min(44, w * 0.104) }]} accessibilityRole="header">Draped in light</Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 26, gap: 18 }}>
        {words}
        {actions}
        {picker}
        {counter}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  kick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.6, color: SILVER },
  h1: { fontFamily: fonts.serif, color: '#FFFFFF', marginTop: 12, letterSpacing: -0.4 },
  rule: { width: 56, height: 1, backgroundColor: SILVER, marginTop: 22, opacity: 0.7 },
  name: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 28, color: '#FFFFFF' },
  line: { fontFamily: fonts.body, fontSize: 14.5, lineHeight: 21, color: SOFT, marginTop: 4, maxWidth: 420 },
  price: { fontFamily: fonts.bodyBold, fontSize: 19, color: '#FFFFFF' },
  mrp: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.5)', textDecorationLine: 'line-through' },
  thumb: { width: 54, height: 76, borderRadius: 6, padding: 2, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  thumbOn: { borderColor: '#FFFFFF', borderWidth: 1.5 },
  thumbImg: { flex: 1, borderRadius: 4, overflow: 'hidden', backgroundColor: '#1E1E22' },
  count: { fontFamily: fonts.bodySemi, fontSize: 12, letterSpacing: 1.2, color: '#FFFFFF' },
  track: { width: 90, height: 1, backgroundColor: 'rgba(255,255,255,0.2)' },
  trackOn: { height: 1, backgroundColor: '#FFFFFF' },
  arrow: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center', marginLeft: 2 },
  frame: { position: 'absolute', left: 14, top: -14, borderWidth: 1, borderColor: 'rgba(201,205,212,0.55)', borderRadius: 4 },
  photo: { position: 'absolute', left: 0, top: 0, borderRadius: 4, overflow: 'hidden', backgroundColor: '#1E1E22' },
  side: { position: 'absolute', bottom: -18, borderRadius: 4, overflow: 'hidden', backgroundColor: '#1E1E22', borderWidth: 5, borderColor: '#17171A' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 },
  cap: { position: 'absolute', left: 18, bottom: 16, fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4, color: '#FFFFFF' },
  phoneSide: { position: 'absolute', right: 14, top: 14, width: 86, height: 128, borderRadius: 6, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)', backgroundColor: '#1E1E22' },
});
