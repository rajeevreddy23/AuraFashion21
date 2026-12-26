/**
 * Premium home building blocks shared by both looks:
 *  - FeatureCarousel: auto-sliding feature banners (pauses while the user touches it, dots to jump)
 *  - AnnounceBar: thin scrolling service line under the header
 *  - FeatureSuite: "everything in Dressmate" grid of every feature, each one tap away
 *  - HowItWorks: the four steps from idea to doorstep
 *  - TrustBand: the real protections the app gives (escrow, photo auto-delete, verified pay, 2-step login)
 * Every claim here is something the app really does; no invented user counts or ratings.
 * Classic draws them as quiet black/platinum couture, Gen-Z as pastel ink-outlined stickers.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, ImageSourcePropType, NativeScrollEvent, type ScrollViewInstance, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BW, colors, EDGE, fonts, GENZ, pal, sticker } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, Float, Marquee, PressScale, Wiggle } from '@/components/anim';
import { useWide } from '@/components/Nav';
import { isSample, useApp } from '@/store/useApp';
import { useCustomOrders } from '@/services/customOrders';
import { rupee } from '@/config/pricing';
import { IMAGES, styleSource } from '@/data/images';

const INK = colors.onSurface;

/** The boutique's own full-length photographs (bundled, so banners never show an empty frame). height / width. */
const RATIO: Record<string, number> = {
  'purple-silk-front': 2.433, 'emerald-zardozi-front': 1.939, 'black-sequin-front': 2.346, 'rosegold-crystal-front': 2.346,
  'ruffle-blue-front': 2.346, 'ruffle-champagne-front': 2.346, 'ruffle-ivory-front': 2.346, 'ruffle-lilac-front': 2.346, 'blossom-view-front': 1.25,
};
/** A tall photo laid over its box from the top, so the face and neckline always show (cover alone crops the middle). */
export function TopImg({ src, shift = 0.02, zoom = 1 }: { src: string; shift?: number; zoom?: number }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const r = RATIO[src] ?? 1.5;
  const source = IMAGES[src];
  const w = Math.max(box.w, box.h / r) * zoom; // always cover the box
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {source && box.w ? <Image source={source} style={{ position: 'absolute', left: (box.w - w) / 2, top: -w * r * shift, width: w, height: w * r }} resizeMode="cover" /> : null}
    </View>
  );
}
const go = (href: string) => () => router.push(href as never);

/* ------------------------------------------------------------------ banners */
export type Banner = {
  id: string;
  kicker: string;
  title: string;
  body: string;
  cta: string;
  href: string;
  icon: string;
  art: string[]; // photo keys (IMAGES) for the picture side
  bg: string; // Gen-Z block colour
  grad: readonly [string, string, string]; // Classic background
};

export function useBanners(): Banner[] {
  const prices = useApp((s) => s.prices);
  const from = rupee(prices.quick.price);
  return GENZ
    ? [
        { id: 'tryon', kicker: 'VIRTUAL TRY-ON', title: 'see the fit\nbefore you buy', body: `drop one pic, try any dress from ${from}. pay only if it works, pic auto-deletes in 24h.`, cta: 'try a dress', href: '/tryon/share', icon: 'checkroom', art: ['ruffle-lilac-front', 'rosegold-crystal-front'], bg: pal.bubble, grad: ['#000', '#000', '#000'] },
        { id: 'studio', kicker: '3D DESIGN STUDIO', title: 'sketch it.\nspin it in 3d.', body: 'pick a neckline, sleeves, fabric and border, then turn your fit around in real 3d.', cta: 'open studio', href: '/(tabs)/design', icon: 'view_in_ar', art: ['emerald-zardozi-front', 'ruffle-blue-front'], bg: pal.lilac, grad: ['#000', '#000', '#000'] },
        { id: 'stitch', kicker: 'GET IT STITCHED', title: 'real boutiques\nbid on your fit', body: 'post your design, compare quotes, and your money sits in escrow until you ok each step.', cta: 'post a request', href: '/custom/request', icon: 'content_cut', art: ['black-sequin-front', 'ruffle-champagne-front'], bg: pal.butter, grad: ['#000', '#000', '#000'] },
        { id: 'squad', kicker: 'SQUAD GOALS', title: 'twin with\nyour whole crew', body: 'one vibe for the bride squad or sangeet crew. one boutique, one fabric lot, up to 15% off.', cta: 'plan the squad', href: '/group', icon: 'groups', art: ['ruffle-ivory-front', 'purple-silk-front'], bg: pal.mint, grad: ['#000', '#000', '#000'] },
        { id: 'pro', kicker: 'PRO STUDIO', title: 'go full\ndesigner mode', body: 'pattern cad, colourways, tech packs, poses and renders: the tools real labels use.', cta: 'see pro tools', href: '/studio/pro', icon: 'architecture', art: ['ruffle-blue-front', 'emerald-zardozi-front'], bg: pal.sky, grad: ['#000', '#000', '#000'] },
        { id: 'safe', kicker: 'LOCKED DOWN', title: 'your stuff\nstays yours', body: 'verified email to pay, 2-step sign-in, private photo links and escrow on every custom order.', cta: 'security centre', href: '/security', icon: 'verified_user', art: ['rosegold-crystal-front', 'black-sequin-front'], bg: pal.peach, grad: ['#000', '#000', '#000'] },
      ]
    : [
        { id: 'tryon', kicker: 'VIRTUAL TRY-ON', title: 'See it on you,\nbefore you buy', body: `Try any dress on your own photograph from ${from}. You pay only for a finished result, and your photo is deleted within 24 hours.`, cta: 'Try it on', href: '/tryon/share', icon: 'checkroom', art: ['purple-silk-front', 'ruffle-lilac-front'], bg: '', grad: ['#050505', '#141414', '#2A2723'] },
        { id: 'studio', kicker: 'THE DESIGN ATELIER', title: 'Your design,\nrendered in 3D', body: 'Choose the neckline, sleeves, fabric and border, and turn your creation in true three dimensions before a stitch is made.', cta: 'Open the atelier', href: '/(tabs)/design', icon: 'view_in_ar', art: ['emerald-zardozi-front', 'rosegold-crystal-front'], bg: '', grad: ['#0B0B0B', '#1B1B1D', '#33302A'] },
        { id: 'bespoke', kicker: 'BESPOKE TAILORING', title: 'Made to measure\nby master tailors', body: 'Verified boutiques quote on your design. Your payment is held in escrow and released only as you approve each stage.', cta: 'Request a quote', href: '/custom/request', icon: 'content_cut', art: ['black-sequin-front', 'ruffle-blue-front'], bg: '', grad: ['#120507', '#2A0B10', '#4A141D'] },
        { id: 'family', kicker: 'FAMILY & OCCASIONS', title: 'One theme,\nthe whole family', body: 'Weddings, haldi and festivals. One colour story, one fabric lot and one boutique for every member, with up to 15% off.', cta: 'Plan group outfits', href: '/group', icon: 'groups', art: ['ruffle-champagne-front', 'ruffle-ivory-front'], bg: '', grad: ['#0A0A0A', '#151719', '#272B31'] },
        { id: 'pro', kicker: 'PRO STUDIO', title: 'The tools of\na fashion house', body: 'Pattern CAD, colourways, tech packs, fit runs and studio renders, built for boutiques and serious designers.', cta: 'Explore Pro Studio', href: '/studio/pro', icon: 'architecture', art: ['ruffle-ivory-front', 'emerald-zardozi-front'], bg: '', grad: ['#050505', '#101215', '#22262C'] },
        { id: 'secure', kicker: 'PRIVACY & SECURITY', title: 'Protected at\nevery step', body: 'Verified email to pay, optional 2-step sign-in, private signed photo links and escrow-held custom orders.', cta: 'Security centre', href: '/security', icon: 'verified_user', art: ['rosegold-crystal-front', 'purple-silk-front'], bg: '', grad: ['#03120C', '#0A2219', '#163A2B'] },
      ];
}

