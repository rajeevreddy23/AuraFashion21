/**
 * Home — Classic (the default look): quiet, premium, editorial.
 * Ivory paper, aubergine ink, champagne thread, a couture serif and the boutique's own photography.
 * Built for every visitor (all ages); Gen-Z is one tap away in the header.
 * Responsive: type and layout scale with the window; laptop gets a two-column hero.
 */
import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts } from '@/theme';
import { Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { ProductCard } from '@/components/shop';
import { useWide } from '@/components/Nav';
import { switchMode } from '@/theme/switch';
import { useApp } from '@/store/useApp';
import { inMode, Product } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { IMAGES, styleSource } from '@/data/images';
import { TemplateId } from '@/sketch/types';
import FamilyPreview from '@/components/group/FamilyPreview';
import { PRESETS, THEMES } from '@/data/groupThemes';
import { AnnounceBar, DiscoverCards, FeatureCarousel, FeatureSuite, HowItWorks, PremiumSection, TrustBand, useBanners } from '@/components/home/Premium';

const DEMO_FAMILY = PRESETS[1].members.map((m, i) => ({ ...m, id: 'f' + i }));

const INK = colors.onSurface;
const PAPER = colors.surface;
const LINE = colors.hairline;
const GOLD = colors.gold;
const MUTED = colors.onSurfaceVariant;
const AUB = colors.primary; // black

const shop = (cat?: string) => () => router.push(cat ? { pathname: '/(tabs)/shop', params: { cat } } : '/(tabs)/shop');
const CATS: { label: string; t: TemplateId; cat: string }[] = [
  { label: 'Sarees', t: 'saree', cat: 'Sarees' },
  { label: 'Lehengas', t: 'lehenga', cat: 'Lehenga' },
  { label: 'Anarkali', t: 'anarkali', cat: 'Anarkali' },
  { label: 'Kurtis', t: 'kurti', cat: 'Kurtis' },
  { label: 'Salwar Suits', t: 'salwar', cat: 'Salwar' },
  { label: 'Gowns', t: 'gown', cat: 'Gowns' },
  { label: 'Blouses', t: 'crop_top', cat: 'Blouses' },
];
const PROMISES = [
  { i: 'verified', t: 'Verified boutiques', s: 'Handcrafted by real ateliers' },
  { i: 'checkroom', t: 'Try before you buy', s: 'See it on your own photo' },
  { i: 'straighten', t: 'Made to measure', s: 'Stitched to your size' },
];

/** Tall full-length photo, anchored at the top so the face and neckline always show (cover would crop to the middle). */
function TopPhoto({ src, ratio, shift = 0.03 }: { src: string; ratio: number; shift?: number }) {
  const [w, setW] = useState(0);
  const source = IMAGES[src];
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {source && w ? <Image source={source} style={{ position: 'absolute', left: 0, top: -w * ratio * shift, width: w, height: w * ratio }} resizeMode="cover" /> : null}
    </View>
  );
}

/** a size that grows with the screen but stays within limits */
const fit = (w: number, k: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, w * k)));

