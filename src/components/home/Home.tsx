/**
 * Home for both looks: one clean, simple layout, each look with its own colours, type, photos and words.
 *  - Classic (default): ivory paper, aubergine ink, champagne thread, couture serif — premium and timeless.
 *  - Gen-Z: white space, near-black ink, one hot-pink accent, clean sans — casual street style.
 * Responsive: type and layout scale with the window; laptop gets a two-column hero.
 */
import React, { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, GENZ } from '@/theme';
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

type Cat = { label: string; t: TemplateId; cat: string };
const LOOK = GENZ
  ? {
      ink: '#141214', paper: '#FAFAF8', line: '#ECE8EC', accent: '#FF3E7F', muted: '#66606A', btn: '#141214', soft: '#FFF0F5',
      lightOnDark: '#FF8DB5', panel: ['#141214', '#1F1A21', '#33222D'] as const,
      head: fonts.display, headLS: -1, brand: 'dressmate', brandSub: 'TRY ON · DESIGN · WEAR', catFont: fonts.bodySemi, catSize: 14,
      heroPhoto: 'ruffle-lilac-front', heroAlt: 'Lilac Mirror Ruffle Saree', kicker: 'NEW DROP · RUFFLE SAREES',
      h1: 'Wear your\nmood.', lead: 'Ruffle sarees, co-ords and easy everyday fits. Try them on before you buy.',
      shopCta: 'Shop new in', search: 'Search co-ords, dresses, ruffle sarees…',
      promises: [
        { i: 'checkroom', t: 'Try on in seconds', s: 'See any fit on your own photo' },
        { i: 'verified', t: 'Real boutiques', s: 'Every piece from a verified maker' },
        { i: 'straighten', t: 'Made your size', s: 'Custom-stitched to fit you' },
      ],
      cats: [
        { label: 'Co-ords', t: 'coord', cat: 'Co-ords' }, { label: 'Dresses', t: 'western', cat: 'Dresses' }, { label: 'Crop Tops', t: 'crop_top', cat: 'Crop Tops' },
        { label: 'Pant Sets', t: 'coord_pants', cat: 'Pant Sets' }, { label: 'Jumpsuits', t: 'jumpsuit', cat: 'Jumpsuits' }, { label: 'Bodycon', t: 'bodycon', cat: 'Bodycon' },
        { label: 'Sarees', t: 'saree', cat: 'Sarees' }, { label: 'Kurtis', t: 'kurti', cat: 'Kurtis' },
      ] as Cat[],
      catsTitle: 'Shop by style', railA: { k: 'JUST DROPPED', t: 'The Ruffle Drop', series: 'RF-' }, railB: { k: 'TRENDING', t: 'Everyone’s wearing', note: '' },
      bespokeK: 'MAKE IT YOURS', bespokeT: 'Sketch it.\nWe stitch it.', bespokeB: 'Pick the top, sleeves and skirt, or draw your own fit. See it in 3D, then a real boutique makes it in your size.', bespokeCta: 'Start designing',
      bespokeMinis: ['coord_pants', 'bodycon', 'crop_top'] as TemplateId[],
      picked: (n?: string) => (n ? `Picked for ${n}` : 'Picked for you'), welcome: (n: string) => `HEY ${n.toUpperCase()}`,
      invite: { t: 'Want the classic look?', s: 'Switch to Classic for sarees, lehengas and timeless couture.', to: 'classic' as const },
      foot: 'Try it, design it, wear it.',
    }
  : {
      ink: '#24131F', paper: '#FBF7F2', line: '#E8DED3', accent: '#B6843F', muted: '#6E5E68', btn: colors.primary, soft: '#F6F0FA',
      lightOnDark: '#EBCB9E', panel: ['#24131F', '#3A1840', '#4B1D52'] as const,
      head: fonts.serif, headLS: 0, brand: 'Dressmate', brandSub: 'COUTURE · TRY-ON · TAILOR', catFont: fonts.serif, catSize: 17,
      heroPhoto: 'purple-silk-front', heroAlt: 'Royal Zari Silk Saree', kicker: 'THE FESTIVE EDIT',
      h1: 'Timeless couture,\nmade for you', lead: 'Handcrafted sarees and lehengas from verified boutiques. Try them on, or have your own design stitched.',
      shopCta: 'Shop the collection', search: 'Search sarees, lehengas, suits…',
      promises: [
        { i: 'verified', t: 'Verified boutiques', s: 'Handcrafted by real ateliers' },
        { i: 'checkroom', t: 'Try before you buy', s: 'See it on your own photo' },
        { i: 'straighten', t: 'Made to measure', s: 'Stitched to your size' },
      ],
      cats: [
        { label: 'Sarees', t: 'saree', cat: 'Sarees' }, { label: 'Lehengas', t: 'lehenga', cat: 'Lehenga' }, { label: 'Anarkali', t: 'anarkali', cat: 'Anarkali' },
        { label: 'Kurtis', t: 'kurti', cat: 'Kurtis' }, { label: 'Salwar Suits', t: 'salwar', cat: 'Salwar' }, { label: 'Gowns', t: 'gown', cat: 'Gowns' },
        { label: 'Blouses', t: 'crop_top', cat: 'Blouses' },
      ] as Cat[],
      catsTitle: 'Our collections', railA: { k: 'NEW ARRIVALS · AURA STUDIOS', t: 'The Festive Edit', series: 'SR-' }, railB: { k: 'DESIGN SERIES', t: 'The Blossom Collection', note: 'Embroidered organza sarees with hand-finished florals.' },
      bespokeK: 'BESPOKE', bespokeT: 'Design your own.\nA master tailor makes it.', bespokeB: 'Choose the neckline, sleeves, fabric and border, see it in 3D, and a verified boutique stitches it to your measurements.', bespokeCta: 'Open the design studio',
      bespokeMinis: ['lehenga', 'anarkali', 'saree'] as TemplateId[],
      picked: (n?: string) => (n ? `Selected for ${n}` : 'Selected for you'), welcome: (n: string) => `WELCOME, ${n.toUpperCase()}`,
      invite: { t: 'Prefer something bolder?', s: 'Switch to the Gen-Z look for co-ords, crop tops and street style.', to: 'genz' as const },
      foot: 'Indian couture, tried on and tailored.',
    };
