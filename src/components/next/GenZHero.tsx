/**
 * Gen-Z home hero: four hero templates that take turns, each built from real outfit photos in the shop.
 * - poster: one full-bleed photo with huge type and a running strip
 * - collage: three tilted photo cards with stickers
 * - split: a colour block with the drop's numbers next to a tall photo
 * - mosaic: four classes as a grid, each one opens its shelf
 * Tabs under the hero pick a template; it moves on by itself until someone touches it.
 * Colours come from the chosen Gen-Z palette, so Fresh Drop, Y2K Street and Grape Pop each get their own version.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, pal } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { Marquee } from '@/components/anim';
import { useWide } from '@/components/Nav';
import { useCatalogue } from '@/components/home/StoreFront';
import { Product } from '@/data/mock';
import { priceText } from '@/data/price';
import { hasPhoto, useReducedMotion } from './kit';

const ND = Platform.OS !== 'web';
const INK = colors.onSurface;
const TEMPLATES = [
  { id: 'poster', label: 'the drop' },
  { id: 'collage', label: 'fit check' },
  { id: 'split', label: 'by the numbers' },
  { id: 'mosaic', label: 'pick a class' },
] as const;
type Tid = (typeof TEMPLATES)[number]['id'];
const open = (p?: Product) => () => p && router.push({ pathname: '/product/[id]', params: { id: p.id } });
const shop = (params?: Record<string, string>) => () => router.push(params ? { pathname: '/(tabs)/shop', params } : '/(tabs)/shop');

function Cta({ label, onPress, dark }: { label: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[s.cta, { backgroundColor: dark ? INK : '#FFFFFF' }]} accessibilityRole="button">
      <Text style={[s.ctaT, { color: dark ? '#FFFFFF' : INK }]}>{label}</Text>
      <Icon name="arrow_forward" size={15} color={dark ? '#FFFFFF' : INK} />
    </Pressable>
  );
}

export default function GenZHero() {
  const list = useCatalogue();
  const wide = useWide();
  const { width: winW } = useWindowDimensions();
  const still = useReducedMotion();
  const [w, setW] = useState(0);
  const [t, setT] = useState<Tid>('poster');
  const touched = useRef(0);
  const fade = useRef(new Animated.Value(1)).current;

  const photos = useMemo(() => list.filter(hasPhoto), [list]);
  const fresh = useMemo(() => photos.filter((p) => p.tags.includes('New In')), [photos]);
  const by = (test: (p: Product) => boolean) => photos.filter(test);
  const street = useMemo(() => by((p) => p.category === 'Streetwear' || p.tags.includes('Y2K Street')), [photos]);
  const party = useMemo(() => by((p) => ['Dresses', 'Gowns', 'Bodycon'].includes(p.category)), [photos]);
  const winter = useMemo(() => by((p) => p.category === 'Winter Wear'), [photos]);
  const him = useMemo(() => by((p) => p.category === 'Menswear'), [photos]);

  const idx = TEMPLATES.findIndex((x) => x.id === t);
  const go = (k: number) => { touched.current = Date.now(); setT(TEMPLATES[((k % 4) + 4) % 4].id); };
  useEffect(() => {
    if (still) { fade.setValue(1); return; }
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: ND }).start();
  }, [t, still, fade]);
  useEffect(() => {
    if (still) return;
    const iv = setInterval(() => { if (Date.now() - touched.current > 12000) setT((c) => TEMPLATES[(TEMPLATES.findIndex((x) => x.id === c) + 1) % 4].id); }, 6500);
    return () => clearInterval(iv);
  }, [still]);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderRelease: (_e, g) => { if (Math.abs(g.dx) > 40) { touched.current = Date.now(); setT((c) => TEMPLATES[(TEMPLATES.findIndex((x) => x.id === c) + (g.dx < 0 ? 1 : 3)) % 4].id); } },
  }), []);

  const bw = w || winW;
  const h = wide ? 460 : Math.round(Math.min(560, Math.max(430, bw * 1.15)));
  const big = wide ? 84 : Math.min(58, bw * 0.15);
  if (photos.length < 4) return null;

  let body: React.ReactNode = null;
  if (t === 'poster') {
    const p = street[0] ?? fresh[0] ?? photos[0];
    body = (
      <Pressable onPress={open(p)} style={{ flex: 1 }} accessibilityRole="link" accessibilityLabel={`New drop. ${p.title}`}>
        {wide ? (
          <Row gap={0} style={[StyleSheet.absoluteFillObject, { alignItems: 'stretch' }]}>
            {[p, street[1] ?? fresh[1], street[2] ?? fresh[2]].map((x, k) => <View key={k} style={{ flex: 1 }}><Photo src={x?.image} label={x?.title} style={{ flex: 1 }} /></View>)}
          </Row>
        ) : <Photo src={p.image} label={p.title} style={StyleSheet.absoluteFill} />}
        <LinearGradient colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.75)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
        <View style={{ position: 'absolute', left: 18, right: 18, bottom: 64 }}>
          <View style={[s.kick, { backgroundColor: pal.sun }]}><Text style={s.kickT}>NEW DROP · {fresh.length} FITS</Text></View>
          <Text style={[s.mega, { fontSize: big, lineHeight: big * 0.95 }]}>new{'\n'}drop.</Text>
          <Text style={s.lead}>Streetwear, party, winter layers and more. Real fits, made to your size.</Text>
          <Cta label="shop the drop" onPress={shop({ q: 'New In' })} />
        </View>
        <View style={[s.strip, { backgroundColor: colors.primary }]}>
          <Marquee width={Math.max(bw, 1120)} speed={36}>
            <View style={{ width: Math.max(bw, 1120), flexShrink: 0 }}>
              <Text style={[s.stripT, Platform.OS === 'web' ? ({ whiteSpace: 'nowrap' } as any) : null]}>{'  new drop ✦ streetwear ✦ party ✦ winter layers ✦ for him ✦ indo-western ✦ sharara ✦'}</Text>
            </View>
          </Marquee>
        </View>
      </Pressable>
    );
  } else if (t === 'collage') {
    const three = [party[0], street[1] ?? street[0], winter[0] ?? fresh[2]].filter(Boolean) as Product[];
    const cw = wide ? 220 : Math.round(bw * 0.42);
    const tilts = ['-7deg', '5deg', '-3deg'];
    const spots = wide
      ? [{ left: bw * 0.48, top: 40 }, { left: bw * 0.48 + cw * 0.78, top: 70 }, { left: bw * 0.48 + cw * 1.56, top: 34 }]
      : [{ left: 10, top: h * 0.32 }, { left: bw * 0.3, top: h * 0.4 }, { left: bw * 0.56, top: h * 0.3 }];
    body = (
      <View style={{ flex: 1, backgroundColor: pal.lilac }}>
        <View style={{ position: 'absolute', left: 20, top: 22, right: wide ? bw * 0.55 : 20 }}>
          <View style={[s.kick, { backgroundColor: INK }]}><Text style={[s.kickT, { color: '#fff' }]}>FIT CHECK</Text></View>
          <Text style={[s.mega, { color: INK, fontSize: wide ? 64 : big * 0.8, lineHeight: (wide ? 64 : big * 0.8) * 0.98 }]}>three fits,{'\n'}one weekend.</Text>
          {wide ? <Text style={[s.lead, { color: colors.onSurfaceVariant }]}>A party look, a street look and a layer for the cold. Tap a card to open it.</Text> : null}
          {wide ? <Cta label="see all fits" onPress={shop()} dark /> : null}
        </View>
        {three.map((p, k) => (
          <Pressable key={p.id} onPress={open(p)} style={[s.polaroid, { width: cw, left: spots[k].left, top: spots[k].top, transform: [{ rotate: tilts[k] }], zIndex: k === 1 ? 2 : 1 }]} accessibilityRole="link" accessibilityLabel={p.title}>
            <Photo src={p.image} label={p.title} style={{ height: cw * 1.25, borderRadius: 10 }} />
            <Text style={s.polT} numberOfLines={1}>{p.title}</Text>
            <View style={[s.sticker, { backgroundColor: [pal.sun, pal.bubble, pal.mint][k] }]}><Text style={s.stickerT}>{['party', 'street', 'cosy'][k]}</Text></View>
          </Pressable>
        ))}
        {!wide ? <View style={{ position: 'absolute', left: 18, bottom: 18 }}><Cta label="see all fits" onPress={shop()} dark /></View> : null}
      </View>
    );
  } else if (t === 'split') {
    const p = him[0] ?? fresh[3] ?? photos[3];
    const stats = [
      { n: String(fresh.length), l: 'new fits' },
      { n: String(new Set(photos.map((x) => x.category)).size), l: 'classes' },
      { n: String(him.length), l: 'for him' },
    ];
    body = (
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: wide ? 1.1 : 1, padding: wide ? 40 : 18, justifyContent: 'center' }}>
          <Text style={[s.kickPlain, { color: pal.sun }]}>BY THE NUMBERS</Text>
          <Row gap={wide ? 28 : 16} style={{ marginTop: 10, alignItems: 'flex-end' }}>
            {stats.map((x) => (
              <View key={x.l}>
                <Text style={[s.num, { fontSize: wide ? 72 : 44 }]}>{x.n}</Text>
                <Text style={s.numL}>{x.l}</Text>
              </View>
            ))}
          </Row>
          <Text style={[s.lead, { marginTop: 14 }]}>Sherwanis, kurtas, coats and street fits just landed. Every piece is stitched by a real boutique.</Text>
          <Cta label="shop new in" onPress={shop({ q: 'New In' })} />
        </LinearGradient>
        <Pressable onPress={open(p)} style={{ flex: 1 }} accessibilityRole="link" accessibilityLabel={p.title}>
          <Photo src={p.image} label={p.title} style={StyleSheet.absoluteFill} />
          <View style={s.priceTag}><Text style={s.priceTagT}>{p.title}</Text><Text style={s.priceTagP}>{priceText(p)}</Text></View>
        </Pressable>
      </View>
    );
  } else {
    const tiles = [
      { l: 'streetwear', p: street[0], go: shop({ cat: 'Streetwear' }) },
      { l: 'party', p: party[1] ?? party[0], go: shop({ cat: 'Dresses' }) },
      { l: 'winter layers', p: winter[1] ?? winter[0], go: shop({ cat: 'Winter Wear' }) },
      { l: 'for him', p: him[1] ?? him[0], go: shop({ cat: 'Menswear' }) },
    ].filter((x) => x.p);
    body = (
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 4, backgroundColor: INK }}>
        {tiles.map((x, k) => (
          <Pressable key={x.l} onPress={x.go} style={{ width: wide ? (bw - 12) / 4 : (bw - 4) / 2, height: wide ? h : (h - 4) / 2 }} accessibilityRole="link" accessibilityLabel={`Shop ${x.l}`}>
            <Photo src={x.p?.image} label={x.l} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} locations={[0.5, 1]} style={StyleSheet.absoluteFill} />
            <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12 }}>
              <View style={[s.kick, { backgroundColor: [pal.sun, pal.bubble, pal.mint, pal.sky][k] }]}><Text style={s.kickT}>{String(k + 1).padStart(2, '0')}</Text></View>
              <Text style={[s.tileT, { fontSize: wide ? 30 : 22 }]}>{x.l}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))} accessibilityLabel="New in">
      <View style={[s.frame, { height: h }]} {...pan.panHandlers}>
        <Animated.View style={{ flex: 1, opacity: fade, transform: [{ translateY: still ? 0 : fade.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{body}</Animated.View>
      </View>
      <Row gap={8} style={{ marginTop: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
        {TEMPLATES.map((x, k) => {
          const on = x.id === t;
          return (
            <Pressable key={x.id} onPress={() => go(k)} style={[s.tab, { backgroundColor: on ? INK : colors.surfaceLowest, borderColor: on ? INK : colors.outlineVariant }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Text style={[s.tabN, { color: on ? pal.sun : colors.onSurfaceVariant }]}>{String(k + 1).padStart(2, '0')}</Text>
              <Text style={[s.tabT, { color: on ? '#fff' : INK }]}>{x.label}</Text>
            </Pressable>
          );
        })}
        </ScrollView>
        <Pressable onPress={() => go(idx + 1)} style={[s.tab, { borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLowest }]} accessibilityLabel="Next hero"><Icon name="arrow_forward" size={16} color={INK} /></Pressable>
      </Row>
    </View>
  );
}

const s = StyleSheet.create({
  frame: { borderRadius: 26, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  kick: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
  kickT: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.4, color: '#14141F' },
  kickPlain: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.8 },
  mega: { fontFamily: fonts.display, color: '#FFFFFF', letterSpacing: -2, marginTop: 10 },
  lead: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.88)', marginTop: 8, maxWidth: 460 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 42, paddingHorizontal: 18, borderRadius: 21, marginTop: 14 },
  ctaT: { fontFamily: fonts.bodyBold, fontSize: 13.5 },
  strip: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 40, justifyContent: 'center', overflow: 'hidden' },
  stripT: { fontFamily: fonts.headExtra, fontSize: 15, color: '#FFFFFF', letterSpacing: 0.4 },
  polaroid: { position: 'absolute', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 8, paddingBottom: 12, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  polT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: '#14141F', marginTop: 7 },
  sticker: { position: 'absolute', right: -8, top: -10, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, transform: [{ rotate: '8deg' }] },
  stickerT: { fontFamily: fonts.headExtra, fontSize: 12, color: '#14141F' },
  num: { fontFamily: fonts.display, color: '#FFFFFF', letterSpacing: -2 },
  numL: { fontFamily: fonts.bodySemi, fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: -2 },
  priceTag: { position: 'absolute', left: 14, bottom: 14, backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  priceTagT: { fontFamily: fonts.bodySemi, fontSize: 13, color: '#14141F' },
  priceTagP: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primary, marginTop: 1 },
  tileT: { fontFamily: fonts.display, color: '#FFFFFF', letterSpacing: -0.8, marginTop: 6 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1 },
  tabN: { fontFamily: fonts.bodyBold, fontSize: 11 },
  tabT: { fontFamily: fonts.bodySemi, fontSize: 12.5 },
});
