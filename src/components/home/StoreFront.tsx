/**
 * Store front blocks in the style of the big Indian fashion stores (big sliding offer banners,
 * round category photos, a running offer line, deal tiles, a deal of the day with a countdown,
 * price bands and boutiques), drawn in Dressmate's own black, white and deep red.
 * Every offer here is worked out from the real catalogue (its prices and MRPs) or is something
 * the app really does (try-on price, escrow, group discount). Nothing is a made-up coupon.
 */
import { byRank } from '@/smart/rank';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, GENZ, pal } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Marquee, PressScale } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { useWide } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { inMode, Product } from '@/data/mock';
import { rupee } from '@/config/pricing';
import { fromText, priceText, priceWithin } from '@/data/price';
import { PRICES_HIDDEN } from '@/theme/prices';
import { IMAGES } from '@/data/images';

const INK = colors.onSurface;
const MUTED = colors.onSurfaceVariant;
const RED = colors.maroon;
const LINE = colors.hairline;

export const off = (p: Product) => (p.mrp && p.price !== undefined && p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0);
const hasPhoto = (p: Product) => !!IMAGES[p.image] || /^https?:/.test(p.image);
const goShop = (params?: Record<string, string>) => () => router.push(params ? { pathname: '/(tabs)/shop', params } : '/(tabs)/shop');
const go = (href: string) => () => router.push(href as never);

/** The catalogue for the current look, best photographed and best reviewed first. */
export function useCatalogue() {
  const all = useApp((s) => s.products);
  return useMemo(() => all.filter((p) => inMode(p, GENZ)).sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)) || byRank(a, b)), [all]);
}

function bestOff(list: Product[]) {
  return list.reduce((m, p) => Math.max(m, off(p)), 0);
}
/** "Min 20% off" when every piece is discounted, otherwise "Up to 25% off", otherwise "From ₹1,299". */
function offerLine(list: Product[]) {
  if (!list.length) return '';
  const offs = list.map(off);
  const lo = Math.min(...offs);
  const hi = Math.max(...offs);
  if (lo >= 10) return `Min ${lo}% off`;
  if (hi >= 10) return `Up to ${hi}% off`;
  return fromText(list);
}
function photoFor(list: Product[], skip = 0) {
  const withPhoto = list.filter(hasPhoto);
  return (withPhoto[skip] ?? withPhoto[0] ?? list[0])?.image;
}

/* ------------------------------------------------------------------ hero offer banners */
type Promo = { id: string; kicker: string; title: string; offer: string; sub: string; cta: string; img: string; img2?: string; tone: readonly [string, string]; go: () => void };

