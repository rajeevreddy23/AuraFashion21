/**
 * Home — Gen-Z "Fresh Drop": a clean shopping-app front page.
 * White header with search, round category photos, a sliding offer banner, quick action icons,
 * deal of the day, the Y2K street drop, shop by budget, the design studio, a product grid and boutiques.
 * Flat white cards, thin borders and soft shadows, with electric violet for actions, coral for deals and lime for "new".
 * Every offer line comes from the real catalogue or from what the app really does (try-on price, group discount, escrow).
 */
import { byRank } from '@/smart/rank';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, pal } from '@/theme';
import { Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { Monogram } from '@/components/Monogram';
import { ProductCard } from '@/components/shop';
import { ThemeSwitch, useWide } from '@/components/Nav';
import FitSpinner from '@/components/next/FitSpinner';
import GenZHero from '@/components/next/GenZHero';
import { CoverflowDeck, SwipeStack } from '@/components/next/SwipeDeck';
import { StoryRow } from '@/components/next/StoryRow';
import { CategoryLine, ForYou, NewDoors } from '@/components/next/HomeBlocks';
import { useApp } from '@/store/useApp';
import { PRICES_HIDDEN } from '@/theme/prices';
import { rupee } from '@/config/pricing';
import { fromText, priceWithin } from '@/data/price';
import { IMAGES } from '@/data/images';
import { Product } from '@/data/mock';
import { BoutiqueRow, CategoryCircles, MiniCard, off, PRICE_BANDS, useCatalogue } from './StoreFront';

const INK = colors.onSurface;
const MUTED = colors.onSurfaceVariant;
const LINE = colors.outlineVariant;
const VIOLET = colors.primary;
const CORAL = pal.hot;
const LIME = pal.sun;

const hasPhoto = (p: Product) => !!IMAGES[p.image] || /^https?:/.test(p.image);
const photos = (l: Product[]) => l.filter(hasPhoto);
const goShop = (params?: Record<string, string>) => () => router.push(params ? { pathname: '/(tabs)/shop', params } : '/(tabs)/shop');
const go = (href: string) => () => router.push(href as never);

/* ------------------------------------------------------------------ header (phone) */
function FreshHeader() {
  const cart = useApp((s) => s.cart.reduce((n, c) => n + c.qty, 0));
  const wish = useApp((s) => s.wishlist.length);
  const narrow = useWindowDimensions().width < 380;
  return (
    <View style={st.head}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <View style={st.mono}><Monogram size={26} /></View>
          <Text style={st.word}>dressmate</Text>
        </Row>
        <Row gap={4}>
          <ThemeSwitch compact />
          {narrow ? null : (
            <Pressable onPress={() => router.push('/wishlist')} style={st.hBtn} accessibilityLabel="Wishlist">
              <Icon name="favorite_border" size={22} color={INK} />
              {wish ? <View style={st.cnt}><Text style={st.cntT}>{wish}</Text></View> : null}
            </Pressable>
          )}
          <Pressable onPress={() => router.push('/notifications')} style={st.hBtn} accessibilityLabel="Notifications"><Icon name="notifications_none" size={22} color={INK} /></Pressable>
          <Pressable onPress={() => router.push('/cart')} style={st.hBtn} accessibilityLabel="Bag">
            <Icon name="shopping_bag" size={22} color={INK} />
            {cart ? <View style={st.cnt}><Text style={st.cntT}>{cart}</Text></View> : null}
          </Pressable>
        </Row>
      </Row>
      <SearchPill />
    </View>
  );
}

function SearchPill() {
  return (
    <Pressable onPress={() => router.push('/search')} style={st.search} accessibilityRole="search" accessibilityLabel="Search the shop">
      <Icon name="search" size={20} color={MUTED} />
      <Text style={st.searchT} numberOfLines={1}>Try “{PRICES_HIDDEN ? 'black co-ords for a party' : 'black co-ords under 3000'}”</Text>
      <View style={st.searchDiv} />
      <Pressable onPress={() => router.push('/tryon/share')} hitSlop={8} style={st.cam} accessibilityLabel="Try a dress from a photo or link">
        <Icon name="photo_camera" size={18} color={VIOLET} />
      </Pressable>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ sliding offer banner */
type Promo = { id: string; kicker: string; title: string; offer: string; cta: string; img?: string; img2?: string; tone: readonly [string, string]; dark: boolean; go: () => void };

function usePromos(): Promo[] {
  const list = useCatalogue();
  const tryFrom = useApp((s) => s.prices.quick.price);
  return useMemo(() => {
    const out: Promo[] = [];
    const street = photos(list.filter((p) => p.tags.includes('Y2K Street')));
    if (street.length) out.push({ id: 'street', kicker: 'NEW DROP', title: 'Y2K street is here', offer: fromText(street), cta: 'Shop the drop', img: street[0].image, img2: street[1]?.image, tone: ['#2A0FA8', '#5B2EFF'], dark: true, go: goShop({ q: 'Y2K' }) });
    const cats = new Map<string, Product[]>();
    for (const p of list) cats.set(p.category, [...(cats.get(p.category) ?? []), p]);
    const best = [...cats.entries()].map(([c, l]) => ({ c, l, o: l.reduce((m, p) => Math.max(m, off(p)), 0) })).sort((a, b) => b.o - a.o)[0];
    if (best && best.o >= 10) {
      const ph = photos(best.l);
      out.push({ id: 'deal', kicker: 'PRICE DROP', title: `${best.c} on sale`, offer: `Up to ${best.o}% off`, cta: 'Grab the deal', img: ph[0]?.image, img2: ph[1]?.image, tone: ['#FF3D71', '#FF7A59'], dark: true, go: goShop({ cat: best.c }) });
    }
    const all = photos(list);
    out.push({ id: 'tryon', kicker: 'ONLY ON DRESSMATE', title: 'Try it on before you buy', offer: `Try-on from ${rupee(tryFrom)}`, cta: 'Try it on', img: all[4]?.image, img2: all[5]?.image, tone: ['#14141F', '#3F17D6'], dark: true, go: go('/tryon/share') });
    out.push({ id: 'design', kicker: 'DESIGN STUDIO', title: 'Sketch it. We stitch it.', offer: 'Draw your own fit', cta: 'Open studio', img: all[6]?.image, img2: all[7]?.image, tone: ['#D9FF5C', '#B5EB2E'], dark: false, go: go('/(tabs)/design') });
    return out;
  }, [list, tryFrom]);
}

export function PromoBanner() {
  const promos = usePromos();
  const wide = useWide();
  const { width: winW } = useWindowDimensions();
  const [w, setW] = useState(0);
  const [i, setI] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  const hold = useRef(0);
  const h = wide ? 320 : Math.round(Math.min(230, Math.max(180, winW * 0.52)));

  const jump = useCallback((k: number) => {
    if (!w) return;
    const n = (k + promos.length) % promos.length;
    ref.current?.scrollTo({ x: n * w, animated: true });
    setI(n);
    hold.current = Date.now() + 8000;
  }, [w, promos.length]);

  useEffect(() => {
    if (!w || promos.length < 2) return;
    const t = setInterval(() => {
      if (Date.now() < hold.current) return;
      setI((cur) => { const n = (cur + 1) % promos.length; ref.current?.scrollTo({ x: n * w, animated: true }); return n; });
    }, 4500);
    return () => clearInterval(t);
  }, [w, promos.length]);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => w && setI(Math.round(e.nativeEvent.contentOffset.x / w));

  return (
    <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))} accessibilityLabel="Offers">
      <View style={[st.banner, { height: h }]}>
        {w ? (
          <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScrollBeginDrag={() => { hold.current = Date.now() + 8000; }} onMomentumScrollEnd={onEnd} scrollEventThrottle={32}>
            {promos.map((p) => {
              const fg = p.dark ? '#FFFFFF' : INK;
              const two = !!p.img2 && (wide || w > 430);
              return (
                <Pressable key={p.id} onPress={p.go} style={{ width: w, height: h }} accessibilityRole="link" accessibilityLabel={`${p.title}, ${p.offer}`}>
                  <LinearGradient colors={p.tone} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  <View style={[st.bArt, { width: w * (wide ? 0.46 : 0.42), padding: wide ? 18 : 10 }]}>
                    <Photo src={p.img} label={p.title} rounded={14} style={st.bImg} />
                    {two ? <Photo src={p.img2} label={p.title} rounded={14} style={[st.bImg, { marginLeft: 8 }]} /> : null}
                  </View>
                  <View style={[st.bText, { width: w * (wide ? 0.52 : 0.58), padding: wide ? 36 : 16 }]}>
                    <View style={[st.bKick, { backgroundColor: p.dark ? LIME : INK }]}><Text style={[st.bKickT, { color: p.dark ? INK : LIME }]}>{p.kicker}</Text></View>
                    <Text style={[st.bTitle, { color: fg, fontSize: wide ? 40 : Math.min(25, w * 0.062), lineHeight: wide ? 44 : Math.min(29, w * 0.072) }]} numberOfLines={2}>{p.title}</Text>
                    <Text style={[st.bOffer, { color: fg, fontSize: wide ? 20 : 15 }]}>{p.offer}</Text>
                    <View style={[st.bCta, { backgroundColor: p.dark ? '#FFFFFF' : INK }]}>
                      <Text style={[st.bCtaT, { color: p.dark ? INK : '#FFFFFF' }]}>{p.cta}</Text>
                      <Icon name="arrow_forward" size={14} color={p.dark ? INK : '#FFFFFF'} />
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>
      <Row gap={6} style={{ justifyContent: 'center', marginTop: 10 }}>
        {promos.map((p, k) => (
          <Pressable key={p.id} onPress={() => jump(k)} hitSlop={6} accessibilityLabel={`Show offer ${k + 1}`}>
            <View style={[st.dot, k === i && st.dotOn]} />
          </Pressable>
        ))}
      </Row>
    </View>
  );
}

/* ------------------------------------------------------------------ quick actions */
function QuickActions() {
  const prices = useApp((s) => s.prices);
  const wide = useWide();
  const items = [
    { t: 'Try on', s: `from ${rupee(prices.quick.price)}`, i: 'checkroom', bg: pal.lilac, fg: VIOLET, go: go('/tryon/share') },
    { t: 'Paste a link', s: 'any store', i: 'link', bg: pal.sky, fg: '#2563EB', go: go('/tryon/share') },
    { t: 'Design', s: 'draw your fit', i: 'draw', bg: '#F1FBD3', fg: '#4D7C0F', go: go('/(tabs)/design') },
    { t: 'Squad', s: 'match outfits', i: 'groups', bg: pal.bubble, fg: CORAL, go: go('/group') },
    { t: 'Lookbook', s: 'get ideas', i: 'auto_awesome', bg: pal.butter, fg: '#B45309', go: go('/lookbook') },
  ];
  return (
    <View style={[st.quick, wide && { justifyContent: 'space-around', paddingHorizontal: 24 }]}>
      {items.map((x) => (
        <View key={x.t} style={{ width: wide ? 104 : '20%' }}>
          <PressScale onPress={x.go} accessibilityRole="button" accessibilityLabel={`${x.t}, ${x.s}`}>
            <View style={{ alignItems: 'center', width: '100%' }}>
              <View style={[st.qIc, { backgroundColor: x.bg }]}><Icon name={x.i} size={24} color={x.fg} /></View>
              <Text style={st.qT} numberOfLines={1}>{x.t}</Text>
              <Text style={st.qS} numberOfLines={1}>{x.s}</Text>
            </View>
          </PressScale>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ headings */
function Heading({ title, sub, more, label = 'View all' }: { title: string; sub?: string; more?: () => void; label?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={st.h}>{title}</Text>
        {sub ? <Text style={st.hSub}>{sub}</Text> : null}
      </View>
      {more ? (
        <Pressable onPress={more} style={st.more} accessibilityRole="link" accessibilityLabel={`${label}: ${title}`}>
          <Text style={st.moreT}>{label}</Text>
          <Icon name="chevron_right" size={16} color={VIOLET} />
        </Pressable>
      ) : null}
    </Row>
  );
}

/* ------------------------------------------------------------------ deal of the day */
function useCountdown() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  const sec = Math.max(0, Math.floor((end.getTime() - now) / 1000));
  return [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60].map((n) => String(n).padStart(2, '0'));
}

export function Deals({ cardW: given }: { cardW?: number }) {
  const list = useCatalogue();
  const wide = useWide();
  const { width } = useWindowDimensions();
  const cardW = given ?? (wide ? 200 : Math.round(Math.min(168, Math.max(132, width * 0.38))));
  const [hh, mm, ss] = useCountdown();
  const deals = useMemo(() => [...list].filter((p) => off(p) > 0).sort((a, b) => off(b) - off(a) || byRank(a, b)).slice(0, 10), [list]);
  if (!deals.length) return null;
  return (
    <View style={st.dealBox}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <View>
          <Row gap={6}><Icon name="bolt" size={20} color={CORAL} /><Text style={st.h}>Deal of the day</Text></Row>
          <Text style={st.hSub}>Biggest price drops in the store today</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityLabel={`Ends in ${hh} hours ${mm} minutes`}>
          <Text style={[st.hSub, { marginTop: 0, marginRight: 2 }]}>Ends in</Text>
          {[hh, mm, ss].map((n, k) => (
            <Row key={k} gap={4}>
              <View style={st.clock}><Text style={st.clockT}>{n}</Text></View>
              {k < 2 ? <Text style={{ color: CORAL, fontFamily: fonts.bodyBold }}>:</Text> : null}
            </Row>
          ))}
        </View>
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
        {deals.map((p) => <MiniCard key={p.id} p={p} w={cardW} />)}
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ budget pills */
function Budget() {
  const list = useCatalogue();
  const wide = useWide();
  const bands = PRICE_BANDS.map((b) => ({ ...b, n: list.filter((p) => priceWithin(p, b)).length })).filter((b) => b.n > 0);
  if (!bands.length) return null;
  const tones = [pal.lilac, pal.bubble, '#F1FBD3', pal.sky];
  const per = bands.length <= 3 ? bands.length : wide ? 4 : 2;
  return (
    <View style={st.sec}>
      <Heading title="Shop by budget" sub="Fits for every wallet" />
      <View style={st.bandGrid}>
        {bands.map((b, k) => (
          <View key={b.id} style={{ width: `${100 / per}%`, padding: 5 }}>
            <PressScale onPress={goShop({ band: b.id })}>
              <View style={[st.band, { backgroundColor: tones[k % tones.length] }]} accessibilityRole="link" accessibilityLabel={`${b.label}, ${b.n} styles`}>
                <Text style={st.bandT}>{b.label}</Text>
                <Row gap={4} style={{ marginTop: 4 }}>
                  <Text style={st.bandN}>{b.n} styles</Text>
                  <Icon name="arrow_forward" size={13} color={VIOLET} />
                </Row>
              </View>
            </PressScale>
          </View>
        ))}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ studio promo */
function StudioCard() {
  const wide = useWide();
  const list = useCatalogue();
  const pics = useMemo(() => photos(list).slice(8, 11), [list]);
  return (
    <PressScale onPress={go('/(tabs)/design')} style={st.sec}>
      <LinearGradient colors={['#14141F', '#2A0FA8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[st.studio, wide && { flexDirection: 'row', alignItems: 'center', padding: 32 }]}>
        <View style={{ flex: wide ? 1 : undefined }}>
          <View style={[st.bKick, { backgroundColor: LIME }]}><Text style={[st.bKickT, { color: INK }]}>CAN'T FIND IT?</Text></View>
          <Text style={[st.studioT, { fontSize: wide ? 36 : 26, lineHeight: wide ? 40 : 30 }]}>Design your own fit</Text>
          <Text style={st.studioS}>Draw each part of a hoodie, cargos or a saree, see it made real, then have a boutique stitch it.</Text>
          <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
            {['Draw the parts', 'Pick a style pack', 'See it real', 'Get it stitched'].map((x) => (
              <View key={x} style={st.sChip}><Text style={st.sChipT}>{x}</Text></View>
            ))}
          </Row>
          <View style={[st.bCta, { backgroundColor: LIME, marginTop: 16 }]}>
            <Text style={[st.bCtaT, { color: INK }]}>Open studio</Text>
            <Icon name="arrow_forward" size={14} color={INK} />
          </View>
        </View>
        {pics.length ? (
          <Row gap={8} style={{ marginTop: wide ? 0 : 16, justifyContent: wide ? 'flex-end' : 'flex-start' }}>
            {pics.map((p) => <Photo key={p.id} src={p.image} label={p.title} rounded={12} style={{ width: wide ? 120 : 84, height: wide ? 160 : 112, borderRadius: 12 }} />)}
          </Row>
        ) : null}
      </LinearGradient>
    </PressScale>
  );
}

/* ------------------------------------------------------------------ squad */
function SquadCard() {
  return (
    <PressScale onPress={go('/group')} style={st.sec}>
      <View style={st.squad} accessibilityRole="link" accessibilityLabel="Plan matching outfits for your squad">
        <View style={[st.qIc, { backgroundColor: pal.bubble, marginBottom: 0 }]}><Icon name="groups" size={24} color={CORAL} /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.squadT}>Twinning with your squad?</Text>
          <Text style={st.hSub}>One vibe, one boutique, matching fits for everyone. Up to 15% off.</Text>
        </View>
        <Icon name="chevron_right" size={22} color={MUTED} />
      </View>
    </PressScale>
  );
}

/* ------------------------------------------------------------------ trust strip */
function Trust() {
  const items = [
    { i: 'verified', t: 'Verified boutiques' },
    { i: 'checkroom', t: 'Try before you buy' },
    { i: 'lock', t: 'Escrow-safe orders' },
    { i: 'straighten', t: 'Stitched to size' },
  ];
  return (
    <View style={st.trust}>
      {items.map((x) => (
        <View key={x.t} style={st.trustI}>
          <Icon name={x.i} size={20} color={VIOLET} />
          <Text style={st.trustT}>{x.t}</Text>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ page */
export default function FreshHome() {
  const wide = useWide();
  const { width } = useWindowDimensions();
  const list = useCatalogue();
  const user = useApp((s) => s.user);
  const street = useMemo(() => list.filter((p) => p.tags.includes('Y2K Street')), [list]);
  const trending = useMemo(() => [...list].sort(byRank), [list]);
  const pad = wide ? 32 : 14;
  const cols = width >= 1200 ? 5 : wide ? 4 : width >= 700 ? 3 : 2;
  const cardW = wide ? 200 : Math.round(Math.min(168, Math.max(132, width * 0.38)));

  return (
    <Screen header={<FreshHeader />} pad={false} bg={colors.surface} maxW={wide ? 1240 : width >= 700 ? 780 : 560}>
      <View style={{ paddingHorizontal: pad, paddingTop: wide ? 12 : 4 }}>
        <CategoryLine />
        <View style={{ marginTop: wide ? 6 : 12 }}><GenZHero /></View>
        <View style={{ marginTop: 20 }}><StoryRow pad={pad} /></View>
        <View style={{ marginTop: 26 }}><NewDoors /></View>
        <View style={{ marginTop: 26 }}><ForYou /></View>

        <FadeInUp delay={60} style={{ marginTop: 24 }}><PromoBanner /></FadeInUp>
        <FadeInUp delay={80} style={st.sec}><CoverflowDeck /></FadeInUp>
        {wide ? null : <FadeInUp><View style={st.catBox}><CategoryCircles /></View></FadeInUp>}

        <FadeInUp delay={100} style={st.sec}><QuickActions /></FadeInUp>

        <FadeInUp delay={140} style={st.sec}><Deals cardW={cardW} /></FadeInUp>

        <FadeInUp delay={150} style={st.sec}><SwipeStack /></FadeInUp>
        <FadeInUp delay={160} style={st.sec}><FitSpinner /></FadeInUp>

        {street.length ? (
          <FadeInUp delay={170} style={st.sec}>
            <Heading title="The Y2K street drop" sub="Patent, washed denim and bandana prints" more={goShop({ q: 'Y2K' })} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
              {street.map((p) => (
                <View key={p.id}>
                  <MiniCard p={p} w={cardW} />
                  <View style={st.newTag}><Text style={st.newTagT}>NEW</Text></View>
                </View>
              ))}
            </ScrollView>
          </FadeInUp>
        ) : null}

        <Budget />

        <StudioCard />

        <FadeInUp delay={200} style={st.sec}>
          <Heading title={user ? `Handpicked for ${user.name.split(' ')[0]}` : 'Handpicked'} sub="Good places to start" more={goShop()} />
          <View style={st.grid}>
            {trending.slice(0, cols * 2).map((p) => (
              <View key={p.id} style={{ width: `${100 / cols}%`, padding: 5 }}><ProductCard p={p} /></View>
            ))}
          </View>
        </FadeInUp>

        <SquadCard />

        <BoutiqueRow />

        <Trust />

        {wide ? null : (
          <View style={st.foot}>
            <Text style={st.footBrand}>dressmate</Text>
            <Text style={st.footS}>Try it, design it, get it stitched.</Text>
            <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 12 }}>
              {[['Wishlist', '/wishlist'], ['Planner', '/planner'], ['Lookbook', '/lookbook'], ['Boutiques', '/ateliers'], ['Explore', '/explore'], ['Orders', '/orders'], ['Wallet', '/wallet'], ['Get it stitched', '/custom/request'], ['Account', '/(tabs)/profile']].map(([l, h]) => (
                <Pressable key={l} onPress={() => router.push(h as never)} style={st.footLink}><Text style={st.footLinkT}>{l}</Text></Pressable>
              ))}
            </Row>
          </View>
        )}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: LINE },
  mono: { width: 34, height: 34, borderRadius: 10, backgroundColor: pal.lilac, alignItems: 'center', justifyContent: 'center' },
  word: { fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.8, color: INK },
  hBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  cnt: { position: 'absolute', top: 2, right: 1, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: CORAL, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1.5, borderColor: '#FFFFFF' },
  cntT: { color: '#fff', fontSize: 9, fontFamily: fonts.bodyBold },
  search: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surfaceLow, borderRadius: 12, paddingLeft: 14, paddingRight: 6, height: 46, borderWidth: 1, borderColor: LINE },
  searchT: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: MUTED },
  searchDiv: { width: 1, height: 22, backgroundColor: LINE },
  cam: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },

  catBox: { backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 8, paddingHorizontal: 10, marginTop: 10, borderWidth: 1, borderColor: LINE },

  banner: { borderRadius: 18, overflow: 'hidden', backgroundColor: VIOLET },
  bArt: { position: 'absolute', right: 0, top: 0, bottom: 0, flexDirection: 'row' },
  bImg: { flex: 1, borderRadius: 14, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.18)' },
  bText: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center' },
  bKick: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  bKickT: { fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.2 },
  bTitle: { fontFamily: fonts.display, letterSpacing: -0.6, marginTop: 8 },
  bOffer: { fontFamily: fonts.bodySemi, marginTop: 6, opacity: 0.95 },
  bCta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 14, height: 34, borderRadius: 17, marginTop: 12 },
  bCtaT: { fontFamily: fonts.bodyBold, fontSize: 12.5 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#D3D4DD' },
  dotOn: { width: 20, backgroundColor: VIOLET },

  quick: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 14, borderWidth: 1, borderColor: LINE },
  qIc: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  qT: { fontFamily: fonts.bodySemi, fontSize: 12, color: INK },
  qS: { fontFamily: fonts.body, fontSize: 10.5, color: MUTED, marginTop: 1 },

  sec: { marginTop: 24 },
  h: { fontFamily: fonts.headExtra, fontSize: 19, color: INK, letterSpacing: -0.4 },
  hSub: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, marginTop: 2 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 1, paddingLeft: 10, paddingRight: 4, height: 30, borderRadius: 15, backgroundColor: colors.primarySoft },
  moreT: { fontFamily: fonts.bodySemi, fontSize: 12, color: VIOLET },

  dealBox: { backgroundColor: '#FFF1F4', borderRadius: 18, padding: 14, paddingBottom: 12 },
  clock: { backgroundColor: CORAL, borderRadius: 6, minWidth: 26, paddingHorizontal: 4, height: 24, alignItems: 'center', justifyContent: 'center' },
  clockT: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: '#fff', fontVariant: ['tabular-nums'] },

  newTag: { position: 'absolute', right: 8, top: 8, backgroundColor: LIME, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  newTagT: { fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 0.8, color: INK },

  bandGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  band: { borderRadius: 14, paddingVertical: 16, paddingHorizontal: 12 },
  bandT: { fontFamily: fonts.headExtra, fontSize: 15, color: INK, letterSpacing: -0.4 },
  bandN: { fontFamily: fonts.bodyMedium, fontSize: 12, color: VIOLET },

  studio: { borderRadius: 20, padding: 18, overflow: 'hidden' },
  studioT: { fontFamily: fonts.display, color: '#FFFFFF', letterSpacing: -0.8, marginTop: 10 },
  studioS: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 19, color: 'rgba(255,255,255,0.8)', marginTop: 6, maxWidth: 520 },
  sChip: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  sChipT: { fontFamily: fonts.bodySemi, fontSize: 11.5, color: '#FFFFFF' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },

  squad: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: LINE },
  squadT: { fontFamily: fonts.headExtra, fontSize: 15.5, color: INK },

  trust: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 24, backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 14, borderWidth: 1, borderColor: LINE },
  trustI: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  trustT: { fontFamily: fonts.bodyMedium, fontSize: 11, color: INK, textAlign: 'center' },

  foot: { marginTop: 24, marginBottom: 8, backgroundColor: INK, borderRadius: 18, padding: 18 },
  footBrand: { fontFamily: fonts.display, fontSize: 28, color: LIME, letterSpacing: -1.2 },
  footS: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  footLink: { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  footLinkT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: '#fff' },
});