/** Auto-advancing, swipeable banner carousel. */
export function FeatureCarousel({ banners, interval = 5200 }: { banners: Banner[]; interval?: number }) {
  const wide = useWide();
  const { width: winW } = useWindowDimensions();
  const [w, setW] = useState(0);
  const [i, setI] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  const holdUntil = useRef(0);
  const h = wide ? 360 : Math.round(Math.min(440, Math.max(330, winW * 0.98)));

  const jump = useCallback((k: number, hold = false) => {
    if (!w) return;
    const n = (k + banners.length) % banners.length;
    ref.current?.scrollTo({ x: n * w, animated: true });
    setI(n);
    if (hold) holdUntil.current = Date.now() + 9000;
  }, [w, banners.length]);

  useEffect(() => {
    if (!w || banners.length < 2) return;
    const t = setInterval(() => { if (Date.now() >= holdUntil.current) setI((cur) => { const n = (cur + 1) % banners.length; ref.current?.scrollTo({ x: n * w, animated: true }); return n; }); }, interval);
    return () => clearInterval(t);
  }, [w, banners.length, interval]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!w) return;
    setI(Math.max(0, Math.min(banners.length - 1, Math.round(e.nativeEvent.contentOffset.x / w))));
  };

  return (
    <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width - (GENZ ? 2 * BW : 0)))} accessibilityLabel="Featured">
      <View style={[cs.frame, { height: h }, GENZ ? [cs.frameZ, sticker(5)] : cs.frameC]}>
        {w ? (
          <ScrollView
            ref={ref}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScrollBeginDrag={() => { holdUntil.current = Date.now() + 9000; }}
            onMomentumScrollEnd={onScrollEnd}
            onScroll={onScrollEnd}
            scrollEventThrottle={120}
            style={{ width: w, height: h }}
          >
            {banners.map((b, k) => (
              <View key={b.id} style={{ width: w, height: h }}>
                {GENZ ? <SlideZ b={b} wide={wide} h={h} /> : <SlideC b={b} wide={wide} h={h} n={k} total={banners.length} />}
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>
      <Row gap={GENZ ? 8 : 6} style={{ justifyContent: 'center', marginTop: 14 }}>
        {wide ? <Pressable onPress={() => jump(i - 1, true)} style={[cs.arrow, GENZ && [cs.arrowZ, sticker(2)]]} accessibilityLabel="Previous banner"><Icon name="chevron_left" size={18} color={INK} /></Pressable> : null}
        {banners.map((b, k) => (
          <Pressable key={b.id} onPress={() => jump(k, true)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Show banner ${k + 1}: ${b.kicker}`} accessibilityState={{ selected: k === i }}>
            <View style={GENZ ? [cs.dotZ, k === i && { width: 26, backgroundColor: pal.hot }] : [cs.dotC, k === i && { width: 28, backgroundColor: INK }]} />
          </Pressable>
        ))}
        {wide ? <Pressable onPress={() => jump(i + 1, true)} style={[cs.arrow, GENZ && [cs.arrowZ, sticker(2)]]} accessibilityLabel="Next banner"><Icon name="chevron_right" size={18} color={INK} /></Pressable> : null}
      </Row>
    </View>
  );
}

function SlideC({ b, wide, h, n, total }: { b: Banner; wide: boolean; h: number; n: number; total: number }) {
  return (
    <Pressable onPress={go(b.href)} style={{ flex: 1 }} accessibilityRole="link" accessibilityLabel={`${b.kicker}. ${b.title.replace('\n', ' ')}. ${b.cta}`}>
      <LinearGradient colors={b.grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill}>
        {wide ? (
          /* laptop: two framed photographs on the right */
          <Row gap={16} style={{ position: 'absolute', right: 40, top: 0, bottom: 0, alignItems: 'center' }}>
            {b.art.map((src, k) => (
              <View key={src} style={[cs.cImg, { width: 190, height: k ? 250 : 290, marginTop: k ? 40 : 0 }]}><TopImg src={src} /></View>
            ))}
          </Row>
        ) : (
          /* phone: one full-bleed photograph, words over a deep shade */
          <>
            <View style={{ position: 'absolute', left: '18%', right: 0, top: 0, bottom: 0 }}><TopImg src={b.art[0]} /></View>
            <LinearGradient colors={[b.grad[0], 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} locations={[0.12, 0.42, 0.8]} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)', 'rgba(0,0,0,0.92)']} locations={[0.3, 0.6, 1]} style={StyleSheet.absoluteFill} />
          </>
        )}
        <View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: wide ? 'center' : 'flex-end', padding: wide ? 48 : 22 }, wide ? { width: '58%' } : { right: 0 }]}>
          <Row gap={8} style={{ marginBottom: 10 }}>
            <View style={cs.cRule} />
            <Text style={cs.cKick}>{b.kicker}</Text>
          </Row>
          <Text style={[cs.cTitle, wide ? { fontSize: 48, lineHeight: 52 } : { fontSize: 32, lineHeight: 35 }]}>{b.title}</Text>
          <Text style={[cs.cBody, wide && { fontSize: 15, lineHeight: 23, maxWidth: 460 }]} numberOfLines={3}>{b.body}</Text>
          <Row gap={14} style={{ marginTop: 18 }}>
            <View style={cs.cBtn}><Text style={cs.cBtnT}>{b.cta}</Text><Icon name="arrow_forward" size={16} color="#111" /></View>
            <Text style={cs.cCount}>{String(n + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</Text>
          </Row>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function SlideZ({ b, wide, h }: { b: Banner; wide: boolean; h: number }) {
  return (
    <Pressable onPress={go(b.href)} style={[{ flex: 1, backgroundColor: b.bg, padding: wide ? 34 : 20 }, wide && { flexDirection: 'row', alignItems: 'center' }]} accessibilityRole="link" accessibilityLabel={`${b.kicker}. ${b.title.replace('\n', ' ')}. ${b.cta}`}>
      <View style={{ flex: wide ? 1.1 : undefined, zIndex: 2 }}>
        <Row gap={6} style={[cs.zKick, sticker(2)]}>
          <Icon name={b.icon} size={14} color={INK} />
          <Text style={cs.zKickT}>{b.kicker.toLowerCase()}</Text>
        </Row>
        <Text style={[cs.zTitle, wide ? { fontSize: 50, lineHeight: 52 } : { fontSize: 34, lineHeight: 36 }]}>{b.title}</Text>
        <Text style={[cs.zBody, wide && { fontSize: 16, lineHeight: 24, maxWidth: 420 }]} numberOfLines={3}>{b.body}</Text>
        <View style={[cs.zBtn, sticker(3)]}><Text style={cs.zBtnT}>{b.cta}</Text><Icon name="arrow_forward" size={16} color="#fff" /></View>
      </View>
      <View style={wide ? { flex: 0.9, height: h - 68, justifyContent: 'center', alignItems: 'center' } : { position: 'absolute', right: 12, bottom: 14, flexDirection: 'row', gap: 8 }}>
        {wide ? (
          <Row gap={14}>
            {b.art.map((t, k) => (
              <Float key={t} distance={7} duration={1800 + k * 400} style={[cs.zImg, sticker(4), { width: 160, height: 230, transform: [{ rotate: k ? '5deg' : '-5deg' }] }]}>
                <TopImg src={t} />
              </Float>
            ))}
          </Row>
        ) : (
          b.art.slice(0, 1).map((t) => (
            <Wiggle key={t} deg={3} base={6} style={[cs.zImg, sticker(3), { width: 96, height: 132 }]}>
              <TopImg src={t} />
            </Wiggle>
          ))
        )}
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ announcement line */
export function AnnounceBar() {
  const prices = useApp((s) => s.prices);
  const [w, setW] = useState(0);
  const items = GENZ
    ? [`try-ons from ${rupee(prices.quick.price)}`, 'pay only if it works', 'pics auto-delete in 24h', 'escrow on custom fits', 'squad discounts up to 15%', 'verified boutiques only']
    : [`Virtual try-on from ${rupee(prices.quick.price)}`, 'Escrow protection on every bespoke order', 'Photos deleted within 24 hours', 'Verified boutiques only', 'Group outfits up to 15% off'];
  const row = (
    <View style={{ flexDirection: 'row' }} onLayout={(e) => !w && setW(e.nativeEvent.layout.width)}>
      {items.map((t) => (
        <Row key={t} gap={16} style={{ paddingRight: 16 }}>
          <Text style={GENZ ? cs.annZ : cs.annC}>{t}</Text>
          <Text style={[GENZ ? cs.annZ : cs.annC, { color: GENZ ? pal.sun : colors.goldLight }]}>{GENZ ? '✦' : '·'}</Text>
        </Row>
      ))}
    </View>
  );
  return (
    <View style={GENZ ? [cs.annBarZ, sticker(3)] : cs.annBarC} accessibilityRole="text" accessibilityLabel={items.join(', ')}>
      <Marquee width={w} speed={GENZ ? 46 : 32}>{row}</Marquee>
    </View>
  );
}

/* ------------------------------------------------------------------ feature suite */
export type Tile = { i: string; t: string; z: string; s: string; zs: string; href: string };
export const SUITE: Tile[] = [
  { i: 'swipe', t: 'Find your style', z: 'swipe your style', s: 'A few swipes, then picks for you', zs: 'swipe, get picks', href: '/match' },
  { i: 'event', t: 'Wedding planner', z: 'outfit planner', s: 'Dates, outfits and budget', zs: 'every fit, every day', href: '/planner' },
  { i: 'photo_library', t: 'Look cards', z: 'look cards', s: 'Eight templates to share a look', zs: 'posters of your fit', href: '/lookcard' },
  { i: 'search', t: 'Ask the shop', z: 'just ask', s: 'Search in your own words', zs: 'say it, find it', href: '/search' },
  { i: 'checkroom', t: 'Virtual try-on', z: 'try-on', s: 'Any dress on your photo', zs: 'any fit, your pic', href: '/tryon/share' },
  { i: 'link', t: 'Try from any site', z: 'any link', s: 'Paste a link or screenshot', zs: 'any app or store', href: '/tryon/share' },
  { i: 'view_in_ar', t: '3D design studio', z: '3d studio', s: 'Design and turn it in 3D', zs: 'spin your fit', href: '/(tabs)/design' },
  { i: 'architecture', t: 'Pattern CAD', z: 'pattern cad', s: 'Real cutting patterns', zs: 'pro patterns', href: '/studio/cad' },
  { i: 'palette', t: 'Colourways', z: 'colourways', s: 'Every shade side by side', zs: 'all the shades', href: '/studio/colorways' },
  { i: 'brush', t: 'Heritage motifs', z: 'motifs', s: 'Zari, buttas and borders', zs: 'add cute motifs', href: '/studio/motifs' },
  { i: 'straighten', t: 'Measure in 3D', z: 'measure', s: 'Your exact fit, saved', zs: 'your exact size', href: '/studio/measure' },
  { i: 'auto_awesome', t: 'Ask Dressmate', z: 'ask the AI', s: 'Design ideas from your words', zs: 'spill the vibe', href: '/studio/assistant' },
  { i: 'style', t: 'Personal stylist', z: 'stylist', s: 'Looks matched to you', zs: 'outfit ideas', href: '/studio/stylist' },
  { i: 'content_cut', t: 'Tailoring', z: 'get it stitched', s: 'Boutiques quote on your design', zs: 'boutiques bid', href: '/custom/request' },
  { i: 'groups', t: 'Family & groups', z: 'squad fits', s: 'One theme for everyone', zs: 'match the crew', href: '/group' },
  { i: 'local_shipping', t: 'Order tracking', z: 'track orders', s: 'Every stage, live', zs: 'where’s my fit', href: '/orders' },
  { i: 'account_balance_wallet', t: 'Dressmate wallet', z: 'wallet', s: 'Top up, refunds in seconds', zs: 'instant refunds', href: '/wallet' },
];

export function FeatureSuite({ items = SUITE, max = 6 }: { items?: Tile[]; max?: number }) {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const cols = Math.min(max, width >= 1200 ? 6 : wide ? 4 : width >= 560 ? 3 : 2);
  const tint = [pal.bubble, pal.butter, pal.lilac, pal.mint, pal.sky, pal.peach];
  return (
    <View style={cs.grid}>
      {items.map((f, k) => (
        <View key={f.t} style={{ width: `${100 / cols}%`, padding: GENZ ? 6 : 5 }}>
          <PressScale onPress={go(f.href)} accessibilityRole="link" accessibilityLabel={`${f.t}: ${f.s}`}>
            {GENZ ? (
              <View style={[cs.zTile, sticker(3), { backgroundColor: tint[k % tint.length] }]}>
                <View style={cs.zTileIc}><Icon name={f.i} size={20} color={INK} /></View>
                <Text style={cs.zTileT} numberOfLines={1}>{f.z}</Text>
                <Text style={cs.zTileS} numberOfLines={1}>{f.zs}</Text>
              </View>
            ) : (
              <View style={cs.cTile}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={cs.cTileIc}><Icon name={f.i} size={19} color={INK} /></View>
                  <Icon name="north_east" size={15} color={colors.outline} />
                </Row>
                <Text style={cs.cTileT} numberOfLines={1}>{f.t}</Text>
                <Text style={cs.cTileS} numberOfLines={2}>{f.s}</Text>
              </View>
            )}
          </PressScale>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ how it works */
const STEPS = [
  { i: 'search', t: 'Discover', z: 'find it', s: 'Browse boutique collections or bring a look from anywhere.', zs: 'scroll the drops or paste any link.' },
  { i: 'checkroom', t: 'Try it on', z: 'try it', s: 'See it on your own photo before you spend.', zs: 'see it on you first.' },
  { i: 'draw', t: 'Make it yours', z: 'tweak it', s: 'Change the neckline, sleeves, fabric and border.', zs: 'swap sleeves, colours, borders.' },
  { i: 'local_shipping', t: 'Stitched & delivered', z: 'get it', s: 'A verified tailor makes it; escrow protects you.', zs: 'a real boutique stitches it.' },
];
export function HowItWorks() {
  const wide = useWide();
  return (
    <View style={[{ gap: GENZ ? 12 : 0 }, wide && { flexDirection: 'row', gap: GENZ ? 14 : 0 }]}>
      {STEPS.map((x, k) => (
        <View key={x.t} style={[wide ? { flex: 1 } : null, GENZ ? [cs.zStep, sticker(3), { backgroundColor: [pal.lilac, pal.butter, pal.mint, pal.bubble][k] }] : [cs.cStep, k > 0 && (wide ? { borderLeftWidth: 1, borderLeftColor: colors.hairline } : { borderTopWidth: 1, borderTopColor: colors.hairline })]]}>
          <Row gap={10} style={{ marginBottom: 8 }}>
            <Text style={GENZ ? cs.zStepN : cs.cStepN}>{String(k + 1).padStart(2, '0')}</Text>
            <Icon name={x.i} size={18} color={GENZ ? INK : colors.gold} />
          </Row>
          <Text style={GENZ ? cs.zStepT : cs.cStepT}>{GENZ ? x.z : x.t}</Text>
          <Text style={GENZ ? cs.zStepS : cs.cStepS}>{GENZ ? x.zs : x.s}</Text>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ trust & security */
const TRUST = [
  { i: 'account_balance', t: 'Escrow-held payments', z: 'escrow', s: 'Bespoke money is released only as you approve each stage.' },
  { i: 'auto_delete', t: 'Photos auto-delete', z: 'pics vanish', s: 'Try-on photos are removed within 24 hours.' },
  { i: 'mark_email_read', t: 'Verified to pay', z: 'verified pay', s: 'A verified email is needed before any payment or order.' },
  { i: 'shield_lock', t: '2-step sign-in', z: '2-step login', s: 'Add an authenticator code to your account.' },
  { i: 'lock', t: 'Private by design', z: 'private links', s: 'Your images open only through short-lived signed links.' },
  { i: 'verified', t: 'Verified boutiques', z: 'real boutiques', s: 'Every seller is checked before they can take orders.' },
];
export function TrustBand() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const cols = width >= 1200 ? 3 : width >= 560 ? 2 : 1;
  const body = (
    <View style={[{ padding: wide ? 40 : 22 }]}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
        <View style={{ flex: 1, minWidth: 220 }}>
          <Text style={GENZ ? [cs.zKickPlain, { color: pal.sun }] : [cs.cKick, { color: colors.goldLight }]}>{GENZ ? 'SAFE SPACE' : 'TRUST & SECURITY'}</Text>
          <Text style={GENZ ? cs.zTrustH : cs.cTrustH}>{GENZ ? 'your fits, your data,\nlocked tight 🔒' : 'Security worthy of\nyour wardrobe'}</Text>
        </View>
        <Pressable onPress={go('/security')} style={GENZ ? [cs.zBtn, sticker(3, '#000'), { marginTop: 0, backgroundColor: pal.sun }] : [cs.cBtn, { marginTop: 4 }]} accessibilityRole="link" accessibilityLabel="Open the security centre">
          <Text style={GENZ ? [cs.zBtnT, { color: INK }] : cs.cBtnT}>{GENZ ? 'security centre' : 'Security centre'}</Text>
          <Icon name="arrow_forward" size={16} color={GENZ ? INK : colors.primary} />
        </Pressable>
      </Row>
      <View style={[cs.grid, { marginTop: 18, marginHorizontal: -6 }]}>
        {TRUST.map((x) => (
          <View key={x.t} style={{ width: `${100 / cols}%`, padding: 6 }}>
            <Row gap={12} style={GENZ ? cs.zTrustItem : cs.cTrustItem}>
              <View style={GENZ ? cs.zTrustIc : cs.cTrustIc}><Icon name={x.i} size={18} color={GENZ ? INK : colors.goldLight} /></View>
              <View style={{ flex: 1 }}>
                <Text style={cs.trustT}>{GENZ ? x.z : x.t}</Text>
                <Text style={cs.trustS}>{x.s}</Text>
              </View>
            </Row>
          </View>
        ))}
      </View>
    </View>
  );
  return GENZ ? (
    <View style={[cs.zTrust, sticker(5)]}>{body}</View>
  ) : (
    <LinearGradient colors={['#050505', '#111214', '#1E2125']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={cs.cTrust}>{body}</LinearGradient>
  );
}

/** Section wrapper used by the new blocks (matches each home's own section titles). */
export function PremiumSection({ kicker, title, sub, children, delay = 0 }: { kicker: string; title: string; sub?: string; children: React.ReactNode; delay?: number }) {
  const { width } = useWindowDimensions();
  const size = Math.round(Math.min(34, Math.max(24, width * 0.075)));
  return (
    <FadeInUp delay={delay} style={{ marginTop: GENZ ? 34 : 44 }}>
      <Text style={GENZ ? cs.zKickPlain : cs.secKick}>{kicker}</Text>
      <Text style={GENZ ? cs.zH2 : [cs.secH2, { fontSize: size, lineHeight: size + 4 }]}>{title}</Text>
      {sub ? <Text style={GENZ ? cs.zSub : cs.secSub}>{sub}</Text> : null}
      <View style={{ marginTop: 14 }}>{children}</View>
    </FadeInUp>
  );
}

const cs = StyleSheet.create({
  frame: { overflow: 'hidden' },
  frameC: { borderRadius: 4, backgroundColor: '#0B0B0B' },
  frameZ: { borderRadius: 26, borderWidth: BW, borderColor: EDGE, backgroundColor: '#fff' },
  arrow: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.outlineVariant, marginHorizontal: 6 },
  arrowZ: { borderWidth: BW, borderColor: EDGE, backgroundColor: '#fff' },
  dotC: { width: 8, height: 2, backgroundColor: colors.outlineVariant, marginVertical: 8 },
  dotZ: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: INK, backgroundColor: '#fff' },

  cImg: { borderRadius: 2, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(212,215,220,0.35)', backgroundColor: '#222' },
  cRule: { width: 22, height: 1, backgroundColor: colors.goldLight },
  cKick: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2.2, color: colors.goldLight },
  cTitle: { fontFamily: fonts.serif, color: '#fff' },
  cBody: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: 'rgba(255,255,255,0.78)', marginTop: 10 },
  cBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#F4F5F7', paddingHorizontal: 18, height: 42, borderRadius: 2, alignSelf: 'flex-start' },
  cBtnT: { fontFamily: fonts.bodySemi, fontSize: 13, letterSpacing: 0.6, color: colors.primary },
  cCount: { fontFamily: fonts.bodyMedium, fontSize: 11, letterSpacing: 1.6, color: 'rgba(212,215,220,0.8)' },

  zKick: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 12 },
  zKickT: { fontFamily: fonts.headExtra, fontSize: 11, color: INK, letterSpacing: 0.4 },
  zTitle: { fontFamily: fonts.display, color: INK, letterSpacing: -1 },
  zBody: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: '#3C2A44', marginTop: 8, maxWidth: 520, paddingRight: 70 },
  zBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: INK, borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 18, height: 44, marginTop: 16 },
  zBtnT: { fontFamily: fonts.headExtra, fontSize: 14, color: '#fff' },
  zImg: { borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: INK, backgroundColor: '#fff' },

  annBarC: { backgroundColor: '#0B0B0B', height: 32, justifyContent: 'center', overflow: 'hidden', marginTop: 14 },
  annC: { fontFamily: fonts.bodyMedium, fontSize: 11.5, letterSpacing: 1.2, color: '#E9EAEC', textTransform: 'uppercase' },
  annBarZ: { backgroundColor: pal.grape, height: 38, justifyContent: 'center', overflow: 'hidden', borderWidth: 2, borderColor: INK, borderRadius: 999, marginTop: 14 },
  annZ: { fontFamily: fonts.headExtra, fontSize: 13, color: '#fff' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  cTile: { borderWidth: 1, borderColor: colors.hairline, backgroundColor: '#fff', padding: 16, minHeight: 128, borderRadius: 2 },
  cTileIc: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceLow, alignItems: 'center', justifyContent: 'center' },
  cTileT: { fontFamily: fonts.headSemi, fontSize: 14.5, color: INK, marginTop: 14 },
  cTileS: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.onSurfaceVariant, marginTop: 3 },
  zTile: { borderRadius: 18, borderWidth: BW, borderColor: EDGE, padding: 14, minHeight: 118 },
  zTileIc: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#fff', borderWidth: 2, borderColor: INK, alignItems: 'center', justifyContent: 'center' },
  zTileT: { fontFamily: fonts.headExtra, fontSize: 15, color: INK, marginTop: 12 },
  zTileS: { fontFamily: fonts.bodyMedium, fontSize: 12, color: '#5E4B66', marginTop: 2 },

  cStep: { paddingVertical: 18, paddingHorizontal: 4 },
  cStepN: { fontFamily: fonts.serif, fontSize: 26, color: colors.gold },
  cStepT: { fontFamily: fonts.headSemi, fontSize: 16, color: INK },
  cStepS: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.onSurfaceVariant, marginTop: 4, paddingRight: 12 },
  zStep: { borderRadius: 18, borderWidth: BW, borderColor: EDGE, padding: 16 },
  zStepN: { fontFamily: fonts.headExtra, fontSize: 13, color: '#fff', backgroundColor: INK, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  zStepT: { fontFamily: fonts.headExtra, fontSize: 18, color: INK },
  zStepS: { fontFamily: fonts.bodyMedium, fontSize: 13, color: '#3C2A44', marginTop: 2 },

  cTrust: { borderRadius: 4, overflow: 'hidden' },
  cTrustH: { fontFamily: fonts.serif, fontSize: 32, lineHeight: 36, color: '#fff', marginTop: 6 },
  cTrustItem: { flex: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', padding: 14, borderRadius: 2, alignItems: 'flex-start' },
  cTrustIc: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(212,215,220,0.4)', alignItems: 'center', justifyContent: 'center' },
  trustT: { fontFamily: fonts.headSemi, fontSize: 14, color: '#fff' },
  trustS: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: 'rgba(255,255,255,0.72)', marginTop: 2 },
  zTrust: { backgroundColor: INK, borderRadius: 26, borderWidth: BW, borderColor: EDGE, overflow: 'hidden' },
  zTrustH: { fontFamily: fonts.display, fontSize: 30, lineHeight: 33, color: '#fff', marginTop: 4, letterSpacing: -0.8 },
  zTrustItem: { flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16, padding: 14, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.18)', alignItems: 'flex-start' },
  zTrustIc: { width: 36, height: 36, borderRadius: 12, backgroundColor: pal.sun, borderWidth: 2, borderColor: '#000', alignItems: 'center', justifyContent: 'center' },

  secKick: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2, color: colors.gold },
  secH2: { fontFamily: fonts.serif, color: INK, marginTop: 4 },
  secSub: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.onSurfaceVariant, marginTop: 6, maxWidth: 560 },
  zKickPlain: { fontFamily: fonts.headExtra, fontSize: 12, letterSpacing: 1.2, color: '#C2257A' },
  zH2: { fontFamily: fonts.display, fontSize: 28, lineHeight: 31, color: INK, letterSpacing: -0.8, marginTop: 2 },
  zSub: { fontFamily: fonts.bodyMedium, fontSize: 14, color: '#5E4B66', marginTop: 4 },
});

/* ------------------------------------------------------------------ discover: the editorial pages */
const DISCOVER = [
  { href: '/lookbook', photo: 'black-sequin-front', k: 'THE LOOKBOOK', t: 'Stories from\nthe atelier', z: 'the\nlookbook', s: 'Four chapters, every piece shoppable.', zs: 'four edits, all shoppable', bg: pal.lilac },
  { href: '/ateliers', photo: 'ruffle-champagne-front', k: 'OUR ATELIERS', t: 'Meet the\nmakers', z: 'meet the\nboutiques', s: 'Verified boutiques and what they make.', zs: 'real people, real stitching', bg: pal.butter },
  { href: '/explore', photo: 'rosegold-crystal-front', k: 'EXPLORE', t: 'Everything in\none place', z: 'explore\neverything', s: 'Every Dressmate feature, mapped.', zs: 'the whole app, mapped', bg: pal.mint },
];
export function DiscoverCards() {
  const [cw, setCw] = useState(0); // the space this block really has (pages cap their width), not the window
  const row = cw >= 640;
  const h = cw >= 1000 ? 380 : row ? 300 : 230;
  const titleSize = cw >= 1000 ? 30 : row ? 24 : 28;
  return (
    <View onLayout={(e) => setCw(e.nativeEvent.layout.width)} style={[{ gap: 14 }, row && { flexDirection: 'row' }]}>
      {DISCOVER.map((d) => (
        <View key={d.href} style={row ? { flex: 1 } : null}>
          <PressScale onPress={go(d.href)} accessibilityRole="link" accessibilityLabel={`${d.k}: ${d.s}`}>
            <View style={[{ height: h, overflow: 'hidden' }, GENZ ? [ds.zDisc, sticker(4), { backgroundColor: d.bg }] : ds.cDisc]}>
              <View style={GENZ ? { position: 'absolute', right: 0, top: 0, bottom: 0, width: row ? '100%' : '55%' } : StyleSheet.absoluteFill}><TopImg src={d.photo} /></View>
              {GENZ ? (
                <LinearGradient colors={[d.bg, d.bg + '00']} start={{ x: 0, y: row ? 1 : 0.5 }} end={{ x: row ? 0 : 1, y: row ? 0.35 : 0.5 }} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
              ) : (
                <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.88)']} locations={[0.25, 0.55, 1]} style={StyleSheet.absoluteFill} />
              )}
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 18 }}>
                <Text style={GENZ ? [cs.zKickPlain, { color: INK }] : [cs.cKick, { color: colors.goldLight }]}>{GENZ ? d.k.toLowerCase() : d.k}</Text>
                <Text style={[GENZ ? ds.zDiscT : ds.cDiscT, { fontSize: titleSize, lineHeight: titleSize + 3 }]}>{GENZ ? d.z : d.t}</Text>
                <Row gap={6} style={{ marginTop: 6 }}>
                  <Text style={GENZ ? ds.zDiscS : ds.cDiscS}>{GENZ ? d.zs : d.s}</Text>
                  <Icon name="arrow_forward" size={15} color={GENZ ? INK : '#fff'} />
                </Row>
              </View>
            </View>
          </PressScale>
        </View>
      ))}
    </View>
  );
}

const ds = StyleSheet.create({
  cDisc: { borderRadius: 2, backgroundColor: colors.primary },
  cDiscT: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 31, color: '#fff', marginTop: 4 },
  cDiscS: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.82)' },
  zDisc: { borderRadius: 24, borderWidth: BW, borderColor: EDGE },
  zDiscT: { fontFamily: fonts.display, fontSize: 28, lineHeight: 29, color: INK, letterSpacing: -0.8, marginTop: 2 },
  zDiscS: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK },
});

/* ------------------------------------------------------------------ member card (account tab) */
export function MemberCard({ planName }: { planName: string }) {
  const user = useApp((s) => s.user);
  const wallet = useApp((s) => s.wallet);
  const saved = useApp((s) => s.wishlist.length);
  const designs = useApp((s) => s.designs.filter((d) => !isSample(d)).length);
  const requests = useCustomOrders((s) => s.list.length);
  const name = user?.name ?? (GENZ ? 'guest' : 'Guest');
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const stats = [
    { k: GENZ ? 'wallet' : 'Wallet', v: rupee(wallet), href: '/wallet' },
    { k: GENZ ? 'saved' : 'Saved', v: String(saved), href: '/wishlist' },
    { k: GENZ ? 'designs' : 'Designs', v: String(designs), href: '/(tabs)/design' },
    { k: GENZ ? 'quotes' : 'Quotes', v: String(requests), href: '/custom/bids' },
  ];
  const links = [
    { i: 'verified_user', t: GENZ ? 'security' : 'Security', href: '/security' },
    { i: 'auto_stories', t: GENZ ? 'lookbook' : 'Lookbook', href: '/lookbook' },
    { i: 'store', t: GENZ ? 'boutiques' : 'Ateliers', href: '/ateliers' },
    { i: 'explore', t: GENZ ? 'explore' : 'Explore', href: '/explore' },
  ];
  const body = (
    <View style={{ padding: 20 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Row gap={12} style={{ flex: 1, minWidth: 0 }}>
          <View style={GENZ ? mc.zAvatar : mc.cAvatar}><Text style={GENZ ? mc.zAvatarT : mc.cAvatarT}>{initials || 'D'}</Text></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={GENZ ? mc.zName : mc.cName} numberOfLines={1}>{GENZ ? name.toLowerCase() : name}</Text>
            <Text style={GENZ ? mc.zSub : mc.cSub} numberOfLines={1}>{user?.email || user?.phone || (user ? (GENZ ? 'signed in' : 'Signed in') : GENZ ? 'not signed in' : 'Not signed in')}</Text>
          </View>
        </Row>
        <View style={GENZ ? [mc.zPlan, sticker(2)] : mc.cPlan}>
          <Text style={GENZ ? mc.zPlanT : mc.cPlanT}>{GENZ ? `${planName.toLowerCase()} ✦` : `${planName.toUpperCase()} MEMBER`}</Text>
        </View>
      </Row>
      <Row gap={GENZ ? 8 : 0} style={{ marginTop: 18 }}>
        {stats.map((x, k) => (
          <Pressable key={x.k} onPress={go(x.href)} style={[{ flex: 1 }, GENZ ? [mc.zStat, sticker(2)] : [mc.cStat, k > 0 && { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.14)' }]]} accessibilityRole="link" accessibilityLabel={`${x.k}: ${x.v}`}>
            <Text style={GENZ ? mc.zStatV : mc.cStatV} numberOfLines={1}>{x.v}</Text>
            <Text style={GENZ ? mc.zStatK : mc.cStatK} numberOfLines={1}>{x.k}</Text>
          </Pressable>
        ))}
      </Row>
      <Row gap={8} style={{ marginTop: 16, flexWrap: 'wrap' }}>
        {links.map((l) => (
          <Pressable key={l.href} onPress={go(l.href)} style={GENZ ? [mc.zLink, sticker(2)] : mc.cLink} accessibilityRole="link">
            <Icon name={l.i} size={15} color={GENZ ? INK : colors.goldLight} />
            <Text style={GENZ ? mc.zLinkT : mc.cLinkT}>{l.t}</Text>
          </Pressable>
        ))}
      </Row>
    </View>
  );
  return GENZ ? (
    <View style={[mc.zCard, sticker(5)]}>{body}</View>
  ) : (
    <LinearGradient colors={['#050505', '#16171A', '#2A2D33']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={mc.cCard}>{body}</LinearGradient>
  );
}

/* ------------------------------------------------------------------ slim promo strip (shop tab) */
export function ShopStrip() {
  const prices = useApp((s) => s.prices);
  const items = [
    { i: 'checkroom', t: GENZ ? `try-ons from ${rupee(prices.quick.price)}` : `Try-on from ${rupee(prices.quick.price)}`, href: '/tryon/share' },
    { i: 'auto_stories', t: GENZ ? 'read the lookbook' : 'The Lookbook', href: '/lookbook' },
    { i: 'content_cut', t: GENZ ? 'get it stitched' : 'Bespoke tailoring', href: '/custom/request' },
    { i: 'groups', t: GENZ ? 'squad fits -15%' : 'Group outfits up to 15% off', href: '/group' },
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingRight: 4 }} style={{ marginTop: 12 }}>
      {items.map((x, k) => (
        <Pressable key={x.href} onPress={go(x.href)} style={GENZ ? [mc.zChip, sticker(2), { backgroundColor: [pal.bubble, pal.lilac, pal.butter, pal.mint][k] }] : [mc.cChip, k === 0 && { backgroundColor: '#111', borderColor: '#111' }]} accessibilityRole="link">
          <Icon name={x.i} size={15} color={GENZ ? INK : k === 0 ? colors.goldLight : INK} />
          <Text style={GENZ ? mc.zChipT : [mc.cChipT, k === 0 && { color: '#fff' }]}>{x.t}</Text>
          <Icon name="arrow_forward" size={13} color={GENZ ? INK : k === 0 ? '#fff' : colors.outline} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const mc = StyleSheet.create({
  cCard: { borderRadius: 6, overflow: 'hidden' },
  cAvatar: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(212,215,220,0.5)', alignItems: 'center', justifyContent: 'center' },
  cAvatarT: { fontFamily: fonts.serif, fontSize: 22, color: colors.goldLight },
  cName: { fontFamily: fonts.serif, fontSize: 26, color: '#fff' },
  cSub: { fontFamily: fonts.body, fontSize: 12.5, color: 'rgba(255,255,255,0.6)' },
  cPlan: { borderWidth: 1, borderColor: 'rgba(212,215,220,0.45)', paddingHorizontal: 10, paddingVertical: 5 },
  cPlanT: { fontFamily: fonts.bodySemi, fontSize: 9.5, letterSpacing: 1.6, color: colors.goldLight },
  cStat: { paddingVertical: 6, paddingHorizontal: 10 },
  cStatV: { fontFamily: fonts.headSemi, fontSize: 17, color: '#fff' },
  cStatK: { fontFamily: fonts.bodyMedium, fontSize: 10.5, letterSpacing: 1, color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase', marginTop: 2 },
  cLink: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 7 },
  cLinkT: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#fff' },
  zCard: { backgroundColor: pal.lilac, borderRadius: 26, borderWidth: BW, borderColor: EDGE },
  zAvatar: { width: 52, height: 52, borderRadius: 18, backgroundColor: pal.sun, borderWidth: 2, borderColor: INK, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-5deg' }] },
  zAvatarT: { fontFamily: fonts.display, fontSize: 20, color: INK },
  zName: { fontFamily: fonts.display, fontSize: 24, color: INK, letterSpacing: -0.6 },
  zSub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: '#5E4B66' },
  zPlan: { backgroundColor: pal.hot, borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  zPlanT: { fontFamily: fonts.headExtra, fontSize: 12, color: '#fff' },
  zStat: { backgroundColor: '#fff', borderWidth: 2, borderColor: INK, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 8 },
  zStatV: { fontFamily: fonts.headExtra, fontSize: 16, color: INK },
  zStatK: { fontFamily: fonts.bodySemi, fontSize: 11, color: '#5E4B66' },
  zLink: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  zLinkT: { fontFamily: fonts.headExtra, fontSize: 12.5, color: INK },
  cChip: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: 12, height: 36, backgroundColor: '#fff' },
  cChipT: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: INK },
  zChip: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 2, borderColor: INK, borderRadius: 999, paddingHorizontal: 12, height: 36 },
  zChipT: { fontFamily: fonts.headExtra, fontSize: 12.5, color: INK },
});