function usePromos(): Promo[] {
  const list = useCatalogue();
  const tryFrom = useApp((s) => s.prices.quick.price);
  return useMemo(() => {
    const by = (f: (p: Product) => boolean) => list.filter(f);
    const lehenga = by((p) => p.category === 'Lehenga');
    const bridal = by((p) => p.tags.some((t) => /bridal/i.test(t)));
    const sarees = by((p) => p.category === 'Sarees');
    const blossom = by((p) => p.tags.includes('Blossom Collection'));
    const festive = by((p) => !!p.series?.startsWith('SR-'));
    const out: Promo[] = [];
    if (bridal.length || lehenga.length) {
      const l = bridal.length ? bridal : lehenga;
      out.push({ id: 'bridal', kicker: 'THE WEDDING STORE', title: 'Bridal Lehengas', offer: offerLine(l), sub: 'Zardozi, zari and velvet from verified boutiques', cta: 'Shop bridal', img: photoFor(l)!, img2: photoFor(l, 1), tone: ['#2A0509', '#6E1622'], go: goShop({ cat: 'Lehenga' }) });
    }
    if (sarees.length) out.push({ id: 'sarees', kicker: 'FESTIVE SAREE WEEK', title: 'Silk, Organza & More', offer: offerLine(sarees), sub: `${sarees.length} handpicked sarees, ready to try on`, cta: 'Shop sarees', img: photoFor(festive.length ? festive : sarees)!, img2: photoFor(sarees, 2), tone: ['#06120E', '#16382B'], go: goShop({ cat: 'Sarees' }) });
    if (blossom.length) out.push({ id: 'blossom', kicker: 'NEW ARRIVAL · DESIGN SERIES', title: 'The Blossom Collection', offer: fromText(blossom), sub: 'Embroidered organza with hand-finished florals', cta: 'Explore now', img: photoFor(blossom)!, img2: photoFor(blossom, 3), tone: ['#1A0F14', '#4A2633'], go: goShop({ q: 'Blossom' }) });
    out.push({ id: 'tryon', kicker: 'ONLY ON DRESSMATE', title: 'Try Before You Buy', offer: `Try-on from ${rupee(tryFrom)}`, sub: 'See any dress on your own photo. Pay only for a finished result.', cta: 'Try it on', img: photoFor(list, 4)!, img2: photoFor(list, 5), tone: ['#050505', '#26282C'], go: go('/tryon/share') });
    out.push({ id: 'group', kicker: 'WEDDINGS · HALDI · FESTIVALS', title: 'Family Theme Outfits', offer: 'Up to 15% off', sub: 'One colour story and one boutique for the whole family', cta: 'Plan outfits', img: photoFor(list, 6)!, img2: photoFor(list, 7), tone: ['#140D02', '#4D3410'], go: go('/group') });
    return out;
  }, [list, tryFrom]);
}

