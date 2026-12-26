/**
 * Gen-Z sliders: two ways to flick through real outfit photos.
 * - CoverflowDeck: a snapping carousel where the centre card is big and the side cards tilt back and fade,
 *   with tabs for each fashion class, dots, arrows on laptops and an auto-advance that stops once you touch it.
 * - SwipeStack: a stack of cards to swipe right (save to wishlist) or left (skip), like a dating app for outfits.
 * Both use photos already in the catalogue (no drawn dresses). Motion is switched off when the device asks for reduced motion.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, pal } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useWide } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { Product } from '@/data/mock';
import { priceText } from '@/data/price';
import { useCatalogue } from '@/components/home/StoreFront';
import { hasPhoto, useReducedMotion } from './kit';

const INK = colors.onSurface;
const MUTED = colors.onSurfaceVariant;
const ND = Platform.OS !== 'web';
const open = (p: Product) => router.push({ pathname: '/product/[id]', params: { id: p.id } });

/** The classes shown as tabs on the deck. `test` decides which products belong. */
export const DECK_CLASSES: { id: string; label: string; test: (p: Product) => boolean }[] = [
  { id: 'all', label: 'all fits', test: () => true },
  { id: 'street', label: 'streetwear', test: (p) => p.category === 'Streetwear' || p.tags.includes('Y2K Street') },
  { id: 'party', label: 'party', test: (p) => ['Dresses', 'Bodycon', 'Gowns'].includes(p.category) },
  { id: 'winter', label: 'winter layers', test: (p) => p.category === 'Winter Wear' || p.category === 'Dark Academia' },
  { id: 'fusion', label: 'indo-western', test: (p) => p.category === 'Indo-western' || p.tags.includes('Indo-western') },
  { id: 'desi', label: 'desi drip', test: (p) => ['Sarees', 'Lehenga', 'Kurtis', 'Sharara'].includes(p.category) },
  { id: 'men', label: 'for him', test: (p) => p.category === 'Menswear' || p.tags.includes('Men') },
  { id: 'sets', label: 'co-ords & sets', test: (p) => ['Co-ords', 'Pant Sets', 'Festival Sets', 'Activewear', 'Jumpsuits'].includes(p.category) },
];
const TONES = [pal.lilac, pal.bubble, pal.butter, pal.mint, pal.peach, pal.sky];
/** A bit of every class, newest photos first, so one swipe session shows the whole range. */
function mix(l: Product[], max: number) {
  const fresh = (g: Product[]) => [...g.filter((p) => p.tags.includes('New In')), ...g.filter((p) => !p.tags.includes('New In'))];
  const by = DECK_CLASSES.slice(1).map((c) => fresh(l.filter(c.test)));
  const out: Product[] = [];
  for (let r = 0; out.length < max && r < 20; r++) by.forEach((g) => { const p = g[r]; if (p && out.length < max && !out.includes(p)) out.push(p); });
  return out;
}

