/**
 * The Home page's own look: a magazine-style front page (a full-width cover story, shopping by
 * occasion, a boutique in the spotlight). It is deliberately unlike the Shop page, which is the
 * quick store listing with offer banners, category circles, filters and the product grid.
 * Every number shown comes from the real catalogue.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts } from '@/theme';
import { Icon } from '@/components/Icon';
import { PressScale } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { useWide } from '@/components/Nav';
import { Product } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { IMAGES } from '@/data/images';
import { MiniCard, off, StoreHeading, useCatalogue } from './StoreFront';

const INK = colors.onSurface;
const MUTED = colors.onSurfaceVariant;
const RED = colors.maroon;
const IVORY = '#FBF7F2';

const hasPhoto = (p: Product) => !!IMAGES[p.image] || /^https?:/.test(p.image);
const shop = (params: Record<string, string>) => () => router.push({ pathname: '/(tabs)/shop', params });
const maxOff = (l: Product[]) => l.reduce((m, p) => Math.max(m, off(p)), 0);

/* ------------------------------------------------------------------ cover story */
interface Story { kicker: string; title: string; sub: string; cta: string; go: () => void; photo: string }

function useStories(): Story[] {
  const list = useCatalogue();
  return useMemo(() => {
    const pics = (f: (p: Product) => boolean) => list.filter((p) => hasPhoto(p) && f(p)).map((p) => p.image);
    const bridal = pics((p) => p.category === 'Lehenga');
    const sarees = pics((p) => p.category === 'Sarees' && !!p.series);
    const blossom = pics((p) => p.tags.includes('Blossom Collection'));
    const any = pics(() => true);
    const pick = (a: string[], i = 0) => a[i] ?? any[i] ?? any[0] ?? '';
    return [
      { kicker: 'THE WEDDING EDIT', title: 'Dressed for every ceremony', sub: 'Bridal lehengas in zardozi, zari and velvet from verified boutiques.', cta: 'Shop the edit', go: shop({ cat: 'Lehenga' }), photo: pick(bridal, 0) },
      { kicker: 'FESTIVE SAREES', title: 'Drapes that catch the light', sub: 'Organza, tissue and silk sarees, each one ready to try on.', cta: 'Explore sarees', go: shop({ cat: 'Sarees' }), photo: pick(sarees, 0) },
      { kicker: 'NEW · THE BLOSSOM COLLECTION', title: 'Florals, finished by hand', sub: 'Embroidered organza in ten soft shades.', cta: 'See the collection', go: shop({ q: 'Blossom' }), photo: pick(blossom, 1) },
    ].filter((s) => s.photo);
  }, [list]);
}

