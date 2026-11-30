/**
 * Home — two collections, one switch.
 *  - Traditional: Gen-Z playful pastels (sticker cards, ink outlines) for sarees, lehengas, anarkalis…
 *  - Modern: a bold neon-on-black street edit for co-ords, crop tops, bodycon, jumpsuits, party and streetwear.
 * The Traditional ⇄ Modern switch (store.styleMode) changes the palette, hero, vibes, drops and picks.
 * Responsive: phone = one column with its own header; laptop = wide hero (top navbar + site footer come from the layout).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { fonts } from '@/theme';
import { Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, Float, Marquee, PressScale, Wiggle } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { ProductCard } from '@/components/shop';
import { StyleSwitch, useWide } from '@/components/Nav';
import { artFor } from '@/components/DressArt';
import { useApp } from '@/store/useApp';
import { lineOf, StyleLine } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { SketchArt } from '@/sketch/SketchArt';
import { templateSpec } from '@/sketch/garment';
import { GarmentSpec, TemplateId } from '@/sketch/types';

/* ---------------- palettes */
type Pal = {
  bg: string; text: string; sub: string; card: string; cardText: string; border: string; shadow: string; tileText: string;
  t1: string; t2: string; t3: string; t4: string; t5: string; t6: string; hot: string; sun: string; deep: string; tickerBg: string; tickerText: string;
};
const PASTEL: Pal = {
  bg: '#FFF9F2', text: '#24131F', sub: '#5A4752', card: '#FFFFFF', cardText: '#24131F', border: '#24131F', shadow: '#24131F', tileText: '#24131F',
  t1: '#E6D6FF', t2: '#FFF0A3', t3: '#C6F1DC', t4: '#FFD5C2', t5: '#FFC9DF', t6: '#CFE6FF', hot: '#FF4F9A', sun: '#FFD84D', deep: '#6C3BD1', tickerBg: '#24131F', tickerText: '#FFFFFF',
};
const NEON: Pal = {
  bg: '#0F0E13', text: '#FFFFFF', sub: 'rgba(255,255,255,0.7)', card: '#1C1B24', cardText: '#FFFFFF', border: '#FFFFFF', shadow: '#D4FF3A', tileText: '#0F0E13',
  t1: '#9B87FF', t2: '#D4FF3A', t3: '#3DFFB0', t4: '#FF8A3D', t5: '#FF2E93', t6: '#3DE0FF', hot: '#FF2E93', sun: '#D4FF3A', deep: '#1C1B24', tickerBg: '#D4FF3A', tickerText: '#0F0E13',
};
const sticker = (x: number, c: string): ViewStyle =>
  Platform.select({ web: { boxShadow: `${x}px ${x}px 0 ${c}` } as ViewStyle, default: { shadowColor: c, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: x, height: x }, elevation: 4 } }) as ViewStyle;

const art = (t: TemplateId, patch: Partial<GarmentSpec> = {}) => ({ garment: { ...templateSpec(t), ...patch }, showGarment: true, layers: [] });
const shop = (cat?: string) => () => router.push(cat ? { pathname: '/(tabs)/shop', params: { cat } } : '/(tabs)/shop');