/* ------------------------------------------------------------------ coverflow */
export function CoverflowDeck({ title = 'swipe the drop', sub = 'Real fits from every class. Tap a card to open it.', start = 'all' }: { title?: string; sub?: string; start?: string }) {
  const all = useCatalogue();
  const wide = useWide();
  const { width: winW } = useWindowDimensions();
  const still = useReducedMotion();
  const [w, setW] = useState(0);
  const [tab, setTab] = useState(start);
  const [i, setI] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  const x = useRef(new Animated.Value(0)).current;
  const hold = useRef(0);

  const tabs = useMemo(() => DECK_CLASSES.map((c) => ({ ...c, n: all.filter((p) => hasPhoto(p) && c.test(p)).length })).filter((c) => c.n >= 3), [all]);
  const items = useMemo(() => {
    const c = DECK_CLASSES.find((k) => k.id === tab) ?? DECK_CLASSES[0];
    const l = all.filter((p) => hasPhoto(p) && c.test(p));
    if (c.id === 'all') return mix(l, 14);
    // newest photos first, then the rest; at most 14 so the deck stays quick
    return [...l.filter((p) => p.tags.includes('New In')), ...l.filter((p) => !p.tags.includes('New In'))].slice(0, 14);
  }, [all, tab]);

  const cardW = Math.round(Math.min(wide ? 300 : 250, Math.max(190, (w || winW) * (wide ? 0.26 : 0.62))));
  const cardH = Math.round(cardW * 1.42);
  const gap = wide ? 18 : 12;
  const step = cardW + gap;
  const side = Math.max(0, ((w || winW) - cardW) / 2);

  const jump = useCallback((k: number) => {
    if (!items.length) return;
    const n = ((k % items.length) + items.length) % items.length;
    ref.current?.scrollTo({ x: n * step, animated: true });
    setI(n);
    hold.current = Date.now() + 9000;
  }, [items.length, step]);

  useEffect(() => { setI(0); ref.current?.scrollTo({ x: 0, animated: false }); }, [tab]);
  useEffect(() => {
    if (still || items.length < 2 || !w) return;
    const t = setInterval(() => {
      if (Date.now() < hold.current) return;
      setI((cur) => { const n = (cur + 1) % items.length; ref.current?.scrollTo({ x: n * step, animated: true }); return n; });
    }, 4200);
    return () => clearInterval(t);
  }, [still, items.length, step, w]);

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x } } }], {
    useNativeDriver: ND,
    listener: (e: { nativeEvent: { contentOffset: { x: number } } }) => {
      const n = Math.round(e.nativeEvent.contentOffset.x / step);
      if (n !== i && n >= 0 && n < items.length) setI(n);
    },
  });

  return (
    <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))} accessibilityLabel={title}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Text style={s.h}>{title}</Text>
          <Text style={s.sub}>{sub}</Text>
        </View>
        {wide ? (
          <Row gap={8}>
            <Pressable onPress={() => jump(i - 1)} style={s.arrow} accessibilityLabel="Previous outfit"><Icon name="chevron_left" size={22} color={INK} /></Pressable>
            <Pressable onPress={() => jump(i + 1)} style={s.arrow} accessibilityLabel="Next outfit"><Icon name="chevron_right" size={22} color={INK} /></Pressable>
          </Row>
        ) : null}
      </Row>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12, paddingRight: 8 }}>
        {tabs.map((c, k) => {
          const on = c.id === tab;
          return (
            <Pressable key={c.id} onPress={() => { setTab(c.id); hold.current = Date.now() + 9000; }} style={[s.tab, { backgroundColor: on ? INK : TONES[k % TONES.length] }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Text style={[s.tabT, { color: on ? '#fff' : INK }]}>{c.label}</Text>
              <Text style={[s.tabN, { color: on ? 'rgba(255,255,255,0.7)' : MUTED }]}>{c.n}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {w && items.length ? (
        <Animated.ScrollView
          ref={ref as never}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={step}
          decelerationRate="fast"
          disableIntervalMomentum
          onScroll={onScroll}
          scrollEventThrottle={16}
          onScrollBeginDrag={() => { hold.current = Date.now() + 9000; }}
          contentContainerStyle={{ paddingHorizontal: side, gap, paddingVertical: 10 }}
          style={{ marginHorizontal: -0 }}
        >
          {items.map((p, k) => {
            const range = [(k - 1) * step, k * step, (k + 1) * step];
            const scale = still ? 1 : x.interpolate({ inputRange: range, outputRange: [0.84, 1, 0.84], extrapolate: 'clamp' });
            const rotateY = still ? '0deg' : x.interpolate({ inputRange: range, outputRange: ['28deg', '0deg', '-28deg'], extrapolate: 'clamp' });
            const opacity = still ? 1 : x.interpolate({ inputRange: range, outputRange: [0.55, 1, 0.55], extrapolate: 'clamp' });
            const lift = still ? 0 : x.interpolate({ inputRange: range, outputRange: [18, 0, 18], extrapolate: 'clamp' });
            return (
              <Animated.View key={p.id} style={{ width: cardW, height: cardH, opacity, transform: [{ perspective: 900 }, { translateY: lift }, { rotateY }, { scale }] }}>
                <Pressable onPress={() => (k === i ? open(p) : jump(k))} style={s.card} accessibilityRole="link" accessibilityLabel={`${p.title}, ${priceText(p)}`}>
                  <Photo src={p.image} label={p.title} style={StyleSheet.absoluteFill} />
                  <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.72)']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
                  <View style={[s.chip, { backgroundColor: TONES[k % TONES.length] }]}><Text style={s.chipT}>{p.category.toLowerCase()}</Text></View>
                  {p.tags.includes('New In') ? <View style={s.new}><Text style={s.newT}>NEW</Text></View> : null}
                  <View style={s.info}>
                    <Text style={s.title} numberOfLines={2}>{p.title}</Text>
                    <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                      <Text style={s.price}>{priceText(p)}</Text>
                      <View style={s.go}><Text style={s.goT}>view</Text><Icon name="arrow_forward" size={13} color={INK} /></View>
                    </Row>
                  </View>
                </Pressable>
              </Animated.View>
            );
          })}
        </Animated.ScrollView>
      ) : <View style={{ height: cardH + 20 }} />}

      <Row gap={5} style={{ justifyContent: 'center', marginTop: 8 }}>
        {items.map((p, k) => (
          <Pressable key={p.id} onPress={() => jump(k)} hitSlop={5} accessibilityLabel={`Show outfit ${k + 1}`}>
            <View style={[s.dot, k === i && s.dotOn]} />
          </Pressable>
        ))}
      </Row>
    </View>
  );
}

/* ------------------------------------------------------------------ swipe stack */
export function SwipeStack() {
  const all = useCatalogue();
  const wide = useWide();
  const { width: winW } = useWindowDimensions();
  const wish = useApp((st) => st.wishlist);
  const toggleWish = useApp((st) => st.toggleWish);
  const pool = useMemo(() => mix(all.filter(hasPhoto), 30), [all]);
  const [k, setK] = useState(0);
  const [saved, setSaved] = useState(0);
  const pos = useRef(new Animated.ValueXY()).current;
  const w = Math.round(Math.min(wide ? 320 : 300, winW * 0.78));
  const h = Math.round(w * 1.36);

  const fly = useCallback((dir: 1 | -1) => {
    const p = pool[k % Math.max(1, pool.length)];
    if (!p) return;
    if (dir === 1) { if (!wish.includes(p.id)) toggleWish(p.id); setSaved((n) => n + 1); }
    Animated.timing(pos, { toValue: { x: dir * (w + 160), y: 40 }, duration: 240, useNativeDriver: ND }).start(() => {
      pos.setValue({ x: 0, y: 0 });
      setK((n) => n + 1);
    });
  }, [pool, k, wish, toggleWish, pos, w]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8,
    onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_e, g) => {
      if (g.dx > 110) fly(1);
      else if (g.dx < -110) fly(-1);
      else Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 5, useNativeDriver: ND }).start();
    },
  }), [pos, fly]);

  if (pool.length < 3) return null;
  const at = (n: number) => pool[(k + n) % pool.length];
  const rotate = pos.x.interpolate({ inputRange: [-200, 0, 200], outputRange: ['-12deg', '0deg', '12deg'] });
  const likeO = pos.x.interpolate({ inputRange: [0, 110], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeO = pos.x.interpolate({ inputRange: [-110, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const top = at(0);

  return (
    <View style={[s.stackBox, wide && { flexDirection: 'row', alignItems: 'center', gap: 40, padding: 32 }]}>
      <View style={{ flex: wide ? 1 : undefined }}>
        <Text style={s.h}>rate the fit</Text>
        <Text style={s.sub}>Swipe right to save it to your wishlist, left to skip. Tap the card to open it.</Text>
        <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
          <View style={[s.stat, { backgroundColor: pal.mint }]}><Text style={s.statT}>{saved} saved</Text></View>
          <View style={[s.stat, { backgroundColor: pal.butter }]}><Text style={s.statT}>{k} seen</Text></View>
          {saved ? <Pressable onPress={() => router.push('/wishlist')} style={[s.stat, { backgroundColor: INK }]} accessibilityRole="link"><Text style={[s.statT, { color: '#fff' }]}>open wishlist →</Text></Pressable> : null}
        </Row>
      </View>
      <View style={{ alignItems: 'center', marginTop: wide ? 0 : 18 }}>
        <View style={{ width: w, height: h + 14 }}>
          {[2, 1].map((n) => (
            <View key={at(n).id + n} style={[s.sCard, { width: w, height: h, top: n * 7, transform: [{ scale: 1 - n * 0.04 }], opacity: 1 - n * 0.2 }]}>
              <Photo src={at(n).image} label={at(n).title} style={StyleSheet.absoluteFill} />
            </View>
          ))}
          <Animated.View {...pan.panHandlers} style={[s.sCard, { width: w, height: h, transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}>
            <Pressable onPress={() => open(top)} style={StyleSheet.absoluteFill} accessibilityRole="link" accessibilityLabel={`${top.title}, ${priceText(top)}`}>
              <Photo src={top.image} label={top.title} style={StyleSheet.absoluteFill} />
              <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} locations={[0.55, 1]} style={StyleSheet.absoluteFill} />
              <View style={s.info}>
                <Text style={s.title} numberOfLines={2}>{top.title}</Text>
                <Text style={[s.price, { marginTop: 4 }]}>{priceText(top)} · {top.category}</Text>
              </View>
            </Pressable>
            <Animated.View style={[s.stamp, { left: 16, borderColor: '#22C55E', opacity: likeO, transform: [{ rotate: '-14deg' }] }]}><Text style={[s.stampT, { color: '#22C55E' }]}>SAVE</Text></Animated.View>
            <Animated.View style={[s.stamp, { right: 16, borderColor: '#F43F5E', opacity: nopeO, transform: [{ rotate: '14deg' }] }]}><Text style={[s.stampT, { color: '#F43F5E' }]}>SKIP</Text></Animated.View>
          </Animated.View>
        </View>
        <Row gap={18} style={{ marginTop: 14 }}>
          <Pressable onPress={() => fly(-1)} style={[s.round, { borderColor: '#F43F5E' }]} accessibilityLabel="Skip this outfit"><Icon name="close" size={26} color="#F43F5E" /></Pressable>
          <Pressable onPress={() => open(top)} style={[s.round, { width: 48, height: 48, borderColor: colors.outlineVariant }]} accessibilityLabel="Open this outfit"><Icon name="visibility" size={20} color={INK} /></Pressable>
          <Pressable onPress={() => fly(1)} style={[s.round, { borderColor: '#22C55E' }]} accessibilityLabel="Save this outfit to your wishlist"><Icon name="favorite" size={24} color="#22C55E" /></Pressable>
        </Row>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: fonts.headExtra, fontSize: 21, color: INK, letterSpacing: -0.6 },
  sub: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, marginTop: 2 },
  arrow: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 14, borderRadius: 17 },
  tabT: { fontFamily: fonts.bodySemi, fontSize: 13 },
  tabN: { fontFamily: fonts.bodyMedium, fontSize: 11 },
  card: { flex: 1, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surfaceLow, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  chip: { position: 'absolute', left: 12, top: 12, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipT: { fontFamily: fonts.bodyBold, fontSize: 11, color: INK },
  new: { position: 'absolute', right: 12, top: 12, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: pal.sun },
  newT: { fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 0.8, color: INK },
  info: { position: 'absolute', left: 14, right: 14, bottom: 14 },
  title: { fontFamily: fonts.headExtra, fontSize: 17, lineHeight: 21, color: '#fff', letterSpacing: -0.3 },
  price: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: 'rgba(255,255,255,0.92)' },
  go: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 10, height: 26 },
  goT: { fontFamily: fonts.bodyBold, fontSize: 11.5, color: INK },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D3D4DD' },
  dotOn: { width: 18, backgroundColor: colors.primary },
  stackBox: { backgroundColor: '#fff', borderRadius: 22, padding: 18, borderWidth: 1, borderColor: colors.outlineVariant },
  stat: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  statT: { fontFamily: fonts.bodyBold, fontSize: 12, color: INK },
  sCard: { position: 'absolute', left: 0, top: 0, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surfaceLow, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  stamp: { position: 'absolute', top: 22, borderWidth: 3, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: 'rgba(255,255,255,0.85)' },
  stampT: { fontFamily: fonts.headExtra, fontSize: 22, letterSpacing: 1 },
  round: { width: 58, height: 58, borderRadius: 29, borderWidth: 2, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
});