function Header({ narrow }: { narrow: boolean }) {
  const cart = useApp((s) => s.cart.reduce((n, c) => n + c.qty, 0));
  return (
    <View style={st.head}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Text style={st.brand}>Dressmate</Text>
          <Text style={st.brandSub}>COUTURE · TRY-ON · TAILOR</Text>
        </View>
        <Row gap={6}>
          <Pressable onPress={() => switchMode('genz')} style={[st.genz, narrow && { paddingHorizontal: 0, width: 38 }]} accessibilityRole="button" accessibilityLabel="Switch to the Gen-Z look">
            <Icon name="auto_awesome" size={15} color={AUB} />
            {narrow ? null : <Text style={st.genzT}>Gen-Z</Text>}
          </Pressable>
          <Pressable onPress={() => router.push('/notifications')} style={st.iconBtn} accessibilityLabel="Notifications"><Icon name="notifications_none" size={21} color={INK} /></Pressable>
          <Pressable onPress={() => router.push('/cart')} style={st.iconBtn} accessibilityLabel="Cart">
            <Icon name="shopping_bag" size={21} color={INK} />
            {cart ? <View style={st.cnt}><Text style={st.cntT}>{cart}</Text></View> : null}
          </Pressable>
        </Row>
      </Row>
      <Pressable onPress={() => router.push('/(tabs)/shop')} style={st.search} accessibilityRole="search">
        <Icon name="search" size={19} color={MUTED} />
        <Text style={st.searchT} numberOfLines={1}>Search sarees, lehengas, suits…</Text>
        <Pressable onPress={() => router.push('/tryon/share')} hitSlop={8} accessibilityLabel="Try a dress from a photo"><Icon name="photo_camera" size={19} color={AUB} /></Pressable>
      </Pressable>
    </View>
  );
}

function Section({ kicker, title, more, children }: { kicker: string; title: string; more?: () => void; children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <FadeInUp style={st.sec}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 }}>
        <View style={{ flex: 1 }}>
          <Text style={st.kick}>{kicker}</Text>
          <Text style={[st.h2, { fontSize: fit(width, 0.075, 24, 34), lineHeight: fit(width, 0.082, 28, 38) }]}>{title}</Text>
        </View>
        {more ? (
          <Pressable onPress={more} style={st.more} accessibilityLabel={`View all: ${title}`}>
            <Text style={st.moreT}>View all</Text>
            <Icon name="arrow_forward" size={14} color={AUB} />
          </Pressable>
        ) : null}
      </Row>
      {children}
    </FadeInUp>
  );
}

function Rail({ items, w }: { items: Product[]; w: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingRight: 8 }}>
      {items.map((p) => (
        <PressScale key={p.id} onPress={() => router.push(`/product/${p.id}`)}>
          <View style={{ width: w }}>
            <Photo src={p.image} label={p.title} style={[st.railImg, { width: w, height: w * 1.45 }]} />
            <Text style={st.railT} numberOfLines={1}>{p.title}</Text>
            <Row gap={8}>
              <Text style={st.railP}>{rupee(p.price)}</Text>
              {p.mrp ? <Text style={st.mrp}>{rupee(p.mrp)}</Text> : null}
            </Row>
          </View>
        </PressScale>
      ))}
    </ScrollView>
  );
}

