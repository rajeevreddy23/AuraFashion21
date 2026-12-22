/**
 * Gen-Z home opener: a fit machine. One outfit is pinned to a bright wall; Spin runs through the drop, slows down
 * and lands on another one. Every outfit is a real piece from the shop.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { fonts } from '@/theme';
import { Row, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { useWide } from '@/components/Nav';
import { useCatalogue } from '@/components/home/StoreFront';
import { rupee } from '@/config/pricing';
import { toUrl } from '@/services/freeTryOn';
import { CUTS } from '@/data/images.cut';
import { Product } from '@/data/mock';
import { hasCut, Pill, Pinned, Round, useReducedMotion } from './kit';

const WALLS = ['#C8F53B', '#FFB3C7', '#9ED8FF', '#FFD95A', '#CDBBFF', '#FFB48A'];
const INK = '#14141F';
const ND = Platform.OS !== 'web';
const ONE_PIECE = /^(Bodycon|Co-ords|Festival Sets|Dark Academia|Grunge Layers|Dresses)$/;

export default function FitSpinner() {
  const list = useCatalogue();
  const pool = useMemo(() => list.filter((p) => hasCut(p.image) && ONE_PIECE.test(p.category)), [list]);
  const wish = useApp((s) => s.wishlist);
  const toggle = useApp((s) => s.toggleWish);
  const startTryOn = useApp((s) => s.startTryOn);
  const wide = useWide();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const [picked, setCur] = useState<Product>();
  const cur = picked ?? pool.find((p) => p.category === 'Festival Sets') ?? pool[0];
  const [wall, setWall] = useState(0);
  const [busy, setBusy] = useState(false);
  const live = useRef(true);
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  if (!cur) return null;

  const spin = async () => {
    if (busy || pool.length < 3) return;
    setBusy(true);
    const rest = pool.filter((p) => p.id !== cur.id);
    const run = Array.from({ length: still ? 1 : 9 }, () => rest.splice(Math.floor(Math.random() * rest.length), 1)[0]).filter(Boolean);
    const urls = run.map((p) => toUrl(CUTS[p.image])).filter((u): u is string => !!u);
    // have the pictures ready so the spin never shows an empty wall, but do not wait long on a slow line
    await Promise.race([Promise.all(urls.map((u) => Image.prefetch(u).catch(() => false))), new Promise((r) => setTimeout(r, 1500))]);
    for (let n = 0; n < run.length; n++) {
      if (!live.current) return;
      setCur(run[n]);
      setWall((x) => (x + 1) % WALLS.length);
      await new Promise((r) => setTimeout(r, 70 + n * n * 5));
    }
    if (!live.current) return;
    if (!still) { pop.setValue(0.9); Animated.timing(pop, { toValue: 1, duration: 520, easing: Easing.out(Easing.back(2.2)), useNativeDriver: ND }).start(); }
    setBusy(false);
  };

  const saved = wish.includes(cur.id);
  const bg = WALLS[wall];
  const big = wide ? 104 : Math.min(74, width * 0.168);
  const art = (
    <Animated.View style={[wide ? { width: '46%', height: 540 } : { width: '100%', height: Math.min(420, width) }, { transform: [{ scale: pop }] }]}>
      <Pressable onPress={() => router.push(`/product/${cur.id}`)} style={{ flex: 1 }} accessibilityRole="link" accessibilityLabel={`${cur.title}, ${rupee(cur.price)}`}>
        <Pinned src={cur.image} bg={bg} style={{ flex: 1 }} />
      </Pressable>
    </Animated.View>
  );
  const info = (
    <View style={{ minHeight: 64 }} accessibilityLiveRegion={busy ? 'none' : 'polite'}>
      <Text style={s.name} numberOfLines={2}>{cur.title}</Text>
      <Text style={s.price}>{rupee(cur.price)}</Text>
    </View>
  );
  const actions = (
    <Row gap={10} style={{ flexWrap: 'wrap' }}>
      <Pressable onPress={spin} disabled={busy} accessibilityRole="button" accessibilityLabel="Spin for another outfit" style={({ pressed }) => [s.spin, { transform: [{ translateY: pressed ? 3 : 0 }] }]}>
        <Icon name="casino" size={22} color={bg} />
        <Text style={[s.spinT, { color: bg }]}>{busy ? 'Spinning' : 'Spin'}</Text>
      </Pressable>
      <Pill label="Try it on" bg="#FFFFFF" fg={INK} style={{ minHeight: 56 }} onPress={() => { startTryOn({ mode: 'normal', productId: cur.id }); router.push('/tryon/upload'); }} />
      <Round icon={saved ? 'favorite' : 'favorite_border'} label={saved ? 'Remove from wishlist' : 'Save to wishlist'} size={56} bg="#FFFFFF" fg={saved ? '#E0245A' : INK} onPress={() => { toggle(cur.id); toast(saved ? 'Removed from your wishlist' : 'Saved to your wishlist'); }} />
    </Row>
  );
  const title = <Text accessibilityRole="header" style={[s.big, { fontSize: big, lineHeight: big * 0.88 }]}>Nothing{'\n'}to wear?{'\n'}Spin.</Text>;

  return (
    <View style={[s.box, { backgroundColor: bg }]}>
      {wide ? (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, paddingLeft: 52, gap: 28 }}>{title}{info}{actions}</View>
          {art}
        </View>
      ) : (
        <View>
          <View style={{ position: 'absolute', left: 18, top: 20, zIndex: 2, pointerEvents: 'none' }}>{title}</View>
          <View style={{ paddingTop: big * 1.72, marginLeft: width * 0.3 }}>{art}</View>
          <View style={{ padding: 18, paddingTop: 8, gap: 12 }}>{info}{actions}</View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: { borderRadius: 26, overflow: 'hidden' },
  big: { fontFamily: fonts.display, color: INK, letterSpacing: -3.5 },
  name: { fontFamily: fonts.headExtra, fontSize: 17, lineHeight: 22, letterSpacing: -0.4, color: INK, maxWidth: 420 },
  price: { fontFamily: fonts.bodyBold, fontSize: 16, color: INK, marginTop: 2 },
  spin: { minHeight: 56, minWidth: 138, paddingHorizontal: 24, borderRadius: 28, backgroundColor: INK, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  spinT: { fontFamily: fonts.headExtra, fontSize: 18, letterSpacing: -0.4 },
});