type Vibe = { label: string; t: TemplateId; colour: string; colour2?: string; patch?: Partial<GarmentSpec>; go: () => void };
const VIBES: Record<StyleLine, Vibe[]> = {
  traditional: [
    { label: 'lehenga', t: 'lehenga', colour: '#C0466F', go: shop('Lehenga') },
    { label: 'sarees', t: 'saree', colour: '#4B1D52', go: shop('Sarees') },
    { label: 'anarkali', t: 'anarkali', colour: '#1F6B4A', go: shop('Anarkali') },
    { label: 'gowns', t: 'gown', colour: '#6C3BD1', go: shop('Gowns') },
    { label: 'kurtis', t: 'kurti', colour: '#0F5E6B', go: shop('Kurtis') },
    { label: 'salwar', t: 'salwar', colour: '#B6843F', go: shop('Kurtis') },
    { label: 'blouses', t: 'shirt', colour: '#C0466F', patch: { length: 'hip' }, go: shop('Blouses') },
    { label: 'bridal', t: 'lehenga', colour: '#9E1B32', go: shop('Lehenga') },
  ],
  modern: [
    { label: 'co-ords', t: 'coord', colour: '#9B87FF', colour2: '#9B87FF', go: shop('Co-ords') },
    { label: 'crop tops', t: 'coord_pants', colour: '#FF2E93', colour2: '#3B4A6B', go: shop('Crop Tops') },
    { label: 'bodycon', t: 'bodycon', colour: '#1A1A1A', go: shop('Bodycon') },
    { label: 'jumpsuits', t: 'jumpsuit', colour: '#6B7A3A', colour2: '#6B7A3A', go: shop('Jumpsuits') },
    { label: 'party', t: 'western', colour: '#C9B6E4', patch: { pattern: 'solid', sleeve: 'none', neckline: 'sweetheart', skirt: 'flared' }, go: shop('Party Dresses') },
    { label: 'street', t: 'coord_pants', colour: '#3E5C8A', colour2: '#3E5C8A', patch: { fabric: 'denim' }, go: shop('Streetwear') },
    { label: 'slip dress', t: 'bodycon', colour: '#B3122E', patch: { neckline: 'v', fabric: 'silk' }, go: shop('Party Dresses') },
    { label: 'corset sets', t: 'coord', colour: '#E8B4B8', colour2: '#E8B4B8', patch: { pattern: 'solid', fabric: 'brocade' }, go: shop('Co-ords') },
  ],
};
const COPY: Record<StyleLine, { hi: string; h1a: string; pop: string; h1b: string; lead: string; ticker: string[]; promo: string; mini: [TemplateId, string][] }> = {
  traditional: {
    hi: 'hey', h1a: 'dress your', pop: 'vibe', h1b: ' ✦', lead: 'try any dress on your own photo, sketch your dream fit, and get it stitched by a real boutique.',
    ticker: ['lehenga szn', 'saree drapes', 'try before you buy', 'sketch your own', 'boutique-made', 'anarkali era', 'sarees with attitude', 'from ₹6 try-ons'],
    promo: 'design each part — blouse, sleeves, skirt, dupatta, border — your way.',
    mini: [['anarkali', '#FF4F9A'], ['lehenga', '#FFD84D'], ['saree', '#C6F1DC']],
  },
  modern: {
    hi: 'yo', h1a: 'fits that', pop: 'hit', h1b: '\ndifferent ⚡', lead: 'co-ords, corsets, cargos and party minis — try them on your pic, then remix your own.',
    ticker: ['co-ord szn', 'corset era', 'cargo core', 'y2k crop tops', 'party minis', 'denim on denim', 'main character energy', 'try on from ₹6'],
    promo: 'free-sketch any modern fit or start from a crop top, co-ord, bodycon or jumpsuit base.',
    mini: [['coord_pants', '#D4FF3A'], ['bodycon', '#FF2E93'], ['jumpsuit', '#3DE0FF']],
  },
};

function useCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  const s = Math.max(0, Math.floor((end.getTime() - now) / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0'));
}

export default function Home() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const mode = useApp((s) => s.styleMode);
  const C = mode === 'modern' ? NEON : PASTEL;
  const st = useMemo(() => mk(C), [C]);
  const tiles = [C.t1, C.t2, C.t3, C.t4, C.t5, C.t6];
  const copy = COPY[mode];
  const all = useApp((s) => s.products);
  const products = useMemo(() => all.filter((p) => lineOf(p) === mode), [all, mode]);
  const prices = useApp((s) => s.prices);
  const user = useApp((s) => s.user);
  const cart = useApp((s) => s.cart.reduce((n, c) => n + c.qty, 0));
  const [hh, mm, ss] = useCountdown();
  const deals = useMemo(() => [...products].filter((p) => p.mrp).sort((a, b) => b.mrp! / b.price - a.mrp! / a.price).slice(0, 8), [products]);
  const boutiques = useMemo(() => Array.from(new Map(products.map((p) => [p.boutiqueId, p.boutique])).entries()).slice(0, 6), [products]);
  const pad = wide ? 32 : 16;
  const cols = width >= 1200 ? 4 : wide ? 3 : 2;
  const vibeCols = width >= 1200 ? 8 : 4;
  const first = user ? user.name.split(' ')[0].toLowerCase() : 'bestie';
  const vibeArt = (v: Vibe) => art(v.t, { colour: v.colour, colour2: v.colour2 ?? (mode === 'modern' ? v.colour : '#FFD84D'), ...(v.patch ?? {}) });
  const heroArt = mode === 'modern'
    ? [vibeArt(VIBES.modern[2]), vibeArt(VIBES.modern[0]), vibeArt(VIBES.modern[3])]
    : [art('lehenga', { colour: '#C0466F', colour2: '#FFD84D', accent: '#FFD84D' }), art('anarkali', { colour: '#6C3BD1' }), art('saree', { colour: '#1F6B4A', colour2: '#FFD84D' })];

  const modes = [
    { t: 'shop dress', s: rupee(prices.normal.price), i: 'checkroom', go: () => router.push('/(tabs)/shop') },
    { t: 'any link', s: 'myntra, ajio…', i: 'link', go: () => router.push('/tryon/share') },
    { t: 'couple', s: rupee(prices.dual.price), i: 'favorite', go: () => router.push('/(tabs)/shop') },
    { t: 'my design', s: 'draw & wear', i: 'draw', go: () => router.push('/(tabs)/design') },
  ];

  const header = wide ? undefined : (
    <View style={st.ph}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <View style={[st.mono, sticker(2, C.shadow)]}><Text style={st.monoT}>A</Text></View>
          <Text style={st.word}>aura</Text>
        </Row>
        <Row gap={8}>
          <Pressable onPress={() => router.push('/notifications')} style={[st.hBtn, sticker(2, C.shadow)]} accessibilityLabel="Notifications"><Icon name="notifications_none" size={20} color={C.cardText} /></Pressable>
          <Pressable onPress={() => router.push('/cart')} style={[st.hBtn, sticker(2, C.shadow), { backgroundColor: C.sun }]} accessibilityLabel="Cart">
            <Icon name="shopping_bag" size={20} color={C.tileText} />
            {cart ? <View style={st.cnt}><Text style={st.cntT}>{cart}</Text></View> : null}
          </Pressable>
        </Row>
      </Row>
      <Pressable onPress={() => router.push('/(tabs)/shop')} style={[st.search, sticker(3, C.shadow)]} accessibilityRole="search">
        <Icon name="search" size={20} color={C.cardText} />
        <Text style={st.searchT} numberOfLines={1}>{mode === 'modern' ? 'search co-ords, corsets, cargos…' : 'search lehengas, sarees, anarkalis…'}</Text>
        <Pressable onPress={() => router.push('/tryon/share')} hitSlop={8} style={st.cam} accessibilityLabel="Try a dress from a photo"><Icon name="photo_camera" size={17} color="#fff" /></Pressable>
      </Pressable>
    </View>
  );

  return (
    <Screen header={header} pad={false} bg={C.bg} maxW={wide ? 1240 : 560}>
      {/* collection switch */}
      <View style={{ paddingHorizontal: pad, paddingTop: wide ? 24 : 4 }}>
        <View style={[st.switchBox, wide && { alignSelf: 'flex-start' }]}>
          <Text style={st.switchLabel}>pick your collection</Text>
          <StyleSwitch dark={mode === 'modern'} />
        </View>
      </View>

      {/* hero */}
      <View style={{ paddingHorizontal: pad }}>
        <FadeInUp key={mode}>
          <View style={[st.hero, wide && st.heroWide]}>
            <View style={{ flex: wide ? 1.1 : undefined, justifyContent: 'center' }}>
              <View style={[st.hi, sticker(2, C.shadow)]}><Text style={st.hiT}>{copy.hi} {first} {mode === 'modern' ? '⚡' : '👋'}</Text></View>
              <Text style={[st.h1, wide && st.h1Wide]}>
                {copy.h1a}{'\n'}<Text style={st.h1Pop}>{copy.pop}</Text>{copy.h1b}
              </Text>
              <Text style={[st.lead, wide && { fontSize: 18, lineHeight: 27, maxWidth: 460 }]}>{copy.lead}</Text>
              <Row gap={12} style={{ marginTop: 20, flexWrap: 'wrap' }}>
                <PressScale onPress={() => router.push('/tryon/share')}>
                  <View style={[st.cta, sticker(4, C.shadow), { backgroundColor: C.hot }]}>
                    <Text style={[st.ctaT, { color: '#fff' }]}>try a fit</Text>
                    <Icon name="arrow_forward" size={18} color="#fff" />
                  </View>
                </PressScale>
                <PressScale onPress={shop()}>
                  <View style={[st.cta, sticker(4, C.shadow), { backgroundColor: C.card }]}>
                    <Icon name="storefront" size={18} color={C.cardText} />
                    <Text style={st.ctaT}>shop {mode === 'modern' ? 'modern' : 'the edit'}</Text>
                  </View>
                </PressScale>
              </Row>
            </View>
            <View style={[st.collage, wide && st.collageWide]}>
              {heroArt.map((a, i) => (
                <Float key={i} distance={6 + i} duration={1700 + i * 350} style={[st.card, [st.c1, st.c2, st.c3][i], sticker(5, C.shadow), { backgroundColor: [C.t1, C.t2, C.t3][i] }]}>
                  <SketchArt view={a} uid={`h${mode}${i}`} showGuide={false} background="transparent" />
                </Float>
              ))}
              <Wiggle deg={6} base={-8} style={[st.badge, sticker(3, C.shadow)]}>
                <Text style={st.badgeSmall}>try-ons from</Text>
                <Text style={st.badgeBig}>{rupee(prices.quick.price)}</Text>
              </Wiggle>
              <Wiggle deg={5} base={10} duration={1100} style={[st.star, sticker(2, C.shadow)]}><Text style={{ fontSize: 22, color: C.tileText }}>{mode === 'modern' ? '⚡' : '✦'}</Text></Wiggle>
            </View>
          </View>
        </FadeInUp>
      </View>

      <Ticker words={copy.ticker} st={st} C={C} />

      <View style={{ paddingHorizontal: pad }}>
        {/* vibes */}
        <FadeInUp key={`v${mode}`} delay={80} style={st.sec}>
          <Title st={st} k={mode === 'modern' ? 'THE MODERN EDIT' : 'SHOP BY VIBE'} title={mode === 'modern' ? "what's the fit today?" : "what's your mood?"} more={shop()} />
          <View style={st.vibes}>
            {VIBES[mode].map((v, k) => (
              <View key={v.label} style={{ width: `${100 / vibeCols}%`, padding: 5 }}>
                <PressScale onPress={v.go}>
                  <View style={[st.vibe, sticker(3, C.shadow), { backgroundColor: tiles[k % 6] }]}>
                    <View style={{ width: '78%', aspectRatio: 0.78 }}>
                      <SketchArt view={vibeArt(v)} uid={`v-${mode}-${k}`} showGuide={false} background="transparent" />
                    </View>
                    <Text style={st.vibeT} numberOfLines={1}>{v.label}</Text>
                  </View>
                </PressScale>
              </View>
            ))}
          </View>
        </FadeInUp>

        {/* try-on modes */}
        <FadeInUp delay={140} style={st.sec}>
          <View style={[st.tryBox, sticker(5, C.shadow)]}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
              <View style={{ flex: 1, minWidth: 200 }}>
                <Text style={[st.kick, { color: C.tileText, opacity: 0.7 }]}>VIRTUAL TRY-ON</Text>
                <Text style={[st.h2, { color: C.tileText }]}>see it on you first</Text>
                <Text style={[st.body, { color: C.tileText, opacity: 0.75 }]}>upload a pic · pay only if it works · auto-deletes in 24h</Text>
              </View>
              <Wiggle deg={4}><View style={[st.price, sticker(2, C.shadow === '#D4FF3A' ? '#0F0E13' : C.shadow)]}><Text style={st.priceT}>from {rupee(prices.quick.price)}</Text></View></Wiggle>
            </Row>
            <View style={st.modes}>
              {modes.map((m, i) => (
                <View key={m.t} style={{ width: wide ? '25%' : '50%', padding: 5 }}>
                  <PressScale onPress={m.go}>
                    <View style={[st.mode, sticker(3, mode === 'modern' ? '#0F0E13' : C.shadow), { backgroundColor: [C.t5, C.t6, C.t4, C.t3][i] }]}>
                      <View style={st.modeIc}><Icon name={m.i} size={20} color={C.cardText} /></View>
                      <Text style={st.modeT}>{m.t}</Text>
                      <Text style={st.modeS}>{m.s}</Text>
                    </View>
                  </PressScale>
                </View>
              ))}
            </View>
          </View>
        </FadeInUp>

        {/* drops */}
        {deals.length ? (
          <FadeInUp key={`d${mode}`} delay={200} style={st.sec}>
            <Title st={st} k={mode === 'modern' ? 'HOT DROPS' : "TODAY'S DROPS"} title="steals ending tonight" more={shop()} />
            <Row gap={6} style={{ marginTop: -6, marginBottom: 12 }}>
              <Text style={st.body}>ends in</Text>
              {[hh, mm, ss].map((x, k) => (
                <Row key={k} gap={6}>
                  <View style={[st.clock, sticker(2, C.shadow)]}><Text style={st.clockT}>{x}</Text></View>
                  {k < 2 ? <Text style={st.h3}>:</Text> : null}
                </Row>
              ))}
            </Row>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8, paddingRight: 8 }}>
              {deals.map((p, k) => {
                const off = Math.round((1 - p.price / p.mrp!) * 100);
                return (
                  <PressScale key={p.id} onPress={() => router.push(`/product/${p.id}`)}>
                    <View style={[st.drop, sticker(3, C.shadow), { transform: [{ rotate: k % 2 ? '1.2deg' : '-1.2deg' }] }]}>
                      <View>
                        <Photo src={p.image} label={p.title} art={artFor(p)} style={st.dropImg} />
                        <View style={[st.off, sticker(2, '#000')]}><Text style={st.offT}>-{off}%</Text></View>
                      </View>
                      <Text style={st.dropT} numberOfLines={1}>{p.title.toLowerCase()}</Text>
                      <Row gap={6}><Text style={st.dropP}>{rupee(p.price)}</Text><Text style={st.mrp}>{rupee(p.mrp!)}</Text></Row>
                    </View>
                  </PressScale>
                );
              })}
            </ScrollView>
          </FadeInUp>
        ) : null}

        {/* studio promo */}
        <FadeInUp delay={260} style={st.sec}>
          <PressScale onPress={() => router.push('/(tabs)/design')}>
            <View style={[st.studio, sticker(5, C.shadow), wide && { flexDirection: 'row', alignItems: 'center', padding: 32 }]}>
              <View style={{ flex: wide ? 1 : undefined }}>
                <Text style={[st.kick, { color: C.sun }]}>CAN'T FIND IT?</Text>
                <Text style={[st.h2, { color: '#fff', fontSize: wide ? 40 : 30, lineHeight: wide ? 44 : 34 }]}>sketch it.{'\n'}we stitch it.</Text>
                <Text style={[st.body, { color: 'rgba(255,255,255,0.8)', marginTop: 6 }]}>{copy.promo}</Text>
                <View style={[st.cta, sticker(3, '#000'), { backgroundColor: C.sun, alignSelf: 'flex-start', marginTop: 18 }]}>
                  <Text style={[st.ctaT, { color: '#0F0E13' }]}>open studio</Text>
                  <Icon name="arrow_forward" size={18} color="#0F0E13" />
                </View>
              </View>
              <Row gap={10} style={{ marginTop: wide ? 0 : 18, justifyContent: 'center' }}>
                {copy.mini.map(([t, c], i) => (
                  <Float key={t + i} distance={5} duration={1600 + i * 300} style={[st.mini, { transform: [{ rotate: `${(i - 1) * 6}deg` }] }]}>
                    <SketchArt view={art(t, { colour: c, colour2: c })} uid={`s-${mode}-${i}`} showGuide={false} background="transparent" />
                  </Float>
                ))}
              </Row>
            </View>
          </PressScale>
        </FadeInUp>

        {/* boutiques / labels */}
        <FadeInUp key={`b${mode}`} delay={320} style={st.sec}>
          <Title st={st} k={mode === 'modern' ? 'INDIE LABELS' : 'MADE BY HAND'} title={mode === 'modern' ? 'labels to stalk' : 'boutiques near you'} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8, paddingRight: 8 }}>
            {boutiques.map(([id, name], k) => (
              <PressScale key={id} onPress={shop()}>
                <View style={[st.bq, sticker(3, C.shadow), { backgroundColor: tiles[k % 6] }]}>
                  <View style={st.bqLogo}><Text style={st.bqI}>{name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</Text></View>
                  <Text style={st.bqT} numberOfLines={2}>{name}</Text>
                  <Row gap={3}><Icon name="verified" size={13} color={C.tileText} /><Text style={st.bqV}>verified</Text></Row>
                </View>
              </PressScale>
            ))}
          </ScrollView>
        </FadeInUp>

        {/* picks */}
        <FadeInUp key={`p${mode}`} delay={380} style={st.sec}>
          <Title st={st} k="PICKED FOR YOU" title={`for ${first} ${mode === 'modern' ? '⚡' : '✦'}`} more={shop()} />
          <View style={st.grid}>
            {products.slice(0, cols * 2).map((p) => (
              <View key={p.id} style={{ width: `${100 / cols}%`, padding: 6 }}><ProductCard p={p} /></View>
            ))}
          </View>
        </FadeInUp>

        {wide ? null : (
          <View style={[st.pfoot, sticker(4, C.shadow)]}>
            <Text style={st.pfootBrand}>aura</Text>
            <Text style={[st.body, { color: 'rgba(255,255,255,0.8)' }]}>build your aura with fashion {mode === 'modern' ? '⚡' : '✦'}</Text>
            <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 14 }}>
              {[['orders', '/orders'], ['wallet', '/wallet'], ['get it stitched', '/custom/request'], ['account', '/(tabs)/profile']].map(([l, h]) => (
                <Pressable key={l} onPress={() => router.push(h as never)} style={st.pfootLink}><Text style={st.pfootLinkT}>{l}</Text></Pressable>
              ))}
            </Row>
            <Row gap={8} style={{ marginTop: 16 }}>
              <Icon name="verified_user" size={16} color={C.sun} />
              <Text style={[st.body, { color: '#fff', flex: 1 }]}>custom stitching money stays in escrow until you approve each step.</Text>
            </Row>
          </View>
        )}
      </View>
    </Screen>
  );
}

