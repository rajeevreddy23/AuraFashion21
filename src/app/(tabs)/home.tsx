/**
 * Home. Classic (default) lives in components/home/ClassicHome.tsx; this file is the Gen-Z home —
 * Gen-Z playful: pastel colour blocks, sticker cards with ink outlines + offset shadows,
 * chunky lowercase type, a scrolling vibe ticker and little wiggles/floats.
 * Responsive: phone = one column with its own header; laptop = wide two-column hero (site footer comes from the layout).
 * Garment drawings come from the sketch engine, so the page looks finished before real photos are added.
 */
import { styleSource } from '@/data/images';
import { Monogram } from '@/components/Monogram';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { BW, colors, EDGE, fonts, FRESH, GENZ, pal, sticker } from '@/theme';
import { Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, Float, Marquee, PressScale, Wiggle } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { ProductCard } from '@/components/shop';
import { ThemeSwitch, useWide } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { inMode } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { Image } from 'react-native';
import { TemplateId } from '@/sketch/types';
import ClassicHome from '@/components/home/ClassicHome';
import FreshHome from '@/components/home/FreshHome';
import { OfferTags, SplitBanners, SpotlightBanner } from '@/components/home/StoreBanners';
import FamilyPreview from '@/components/group/FamilyPreview';
import { THEMES } from '@/data/groupThemes';
import { DiscoverCards, FeatureCarousel, FeatureSuite, HowItWorks, PremiumSection, TrustBand, useBanners } from '@/components/home/Premium';

const SQUAD = [
  { id: 's1', name: 'you', age: 'woman' as const, outfit: 'lehenga' as const },
  { id: 's2', name: 'bestie', age: 'woman' as const, outfit: 'anarkali' as const },
  { id: 's3', name: 'bro', age: 'man' as const, outfit: 'nehru_set' as const },
  { id: 's4', name: 'sis', age: 'woman' as const, outfit: 'kurti_set' as const },
];

/* playful palette comes from the theme: pastel stickers in Gen-Z, soft couture tones in Classic */
const INK = GENZ ? EDGE : '#24131F';
/** Page paper: the chosen Gen-Z palette's surface (studio concrete for Y2K Street, cream for Grape Pop). */
const pageBg = GENZ ? colors.surface : '#FFF9F2';
const P = pal;
const shop = (cat?: string) => () => router.push(cat ? { pathname: '/(tabs)/shop', params: { cat } } : '/(tabs)/shop');

const VIBES_GENZ: { label: string; t: TemplateId; bg: string; colour: string; go: () => void }[] = [
  { label: 'lehenga', t: 'lehenga', bg: P.bubble, colour: '#C0466F', go: shop('Lehenga') },
  { label: 'co-ords', t: 'coord', bg: P.butter, colour: '#6C3BD1', go: shop('Co-ords') },
  { label: 'sarees', t: 'saree', bg: P.mint, colour: '#4B1D52', go: shop('Sarees') },
  { label: 'pant sets', t: 'coord_pants', bg: P.peach, colour: '#FF4F9A', go: shop('Pant Sets') },
  { label: 'gowns', t: 'gown', bg: P.lilac, colour: '#4B1D52', go: shop('Gowns') },
  { label: 'kurtis', t: 'kurti', bg: P.sky, colour: '#1F6B4A', go: shop('Kurtis') },
  { label: 'jumpsuits', t: 'jumpsuit', bg: P.butter, colour: '#2E8B57', go: shop('Jumpsuits') },
  { label: 'bodycon', t: 'bodycon', bg: P.bubble, colour: '#24131F', go: shop('Bodycon') },
];
/** Classic look: the regular traditional collection. */
const VIBES_CLASSIC: typeof VIBES_GENZ = [
  { label: 'lehenga', t: 'lehenga', bg: P.bubble, colour: '#9E1B32', go: shop('Lehenga') },
  { label: 'sarees', t: 'saree', bg: P.mint, colour: '#0B5D3F', go: shop('Sarees') },
  { label: 'anarkali', t: 'anarkali', bg: P.lilac, colour: '#4B1D52', go: shop('Anarkali') },
  { label: 'kurtis', t: 'kurti', bg: P.sky, colour: '#1F6B4A', go: shop('Kurtis') },
  { label: 'salwar suits', t: 'salwar', bg: P.peach, colour: '#0F5E6B', go: shop('Salwar') },
  { label: 'gowns', t: 'gown', bg: P.butter, colour: '#1F2F5C', go: shop('Gowns') },
  { label: 'blouses', t: 'crop_top', bg: P.bubble, colour: '#C9A24D', go: shop('Blouses') },
  { label: 'bridal', t: 'lehenga', bg: P.lilac, colour: '#7A2E3A', go: shop('Lehenga') },
];
const VIBES = GENZ ? VIBES_GENZ : VIBES_CLASSIC;
const TICKER = ['lehenga szn', 'co-ord sets', 'try before you buy', 'sketch your own', 'boutique-made', 'crop tops', 'sarees with attitude', 'from ₹6 try-ons'];

function useCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  const s = Math.max(0, Math.floor((end.getTime() - now) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0'));
}

/* ------------------------------------------------------------------ phone header */
function PhoneHeader() {
  const cart = useApp((s) => s.cart.reduce((n, c) => n + c.qty, 0));
  const narrow = useWindowDimensions().width < 390;
  return (
    <View style={st.ph}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <View style={[st.mono, sticker(2), { backgroundColor: '#F7E4E5' }]}><Monogram size={30} /></View>
          <Text style={[st.word, narrow && { fontSize: 23 }]} numberOfLines={1}>dressmate</Text>
        </Row>
        <Row gap={8}>
          <ThemeSwitch compact={narrow} />
          <Pressable onPress={() => router.push('/notifications')} style={[st.hBtn, sticker(2)]} accessibilityLabel="Notifications"><Icon name="notifications_none" size={20} color={INK} /></Pressable>
          <Pressable onPress={() => router.push('/cart')} style={[st.hBtn, sticker(2), { backgroundColor: P.sun }]} accessibilityLabel="Cart">
            <Icon name="shopping_bag" size={20} color={INK} />
            {cart ? <View style={st.cnt}><Text style={st.cntT}>{cart}</Text></View> : null}
          </Pressable>
        </Row>
      </Row>
      <Pressable onPress={() => router.push('/(tabs)/shop')} style={[st.search, sticker(3)]} accessibilityRole="search">
        <Icon name="search" size={20} color={INK} />
        <Text style={st.searchT} numberOfLines={1}>search co-ords, lehengas, crop tops…</Text>
        <Pressable onPress={() => router.push('/tryon/share')} hitSlop={8} style={st.cam} accessibilityLabel="Try a dress from a photo"><Icon name="photo_camera" size={17} color="#fff" /></Pressable>
      </Pressable>
    </View>
  );
}

/* ------------------------------------------------------------------ hero */
function Hero({ wide, from }: { wide: boolean; from: string }) {
  const user = useApp((s) => s.user);
  const { width } = useWindowDimensions();
  const h1 = Math.round(Math.min(48, Math.max(36, width * 0.125)));
  return (
    <View style={[st.hero, wide && st.heroWide]}>
      <View style={{ flex: wide ? 1.1 : undefined, justifyContent: 'center' }}>
        <View style={[st.hi, sticker(2)]}><Text style={st.hiT}>{user ? `hey ${user.name.split(' ')[0].toLowerCase()} 👋` : 'hey bestie 👋'}</Text></View>
        <Text style={[st.h1, { fontSize: h1, lineHeight: h1 + 2 }, wide && st.h1Wide]}>
          dress your{'\n'}<Text style={st.h1Pop}>vibe</Text> ✦
        </Text>
        <Text style={[st.lead, wide && { fontSize: 18, lineHeight: 27, maxWidth: 460 }]}>try any dress on your own photo, sketch your dream fit, and get it stitched by a real boutique.</Text>
        <Row gap={12} style={{ marginTop: 20, flexWrap: 'wrap' }}>
          <PressScale onPress={() => router.push('/tryon/share')}>
            <View style={[st.cta, sticker(4), { backgroundColor: P.hot }]}>
              <Text style={[st.ctaT, { color: '#fff' }]}>try a dress</Text>
              <Icon name="arrow_forward" size={18} color="#fff" />
            </View>
          </PressScale>
          <PressScale onPress={() => router.push('/(tabs)/design')}>
            <View style={[st.cta, sticker(4), { backgroundColor: '#fff' }]}>
              <Icon name="draw" size={18} color={INK} />
              <Text style={st.ctaT}>design yours</Text>
            </View>
          </PressScale>
        </Row>
      </View>

      {/* sticker collage */}
      <View style={[st.collage, wide && st.collageWide]}>
        <Float distance={8} duration={2100} style={[st.card, st.c1, sticker(5), { backgroundColor: P.lilac }]}>
          <Image source={styleSource('lehenga', 0)} style={st.cardPhoto} resizeMode="cover" />
        </Float>
        <Float distance={6} duration={1700} style={[st.card, st.c2, sticker(5), { backgroundColor: P.butter }]}>
          <Image source={styleSource(GENZ ? 'coord' : 'saree', 0)} style={st.cardPhoto} resizeMode="cover" />
        </Float>
        <Float distance={7} duration={2400} style={[st.card, st.c3, sticker(5), { backgroundColor: P.mint }]}>
          <Image source={styleSource(GENZ ? 'bodycon' : 'anarkali', 0)} style={st.cardPhoto} resizeMode="cover" />
        </Float>
        <Wiggle deg={6} base={-8} style={[st.badge, sticker(3)]}>
          <Text style={st.badgeSmall}>try-ons from</Text>
          <Text style={st.badgeBig}>{from}</Text>
        </Wiggle>
        <Wiggle deg={5} base={10} duration={1100} style={[st.star, sticker(2)]}><Text style={{ fontSize: 22 }}>✦</Text></Wiggle>
      </View>
    </View>
  );
}

function Ticker() {
  const [w, setW] = useState(0);
  const row = (
    <View style={{ flexDirection: 'row' }} onLayout={(e) => !w && setW(e.nativeEvent.layout.width)}>
      {TICKER.map((t) => (
        <Row key={t} gap={14} style={{ paddingRight: 14 }}>
          <Text style={st.tick}>{t}</Text>
          <Text style={[st.tick, { color: P.sun }]}>✦</Text>
        </Row>
      ))}
    </View>
  );
  return (
    <View style={st.ticker}>
      <Marquee width={w}>{row}</Marquee>
    </View>
  );
}

function Title({ k, title, more }: { k: string; title: string; more?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 }}>
      <View style={{ flex: 1 }}>
        <Text style={st.kick}>{k}</Text>
        <Text style={st.h2}>{title}</Text>
      </View>
      {more ? (
        <Pressable onPress={more} style={[st.more, sticker(2)]} accessibilityLabel={`See all: ${title}`}>
          <Text style={st.moreT}>see all</Text>
          <Icon name="arrow_forward" size={14} color={INK} />
        </Pressable>
      ) : null}
    </Row>
  );
}