export function PromoCarousel({ compact = false, interval = 4500 }: { compact?: boolean; interval?: number }) {
  const promos = usePromos();
  const wide = useWide();
  const { width: winW } = useWindowDimensions();
  const [w, setW] = useState(0);
  const [i, setI] = useState(0);
  const ref = useRef<ScrollViewInstance>(null);
  const hold = useRef(0);
  const h = wide ? (compact ? 300 : 380) : Math.round(Math.min(compact ? 260 : 330, Math.max(compact ? 200 : 240, winW * (compact ? 0.6 : 0.78))));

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
    }, interval);
    return () => clearInterval(t);
  }, [w, promos.length, interval]);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => w && setI(Math.round(e.nativeEvent.contentOffset.x / w));

  return (
    <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))} accessibilityLabel="Offers">
      <View style={[s.bannerFrame, { height: h }]}>
        {w ? (
          <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScrollBeginDrag={() => { hold.current = Date.now() + 8000; }} onMomentumScrollEnd={onEnd} scrollEventThrottle={32}>
            {promos.map((p) => (
              <Pressable key={p.id} onPress={p.go} style={{ width: w, height: h }} accessibilityRole="link" accessibilityLabel={`${p.title}, ${p.offer}`}>
                <LinearGradient colors={p.tone} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                {/* two photos on the right, like a store's campaign banner */}
                <View style={[s.bannerArt, { width: w * (wide ? 0.5 : 0.52) }]}>
                  <Photo src={p.img} label={p.title} style={{ flex: 1 }} />
                  {p.img2 && p.img2 !== p.img && (wide || w > 420) ? <Photo src={p.img2} label={p.title} style={{ flex: 1, borderLeftWidth: 2, borderLeftColor: 'rgba(255,255,255,0.85)' }} /> : null}
                  <LinearGradient colors={[p.tone[0], 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.45, y: 0 }} style={StyleSheet.absoluteFill} />
                </View>
                <View style={[s.bannerText, { width: w * (wide ? 0.52 : 0.6), padding: wide ? 40 : 18 }]}>
                  <Text style={s.bKick}>{p.kicker}</Text>
                  <Text style={[s.bTitle, { fontSize: wide ? 40 : Math.min(30, w * 0.068), lineHeight: wide ? 44 : Math.min(34, w * 0.077) }]} numberOfLines={2}>{p.title}</Text>
                  <View style={s.bOffer}><Text style={[s.bOfferT, { fontSize: wide ? 22 : 16 }]}>{p.offer}</Text></View>
                  {compact && !wide ? null : <Text style={s.bSub} numberOfLines={2}>{p.sub}</Text>}
                  <View style={s.bCta}><Text style={s.bCtaT}>{p.cta}</Text><Icon name="arrow_forward" size={14} color={INK} /></View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>
      <Row gap={6} style={{ justifyContent: 'center', marginTop: 10 }}>
        {promos.map((p, k) => (
          <Pressable key={p.id} onPress={() => jump(k)} hitSlop={6} accessibilityLabel={`Show offer ${k + 1}`}>
            <View style={[s.dot, k === i && s.dotOn]} />
          </Pressable>
        ))}
      </Row>
    </View>
  );
}

/* ------------------------------------------------------------------ running offer line */
export function OfferTicker() {
  const list = useCatalogue();
  const [rowW, setRowW] = useState(0);
  const tryFrom = useApp((s) => s.prices.quick.price);
  const top = bestOff(list);
  const items = [
    top ? `Up to ${top}% off on the festive collection` : 'The festive collection is here',
    `Virtual try-on from ${rupee(tryFrom)}`,
    'Custom stitching with escrow-safe payments',
    'Family theme outfits up to 15% off',
    'Handcrafted by verified boutiques',
  ];
  return (
    <View style={s.ticker}>
      <Marquee width={rowW} speed={34}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 28, paddingRight: 28 }} onLayout={(e) => { const w = Math.round(e.nativeEvent.layout.width); if (w && w !== rowW) setRowW(w); }}>
          {items.map((t) => (
            <Row key={t} gap={8}>
              <Icon name="local_offer" size={13} color={GENZ ? '#FFD7DC' : '#C9CDD4'} />
              <Text style={s.tickerT}>{t}</Text>
            </Row>
          ))}
        </View>
      </Marquee>
    </View>
  );
}

/* ------------------------------------------------------------------ round category photos */
const CATS_CLASSIC = [
  { label: 'All', cat: 'All' }, { label: 'Sarees', cat: 'Sarees' }, { label: 'Lehengas', cat: 'Lehenga' }, { label: 'Sharara', cat: 'Sharara' }, { label: 'Anarkali', cat: 'Anarkali' },
  { label: 'Kurtis', cat: 'Kurtis' }, { label: 'Salwar', cat: 'Salwar' }, { label: 'Gowns', cat: 'Gowns' }, { label: 'Indo-western', cat: 'Indo-western' }, { label: 'Men', cat: 'Menswear' }, { label: 'Winter', cat: 'Winter Wear' }, { label: 'Blouses', cat: 'Blouses' },
];
const CATS_GENZ = [
  { label: 'All', cat: 'All' }, { label: 'Street', cat: 'Streetwear' }, { label: 'Co-ords', cat: 'Co-ords' }, { label: 'Festival', cat: 'Festival Sets' }, { label: 'Active', cat: 'Activewear' },
  { label: 'Academia', cat: 'Dark Academia' }, { label: 'Grunge', cat: 'Grunge Layers' }, { label: 'Pant Sets', cat: 'Pant Sets' }, { label: 'Crop Tops', cat: 'Crop Tops' },
  { label: 'Bodycon', cat: 'Bodycon' }, { label: 'Jumpsuits', cat: 'Jumpsuits' }, { label: 'Dresses', cat: 'Dresses' }, { label: 'Gowns', cat: 'Gowns' }, { label: 'Winter', cat: 'Winter Wear' }, { label: 'Fusion', cat: 'Indo-western' }, { label: 'Men', cat: 'Menswear' },
  { label: 'Lehenga', cat: 'Lehenga' }, { label: 'Sarees', cat: 'Sarees' }, { label: 'Kurtis', cat: 'Kurtis' },
];
const RINGS = GENZ ? [pal.bubble, pal.lilac, pal.butter, pal.mint, pal.peach, pal.sky] : ['#F3EDE6', '#EFE9EE', '#EAEFEC', '#F1ECE4', '#ECEDF1', '#F4ECEC'];

/** Round photo for each category. With onPick it filters in place (shop page); without it opens the shop. */
export function CategoryCircles({ active, onPick }: { active?: string; onPick?: (cat: string) => void }) {
  const list = useCatalogue();
  const wide = useWide();
  const { width } = useWindowDimensions();
  const size = wide ? 92 : Math.round(Math.min(78, Math.max(60, width * 0.17)));
  const cats = (GENZ ? CATS_GENZ : CATS_CLASSIC).map((c) => ({ ...c, img: c.cat === 'All' ? photoFor(list, 3) : photoFor(list.filter((p) => p.category === c.cat)), n: c.cat === 'All' ? list.length : list.filter((p) => p.category === c.cat).length }));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: wide ? 22 : 14, paddingVertical: 6, paddingRight: 8 }}>
      {cats.filter((c) => c.n > 0 || c.cat === 'All').map((c, k) => {
        const on = active === c.cat;
        return (
          <Pressable key={c.cat} onPress={onPick ? () => onPick(c.cat) : goShop(c.cat === 'All' ? undefined : { cat: c.cat })} style={{ width: size + 6, alignItems: 'center' }} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={c.label}>
            <View style={[s.ring, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2, borderColor: on ? INK : 'transparent' }]}>
              <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: RINGS[k % RINGS.length] }}>
                <Photo src={c.img} label={c.label} style={{ width: size, height: size * 1.9 }} />
              </View>
            </View>
            <Text style={[s.catT, on && { fontFamily: fonts.bodySemi, color: INK }]} numberOfLines={1}>{c.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ section heading */
export function StoreHeading({ title, sub, more, moreLabel = 'View all', dark = false }: { title: string; sub?: string; more?: () => void; moreLabel?: string; dark?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={[s.h, dark && { color: '#fff' }]}>{title}</Text>
        {sub ? <Text style={[s.hSub, dark && { color: 'rgba(255,255,255,0.7)' }]}>{sub}</Text> : null}
      </View>
      {more ? (
        <Pressable onPress={more} style={[s.more, dark && { backgroundColor: '#fff' }]} accessibilityRole="link" accessibilityLabel={`${moreLabel}: ${title}`}>
          <Text style={s.moreT}>{moreLabel}</Text>
          <Icon name="chevron_right" size={16} color={INK} />
        </Pressable>
      ) : null}
    </Row>
  );
}

/* ------------------------------------------------------------------ deal tiles (2 x 2 on phones) */
export function DealTiles() {
  const list = useCatalogue();
  const wide = useWide();
  const tiles = useMemo(() => {
    const cats = (GENZ ? CATS_GENZ : CATS_CLASSIC).filter((c) => c.cat !== 'All');
    return cats
      .map((c) => ({ ...c, items: list.filter((p) => p.category === c.cat) }))
      .filter((c) => c.items.length > 0)
      .sort((a, b) => Number(b.items.some(hasPhoto)) - Number(a.items.some(hasPhoto)) || bestOff(b.items) - bestOff(a.items))
      .slice(0, wide ? 4 : 4)
      .map((c) => ({ label: c.label, cat: c.cat, line: offerLine(c.items), img: photoFor(c.items) }));
  }, [list, wide]);
  return (
    <View style={s.dealBox}>
      <StoreHeading title={PRICES_HIDDEN ? 'Shop by type' : 'Deals for you'} sub={PRICES_HIDDEN ? 'Every kind of fit in the drop' : "Picked from today's prices"} more={goShop()} />
      <View style={s.dealGrid}>
        {tiles.map((t) => (
          <View key={t.cat} style={{ width: wide ? '25%' : '50%', padding: 5 }}>
            <PressScale onPress={goShop({ cat: t.cat })}>
              <View style={s.dealTile}>
                <Photo src={t.img} label={t.label} style={{ width: '100%', aspectRatio: 0.9 }} />
                <View style={{ padding: 8 }}>
                  <Text style={s.dealL} numberOfLines={1}>{t.label}</Text>
                  <Text style={s.dealO}>{t.line}</Text>
                </View>
              </View>
            </PressScale>
          </View>
        ))}
      </View>
    </View>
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

/** A small product card in the store style: photo, % off tag, price, MRP and rating. */
export function MiniCard({ p, w }: { p: Product; w: number }) {
  const o = off(p);
  return (
    <PressScale onPress={() => router.push(`/product/${p.id}`)}>
      <View style={[s.mini, { width: w }]}>
        <Photo src={p.image} label={p.title} style={{ width: w, height: w * 1.3 }}>
          {o ? <View style={s.offTag}><Text style={s.offTagT}>{o}% OFF</Text></View> : null}
        </Photo>
        <View style={{ padding: 8, gap: 2 }}>
          <Text style={s.miniB} numberOfLines={1}>{p.boutique}</Text>
          <Text style={s.miniT} numberOfLines={1}>{p.title}</Text>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Text style={s.miniP}>{priceText(p)}</Text>
            {off(p) ? <Text style={s.miniM}>{rupee(p.mrp!)}</Text> : null}
          </Row>
          <Row gap={4}>
            {p.rating && p.reviews ? (
              <>
                <View style={s.rate}><Text style={s.rateT}>{p.rating.toFixed(1)}</Text><Icon name="star" size={10} color="#fff" /></View>
                <Text style={s.rateN}>({p.reviews >= 1000 ? `${(p.reviews / 1000).toFixed(1)}k` : p.reviews})</Text>
              </>
            ) : null}
          </Row>
        </View>
      </View>
    </PressScale>
  );
}

export function DealOfTheDay() {
  const list = useCatalogue();
  const wide = useWide();
  const { width } = useWindowDimensions();
  const [hh, mm, ss] = useCountdown();
  const deals = useMemo(() => [...list].filter((p) => off(p) > 0).sort((a, b) => off(b) - off(a) || byRank(a, b)).slice(0, 10), [list]);
  if (!deals.length) return null;
  const w = wide ? 200 : Math.round(Math.min(170, Math.max(132, width * 0.38)));
  return (
    <LinearGradient colors={['#0B0B0B', '#1E1416', '#3A1018']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.dotd}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <View>
          <Text style={[s.h, { color: '#fff' }]}>Deal of the Day</Text>
          <Text style={[s.hSub, { color: 'rgba(255,255,255,0.7)' }]}>Biggest price drops in the store today</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityLabel={`Ends in ${hh} hours ${mm} minutes`}>
          <Icon name="schedule" size={15} color="#FFD7DC" />
          {[hh, mm, ss].map((n, k) => (
            <Row key={k} gap={4}>
              <View style={s.clock}><Text style={s.clockT}>{n}</Text></View>
              {k < 2 ? <Text style={{ color: '#fff', fontFamily: fonts.bodySemi }}>:</Text> : null}
            </Row>
          ))}
        </View>
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
        {deals.map((p) => <MiniCard key={p.id} p={p} w={w} />)}
      </ScrollView>
    </LinearGradient>
  );
}

/* ------------------------------------------------------------------ product rail */
export function ProductRail({ title, sub, items, more }: { title: string; sub?: string; items: Product[]; more?: () => void }) {
  const wide = useWide();
  const { width } = useWindowDimensions();
  if (!items.length) return null;
  const w = wide ? 200 : Math.round(Math.min(170, Math.max(132, width * 0.38)));
  return (
    <View style={s.sec}>
      <StoreHeading title={title} sub={sub} more={more} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
        {items.map((p) => <MiniCard key={p.id} p={p} w={w} />)}
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ price bands */
const BANDS: { id: string; label: string; min?: number; max?: number }[] = [
  { id: 'u2', label: 'Under ₹1,999', max: 1999 },
  { id: 'u5', label: 'Under ₹4,999', max: 4999 },
  { id: 'u10', label: 'Under ₹9,999', max: 9999 },
  { id: 'p10', label: '₹10,000 & above', min: 10000 },
];
export const PRICE_BANDS = PRICES_HIDDEN ? [] : BANDS;

export function PriceBands() {
  const list = useCatalogue();
  const bands = PRICE_BANDS.map((b) => ({ ...b, n: list.filter((p) => priceWithin(p, b)).length })).filter((b) => b.n > 0);
  if (!bands.length) return null;
  return (
    <View style={s.sec}>
      <StoreHeading title="Shop by budget" />
      <Row gap={10} style={{ flexWrap: 'wrap' }}>
        {bands.map((b, k) => (
          <PressScale key={b.id} onPress={goShop({ band: b.id })}>
            <LinearGradient colors={k % 2 ? ['#F8E9E9', '#F3DADD'] : ['#F4F3EF', '#E9E7E2']} style={s.band}>
              <Text style={s.bandT}>{b.label}</Text>
              <Text style={s.bandN}>{b.n} styles</Text>
            </LinearGradient>
          </PressScale>
        ))}
      </Row>
    </View>
  );
}

/* ------------------------------------------------------------------ boutiques */
export function BoutiqueRow() {
  const list = useCatalogue();
  const shops = useMemo(() => {
    const m = new Map<string, { name: string; n: number; img?: string; best: number }>();
    for (const p of list) {
      const cur = m.get(p.boutique) ?? { name: p.boutique, n: 0, img: undefined, best: 0 };
      cur.n += 1;
      if (!cur.img && hasPhoto(p)) cur.img = p.image;
      cur.best = Math.max(cur.best, off(p));
      m.set(p.boutique, cur);
    }
    return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  }, [list]);
  if (shops.length < 2) return null;
  return (
    <View style={s.sec}>
      <StoreHeading title="Top boutiques" sub="Verified ateliers on Dressmate" more={go('/ateliers')} moreLabel="All ateliers" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
        {shops.map((b) => (
          <PressScale key={b.name} onPress={goShop({ q: b.name })}>
            <View style={s.shop}>
              <Photo src={b.img} label={b.name} style={{ width: 150, height: 96 }} />
              <View style={s.shopLogo}><Text style={s.shopLogoT}>{b.name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase()}</Text></View>
              <View style={{ padding: 10, paddingTop: 22 }}>
                <Text style={s.shopN} numberOfLines={1}>{b.name}</Text>
                <Text style={s.shopS}>{b.best ? `Up to ${b.best}% off` : `${b.n} styles`}</Text>
              </View>
            </View>
          </PressScale>
        ))}
      </ScrollView>
    </View>
  );
}

/* ------------------------------------------------------------------ service promises */
export function ServiceRow() {
  const items = [
    { i: 'verified', t: 'Verified boutiques' },
    { i: 'checkroom', t: 'Try before you buy' },
    { i: 'lock', t: 'Escrow-safe orders' },
    { i: 'straighten', t: 'Stitched to measure' },
  ];
  return (
    <View style={s.service}>
      {items.map((x) => (
        <View key={x.t} style={s.serviceI}>
          <Icon name={x.i} size={20} color={RED} />
          <Text style={s.serviceT}>{x.t}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  sec: { marginTop: 26 },
  bannerFrame: { borderRadius: 14, overflow: 'hidden', backgroundColor: colors.night },
  bannerArt: { position: 'absolute', right: 0, top: 0, bottom: 0, flexDirection: 'row' },
  bannerText: { position: 'absolute', left: 0, top: 0, bottom: 0, justifyContent: 'center' },
  bKick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 1.6, color: '#FFD7DC' },
  bTitle: { fontFamily: fonts.serif, color: '#fff', marginTop: 6 },
  bOffer: { alignSelf: 'flex-start', backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 5, marginTop: 10, borderRadius: 4 },
  bOfferT: { fontFamily: fonts.headExtra ?? fonts.bodySemi, color: RED, letterSpacing: 0.2 },
  bSub: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 17, color: 'rgba(255,255,255,0.82)', marginTop: 8 },
  bCta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#FFD7DC', paddingHorizontal: 14, height: 34, borderRadius: 17, marginTop: 12 },
  bCtaT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: INK },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.outlineVariant },
  dotOn: { width: 20, backgroundColor: INK },
  ticker: { backgroundColor: GENZ ? RED : '#111113', paddingVertical: 9, overflow: 'hidden' },
  tickerT: { fontFamily: fonts.bodySemi, fontSize: 12, color: '#fff', letterSpacing: 0.3 },
  ring: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  catT: { fontFamily: fonts.bodyMedium, fontSize: 12, color: MUTED, marginTop: 6, textAlign: 'center' },
  h: GENZ ? { fontFamily: fonts.headSemi ?? fonts.bodySemi, fontSize: 19, color: INK, letterSpacing: -0.2 } : { fontFamily: fonts.serif, fontSize: 25, lineHeight: 29, color: INK },
  hSub: { fontFamily: fonts.body, fontSize: 12.5, color: MUTED, marginTop: 2 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colors.surfaceLow, paddingLeft: 12, paddingRight: 6, height: 30, borderRadius: 15 },
  moreT: { fontFamily: fonts.bodySemi, fontSize: 12, color: INK },
  dealBox: { marginTop: 26, backgroundColor: GENZ ? '#FBF4F1' : '#F4F2EE', borderRadius: 14, padding: 12, paddingBottom: 8 },
  dealGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  dealTile: { backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: LINE },
  dealL: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: MUTED },
  dealO: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: INK, marginTop: 1 },
  dotd: { marginTop: 26, borderRadius: 14, padding: 14 },
  clock: { backgroundColor: '#fff', borderRadius: 4, minWidth: 26, paddingHorizontal: 4, height: 24, alignItems: 'center', justifyContent: 'center' },
  clockT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: RED, fontVariant: ['tabular-nums'] },
  mini: { backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: LINE },
  offTag: { position: 'absolute', left: 0, top: 10, backgroundColor: RED, paddingHorizontal: 7, paddingVertical: 3, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  offTagT: { fontFamily: fonts.bodySemi, fontSize: 10.5, color: '#fff' },
  miniB: { fontFamily: fonts.bodySemi, fontSize: 11.5, color: INK },
  miniT: { fontFamily: fonts.body, fontSize: 12, color: MUTED },
  miniP: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
  miniM: { fontFamily: fonts.body, fontSize: 11.5, color: colors.outline, textDecorationLine: 'line-through' },
  rate: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#1E7B4F', borderRadius: 3, paddingHorizontal: 4, paddingVertical: 1 },
  rateT: { fontFamily: fonts.bodySemi, fontSize: 10.5, color: '#fff' },
  rateN: { fontFamily: fonts.body, fontSize: 10.5, color: colors.outline },
  band: { width: 158, paddingVertical: 14, paddingHorizontal: 14, borderRadius: 10 },
  bandT: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: INK },
  bandN: { fontFamily: fonts.body, fontSize: 12, color: MUTED, marginTop: 2 },
  shop: { width: 150, backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: LINE },
  shopLogo: { position: 'absolute', left: 10, top: 78, width: 36, height: 36, borderRadius: 18, backgroundColor: INK, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shopLogoT: { fontFamily: fonts.bodySemi, fontSize: 12, color: '#fff' },
  shopN: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK },
  shopS: { fontFamily: fonts.bodyMedium, fontSize: 12, color: RED, marginTop: 2 },
  service: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 22, borderTopWidth: 1, borderBottomWidth: 1, borderColor: LINE, paddingVertical: 12 },
  serviceI: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  serviceT: { fontFamily: fonts.bodyMedium, fontSize: 11, color: INK, textAlign: 'center' },
});