const INK = LOOK.ink;
const PAPER = LOOK.paper;
const LINE = LOOK.line;
const GOLD = LOOK.accent;
const MUTED = LOOK.muted;
const AUB = LOOK.btn;

const shop = (cat?: string) => () => router.push(cat ? { pathname: '/(tabs)/shop', params: { cat } } : '/(tabs)/shop');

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
          <Text style={st.brand}>{LOOK.brand}</Text>
          <Text style={st.brandSub}>{LOOK.brandSub}</Text>
        </View>
        <Row gap={6}>
          <Pressable onPress={() => switchMode(LOOK.invite.to)} style={[st.genz, narrow && { paddingHorizontal: 0, width: 38 }]} accessibilityRole="button" accessibilityLabel={GENZ ? 'Switch to the Classic look' : 'Switch to the Gen-Z look'}>
            <Icon name={GENZ ? 'diamond' : 'auto_awesome'} size={15} color={GENZ ? GOLD : AUB} />
            {narrow ? null : <Text style={st.genzT}>{GENZ ? 'Classic' : 'Gen-Z'}</Text>}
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
        <Text style={st.searchT} numberOfLines={1}>{LOOK.search}</Text>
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

export default function Home() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const narrow = width < 380;
  const all = useApp((s) => s.products);
  const prices = useApp((s) => s.prices);
  const user = useApp((s) => s.user);
    const products2 = useMemo(() => all.filter((p) => inMode(p, GENZ)), [all]);
  const railA = useMemo(() => products2.filter((p) => p.series?.startsWith(LOOK.railA.series)), [products2]);
  const railB = useMemo(() => (GENZ
    ? products2.filter((p) => !p.series?.startsWith('RF-') && p.mrp).sort((a, b) => b.mrp! / b.price - a.mrp! / a.price).slice(0, 8)
    : products2.filter((p) => p.tags.includes('Blossom Collection'))), [products2]);
  const pad = wide ? 32 : 18;
  const cols = width >= 1200 ? 4 : wide ? 3 : 2;
  const railW = wide ? 220 : fit(width, 0.42, 140, 190);
  const catW = wide ? 150 : fit(width, 0.27, 92, 120);
  const h1 = wide ? 58 : fit(width, 0.1, 30, 44);
  const first = user?.name?.split(' ')[0];

  return (
    <Screen header={<Header narrow={narrow} />} pad={false} bg={PAPER} maxW={wide ? 1240 : 600}>
      <View style={{ paddingHorizontal: pad }}>
        {/* hero: the boutique's own photograph, text set over a soft shade */}
        <FadeInUp>
          <View style={[st.hero, wide && st.heroWide]}>
            <View style={[st.heroImgWrap, wide ? { flex: 1, aspectRatio: undefined, minHeight: 560 } : { aspectRatio: 0.78 }]}>
              <TopPhoto src={LOOK.heroPhoto} ratio={2.6} />
              <LinearGradient colors={['rgba(20,8,18,0)', 'rgba(20,8,18,0.25)', 'rgba(20,8,18,0.7)', 'rgba(20,8,18,0.9)']} locations={[0, 0.32, 0.52, 1]} style={StyleSheet.absoluteFill} />
              {wide ? null : (
                <View style={st.heroText}>
                  <Text style={st.heroKick}>{first ? LOOK.welcome(first) : LOOK.kicker}</Text>
                  <Text style={[st.h1, { fontSize: h1, lineHeight: h1 * 1.08 }]}>{LOOK.h1}</Text>
                  <Text style={st.heroLead}>{LOOK.lead}</Text>
                  <Row gap={10} style={{ marginTop: 18, flexWrap: 'wrap' }}>
                    <PressScale onPress={shop()}><View style={st.btnLight}><Text style={st.btnLightT}>{LOOK.shopCta}</Text></View></PressScale>
                    <PressScale onPress={() => router.push('/tryon/share')}><View style={st.btnGhost}><Text style={st.btnGhostT}>Try it on</Text></View></PressScale>
                  </Row>
                </View>
              )}
            </View>
            {wide ? (
              <View style={{ flex: 1, justifyContent: 'center', paddingLeft: 48 }}>
                <Text style={[st.heroKick, { color: GOLD }]}>{first ? LOOK.welcome(first) : LOOK.kicker}</Text>
                <Text style={[st.h1, { color: INK, fontSize: h1, lineHeight: h1 * 1.05 }]}>{LOOK.h1}</Text>
                <Text style={[st.heroLead, { color: MUTED, fontSize: 17, lineHeight: 26, maxWidth: 440 }]}>{LOOK.lead}</Text>
                <Row gap={12} style={{ marginTop: 26 }}>
                  <PressScale onPress={shop()}><View style={[st.btnLight, { backgroundColor: AUB }]}><Text style={[st.btnLightT, { color: '#fff' }]}>{LOOK.shopCta}</Text></View></PressScale>
                  <PressScale onPress={() => router.push('/tryon/share')}><View style={[st.btnGhost, { borderColor: AUB }]}><Text style={[st.btnGhostT, { color: AUB }]}>Try it on</Text></View></PressScale>
                </Row>
              </View>
            ) : null}
          </View>
        </FadeInUp>

        {/* promises */}
        <FadeInUp delay={60}>
          <View style={[st.promises, wide && { flexDirection: 'row' }]}>
            {LOOK.promises.map((p, k) => (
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

        {/* categories */}
        <Section kicker="SHOP BY CATEGORY" title={LOOK.catsTitle} more={shop()}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingRight: 8 }}>
            {LOOK.cats.map((c, k) => (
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

        {/* the boutique's own new sarees */}
        {railA.length > 0 && (
          <Section kicker={LOOK.railA.k} title={LOOK.railA.t} more={shop('Sarees')}>
            <Rail items={railA} w={railW} />
          </Section>
        )}

        {railB.length > 0 && (
          <Section kicker={LOOK.railB.k} title={LOOK.railB.t} more={shop()}>
            {LOOK.railB.note ? <Text style={[st.body, { marginTop: -6, marginBottom: 14 }]}>{LOOK.railB.note}</Text> : null}
            <Rail items={railB} w={railW} />
          </Section>
        )}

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

        {/* bespoke */}
        <FadeInUp style={st.sec}>
          <PressScale onPress={() => router.push('/(tabs)/design')}>
            <LinearGradient colors={LOOK.panel} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.bespoke, wide && { flexDirection: 'row', alignItems: 'center', padding: 40 }]}>
              <View style={{ flex: wide ? 1 : undefined }}>
                <Text style={[st.kick, { color: LOOK.lightOnDark }]}>{LOOK.bespokeK}</Text>
                <Text style={[st.h2, { color: '#fff', fontSize: fit(width, 0.08, 26, 40), lineHeight: fit(width, 0.088, 30, 44) }]}>{LOOK.bespokeT}</Text>
                <Text style={[st.body, { color: 'rgba(255,255,255,0.78)', marginTop: 8 }]}>{LOOK.bespokeB}</Text>
                <View style={[st.btnLight, { alignSelf: 'flex-start', marginTop: 20, backgroundColor: GENZ ? '#FFFFFF' : '#EBCB9E' }]}><Text style={[st.btnLightT, { color: INK }]}>{LOOK.bespokeCta}</Text></View>
              </View>
              <Row gap={10} style={{ marginTop: wide ? 0 : 22, justifyContent: 'center' }}>
                {LOOK.bespokeMinis.map((t, i) => (
                  <View key={t} style={st.mini}><Image source={styleSource(t, i + 1)} style={{ width: '100%', height: '100%' }} resizeMode="cover" /></View>
                ))}
              </Row>
            </LinearGradient>
          </PressScale>
        </FadeInUp>

        {/* picked */}
        <Section kicker="CURATED FOR YOU" title={LOOK.picked(first)} more={shop()}>
          <View style={st.grid}>
            {products2.slice(0, cols * 2).map((p) => (
              <View key={p.id} style={{ width: `${100 / cols}%`, padding: 6 }}><ProductCard p={p} /></View>
            ))}
          </View>
        </Section>

        {/* gentle Gen-Z invitation */}
        <FadeInUp style={[st.sec, { marginBottom: 8 }]}>
          <Pressable onPress={() => switchMode(LOOK.invite.to)} style={st.invite} accessibilityRole="button" accessibilityLabel={LOOK.invite.t}>
            <Icon name={GENZ ? 'diamond' : 'auto_awesome'} size={18} color={GENZ ? GOLD : AUB} />
            <View style={{ flex: 1 }}>
              <Text style={st.listT}>{LOOK.invite.t}</Text>
              <Text style={st.listS}>{LOOK.invite.s}</Text>
            </View>
            <Icon name="arrow_forward" size={18} color={AUB} />
          </Pressable>
        </FadeInUp>

        {wide ? null : (
          <View style={st.foot}>
            <Text style={[st.brand, { color: '#fff' }]}>{LOOK.brand}</Text>
            <Text style={[st.body, { color: 'rgba(255,255,255,0.7)', marginTop: 4 }]}>{LOOK.foot}</Text>
            <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 16 }}>
              {[['Orders', '/orders'], ['Wallet', '/wallet'], ['Get it stitched', '/custom/request'], ['Account', '/(tabs)/profile']].map(([l, h]) => (
                <Pressable key={l} onPress={() => router.push(h as never)} style={st.footLink}><Text style={st.footLinkT}>{l}</Text></Pressable>
              ))}
            </Row>
            <Row gap={8} style={{ marginTop: 16 }}>
              <Icon name="verified_user" size={15} color={LOOK.lightOnDark} />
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
  brand: { fontFamily: GENZ ? fonts.display : fonts.serif, fontSize: GENZ ? 25 : 28, lineHeight: 30, color: INK, letterSpacing: GENZ ? -1 : 0.3 },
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
  heroKick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.6, color: LOOK.lightOnDark },
  h1: { fontFamily: LOOK.head, letterSpacing: LOOK.headLS, color: '#fff', marginTop: 8 },
  heroLead: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.86)', marginTop: 8 },
  btnLight: { minHeight: 46, paddingHorizontal: 20, borderRadius: 999, backgroundColor: '#FBF7F2', justifyContent: 'center' },
  btnLightT: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
  btnGhost: { minHeight: 46, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)', justifyContent: 'center' },
  btnGhostT: { fontFamily: fonts.bodySemi, fontSize: 14, color: '#fff' },

  promises: { marginTop: 18, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: LINE, paddingHorizontal: 16 },
  promise: { paddingVertical: 14 },
  promiseIc: { width: 36, height: 36, borderRadius: 18, backgroundColor: GENZ ? LOOK.soft : '#F7EEE2', alignItems: 'center', justifyContent: 'center' },
  promiseT: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
  promiseS: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, marginTop: 1 },

  sec: { marginTop: 36 },
  kick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 2.4, color: GOLD },
  h2: { fontFamily: LOOK.head, letterSpacing: LOOK.headLS * 0.6, color: INK, marginTop: 4 },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: MUTED },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
  moreT: { fontFamily: fonts.bodySemi, fontSize: 13, color: AUB },

  catImg: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#EFE6DB' },
  catT: { fontFamily: LOOK.catFont, fontSize: LOOK.catSize, color: INK, marginTop: 8 },
  railImg: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#EFE6DB' },
  railT: { fontFamily: fonts.bodyMedium, fontSize: 13.5, color: INK, marginTop: 10 },
  railP: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK, marginTop: 2 },
  mrp: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, textDecorationLine: 'line-through', marginTop: 2 },

  panel: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: LINE, padding: 20 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 10 },
  listT: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: INK },
  listS: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, marginTop: 2 },

  bespoke: { borderRadius: 20, padding: 24, overflow: 'hidden' },
  mini: { width: 84, height: 120, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: GENZ ? 'rgba(255,255,255,0.25)' : 'rgba(235,203,158,0.5)' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: LINE, backgroundColor: LOOK.soft },
  foot: { marginTop: 28, marginBottom: 24, backgroundColor: INK, borderRadius: 20, padding: 22 },
  footLink: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  footLinkT: { fontFamily: fonts.bodyMedium, fontSize: 13, color: '#fff' },
});