export default function ClassicHome() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const narrow = width < 380;
  const all = useApp((s) => s.products);
  const prices = useApp((s) => s.prices);
  const user = useApp((s) => s.user);
  const products = useMemo(() => all.filter((p) => inMode(p, false)), [all]);
  const festive = useMemo(() => products.filter((p) => p.series?.startsWith('SR-')), [products]);
  const blossom = useMemo(() => products.filter((p) => p.tags.includes('Blossom Collection')), [products]);
  const pad = wide ? 32 : 18;
  const cols = width >= 1200 ? 4 : wide ? 3 : 2;
  const railW = wide ? 220 : fit(width, 0.42, 140, 190);
  const catW = wide ? 150 : fit(width, 0.27, 92, 120);
  const h1 = wide ? 58 : fit(width, 0.1, 30, 44);
  const first = user?.name?.split(' ')[0];
  const banners = useBanners();

  return (
    <Screen header={<Header narrow={narrow} />} pad={false} bg={PAPER} maxW={wide ? 1240 : width >= 700 ? 780 : 600}>
      <AnnounceBar />
      <View style={{ paddingHorizontal: pad }}>
        {/* hero: the boutique's own photograph, text set over a soft shade */}
        <FadeInUp>
          <View style={[st.hero, wide && st.heroWide]}>
            <View style={[st.heroImgWrap, wide ? { flex: 1, aspectRatio: undefined, minHeight: 560 } : { aspectRatio: 0.78 }]}>
              <TopPhoto src="purple-silk-front" ratio={2.6} />
              <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.25)', 'rgba(0,0,0,0.7)', 'rgba(0,0,0,0.9)']} locations={[0, 0.32, 0.52, 1]} style={StyleSheet.absoluteFill} />
              {wide ? null : (
                <View style={st.heroText}>
                  <Text style={st.heroKick}>{first ? `WELCOME, ${first.toUpperCase()}` : 'THE FESTIVE EDIT'}</Text>
                  <Text style={[st.h1, { fontSize: h1, lineHeight: h1 * 1.08 }]}>Timeless couture,{'\n'}made for you</Text>
                  <Text style={st.heroLead}>Handcrafted sarees and lehengas from verified boutiques. Try them on, or have your own design stitched.</Text>
                  <Row gap={10} style={{ marginTop: 18, flexWrap: 'wrap' }}>
                    <PressScale onPress={shop()}><View style={st.btnLight}><Text style={st.btnLightT}>Shop the collection</Text></View></PressScale>
                    <PressScale onPress={() => router.push('/tryon/share')}><View style={st.btnGhost}><Text style={st.btnGhostT}>Try it on</Text></View></PressScale>
                  </Row>
                </View>
              )}
            </View>
            {wide ? (
              <View style={{ flex: 1, justifyContent: 'center', paddingLeft: 48 }}>
                <Text style={[st.heroKick, { color: GOLD }]}>{first ? `WELCOME, ${first.toUpperCase()}` : 'THE FESTIVE EDIT'}</Text>
                <Text style={[st.h1, { color: INK, fontSize: h1, lineHeight: h1 * 1.05 }]}>Timeless couture,{'\n'}made for you</Text>
                <Text style={[st.heroLead, { color: MUTED, fontSize: 17, lineHeight: 26, maxWidth: 440 }]}>Handcrafted sarees and lehengas from verified boutiques. Try them on your own photo, or have your own design stitched to measure.</Text>
                <Row gap={12} style={{ marginTop: 26 }}>
                  <PressScale onPress={shop()}><View style={[st.btnLight, { backgroundColor: AUB }]}><Text style={[st.btnLightT, { color: '#fff' }]}>Shop the collection</Text></View></PressScale>
                  <PressScale onPress={() => router.push('/tryon/share')}><View style={[st.btnGhost, { borderColor: AUB }]}><Text style={[st.btnGhostT, { color: AUB }]}>Try it on</Text></View></PressScale>
                </Row>
              </View>
            ) : null}
          </View>
        </FadeInUp>

        {/* promises */}
        <FadeInUp delay={60}>
          <View style={[st.promises, wide && { flexDirection: 'row' }]}>
            {PROMISES.map((p, k) => (
              <Row key={p.t} gap={12} style={[st.promise, wide && { flex: 1 }, k > 0 && !wide && { borderTopWidth: 1, borderTopColor: LINE }]}>
                <View style={st.promiseIc}><Icon name={p.i} size={18} color={GOLD} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={st.promiseT}>{p.t}</Text>
                  <Text style={st.promiseS}>{p.s}</Text>
                </View>
              </Row>
            ))}
          </View>
        </FadeInUp>

        {/* feature banners */}
        <PremiumSection kicker="THE DRESSMATE EXPERIENCE" title="Crafted around you">
          <FeatureCarousel banners={banners} />
        </PremiumSection>

        {/* categories */}
        <Section kicker="SHOP BY CATEGORY" title="Our collections" more={shop()}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingRight: 8 }}>
            {CATS.map((c, k) => (
              <PressScale key={c.label} onPress={shop(c.cat)}>
                <View style={{ width: catW, alignItems: 'center' }}>
                  <View style={[st.catImg, { width: catW, height: catW * 1.3 }]}>
                    <Image source={styleSource(c.t, k)} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  </View>
                  <Text style={st.catT} numberOfLines={1}>{c.label}</Text>
                </View>
              </PressScale>
            ))}
          </ScrollView>
        </Section>

        {/* the full suite */}
        <PremiumSection kicker="ONE APP, EVERY CRAFT" title="Everything in Dressmate" sub="From the first idea to the final fitting, every tool a modern wardrobe needs.">
          <FeatureSuite />
        </PremiumSection>

        {/* the boutique's own new sarees */}
        {festive.length > 0 && (
          <Section kicker="NEW ARRIVALS · AURA STUDIOS" title="The Festive Edit" more={shop('Sarees')}>
            <Rail items={festive} w={railW} />
          </Section>
        )}

        {blossom.length > 0 && (
          <Section kicker="DESIGN SERIES" title="The Blossom Collection" more={shop('Sarees')}>
            <Text style={[st.body, { marginTop: -6, marginBottom: 14 }]}>Embroidered organza sarees with hand-finished florals.</Text>
            <Rail items={blossom} w={railW} />
          </Section>
        )}

        {/* editorial pages */}
        <PremiumSection kicker="DISCOVER" title="Beyond the collection">
          <DiscoverCards />
        </PremiumSection>

        {/* family & group theme outfits */}
        <Section kicker="FAMILY & GROUPS" title="One theme, the whole family" more={() => router.push('/group')}>
          <PressScale onPress={() => router.push('/group')}>
            <View style={[st.panel, { padding: 0, overflow: 'hidden' }, wide && { flexDirection: 'row', alignItems: 'center' }]}>
              <LinearGradient colors={['#FBF1E4', '#F3E3C4']} style={[{ paddingTop: 14, paddingHorizontal: 12 }, wide && { flex: 1 }]}>
                <FamilyPreview members={DEMO_FAMILY} theme={THEMES[0]} mode="coordinate" height={wide ? 240 : 190} />
              </LinearGradient>
              <View style={[{ padding: 20 }, wide && { flex: 1 }]}>
                <Text style={st.body}>Weddings, haldi, festivals and family photoshoots. Pick one colour theme, add everyone from grandparents to the baby, and one boutique stitches every outfit to match.</Text>
                <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
                  {['Up to 15% group discount', 'One fabric lot', 'Kids & babies too'].map((x) => (
                    <View key={x} style={st.pill}><Text style={st.pillT}>{x}</Text></View>
                  ))}
                </Row>
                <View style={[st.btnLight, { backgroundColor: AUB, alignSelf: 'flex-start', marginTop: 16 }]}><Text style={[st.btnLightT, { color: '#fff' }]}>Plan group outfits</Text></View>
              </View>
            </View>
          </PressScale>
        </Section>

        {/* try-on */}
        <FadeInUp style={st.sec}>
          <View style={[st.panel, wide && { flexDirection: 'row', alignItems: 'center', gap: 40 }]}>
            <View style={{ flex: wide ? 1 : undefined }}>
              <Text style={st.kick}>VIRTUAL TRY-ON</Text>
              <Text style={[st.h2, { fontSize: fit(width, 0.075, 24, 34) }]}>See it on you, before you buy</Text>
              <Text style={[st.body, { marginTop: 6 }]}>Upload one photo. You pay only when the result is ready, and your photo is deleted within 24 hours.</Text>
            </View>
            <View style={{ flex: wide ? 1 : undefined, marginTop: wide ? 0 : 16 }}>
              {[
                { t: 'Any dress from our shop', s: `from ${rupee(prices.quick.price)}`, go: shop() },
                { t: 'A dress from another site', s: 'Paste a link or screenshot', go: () => router.push('/tryon/share') },
                { t: 'Your own design', s: 'Sketch it, then try it on', go: () => router.push('/(tabs)/design') },
              ].map((r, k) => (
                <Pressable key={r.t} onPress={r.go} style={[st.listRow, k > 0 && { borderTopWidth: 1, borderTopColor: LINE }]} accessibilityRole="button">
                  <View style={{ flex: 1 }}>
                    <Text style={st.listT}>{r.t}</Text>
                    <Text style={st.listS}>{r.s}</Text>
                  </View>
                  <Icon name="chevron_right" size={20} color={MUTED} />
                </Pressable>
              ))}
            </View>
          </View>
        </FadeInUp>

        {/* how it works */}
        <PremiumSection kicker="HOW IT WORKS" title="From inspiration to your doorstep">
          <HowItWorks />
        </PremiumSection>

        {/* bespoke */}
        <FadeInUp style={st.sec}>
          <PressScale onPress={() => router.push('/(tabs)/design')}>
            <LinearGradient colors={['#0B0B0B', '#1A1A1A', '#2B2824']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.bespoke, wide && { flexDirection: 'row', alignItems: 'center', padding: 40 }]}>
              <View style={{ flex: wide ? 1 : undefined }}>
                <Text style={[st.kick, { color: colors.goldLight }]}>BESPOKE</Text>
                <Text style={[st.h2, { color: '#fff', fontSize: fit(width, 0.08, 26, 40), lineHeight: fit(width, 0.088, 30, 44) }]}>Design your own.{'\n'}A master tailor makes it.</Text>
                <Text style={[st.body, { color: 'rgba(255,255,255,0.78)', marginTop: 8 }]}>Choose the neckline, sleeves, fabric and border, see it in 3D, and a verified boutique stitches it to your measurements.</Text>
                <View style={[st.btnLight, { alignSelf: 'flex-start', marginTop: 20, backgroundColor: colors.goldLight }]}><Text style={[st.btnLightT, { color: INK }]}>Open the design studio</Text></View>
              </View>
              <Row gap={10} style={{ marginTop: wide ? 0 : 22, justifyContent: 'center' }}>
                {(['lehenga', 'anarkali', 'saree'] as TemplateId[]).map((t, i) => (
                  <View key={t} style={st.mini}><Image source={styleSource(t, i + 1)} style={{ width: '100%', height: '100%' }} resizeMode="cover" /></View>
                ))}
              </Row>
            </LinearGradient>
          </PressScale>
        </FadeInUp>

        {/* trust */}
        <FadeInUp style={st.sec}>
          <TrustBand />
        </FadeInUp>

        {/* picked */}
        <Section kicker="CURATED FOR YOU" title={first ? `Selected for ${first}` : 'Selected for you'} more={shop()}>
          <View style={st.grid}>
            {products.slice(0, cols * 2).map((p) => (
              <View key={p.id} style={{ width: `${100 / cols}%`, padding: 6 }}><ProductCard p={p} /></View>
            ))}
          </View>
        </Section>

        {/* gentle Gen-Z invitation */}
        <FadeInUp style={[st.sec, { marginBottom: 8 }]}>
          <Pressable onPress={() => switchMode('genz')} style={st.invite} accessibilityRole="button" accessibilityLabel="Switch to the Gen-Z look">
            <Icon name="auto_awesome" size={18} color={AUB} />
            <View style={{ flex: 1 }}>
              <Text style={st.listT}>Prefer something bolder?</Text>
              <Text style={st.listS}>Switch to the Gen-Z look for co-ords, crop tops and street style.</Text>
            </View>
            <Icon name="arrow_forward" size={18} color={AUB} />
          </Pressable>
        </FadeInUp>

        {wide ? null : (
          <View style={st.foot}>
            <Text style={[st.brand, { color: '#fff' }]}>Dressmate</Text>
            <Text style={[st.body, { color: 'rgba(255,255,255,0.7)', marginTop: 4 }]}>Indian couture, tried on and tailored.</Text>
            <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 16 }}>
              {[['Lookbook', '/lookbook'], ['Ateliers', '/ateliers'], ['Explore', '/explore'], ['Orders', '/orders'], ['Wallet', '/wallet'], ['Get it stitched', '/custom/request'], ['Account', '/(tabs)/profile']].map(([l, h]) => (
                <Pressable key={l} onPress={() => router.push(h as never)} style={st.footLink}><Text style={st.footLinkT}>{l}</Text></Pressable>
              ))}
            </Row>
            <Row gap={8} style={{ marginTop: 16 }}>
              <Icon name="verified_user" size={15} color="#EBCB9E" />
              <Text style={[st.body, { color: 'rgba(255,255,255,0.8)', flex: 1, fontSize: 12.5 }]}>Payments for custom stitching are held safely until you approve each step.</Text>
            </Row>
          </View>
        )}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  head: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 12, backgroundColor: PAPER, borderBottomWidth: 1, borderBottomColor: LINE },
  brand: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 30, color: INK, letterSpacing: 0.3 },
  brandSub: { fontFamily: fonts.bodySemi, fontSize: 8, letterSpacing: 2.2, color: GOLD, marginTop: 1 },
  genz: { height: 38, paddingHorizontal: 12, borderRadius: 19, borderWidth: 1, borderColor: LINE, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  genzT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: AUB },
  iconBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  cnt: { position: 'absolute', top: 2, right: 0, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: AUB, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  cntT: { color: '#fff', fontSize: 9, fontFamily: fonts.bodyBold },
  search: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: LINE, paddingHorizontal: 14, height: 46 },
  searchT: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: MUTED },

  hero: { marginTop: 16 },
  heroWide: { flexDirection: 'row', alignItems: 'stretch', marginTop: 28 },
  heroImgWrap: { width: '100%', borderRadius: 18, overflow: 'hidden', backgroundColor: '#E9DFD4', justifyContent: 'flex-end' },
  heroText: { padding: 20, paddingBottom: 22 },
  heroKick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.6, color: colors.goldLight },
  h1: { fontFamily: fonts.serif, color: '#fff', marginTop: 8 },
  heroLead: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.86)', marginTop: 8 },
  btnLight: { minHeight: 46, paddingHorizontal: 20, borderRadius: 999, backgroundColor: colors.surfaceLowest, justifyContent: 'center' },
  btnLightT: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
  btnGhost: { minHeight: 46, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', justifyContent: 'center' },
  btnGhostT: { fontFamily: fonts.bodySemi, fontSize: 14, color: '#fff' },

  promises: { marginTop: 18, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: LINE, paddingHorizontal: 16 },
  promise: { paddingVertical: 14 },
  promiseIc: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F7EEE2', alignItems: 'center', justifyContent: 'center' },
  promiseT: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
  promiseS: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, marginTop: 1 },

  sec: { marginTop: 36 },
  kick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4, color: GOLD },
  h2: { fontFamily: fonts.serif, color: INK, marginTop: 4 },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: MUTED },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
  moreT: { fontFamily: fonts.bodySemi, fontSize: 13, color: AUB },

  catImg: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#EFE6DB' },
  catT: { fontFamily: fonts.serif, fontSize: 17, color: INK, marginTop: 8 },
  railImg: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#EFE6DB' },
  railT: { fontFamily: fonts.bodyMedium, fontSize: 13.5, color: INK, marginTop: 10 },
  railP: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK, marginTop: 2 },
  mrp: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, textDecorationLine: 'line-through', marginTop: 2 },

  pill: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#F7EEE2' },
  pillT: { fontFamily: fonts.bodySemi, fontSize: 11.5, color: GOLD },
  panel: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: LINE, padding: 20 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 },
  listT: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: INK },
  listS: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, marginTop: 2 },

  bespoke: { borderRadius: 20, padding: 24, overflow: 'hidden' },
  mini: { width: 84, height: 120, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(233,199,123,0.55)' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: LINE, backgroundColor: colors.goldSoft },
  foot: { marginTop: 28, marginBottom: 24, backgroundColor: INK, borderRadius: 20, padding: 22 },
  footLink: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  footLinkT: { fontFamily: fonts.bodyMedium, fontSize: 13, color: '#fff' },
});