type St = ReturnType<typeof mk>;
function Ticker({ words, st, C }: { words: string[]; st: St; C: Pal }) {
  const [w, setW] = useState(0);
  useEffect(() => setW(0), [words]);
  const row = (
    <View style={{ flexDirection: 'row' }} onLayout={(e) => !w && setW(e.nativeEvent.layout.width)}>
      {words.map((t) => (
        <Row key={t} gap={14} style={{ paddingRight: 14 }}>
          <Text style={st.tick}>{t}</Text>
          <Text style={[st.tick, { color: C.tickerBg === '#D4FF3A' ? '#FF2E93' : C.sun }]}>✦</Text>
        </Row>
      ))}
    </View>
  );
  return <View style={st.ticker}><Marquee width={w}>{row}</Marquee></View>;
}

function Title({ st, k, title, more }: { st: St; k: string; title: string; more?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 }}>
      <View style={{ flex: 1 }}>
        <Text style={st.kick}>{k}</Text>
        <Text style={st.h2}>{title}</Text>
      </View>
      {more ? (
        <Pressable onPress={more} style={st.more} accessibilityLabel={`See all: ${title}`}>
          <Text style={st.moreT}>see all</Text>
          <Icon name="arrow_forward" size={14} color={st.moreT.color as string} />
        </Pressable>
      ) : null}
    </Row>
  );
}