/** A full-width cover story that slowly zooms and cross-fades to the next one, like a magazine cover. */
export function CoverStory() {
  const stories = useStories();
  const { width } = useWindowDimensions();
  const wide = useWide();
  const h = wide ? 560 : Math.min(Math.round(width * 1.18), 600);
  const [i, setI] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (stories.length < 2) return;
    zoom.setValue(0);
    rise.setValue(0);
    const run = Animated.parallel([
      Animated.timing(zoom, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    run.start();
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true }).start(() => {
        setI((n) => (n + 1) % stories.length);
        Animated.timing(fade, { toValue: 1, duration: 550, useNativeDriver: true }).start();
      });
    }, 5600);
    return () => { clearTimeout(t); run.stop(); };
  }, [i, stories.length, fade, zoom, rise]);

  const s = stories[i % Math.max(1, stories.length)];
  if (!s) return null;
  const scale = zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const ty = rise.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });

  return (
    <Pressable onPress={s.go} accessibilityRole="link" accessibilityLabel={`${s.title}. ${s.cta}`} style={{ height: h, overflow: 'hidden', backgroundColor: '#1A0E10' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, transform: [{ scale }] }]}>
        <Photo src={s.photo} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <LinearGradient colors={['rgba(20,8,10,0.05)', 'rgba(20,8,10,0.15)', 'rgba(20,8,10,0.88)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <Animated.View style={[st.coverText, { opacity: fade, transform: [{ translateY: ty }] }, wide && { left: 48, right: '45%', bottom: 56 }]}>
        <Text style={st.coverKick}>{s.kicker}</Text>
        <Text style={[st.coverTitle, wide && { fontSize: 54, lineHeight: 58 }]}>{s.title}</Text>
        <Text style={st.coverSub}>{s.sub}</Text>
        <View style={st.coverCta}>
          <Text style={st.coverCtaT}>{s.cta}</Text>
          <Icon name="arrow-forward" size={16} color={INK} />
        </View>
      </Animated.View>
      {stories.length > 1 ? (
        <View style={st.coverBars}>
          {stories.map((x, k) => (
            <View key={x.kicker} style={[st.coverBar, k === i && { backgroundColor: '#fff', width: 26 }]} />
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ shop by occasion */
interface Occasion { name: string; line: string; list: Product[]; go: () => void }

function useOccasions(): Occasion[] {
  const list = useCatalogue();
  return useMemo(() => {
    const by = (f: (p: Product) => boolean) => list.filter(f);
    const o = [
      { name: 'Wedding & Bridal', list: by((p) => p.category === 'Lehenga' || p.tags.includes('Bridal')), go: shop({ cat: 'Lehenga' }) },
      { name: 'Festive', list: by((p) => p.category === 'Sarees' && (!!p.series || p.tags.includes('Festive'))), go: shop({ cat: 'Sarees' }) },
      { name: 'Party nights', list: by((p) => p.tags.includes('Party Wear')), go: shop({ q: 'Party Wear' }) },
      { name: 'Everyday', list: by((p) => p.tags.includes('Daily Wear') || p.category === 'Kurtis'), go: shop({ q: 'Daily Wear' }) },
      { name: 'Anarkali & Suits', list: by((p) => p.category === 'Anarkali' || p.category === 'Salwar'), go: shop({ cat: 'Anarkali' }) },
    ];
    return o
      .filter((x) => x.list.length > 0)
      .map((x) => {
        const m = maxOff(x.list);
        return { ...x, list: x.list.filter(hasPhoto), line: m >= 10 ? `${x.list.length} styles · up to ${m}% off` : `${x.list.length} styles` };
      })
      .filter((x) => x.list.length > 0);
  }, [list]);
}

function OccasionTile({ o, h, photo = 0 }: { o: Occasion; h: number; photo?: number }) {
  const p = o.list[photo % o.list.length];
  return (
    <PressScale onPress={o.go} style={{ flex: 1 }}>
      <View style={[st.occ, { height: h }]}>
        <Photo src={p.image} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['transparent', 'rgba(18,8,10,0.78)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
        <View style={st.occText}>
          <Text style={st.occName}>{o.name}</Text>
          <Text style={st.occLine}>{o.line}</Text>
        </View>
      </View>
    </PressScale>
  );
}

/** Large photo tiles laid out like a magazine spread: one tall, two stacked, then a row of two. */
export function ShopByOccasion() {
  const occ = useOccasions();
  const wide = useWide();
  const { width } = useWindowDimensions();
  if (occ.length < 3) return null;
  const tall = wide ? 420 : Math.round(Math.min(width, 600) * 0.78);
  const [a, b, c, ...rest] = occ;
  return (
    <View style={{ marginTop: 30 }}>
      <View style={{ alignItems: 'center', marginBottom: 14 }}>
        <Text style={st.kick}>SHOP BY OCCASION</Text>
        <Text style={st.bigTitle}>What are you dressing for?</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <OccasionTile o={a} h={tall} />
        <View style={{ flex: 1, gap: 10 }}>
          <OccasionTile o={b} h={(tall - 10) / 2} />
          <OccasionTile o={c} h={(tall - 10) / 2} photo={1} />
        </View>
      </View>
      {rest.length ? (
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          {rest.slice(0, 2).map((o) => <OccasionTile key={o.name} o={o} h={wide ? 220 : Math.round(tall * 0.5)} />)}
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ boutique in the spotlight */
/** One verified boutique at a time, with its best pieces. Changes each day. */
export function BoutiqueSpotlight() {
  const list = useCatalogue();
  const wide = useWide();
  const { width } = useWindowDimensions();
  const pick = useMemo(() => {
    const m = new Map<string, Product[]>();
    list.forEach((p) => m.set(p.boutique, [...(m.get(p.boutique) ?? []), p]));
    const ok = [...m.entries()].filter(([, l]) => l.filter(hasPhoto).length >= 3).sort((x, y) => y[1].length - x[1].length);
    if (!ok.length) return null;
    const day = Math.floor(Date.now() / 86400000);
    const [name, items] = ok[day % ok.length];
    const rated = items.filter((p) => p.rating > 0);
    const rating = rated.length ? rated.reduce((s, p) => s + p.rating, 0) / rated.length : 0;
    return { name, items: items.filter(hasPhoto).slice(0, 6), count: items.length, rating, from: Math.min(...items.map((p) => p.price)), upto: maxOff(items) };
  }, [list]);
  if (!pick) return null;
  const initials = pick.name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  const cardW = wide ? 200 : Math.max(130, Math.min(170, Math.round(width * 0.38)));
  return (
    <View style={{ marginTop: 34, marginHorizontal: -18 }}>
      <LinearGradient colors={['#2A0F14', '#4A1520']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingVertical: 24 }}>
        <View style={{ paddingHorizontal: 18 }}>
          <Text style={[st.kick, { color: '#E9C9CF' }]}>BOUTIQUE IN THE SPOTLIGHT</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 }}>
            <View style={st.logo}><Text style={st.logoT}>{initials}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={st.spotName} numberOfLines={1}>{pick.name}</Text>
              <Text style={st.spotLine}>{`${pick.count} styles · ${pick.rating ? `★ ${pick.rating.toFixed(1)} · ` : ''}from ${rupee(pick.from)}`}</Text>
            </View>
          </View>
          {pick.upto >= 10 ? <Text style={st.spotOffer}>{`Up to ${pick.upto}% off today`}</Text> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 18, marginTop: 16, flexWrap: wide ? 'wrap' : 'nowrap', overflow: 'hidden' }}>
          {pick.items.slice(0, wide ? 5 : 2).map((p) => (
            <MiniCard key={p.id} p={p} w={wide ? cardW : Math.round((Math.min(width, 600) - 46) / 2)} />
          ))}
        </View>
        <Pressable onPress={shop({ q: pick.name })} style={st.spotBtn} accessibilityRole="button">
          <Text style={st.spotBtnT}>{`Visit ${pick.name}`}</Text>
          <Icon name="arrow-forward" size={16} color="#fff" />
        </Pressable>
      </LinearGradient>
    </View>
  );
}

/* ------------------------------------------------------------------ editorial rail with a heading of its own */
export function EditorialRail({ kicker, title, items, more }: { kicker: string; title: string; items: Product[]; more: () => void }) {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const w = wide ? 210 : Math.max(140, Math.min(180, Math.round(width * 0.42)));
  if (!items.length) return null;
  return (
    <View style={{ marginTop: 32 }}>
      <Text style={st.kick}>{kicker}</Text>
      <StoreHeading title={title} more={more} />
      <View style={{ marginHorizontal: -18 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, gap: 12 }}>
          {items.map((p) => <MiniCard key={p.id} p={p} w={w} />)}
        </ScrollView>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  coverText: { position: 'absolute', left: 20, right: 20, bottom: 40 },
  coverKick: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2.4, color: '#F2DCE0' },
  coverTitle: { fontFamily: fonts.serif, fontSize: 38, lineHeight: 42, color: '#fff', marginTop: 8 },
  coverSub: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.86)', marginTop: 8, maxWidth: 420 },
  coverCta: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: IVORY, paddingHorizontal: 18, paddingVertical: 11, borderRadius: 999, marginTop: 16 },
  coverCtaT: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
  coverBars: { position: 'absolute', bottom: 18, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  coverBar: { width: 14, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.45)' },
  kick: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2.2, color: RED },
  bigTitle: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 34, color: INK, marginTop: 6, textAlign: 'center' },
  occ: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#EFE7E1' },
  occText: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  occName: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 25, color: '#fff' },
  occLine: { fontFamily: fonts.bodyMedium, fontSize: 12, color: 'rgba(255,255,255,0.88)', marginTop: 3 },
  logo: { width: 52, height: 52, borderRadius: 26, backgroundColor: IVORY, alignItems: 'center', justifyContent: 'center' },
  logoT: { fontFamily: fonts.serif, fontSize: 22, color: RED },
  spotName: { fontFamily: fonts.serif, fontSize: 26, color: '#fff' },
  spotLine: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  spotOffer: { fontFamily: fonts.bodySemi, fontSize: 13, color: '#FFD9DF', marginTop: 12 },
  spotBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', marginLeft: 18, marginTop: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  spotBtnT: { fontFamily: fonts.bodySemi, fontSize: 14, color: '#fff' },
});