export default function Home() {
  return GENZ ? (FRESH ? <FreshHome /> : <GenZHome />) : <ClassicHome />;
}

function GenZHome() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const allProducts = useApp((s) => s.products);
  const products = useMemo(() => allProducts.filter((p) => inMode(p, GENZ)), [allProducts]);
  const prices = useApp((s) => s.prices);
  const user = useApp((s) => s.user);
  const [hh, mm, ss] = useCountdown();
  const banners = useBanners();
  const blossom = useMemo(() => products.filter((p) => p.tags.includes('Blossom Collection')), [products]);
  const street = useMemo(() => products.filter((p) => p.tags.includes('Y2K Street')), [products]);
  const deals = useMemo(() => [...products].filter((p) => p.mrp).sort((a, b) => b.mrp! / b.price - a.mrp! / a.price).slice(0, 8), [products]);
  const boutiques = useMemo(() => Array.from(new Map(products.map((p) => [p.boutiqueId, p.boutique])).entries()).slice(0, 6), [products]);
  const pad = wide ? 32 : 16;
  const cols = width >= 1200 ? 4 : wide ? 3 : 2;
  const vibeCols = width >= 1200 ? 8 : 4;

  const modes = [
    { t: 'shop dress', s: rupee(prices.normal.price), i: 'checkroom', bg: P.bubble, go: () => router.push('/(tabs)/shop') },
    { t: 'any link', s: 'myntra, ajio…', i: 'link', bg: P.sky, go: () => router.push('/tryon/share') },
    { t: 'couple', s: rupee(prices.dual.price), i: 'favorite', bg: P.peach, go: () => router.push('/(tabs)/shop') },
    { t: 'my design', s: 'draw & wear', i: 'draw', bg: P.mint, go: () => router.push('/(tabs)/design') },
  ];

  return (
    <Screen header={<PhoneHeader />} pad={false} bg={pageBg} maxW={wide ? 1240 : width >= 700 ? 780 : 560}>
      <View style={{ paddingHorizontal: pad }}>
        <FadeInUp><Hero wide={wide} from={rupee(prices.quick.price)} /></FadeInUp>
      </View>

      <FadeInUp delay={60}><Ticker /></FadeInUp>

      <View style={{ paddingHorizontal: pad }}>
        {/* shop by vibe */}
        <FadeInUp delay={120} style={st.sec}>
          <Title k={GENZ ? 'SHOP BY VIBE' : 'SHOP BY CATEGORY'} title={GENZ ? "what's your mood?" : 'our collection'} more={() => router.push('/(tabs)/shop')} />
          <View style={st.vibes}>
            {VIBES.map((c, k) => (
              <View key={c.label} style={{ width: `${100 / vibeCols}%`, padding: 5 }}>
                <PressScale onPress={c.go}>
                  <View style={[st.vibe, sticker(3), { backgroundColor: c.bg }]}>
                    <View style={st.vibePhoto}>
                      <Image source={styleSource(c.t, k)} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                    </View>
                    <Text style={st.vibeT} numberOfLines={1}>{c.label}</Text>
                  </View>
                </PressScale>
              </View>
            ))}
          </View>
        </FadeInUp>

        <SplitBanners />
        <SpotlightBanner />
        <OfferTags />

        {/* feature banners */}
        <PremiumSection kicker="WHAT'S NEW ✦" title="the dressmate drop" delay={150}>
          <FeatureCarousel banners={banners} />
        </PremiumSection>

        {/* everything in the app */}
        <PremiumSection kicker="ALL THE TOOLS" title="your whole fit toolkit 🧰" sub="every feature, one tap away." delay={170}>
          <FeatureSuite />
        </PremiumSection>

        {/* try-on modes */}
        <FadeInUp delay={180} style={st.sec}>
          <View style={[st.tryBox, sticker(5)]}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 200 }}>
                <Text style={[st.kick, { color: P.grape }]}>VIRTUAL TRY-ON</Text>
                <Text style={st.h2}>see it on you first</Text>
                <Text style={st.body}>upload a pic · pay only if it works · auto-deletes in 24h</Text>
              </View>
              <Wiggle deg={4}><View style={[st.price, sticker(2)]}><Text style={st.priceT}>from {rupee(prices.quick.price)}</Text></View></Wiggle>
            </Row>
            <View style={st.modes}>
              {modes.map((m) => (
                <View key={m.t} style={{ width: wide ? '25%' : '50%', padding: 5 }}>
                  <PressScale onPress={m.go}>
                    <View style={[st.mode, sticker(3), { backgroundColor: m.bg }]}>
                      <View style={st.modeIc}><Icon name={m.i} size={20} color={INK} /></View>
                      <Text style={st.modeT}>{m.t}</Text>
                      <Text style={st.modeS}>{m.s}</Text>
                    </View>
                  </PressScale>
                </View>
              ))}
            </View>
          </View>
        </FadeInUp>

        {/* Aura Studios — Y2K Street drop (Gen-Z) */}
        {street.length > 0 && (
          <FadeInUp delay={210} style={st.sec}>
            <Title k="NEW DROP · DM-GZ" title="y2k street ✦" more={() => router.push('/(tabs)/shop')} />
            <Text style={[st.body, { marginTop: -6, marginBottom: 12 }]}>oxblood patent, washed denim, sage and bandana prints</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8, paddingRight: 8 }}>
              {street.map((p, k) => (
                <PressScale key={p.id} onPress={() => router.push(`/product/${p.id}`)}>
                  <View style={[st.drop, sticker(3), { transform: [{ rotate: k % 2 ? '1.2deg' : '-1.2deg' }] }]}>
                    <Photo src={p.image} label={p.title} style={st.dropImg} />
                    <Text style={st.dropT} numberOfLines={1}>{p.title}</Text>
                    <Row gap={6}><Text style={st.dropP}>{rupee(p.price)}</Text>{p.series ? <Text style={[st.mrp, { textDecorationLine: 'none' }]}>{p.series}</Text> : null}</Row>
                  </View>
                </PressScale>
              ))}
            </ScrollView>
          </FadeInUp>
        )}

        {/* Aura Studios — Blossom Collection */}
        {blossom.length > 0 && (
          <FadeInUp delay={220} style={st.sec}>
            <Title k="AURA STUDIOS · DESIGN SERIES" title={GENZ ? 'blossom collection ✿' : 'The Blossom Collection'} more={() => router.push({ pathname: '/(tabs)/shop', params: { cat: 'Sarees' } })} />
            <Text style={[st.body, { marginTop: -6, marginBottom: 12 }]}>{GENZ ? 'sheer organza sarees, hand-embroidered florals' : 'Timeless elegance in every drape — embroidered organza sarees'}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8, paddingRight: 8 }}>
              {blossom.map((p, k) => (
                <PressScale key={p.id} onPress={() => router.push(`/product/${p.id}`)}>
                  <View style={[st.drop, sticker(3), { transform: [{ rotate: GENZ ? (k % 2 ? '1.2deg' : '-1.2deg') : '0deg' }] }]}>
                    <Photo src={p.image} label={p.title} style={st.dropImg} />
                    <Text style={st.dropT} numberOfLines={1}>{p.title.replace(' Organza Saree', '')}</Text>
                    <Row gap={6}><Text style={st.dropP}>{rupee(p.price)}</Text>{p.series ? <Text style={[st.mrp, { textDecorationLine: 'none' }]}>{p.series}</Text> : null}</Row>
                  </View>
                </PressScale>
              ))}
            </ScrollView>
          </FadeInUp>
        )}

        {/* editorial pages */}
        <PremiumSection kicker="GO DEEPER" title="lookbook, boutiques & more ✦" delay={230}>
          <DiscoverCards />
        </PremiumSection>

        {/* today's drops */}
        <FadeInUp delay={240} style={st.sec}>
          <Title k="TODAY'S DROPS" title="steals ending tonight" more={() => router.push('/(tabs)/shop')} />
          <Row gap={6} style={{ marginTop: -6, marginBottom: 12 }}>
            <Text style={st.body}>ends in</Text>
            {[hh, mm, ss].map((x, k) => (
              <Row key={k} gap={6}>
                <View style={[st.clock, sticker(2)]}><Text style={st.clockT}>{x}</Text></View>
                {k < 2 ? <Text style={st.h3}>:</Text> : null}
              </Row>
            ))}
          </Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8, paddingRight: 8 }}>
            {deals.map((p, k) => {
              const off = Math.round((1 - p.price / p.mrp!) * 100);
              return (
                <PressScale key={p.id} onPress={() => router.push(`/product/${p.id}`)}>
                  <View style={[st.drop, sticker(3), { transform: [{ rotate: k % 2 ? '1.2deg' : '-1.2deg' }] }]}>
                    <View>
                      <Photo src={p.image} label={p.title} style={st.dropImg} />
                      <View style={[st.off, sticker(2)]}><Text style={st.offT}>-{off}%</Text></View>
                    </View>
                    <Text style={st.dropT} numberOfLines={1}>{p.title.toLowerCase()}</Text>
                    <Row gap={6}><Text style={st.dropP}>{rupee(p.price)}</Text><Text style={st.mrp}>{rupee(p.mrp!)}</Text></Row>
                  </View>
                </PressScale>
              );
            })}
          </ScrollView>
        </FadeInUp>

        {/* studio promo */}
        <FadeInUp delay={300} style={st.sec}>
          <PressScale onPress={() => router.push('/(tabs)/design')}>
            <View style={[st.studio, sticker(5), wide && { flexDirection: 'row', alignItems: 'center', padding: 32 }]}>
              <View style={{ flex: wide ? 1 : undefined }}>
                <Text style={[st.kick, { color: P.sun }]}>CAN'T FIND IT?</Text>
                <Text style={[st.h2, { color: '#fff', fontSize: wide ? 40 : 30, lineHeight: wide ? 44 : 34 }]}>sketch it.{'\n'}we stitch it.</Text>
                <Text style={[st.body, { color: 'rgba(255,255,255,0.8)', marginTop: 6 }]}>design each part — top, sleeves, skirt, dupatta, border — or free-draw any modern fit.</Text>
                <Row gap={8} style={{ marginTop: 14, flexWrap: 'wrap' }}>
                  {['pick parts', 'free sketch', 'see it real', 'get it stitched'].map((x, i) => (
                    <View key={x} style={[st.chip, { backgroundColor: [P.bubble, P.butter, P.mint, P.sky][i] }]}><Text style={st.chipT}>{x}</Text></View>
                  ))}
                </Row>
                <View style={[st.cta, sticker(3, '#000'), { backgroundColor: P.sun, alignSelf: 'flex-start', marginTop: 18 }]}>
                  <Text style={st.ctaT}>open studio</Text>
                  <Icon name="arrow_forward" size={18} color={INK} />
                </View>
              </View>
              <Row gap={10} style={{ marginTop: wide ? 0 : 18, justifyContent: 'center' }}>
                {(['coord_pants', 'anarkali', 'bodycon'] as TemplateId[]).map((t, i) => (
                  <Float key={t} distance={5} duration={1600 + i * 300} style={[st.mini, { transform: [{ rotate: `${(i - 1) * 6}deg` }] }]}>
                    <Image source={styleSource(t, i)} style={{ width: '100%', height: '100%', borderRadius: 14 }} resizeMode="cover" />
                  </Float>
                ))}
              </Row>
            </View>
          </PressScale>
        </FadeInUp>

        {/* how it works */}
        <PremiumSection kicker="HOW IT WORKS" title="idea → doorstep in 4 steps">
          <HowItWorks />
        </PremiumSection>

        {/* squad / family matching outfits */}
        <FadeInUp delay={330} style={st.sec}>
          <Title k="SQUAD GOALS" title="twinning with your people ✦" more={() => router.push('/group')} />
          <PressScale onPress={() => router.push('/group')}>
            <View style={[st.squad, sticker(5), wide && { flexDirection: 'row', alignItems: 'center' }]}>
              <View style={[st.squadArt, wide && { flex: 1 }]}>
                <FamilyPreview members={SQUAD} theme={THEMES.find((t) => t.id === 'lilac')!} mode="coordinate" height={wide ? 230 : 180} />
              </View>
              <View style={[{ padding: 18 }, wide && { flex: 1 }]}>
                <Text style={st.body}>bride squad, sangeet crew, family photoshoot or the whole team: pick one vibe, add everyone, and one boutique stitches all the fits to match.</Text>
                <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
                  {['up to 15% off', 'same fabric lot', 'kids too'].map((x, i) => (
                    <View key={x} style={[st.chip, { backgroundColor: [P.butter, P.mint, P.bubble][i] }]}><Text style={st.chipT}>{x}</Text></View>
                  ))}
                </Row>
                <View style={[st.cta, sticker(3, '#000'), { backgroundColor: P.hot, alignSelf: 'flex-start', marginTop: 16 }]}>
                  <Text style={[st.ctaT, { color: '#fff' }]}>plan the squad</Text>
                  <Icon name="arrow_forward" size={18} color="#fff" />
                </View>
              </View>
            </View>
          </PressScale>
        </FadeInUp>

        {/* boutiques */}
        <FadeInUp delay={360} style={st.sec}>
          <Title k="MADE BY HAND" title="boutiques near you" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8, paddingRight: 8 }}>
            {boutiques.map(([id, name], k) => (
              <PressScale key={id} onPress={() => router.push('/(tabs)/shop')}>
                <View style={[st.bq, sticker(3), { backgroundColor: [P.lilac, P.peach, P.mint, P.sky, P.butter, P.bubble][k % 6] }]}>
                  <View style={st.bqLogo}><Text style={st.bqI}>{name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</Text></View>
                  <Text style={st.bqT} numberOfLines={2}>{name}</Text>
                  <Row gap={3}><Icon name="verified" size={13} color={INK} /><Text style={st.bqV}>verified</Text></Row>
                </View>
              </PressScale>
            ))}
          </ScrollView>
        </FadeInUp>

        {/* trust */}
        <FadeInUp delay={390} style={st.sec}>
          <TrustBand />
        </FadeInUp>

        {/* picked for you */}
        <FadeInUp delay={420} style={st.sec}>
          <Title k="PICKED FOR YOU" title={user ? `for ${user.name.split(' ')[0].toLowerCase()} ✦` : 'picked for you ✦'} more={() => router.push('/(tabs)/shop')} />
          <View style={st.grid}>
            {products.slice(0, cols * 2).map((p) => (
              <View key={p.id} style={{ width: `${100 / cols}%`, padding: 6 }}><ProductCard p={p} /></View>
            ))}
          </View>
        </FadeInUp>

        {/* phone footer (laptop gets the full site footer from the layout) */}
        {wide ? null : (
          <View style={[st.pfoot, sticker(4)]}>
            <Text style={st.pfootBrand}>dressmate</Text>
            <Text style={[st.body, { color: 'rgba(255,255,255,0.8)' }]}>your fashion mate ✦</Text>
            <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 14 }}>
              {[['lookbook', '/lookbook'], ['boutiques', '/ateliers'], ['explore', '/explore'], ['orders', '/orders'], ['wallet', '/wallet'], ['get it stitched', '/custom/request'], ['account', '/(tabs)/profile']].map(([l, h]) => (
                <Pressable key={l} onPress={() => router.push(h as never)} style={st.pfootLink}><Text style={st.pfootLinkT}>{l}</Text></Pressable>
              ))}
            </Row>
            <Row gap={8} style={{ marginTop: 16 }}>
              <Icon name="verified_user" size={16} color={P.sun} />
              <Text style={[st.body, { color: '#fff', flex: 1 }]}>custom stitching money stays in escrow until you approve each step.</Text>
            </Row>
          </View>
        )}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  squad: { borderRadius: 24, borderWidth: BW, borderColor: EDGE, backgroundColor: '#fff', overflow: 'hidden' },
  squadArt: { backgroundColor: '#F3EBFF', paddingTop: 14, paddingHorizontal: 10, borderBottomWidth: BW, borderBottomColor: EDGE },
  ph: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, backgroundColor: pageBg },
  mono: { width: 36, height: 36, borderRadius: 11, backgroundColor: P.grape, borderWidth: BW, borderColor: EDGE, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
  monoT: { fontFamily: fonts.display, fontSize: 19, color: P.sun },
  word: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -1.4, color: INK },
  hBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#fff', borderWidth: BW, borderColor: EDGE, alignItems: 'center', justifyContent: 'center' },
  cnt: { position: 'absolute', top: -7, right: -7, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: P.hot, borderWidth: BW, borderColor: EDGE, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  cntT: { color: '#fff', fontSize: 9.5, fontFamily: fonts.bodyBold },
  search: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 999, borderWidth: BW, borderColor: EDGE, paddingLeft: 16, paddingRight: 5, height: 50 },
  searchT: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: '#7A6672' },
  cam: { width: 38, height: 38, borderRadius: 19, backgroundColor: P.hot, alignItems: 'center', justifyContent: 'center' },

  hero: { paddingTop: 8, paddingBottom: 6 },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: 40, paddingTop: 36, paddingBottom: 20, minHeight: 470 },
  hi: { alignSelf: 'flex-start', backgroundColor: P.butter, borderWidth: BW, borderColor: EDGE, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, transform: [{ rotate: '-2deg' }] },
  hiT: { fontFamily: fonts.bodyBold, fontSize: 13, color: INK },
  h1: { fontFamily: fonts.display, fontSize: 48, lineHeight: 50, letterSpacing: -2, color: INK, marginTop: 14 },
  h1Wide: { fontSize: 82, lineHeight: 82, letterSpacing: -3.5 },
  h1Pop: { color: P.hot },
  lead: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: '#5A4752', marginTop: 12 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, height: 52, borderRadius: 999, borderWidth: BW, borderColor: EDGE },
  ctaT: { fontFamily: fonts.display, fontSize: 16, color: INK, letterSpacing: -0.3 },

  collage: { height: 300, marginTop: 22 },
  collageWide: { flex: 1, height: 430, marginTop: 0 },
  card: { position: 'absolute', borderWidth: BW, borderColor: EDGE, borderRadius: 26, padding: 8 },
  c1: { width: '44%', height: '78%', left: '4%', top: '6%', transform: [{ rotate: '-7deg' }] },
  c2: { width: '40%', height: '70%', left: '32%', top: '22%', transform: [{ rotate: '4deg' }] },
  c3: { width: '36%', height: '58%', right: '2%', top: '0%', transform: [{ rotate: '9deg' }] },
  badge: { position: 'absolute', left: 0, bottom: 4, backgroundColor: P.sun, borderWidth: BW, borderColor: EDGE, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center' },
  badgeSmall: { fontFamily: fonts.bodyBold, fontSize: 11, color: INK },
  badgeBig: { fontFamily: fonts.display, fontSize: 28, color: INK, letterSpacing: -1, lineHeight: 30 },
  star: { position: 'absolute', right: '6%', bottom: '6%', width: 46, height: 46, borderRadius: 23, backgroundColor: P.bubble, borderWidth: BW, borderColor: EDGE, alignItems: 'center', justifyContent: 'center' },

  ticker: { marginTop: 18, backgroundColor: INK, paddingVertical: 12, overflow: 'hidden', transform: [{ rotate: '-1.5deg' }], marginHorizontal: -10 },
  tick: { fontFamily: fonts.display, fontSize: 17, color: '#fff', letterSpacing: -0.3 },

  sec: { marginTop: 34 },
  kick: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 2, color: P.hot },
  h2: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -1.2, color: INK, marginTop: 2 },
  h3: { fontFamily: fonts.display, fontSize: 18, color: INK },
  body: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 19, color: '#5A4752', marginTop: 2 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, backgroundColor: '#fff', borderWidth: BW, borderColor: EDGE },
  moreT: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: INK },

  vibes: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  vibe: { borderWidth: BW, borderColor: EDGE, borderRadius: 22, alignItems: 'center', paddingTop: 8, paddingBottom: 10, paddingHorizontal: 8 },
  vibePhoto: { width: '100%', aspectRatio: 0.8, borderRadius: 16, overflow: 'hidden', borderWidth: BW, borderColor: EDGE, marginBottom: 4, backgroundColor: '#00000010' },
  cardPhoto: { width: '100%', height: '100%', borderRadius: 18 },
  vibeT: { fontFamily: fonts.display, fontSize: 13.5, color: INK, letterSpacing: -0.3, marginTop: 2 },

  tryBox: { backgroundColor: P.lilac, borderWidth: BW, borderColor: EDGE, borderRadius: 28, padding: 18 },
  price: { backgroundColor: P.sun, borderWidth: BW, borderColor: EDGE, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  priceT: { fontFamily: fonts.display, fontSize: 15, color: INK },
  modes: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, marginHorizontal: -5 },
  mode: { borderWidth: BW, borderColor: EDGE, borderRadius: 20, padding: 12, gap: 2 },
  modeIc: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#fff', borderWidth: BW, borderColor: EDGE, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  modeT: { fontFamily: fonts.display, fontSize: 15, color: INK, letterSpacing: -0.3 },
  modeS: { fontFamily: fonts.bodySemi, fontSize: 12, color: '#5A4752' },

  clock: { backgroundColor: INK, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, borderWidth: BW, borderColor: EDGE },
  clockT: { fontFamily: fonts.display, fontSize: 14, color: P.sun },
  drop: { width: 168, backgroundColor: '#fff', borderWidth: BW, borderColor: EDGE, borderRadius: 22, padding: 8, marginVertical: 4 },
  dropImg: { width: '100%', height: 190, borderRadius: 16 },
  off: { position: 'absolute', top: 8, left: 8, backgroundColor: P.hot, borderWidth: BW, borderColor: EDGE, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  offT: { fontFamily: fonts.display, fontSize: 12, color: '#fff' },
  dropT: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: INK, marginTop: 8 },
  dropP: { fontFamily: fonts.display, fontSize: 16, color: INK },
  mrp: { fontFamily: fonts.bodyMedium, fontSize: 12, color: '#9A8892', textDecorationLine: 'line-through' },

  studio: { backgroundColor: P.grape, borderWidth: BW, borderColor: EDGE, borderRadius: 30, padding: 22, overflow: 'hidden' },
  chip: { borderWidth: BW, borderColor: EDGE, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipT: { fontFamily: fonts.bodyBold, fontSize: 12, color: INK },
  mini: { width: 96, height: 128, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 20, borderWidth: BW, borderColor: 'rgba(255,255,255,0.5)', padding: 6 },

  bq: { width: 132, borderWidth: BW, borderColor: EDGE, borderRadius: 22, padding: 12, alignItems: 'center', gap: 6, marginVertical: 4 },
  bqLogo: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#fff', borderWidth: BW, borderColor: EDGE, alignItems: 'center', justifyContent: 'center' },
  bqI: { fontFamily: fonts.display, fontSize: 21, color: INK },
  bqT: { fontFamily: fonts.bodyBold, fontSize: 13, color: INK, textAlign: 'center' },
  bqV: { fontFamily: fonts.bodySemi, fontSize: 11, color: INK },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  pfoot: { marginTop: 36, backgroundColor: INK, borderRadius: 28, padding: 20, borderWidth: BW, borderColor: EDGE },
  pfootBrand: { fontFamily: fonts.display, fontSize: 34, color: P.sun, letterSpacing: -1.5 },
  pfootLink: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  pfootLinkT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: '#fff' },
});