const mk = (C: Pal) => StyleSheet.create({
  ph: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, backgroundColor: C.bg },
  mono: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.hot, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] },
  monoT: { fontFamily: fonts.display, fontSize: 19, color: '#fff' },
  word: { fontFamily: fonts.display, fontSize: 28, letterSpacing: -1.4, color: C.text },
  hBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: C.card, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  cnt: { position: 'absolute', top: -7, right: -7, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.hot, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  cntT: { color: '#fff', fontSize: 9.5, fontFamily: fonts.bodyBold },
  search: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 999, borderWidth: 2, borderColor: C.border, paddingLeft: 16, paddingRight: 5, height: 50 },
  searchT: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14, color: C.sub },
  cam: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.hot, alignItems: 'center', justifyContent: 'center' },

  switchBox: { gap: 6, marginTop: 6 },
  switchLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase', color: C.sub },
  hero: { paddingTop: 14, paddingBottom: 6 },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: 40, paddingTop: 20, paddingBottom: 20, minHeight: 460 },
  hi: { alignSelf: 'flex-start', backgroundColor: C.t2, borderWidth: 2, borderColor: C.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, transform: [{ rotate: '-2deg' }] },
  hiT: { fontFamily: fonts.bodyBold, fontSize: 13, color: C.tileText },
  h1: { fontFamily: fonts.display, fontSize: 48, lineHeight: 50, letterSpacing: -2, color: C.text, marginTop: 14 },
  h1Wide: { fontSize: 82, lineHeight: 82, letterSpacing: -3.5 },
  h1Pop: { color: C.hot },
  lead: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: C.sub, marginTop: 12 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, height: 52, borderRadius: 999, borderWidth: 2, borderColor: C.border },
  ctaT: { fontFamily: fonts.display, fontSize: 16, color: C.cardText, letterSpacing: -0.3 },

  collage: { height: 300, marginTop: 22 },
  collageWide: { flex: 1, height: 430, marginTop: 0 },
  card: { position: 'absolute', borderWidth: 2, borderColor: C.border, borderRadius: 26, padding: 8 },
  c1: { width: '44%', height: '78%', left: '4%', top: '6%', transform: [{ rotate: '-7deg' }] },
  c2: { width: '40%', height: '70%', left: '32%', top: '22%', transform: [{ rotate: '4deg' }] },
  c3: { width: '36%', height: '62%', right: '2%', top: '0%', transform: [{ rotate: '9deg' }] },
  badge: { position: 'absolute', left: 0, bottom: 4, backgroundColor: C.sun, borderWidth: 2, borderColor: C.border, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center' },
  badgeSmall: { fontFamily: fonts.bodyBold, fontSize: 11, color: '#0F0E13' },
  badgeBig: { fontFamily: fonts.display, fontSize: 28, color: '#0F0E13', letterSpacing: -1, lineHeight: 30 },
  star: { position: 'absolute', right: '6%', bottom: '6%', width: 46, height: 46, borderRadius: 23, backgroundColor: C.t5, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },

  ticker: { marginTop: 18, backgroundColor: C.tickerBg, paddingVertical: 12, overflow: 'hidden', transform: [{ rotate: '-1.5deg' }], marginHorizontal: -10 },
  tick: { fontFamily: fonts.display, fontSize: 17, color: C.tickerText, letterSpacing: -0.3 },

  sec: { marginTop: 34 },
  kick: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 2, color: C.hot },
  h2: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -1.2, color: C.text, marginTop: 2 },
  h3: { fontFamily: fonts.display, fontSize: 18, color: C.text },
  body: { fontFamily: fonts.bodyMedium, fontSize: 13.5, lineHeight: 19, color: C.sub, marginTop: 2 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, backgroundColor: C.card, borderWidth: 2, borderColor: C.border },
  moreT: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: C.cardText },

  vibes: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  vibe: { borderWidth: 2, borderColor: C.border, borderRadius: 22, alignItems: 'center', paddingTop: 8, paddingBottom: 10 },
  vibeT: { fontFamily: fonts.display, fontSize: 13.5, color: C.tileText, letterSpacing: -0.3, marginTop: 2 },

  tryBox: { backgroundColor: C.t1, borderWidth: 2, borderColor: C.border, borderRadius: 28, padding: 18 },
  price: { backgroundColor: C.sun, borderWidth: 2, borderColor: '#0F0E13', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  priceT: { fontFamily: fonts.display, fontSize: 15, color: '#0F0E13' },
  modes: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, marginHorizontal: -5 },
  mode: { borderWidth: 2, borderColor: '#0F0E13', borderRadius: 20, padding: 12, gap: 2 },
  modeIc: { width: 40, height: 40, borderRadius: 14, backgroundColor: C.card, borderWidth: 2, borderColor: '#0F0E13', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  modeT: { fontFamily: fonts.display, fontSize: 15, color: '#0F0E13', letterSpacing: -0.3 },
  modeS: { fontFamily: fonts.bodySemi, fontSize: 12, color: 'rgba(15,14,19,0.7)' },

  clock: { backgroundColor: C.text === '#FFFFFF' ? C.sun : '#24131F', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, borderWidth: 2, borderColor: C.border },
  clockT: { fontFamily: fonts.display, fontSize: 14, color: C.text === '#FFFFFF' ? '#0F0E13' : '#FFD84D' },
  drop: { width: 168, backgroundColor: C.card, borderWidth: 2, borderColor: C.border, borderRadius: 22, padding: 8, marginVertical: 4 },
  dropImg: { width: '100%', height: 190, borderRadius: 16 },
  off: { position: 'absolute', top: 8, left: 8, backgroundColor: C.hot, borderWidth: 2, borderColor: '#0F0E13', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  offT: { fontFamily: fonts.display, fontSize: 12, color: '#fff' },
  dropT: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: C.cardText, marginTop: 8 },
  dropP: { fontFamily: fonts.display, fontSize: 16, color: C.cardText },
  mrp: { fontFamily: fonts.bodyMedium, fontSize: 12, color: C.sub, textDecorationLine: 'line-through' },

  studio: { backgroundColor: C.text === '#FFFFFF' ? '#5B2EFF' : '#6C3BD1', borderWidth: 2, borderColor: C.border, borderRadius: 30, padding: 22, overflow: 'hidden' },
  mini: { width: 96, height: 128, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 20, borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', padding: 6 },

  bq: { width: 132, borderWidth: 2, borderColor: C.border, borderRadius: 22, padding: 12, alignItems: 'center', gap: 6, marginVertical: 4 },
  bqLogo: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#0F0E13', alignItems: 'center', justifyContent: 'center' },
  bqI: { fontFamily: fonts.display, fontSize: 21, color: '#0F0E13' },
  bqT: { fontFamily: fonts.bodyBold, fontSize: 13, color: C.tileText, textAlign: 'center' },
  bqV: { fontFamily: fonts.bodySemi, fontSize: 11, color: C.tileText },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  pfoot: { marginTop: 36, backgroundColor: C.text === '#FFFFFF' ? '#1C1B24' : '#24131F', borderRadius: 28, padding: 20, borderWidth: 2, borderColor: C.border },
  pfootBrand: { fontFamily: fonts.display, fontSize: 34, color: C.sun, letterSpacing: -1.5 },
  pfootLink: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  pfootLinkT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: '#fff' },
});
