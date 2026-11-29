/**
 * Home — "Aubergine Atelier": a couture-house hero with drifting silk light and a stitch seam,
 * arched category windows, silk banners, try-on modes, today's edit, boutiques and a product grid.
 * Garment drawings come from the sketch engine, so the page looks finished before real photos are added.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { colors, fonts, gradients, MAX_W, radius, shadow } from '@/theme';
import { Row, Screen, T } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, Float, Glow, PressScale, Pulse, Sheen } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { Zari } from '@/components/Zari';
import { ProductCard } from '@/components/shop';
import { useApp } from '@/store/useApp';
import { rupee } from '@/config/pricing';
import { SketchArt } from '@/sketch/SketchArt';
import { templateSpec } from '@/sketch/garment';
import { GarmentSpec, TemplateId } from '@/sketch/types';

const garment = (t: TemplateId, patch: Partial<GarmentSpec> = {}) => ({ garment: { ...templateSpec(t), ...patch }, showGarment: true, layers: [] });

const TINTS = ['#F6E7EC', '#F4ECE2', '#ECE6F2', '#F7EADF', '#EDE9EC', '#F3E3EA', '#EFE8E1'];
const CATS: { label: string; t: TemplateId; go: () => void; colour?: string }[] = [
  { label: 'Lehenga', t: 'lehenga', go: () => router.push({ pathname: '/(tabs)/shop', params: { cat: 'Lehenga' } }), colour: '#9E2F57' },
  { label: 'Sarees', t: 'saree', go: () => router.push({ pathname: '/(tabs)/shop', params: { cat: 'Sarees' } }), colour: '#4B1D52' },
  { label: 'Kurtis', t: 'kurti', go: () => router.push({ pathname: '/(tabs)/shop', params: { cat: 'Kurtis' } }), colour: '#B6843F' },
  { label: 'Anarkali', t: 'anarkali', go: () => router.push({ pathname: '/(tabs)/shop', params: { cat: 'Anarkali' } }), colour: '#C0466F' },
  { label: 'Gowns', t: 'gown', go: () => router.push('/(tabs)/shop'), colour: '#6B3A74' },
  { label: 'Co-ords', t: 'salwar', go: () => router.push('/(tabs)/shop'), colour: '#8C3A6B' },
  { label: 'Western', t: 'western', go: () => router.push('/(tabs)/shop'), colour: '#2E1033' },
];

const BANNERS = [
  { kicker: 'THE BRIDAL EDIT', title: 'Lehengas, made\nfor your moment', note: 'Try it on before you buy', cta: 'Shop the edit', g: gradients.hero, art: garment('lehenga', { colour: '#9E2F57', colour2: '#EBCB9E', accent: '#EBCB9E' }), go: () => router.push({ pathname: '/(tabs)/shop', params: { cat: 'Lehenga' } }) },
  { kicker: 'DESIGN STUDIO', title: 'Sketch it.\nWe stitch it.', note: 'Free studio, boutique-made', cta: 'Start designing', g: gradients.dusk, art: garment('anarkali', { colour: '#F4E2C8', colour2: '#B6843F', accent: '#B6843F' }), go: () => router.push('/(tabs)/design') },
  { kicker: 'TRY ANYTHING', title: 'Any dress,\non you', note: 'Paste a link or a screenshot', cta: 'Try now', g: gradients.rose, art: garment('saree', { colour: '#2E1033', colour2: '#EBCB9E' }), go: () => router.push('/tryon/share') },
];

function useCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  const s = Math.max(0, Math.floor((end.getTime() - now) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0'));
}

function Header() {
  const cart = useApp((s) => s.cart.reduce((n, c) => n + c.qty, 0));
  const user = useApp((s) => s.user);
  return (
    <View>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.header}>
        <Glow size={170} style={{ right: -40, top: -60 }} />
        <Glow size={120} color="rgba(192,70,111,0.35)" style={{ left: -30, bottom: -50 }} duration={6400} dx={-14} />
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <T style={st.hello}>{user ? `Hello, ${user.name.split(' ')[0]}` : 'Welcome to'}</T>
            <T style={st.brand}>Aura</T>
            <T style={st.brandSub}>ATELIER  ·  TRY  ·  TAILOR</T>
          </View>
          <Row gap={8}>
            <Pressable onPress={() => router.push('/notifications')} style={st.hIcon} accessibilityLabel="Notifications">
              <Icon name="notifications_none" size={22} color="#fff" />
              <View style={st.dot} />
            </Pressable>
            <Pressable onPress={() => router.push('/cart')} style={st.hIcon} accessibilityLabel="Cart">
              <Icon name="shopping_bag" size={22} color="#fff" />
              {cart ? <View style={st.count}><T style={st.countText}>{cart}</T></View> : null}
            </Pressable>
          </Row>
        </Row>
        <Pressable onPress={() => router.push('/(tabs)/shop')} style={st.search} accessibilityRole="search">
          <Icon name="search" size={21} color={colors.outline} />
          <T v="bodyMd" color={colors.outline} style={{ flex: 1 }}>Search lehengas, co-ords, sarees…</T>
          <Pressable onPress={() => router.push('/tryon/share')} hitSlop={8} style={st.camBtn} accessibilityLabel="Try a dress from a photo">
            <Icon name="photo_camera" size={18} color={colors.goldLight} />
          </Pressable>
        </Pressable>
        <View style={st.seam}><Zari height={8} color={colors.goldLight} seam={false} id="home" /></View>
      </LinearGradient>
    </View>
  );
}

function Banners() {
  const { width } = useWindowDimensions();
  const w = Math.min(width, MAX_W) - 32;
  const ref = useRef<any>(null);
  const [i, setI] = useState(0);
  const idx = useRef(0);
  useEffect(() => {
    const t = setInterval(() => {
      idx.current = (idx.current + 1) % BANNERS.length;
      ref.current?.scrollTo({ x: idx.current * (w + 12), animated: true });
      setI(idx.current);
    }, 4200);
    return () => clearInterval(t);
  }, [w]);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const n = Math.round(e.nativeEvent.contentOffset.x / (w + 12));
    if (n !== idx.current) { idx.current = n; setI(n); }
  };
  return (
    <View style={{ marginTop: 18 }}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} snapToInterval={w + 12} decelerationRate="fast"
        onMomentumScrollEnd={onScroll} onScroll={onScroll} scrollEventThrottle={64} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {BANNERS.map((b, k) => (
          <PressScale key={b.kicker} onPress={b.go} style={{ width: w }}>
            <LinearGradient colors={b.g} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.banner}>
              <Glow size={140} style={{ right: 10, top: -30 }} />
              <View style={{ flex: 1, paddingLeft: 20, justifyContent: 'center' }}>
                <T style={st.bKicker}>{b.kicker}</T>
                <T style={st.bTitle}>{b.title}</T>
                <T style={st.bNote}>{b.note}</T>
                <View style={st.bCta}><T style={st.bCtaText}>{b.cta}</T><Icon name="arrow_forward" size={14} color={colors.night} /><Sheen width={140} /></View>
              </View>
              <Float style={{ width: 128, height: 172 }} distance={6} duration={1700 + k * 300}>
                <SketchArt view={b.art} uid={`ban-${k}`} showGuide={false} background="transparent" />
              </Float>
              <View style={st.bannerSeam}><Zari height={7} color="rgba(235,203,158,0.7)" seam={false} id={`b${k}`} /></View>
            </LinearGradient>
          </PressScale>
        ))}
      </ScrollView>
      <Row gap={6} style={{ justifyContent: 'center', marginTop: 10 }}>
        {BANNERS.map((b, k) => <View key={b.kicker} style={[st.pg, k === i && st.pgOn]} />)}
      </Row>
    </View>
  );
}

function Title({ kicker, title, onMore }: { kicker: string; title: string; onMore?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 16 }}>
      <View style={{ flex: 1 }}>
        <T style={st.kicker}>{kicker}</T>
        <T style={st.secTitle}>{title}</T>
      </View>
      {onMore ? (
        <Pressable onPress={onMore} style={st.more} accessibilityLabel={`See all ${title}`}>
          <T v="labelMd" color={colors.primary} style={{ fontFamily: fonts.bodySemi }}>See all</T>
          <Icon name="arrow_forward" size={14} color={colors.primary} />
        </Pressable>
      ) : null}
    </Row>
  );
}

export default function Home() {
  const products = useApp((s) => s.products);
  const prices = useApp((s) => s.prices);
  const user = useApp((s) => s.user);
  const [hh, mm, ss] = useCountdown();
  const deals = useMemo(() => [...products].filter((p) => p.mrp).sort((a, b) => b.mrp! / b.price - a.mrp! / a.price).slice(0, 6), [products]);
  const boutiques = useMemo(() => Array.from(new Map(products.map((p) => [p.boutiqueId, p.boutique])).entries()).slice(0, 6), [products]);

  return (
    <Screen header={<Header />} pad={false}>
      {/* categories — arched atelier windows */}
      <FadeInUp delay={0} style={{ marginTop: 18 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 4 }}>
          {CATS.map((c, k) => (
            <PressScale key={c.label} onPress={c.go} style={st.cat}>
              <View style={[st.catArch, { backgroundColor: TINTS[k % TINTS.length] }]}>
                <View style={{ width: 50, height: 62 }}>
                  <SketchArt view={garment(c.t, c.colour ? { colour: c.colour } : {})} uid={`cat-${k}`} showGuide={false} background="transparent" />
                </View>
              </View>
              <T v="labelMd" numberOfLines={1} style={{ fontFamily: fonts.bodySemi }}>{c.label}</T>
            </PressScale>
          ))}
        </ScrollView>
      </FadeInUp>

      <FadeInUp delay={80}><Banners /></FadeInUp>

      {/* try-on modes */}
      <FadeInUp delay={160} style={[st.card, { marginTop: 18 }]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T style={st.kicker}>VIRTUAL TRY-ON</T>
            <T style={st.secTitle}>See it on you first</T>
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 2 }}>Upload a photo · pay only if it works</T>
          </View>
          <Pulse scale={1.05}><View style={st.pricePill}><T style={st.pricePillText}>from {rupee(prices.quick.price)}</T></View></Pulse>
        </Row>
        <Row gap={8} style={{ marginTop: 14 }}>
          {[
            { t: 'Shop dress', s: rupee(prices.normal.price), i: 'checkroom', c: colors.primarySoft, f: colors.primary, go: () => router.push('/(tabs)/shop') },
            { t: 'Any link', s: 'Myntra, Ajio…', i: 'link', c: colors.goldSoft, f: colors.gold, go: () => router.push('/tryon/share') },
            { t: 'Couple', s: rupee(prices.dual.price), i: 'group', c: colors.maroonSoft, f: colors.maroon, go: () => router.push('/(tabs)/shop') },
            { t: 'My design', s: 'Draw & wear', i: 'draw', c: '#ECE6F2', f: colors.secondary, go: () => router.push('/(tabs)/design') },
          ].map((m) => (
            <View key={m.t} style={{ flex: 1, minWidth: 0 }}>
              <PressScale onPress={m.go} style={st.mode}>
                <View style={[st.modeIcon, { backgroundColor: m.c }]}><Icon name={m.i} size={20} color={m.f} /></View>
                <T v="labelLg" numberOfLines={1} style={{ fontSize: 12.5 }}>{m.t}</T>
                <T v="labelSm" color={colors.onSurfaceVariant} numberOfLines={1}>{m.s}</T>
              </PressScale>
            </View>
          ))}
        </Row>
      </FadeInUp>

      {/* today's edit */}
      <FadeInUp delay={240} style={{ marginTop: 24 }}>
        <Title kicker="TODAY'S EDIT" title="Best prices, today only" onMore={() => router.push('/(tabs)/shop')} />
        <Row gap={6} style={{ paddingHorizontal: 16, marginTop: 8 }}>
          <Icon name="schedule" size={14} color={colors.gold} />
          <T v="labelMd" color={colors.onSurfaceVariant}>Ends in</T>
          {[hh, mm, ss].map((x, k) => (
            <Row key={k} gap={4}>
              <View style={st.timer}><T style={st.timerText}>{x}</T></View>
              {k < 2 ? <T v="labelMd" color={colors.gold}>:</T> : null}
            </Row>
          ))}
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingTop: 12, paddingBottom: 6 }}>
          {deals.map((p) => {
            const off = Math.round((1 - p.price / p.mrp!) * 100);
            return (
              <PressScale key={p.id} onPress={() => router.push(`/product/${p.id}`)} style={st.deal}>
                <View>
                  <Photo src={p.image} label={p.title} style={st.dealImg} />
                  <View style={st.offTag}><T style={st.offTagText}>-{off}%</T></View>
                </View>
                <T v="labelMd" numberOfLines={1} style={{ marginTop: 8, fontFamily: fonts.bodySemi }}>{p.title}</T>
                <T v="labelLg" color={colors.primary} style={{ marginTop: 2 }}>{rupee(p.price)}</T>
              </PressScale>
            );
          })}
        </ScrollView>
      </FadeInUp>

      {/* design studio promo */}
      <FadeInUp delay={300} style={{ marginHorizontal: 16, marginTop: 20 }}>
        <PressScale onPress={() => router.push('/(tabs)/design')}>
          <LinearGradient colors={gradients.champagne} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.promo}>
            <View style={{ flex: 1 }}>
              <T style={[st.kicker, { color: colors.primary }]}>CAN'T FIND IT?</T>
              <T style={st.promoTitle}>Design it yourself</T>
              <T v="bodySm" color={colors.onSurface} style={{ marginTop: 4, opacity: 0.8 }}>Draw your dress, see it real, and a boutique stitches it for you.</T>
              <View style={st.promoCta}><T style={st.promoCtaText}>Open studio</T><Icon name="arrow_forward" size={14} color={colors.goldLight} /></View>
            </View>
            <Float distance={5} style={{ width: 96, height: 124 }}>
              <SketchArt view={garment('gown', { colour: '#4B1D52', pattern: 'floral', accent: '#EBCB9E' })} uid="promo" showGuide={false} background="transparent" />
            </Float>
          </LinearGradient>
        </PressScale>
      </FadeInUp>

      {/* boutiques */}
      <FadeInUp delay={360} style={{ marginTop: 26 }}>
        <Title kicker="MADE BY HAND" title="Top boutiques near you" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, marginTop: 12 }}>
          {boutiques.map(([id, name], k) => (
            <PressScale key={id} onPress={() => router.push('/(tabs)/shop')} style={st.bq}>
              <View style={st.bqRing}>
                <View style={[st.bqLogo, { backgroundColor: TINTS[k % TINTS.length] }]}>
                  <T style={st.bqInitial}>{name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</T>
                </View>
              </View>
              <T v="labelMd" numberOfLines={2} style={{ textAlign: 'center', fontFamily: fonts.bodySemi }}>{name}</T>
              <Row gap={3}><Icon name="verified" size={12} color={colors.gold} /><T v="labelSm" color={colors.gold}>Verified</T></Row>
            </PressScale>
          ))}
        </ScrollView>
      </FadeInUp>

      {/* suggestions */}
      <FadeInUp delay={420} style={{ marginTop: 26 }}>
        <Title kicker="PICKED FOR YOU" title={user ? `Suggested for ${user.name.split(' ')[0]}` : 'Suggested for you'} onMore={() => router.push('/(tabs)/shop')} />
        <View style={[st.grid, { marginTop: 12 }]}>
          {products.slice(0, 6).map((p) => (
            <View key={p.id} style={st.gridItem}><ProductCard p={p} /></View>
          ))}
        </View>
      </FadeInUp>

      {/* footer */}
      <View style={st.footer}>
        <Zari height={8} color={colors.gold} id="foot" />
        <Row gap={12} style={{ marginTop: 16 }}>
          <View style={st.footIcon}><Icon name="verified_user" size={20} color={colors.goldLight} /></View>
          <View style={{ flex: 1 }}>
            <T v="titleSm" color="#fff">Safe payments for custom stitching</T>
            <T v="bodySm" color="rgba(255,255,255,0.72)">Your money is released to the boutique only after you approve each step.</T>
          </View>
        </Row>
        <T style={st.footBrand}>Aura</T>
        <T style={st.footTag}>Build your aura with fashion</T>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 26, overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  hello: { fontFamily: fonts.bodyMedium, fontSize: 12, color: 'rgba(255,255,255,0.7)' },
  brand: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 38, color: '#fff', marginTop: -2 },
  brandSub: { fontFamily: fonts.bodySemi, fontSize: 8.5, letterSpacing: 2.4, color: colors.goldLight, marginTop: 0 },
  hIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  dot: { position: 'absolute', top: 10, right: 11, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.goldLight },
  count: { position: 'absolute', top: -2, right: -2, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1.5, borderColor: '#fff' },
  countText: { color: '#fff', fontSize: 9.5, fontFamily: fonts.bodyBold },
  search: { marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 999, paddingLeft: 16, paddingRight: 6, height: 48 },
  camBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  seam: { position: 'absolute', left: 24, right: 24, bottom: 9, opacity: 0.8 },
  card: { backgroundColor: '#fff', marginHorizontal: 16, padding: 16, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.hairline, ...shadow },
  cat: { width: 74, alignItems: 'center', gap: 6 },
  catArch: { width: 60, height: 70, borderTopLeftRadius: 30, borderTopRightRadius: 30, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(182,132,63,0.35)' },
  banner: { height: 186, borderRadius: 24, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', paddingBottom: 8 },
  bannerSeam: { position: 'absolute', left: 18, right: 18, bottom: 10 },
  bKicker: { fontFamily: fonts.bodyBold, fontSize: 9.5, letterSpacing: 2, color: colors.goldLight },
  bTitle: { fontFamily: fonts.serif, fontSize: 27, color: '#fff', lineHeight: 29, marginTop: 4 },
  bNote: { fontFamily: fonts.body, fontSize: 12, color: 'rgba(255,255,255,0.82)', marginTop: 4 },
  bCta: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: colors.goldLight, paddingLeft: 14, paddingRight: 10, paddingVertical: 7, borderRadius: 999, marginTop: 12, overflow: 'hidden' },
  bCtaText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.night },
  pg: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.outlineVariant },
  pgOn: { width: 22, backgroundColor: colors.primary },
  kicker: { fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.8, color: colors.gold },
  secTitle: { fontFamily: fonts.serif, fontSize: 23, lineHeight: 27, color: colors.onSurface, marginTop: 1 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.primarySoft },
  pricePill: { backgroundColor: colors.night, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  pricePillText: { color: colors.goldLight, fontFamily: fonts.bodyBold, fontSize: 12.5 },
  mode: { alignItems: 'center', paddingHorizontal: 4, paddingVertical: 12, borderRadius: 18, backgroundColor: colors.surfaceLow, gap: 4 },
  modeIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  timer: { backgroundColor: colors.night, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
  timerText: { color: colors.goldLight, fontFamily: fonts.bodyBold, fontSize: 11.5 },
  deal: { width: 140, padding: 8, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.hairline, ...shadow },
  dealImg: { width: 124, height: 156, borderRadius: 14 },
  offTag: { position: 'absolute', top: 8, left: 8, backgroundColor: colors.maroon, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  offTagText: { color: '#fff', fontFamily: fonts.bodyBold, fontSize: 11 },
  promo: { borderRadius: 24, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 8, overflow: 'hidden' },
  promoTitle: { fontFamily: fonts.serif, fontSize: 25, lineHeight: 28, color: colors.night, marginTop: 2 },
  promoCta: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: colors.night, paddingLeft: 14, paddingRight: 10, paddingVertical: 8, borderRadius: 999, marginTop: 12 },
  promoCtaText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.goldLight },
  bq: { width: 96, alignItems: 'center', gap: 6 },
  bqRing: { padding: 3, borderRadius: 40, borderWidth: 1.5, borderColor: colors.gold, borderStyle: 'dashed' },
  bqLogo: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  bqInitial: { fontFamily: fonts.serif, fontSize: 25, color: colors.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 12 },
  gridItem: { width: '48%', flexGrow: 1 },
  footer: { marginTop: 28, marginHorizontal: 12, backgroundColor: colors.night, borderRadius: 26, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 22, overflow: 'hidden' },
  footIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(235,203,158,0.14)' },
  footBrand: { fontFamily: fonts.serif, fontSize: 30, color: '#fff', textAlign: 'center', marginTop: 22 },
  footTag: { fontFamily: fonts.serifItalic, fontSize: 15, color: colors.goldLight, textAlign: 'center' },
});
