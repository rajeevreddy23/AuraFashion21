/**
 * Classic home opener. Each festive saree stands in a palace window, on a wall painted in the saree's own colour,
 * and the shopper changes the wall by picking a colour. Moves on by itself until someone touches it.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { fonts } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { useWide } from '@/components/Nav';
import { rupee } from '@/config/pricing';
import { priceText } from '@/data/price';
import { FromTop, Jharokha, Pill, useReducedMotion } from './kit';

const GOLD = '#E3C48A';
const LOOKS = [
  { id: 'sr001', word: 'Emerald', wall: '#0D3A30', front: 'emerald-zardozi-front', fr: 1.939, side: 'emerald-zardozi-pallu', sideR: 1.934, swatch: '#1C7A5E', line: 'Zardozi borders on fluid georgette' },
  { id: 'sr004', word: 'Purple', wall: '#371044', front: 'purple-silk-front', fr: 2.433, side: 'purple-silk-pallu', sideR: 2.423, swatch: '#7A2C93', line: 'Royal silk, zari from hem to shoulder' },
  { id: 'sr003', word: 'Rose gold', wall: '#5E352F', front: 'rosegold-crystal-front', fr: 2.346, side: 'rosegold-crystal-pallu', sideR: 2.34, swatch: '#D39A84', line: 'Tissue that glows, edged in crystal' },
  { id: 'sr002', word: 'Black', wall: '#1A191E', front: 'black-sequin-front', fr: 2.346, side: 'black-sequin-pallu', sideR: 2.34, swatch: '#0A0A0C', line: 'Sequin checks and a silver border' },
];
const ND = Platform.OS !== 'web';

export default function PalaceHero() {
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

  const go = useCallback((n: number, byHand = true) => {
    if (byHand) touched.current = Date.now();
    setI((c) => ((n < 0 ? c + n : n) + looks.length) % looks.length);
  }, [looks.length]);
  useEffect(() => {
    if (still) { enter.setValue(1); return; }
    enter.setValue(0);
    const a = Animated.timing(enter, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [i, still, enter]);
  useEffect(() => {
    if (still || looks.length < 2) return;
    const t = setInterval(() => { if (Date.now() - touched.current > 14000) setI((c) => (c + 1) % looks.length); }, 6500);
    return () => clearInterval(t);
  }, [still, looks.length]);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderRelease: (_e, g) => { if (Math.abs(g.dx) > 40) { touched.current = Date.now(); setI((c) => (c + (g.dx < 0 ? 1 : looks.length - 1)) % looks.length); } },
  }), [looks.length]);

  const l = looks[i];
  if (!l) return null;
  const w = box || Math.min(width, 1240);
  const mainW = wide ? Math.min(360, w * 0.31) : Math.min(w * 0.76, 400);
  const mainH = wide ? 540 : Math.round(mainW * 1.42);
  const word = wide ? Math.min(168, w * 0.135) : Math.min(112, (w - 40) / (l.word.length * 0.5));
  const y = (d: number) => enter.interpolate({ inputRange: [0, 1], outputRange: [d, 0] });
  const tryIt = () => { startTryOn({ mode: 'normal', productId: l.p.id }); router.push('/tryon/upload'); };

  const swatches = (
    <Row gap={10} style={{ flexWrap: 'wrap' }}>
      {looks.map((x, n) => (
        <Pressable key={x.id} onPress={() => go(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Show the ${x.word.toLowerCase()} saree`} accessibilityState={{ selected: n === i }} style={[s.sw, n === i && { borderColor: GOLD }]}>
          <View style={[s.swIn, { backgroundColor: x.swatch }]} />
        </Pressable>
      ))}
    </Row>
  );
  const detail = (
    <Animated.View style={{ opacity: enter }}>
      <Text style={[s.line, wide && { fontSize: 19, lineHeight: 27 }]}>{l.line}</Text>
      <Row gap={10} style={{ marginTop: 6, alignItems: 'baseline' }}>
        <Text style={s.price}>{priceText(l.p)}</Text>
        {l.p.mrp ? <Text style={s.mrp}>{rupee(l.p.mrp)}</Text> : null}
      </Row>
    </Animated.View>
  );
  const actions = (
    <Row gap={10} style={{ flexWrap: 'wrap' }}>
      <Pill label="Try it on" onPress={tryIt} icon="checkroom" bg="#FFFFFF" fg="#1B1214" a11y={`Try on ${l.p.title}`} />
      <Pill label="See the saree" onPress={() => router.push(`/product/${l.p.id}`)} bg="transparent" fg="#FFFFFF" line="rgba(255,255,255,0.45)" />
    </Row>
  );
  const window1 = (
    <Jharokha w={mainW} h={mainH} wall={l.wall}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [1.07, 1] }) }] }]}>
        <FromTop src={l.front} ratio={l.fr} shift={0.005} />
      </Animated.View>
    </Jharokha>
  );

  return (
    <View {...pan.panHandlers} onLayout={(e) => setBox(e.nativeEvent.layout.width)} style={{ backgroundColor: l.wall, overflow: 'hidden' }} accessibilityLabel="The Festive Edit">
      {wide ? (
        <View style={{ height: 620, flexDirection: 'row', paddingHorizontal: 48 }}>
          <View style={{ flex: 1, justifyContent: 'center', gap: 22, zIndex: 2 }}>
            <Animated.Text style={[s.word, { fontSize: word, lineHeight: word * 0.98, opacity: enter, transform: [{ translateY: y(26) }], marginRight: -140 }]} accessibilityRole="header">{l.word}</Animated.Text>
            {detail}{actions}
            <View style={{ marginTop: 14 }}>{swatches}</View>
          </View>
          <View style={{ alignSelf: 'flex-end' }}>{window1}</View>
          <Animated.View style={{ alignSelf: 'flex-end', marginLeft: 22, opacity: enter, transform: [{ translateY: y(34) }] }}>
            <Jharokha w={Math.min(236, w * 0.2)} h={360} wall={l.wall}><FromTop src={l.side} ratio={l.sideR} shift={0.01} /></Jharokha>
          </Animated.View>
        </View>
      ) : (
        <View style={{ paddingTop: 22, paddingBottom: 26 }}>
          <View style={{ alignItems: 'center' }}>{window1}</View>
          <View style={{ paddingHorizontal: 20, marginTop: -word * 0.66 }}>
            <Animated.Text style={[s.word, { fontSize: word, lineHeight: word * 1.02, opacity: enter, transform: [{ translateY: y(18) }] }]} accessibilityRole="header" numberOfLines={1}>{l.word}</Animated.Text>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 4, marginBottom: 18 }} gap={16}>
              <View style={{ flex: 1 }}>{detail}</View>
            </Row>
            {actions}
            <Row style={{ justifyContent: 'space-between', marginTop: 20 }}>
              {swatches}
              <Pressable onPress={() => go((i + 1) % looks.length)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Next saree" style={s.next}><Icon name="arrow_forward" size={20} color="#fff" /></Pressable>
            </Row>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  word: { fontFamily: fonts.serif, color: '#FFFFFF', letterSpacing: -2, textShadowColor: 'rgba(0,0,0,0.28)', textShadowRadius: 40, textShadowOffset: { width: 0, height: 0 } },
  line: { fontFamily: fonts.bodyMedium, fontSize: 15.5, lineHeight: 22, color: 'rgba(255,255,255,0.88)', maxWidth: 380 },
  price: { fontFamily: fonts.bodyBold, fontSize: 19, color: GOLD },
  mrp: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.62)', textDecorationLine: 'line-through' },
  sw: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swIn: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.55)' },
  next: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
});
