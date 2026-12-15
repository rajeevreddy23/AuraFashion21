/**
 * More store-style banners, in the manner of the big Indian fashion stores:
 * - SplitBanners: two half-width hero banners side by side (stacked on small phones)
 * - OfferTags: a row of offer tags that jump straight into the shop with a filter
 * - SpotlightBanner: one wide editorial banner for the category with today's biggest price drop
 * Classic draws them in soft couture tones; Gen-Z draws them as pastel stickers with ink outlines.
 * Every offer line is worked out from the real catalogue (prices and MRPs). Nothing is a made-up coupon.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BW, colors, EDGE, fonts, GENZ, pal, sticker } from '@/theme';
import { Row } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { PressScale } from '@/components/anim';
import { Photo } from '@/components/Photo';
import { useWide } from '@/components/Nav';
import { rupee } from '@/config/pricing';
import { IMAGES } from '@/data/images';
import { Product } from '@/data/mock';
import { off, PRICE_BANDS, useCatalogue } from './StoreFront';

const INK = GENZ ? '#24131F' : colors.onSurface;
const MUTED = colors.onSurfaceVariant;
const ACCENT = GENZ ? pal.hot : colors.maroon;
const hasPhoto = (p: Product) => !!IMAGES[p.image] || /^https?:/.test(p.image);
const goShop = (params?: Record<string, string>) => () => router.push(params ? { pathname: '/(tabs)/shop', params } : '/(tabs)/shop');
const firstPhoto = (l: Product[], skip = 0) => (l.filter(hasPhoto)[skip] ?? l.filter(hasPhoto)[0] ?? l[0])?.image;
const bestOff = (l: Product[]) => l.reduce((m, p) => Math.max(m, off(p)), 0);
const lowest = (l: Product[]) => (l.length ? Math.min(...l.map((p) => p.price)) : 0);

/* ------------------------------------------------------------------ two half banners */
type Half = { id: string; kicker: string; title: string; tag: string; img?: string; tone: readonly [string, string]; sticker: string; go: () => void };

function useHalves(): Half[] {
  const list = useCatalogue();
  return useMemo(() => {
    const out: Half[] = [];
    const cheap = list.filter((p) => p.price <= 1999);
    if (cheap.length) out.push({ id: 'budget', kicker: GENZ ? 'pocket-friendly' : 'THE BUDGET EDIT', title: GENZ ? 'under ₹1,999' : 'Under ₹1,999', tag: `${cheap.length} styles`, img: firstPhoto(cheap), tone: ['#1B1B1D', '#3A3A3E'], sticker: pal.butter, go: goShop({ band: 'u2' }) });
    const top = [...list].filter((p) => p.rating >= 4.8).sort((a, b) => b.reviews - a.reviews);
    if (top.length) out.push({ id: 'top', kicker: GENZ ? 'everyone loves' : 'TOP RATED', title: GENZ ? 'rated 4.8★ +' : 'Rated 4.8★ and above', tag: `${top.length} styles`, img: firstPhoto(top, 1), tone: ['#2A0A10', '#5E1A26'], sticker: pal.bubble, go: goShop() });
    const drops = [...list].filter((p) => off(p) >= 25);
    if (drops.length) out.push({ id: 'drop', kicker: GENZ ? 'price drop alert' : 'PRICE DROP', title: GENZ ? `up to ${bestOff(drops)}% off` : `Up to ${bestOff(drops)}% off`, tag: `From ${rupee(lowest(drops))}`, img: firstPhoto(drops, 2), tone: ['#0B2A22', '#184A3B'], sticker: pal.mint, go: goShop() });
    return out.slice(0, 2);
  }, [list]);
}

export function SplitBanners() {
  const halves = useHalves();
  const wide = useWide();
  const { width } = useWindowDimensions();
  if (halves.length < 2) return null;
  const stack = !wide && width < 360;
  return (
    <View style={[st.sec, { flexDirection: stack ? 'column' : 'row', gap: 12 }]}>
      {halves.map((h) => (
        <View key={h.id} style={{ flex: 1 }}>
          <PressScale onPress={h.go}>
            {GENZ ? (
              <View style={[st.zHalf, { backgroundColor: h.sticker, height: wide ? 230 : 196 }, sticker(4)]} accessibilityRole="link" accessibilityLabel={`${h.title}, ${h.tag}`}>
                <Photo src={h.img} label={h.title} style={st.zHalfImg} />
                <View style={{ padding: 12, gap: 4, flex: 1, justifyContent: 'flex-end' }}>
                  <Text style={st.zKick}>{h.kicker}</Text>
                  <Text style={st.zTitle} numberOfLines={2}>{h.title}</Text>
                  <View style={st.zTag}><Text style={st.zTagT}>{h.tag}</Text></View>
                </View>
              </View>
            ) : (
              <View style={[st.cHalf, { height: wide ? 260 : 210 }]} accessibilityRole="link" accessibilityLabel={`${h.title}, ${h.tag}`}>
                <Photo src={h.img} label={h.title} style={StyleSheet.absoluteFill} />
                <LinearGradient colors={['rgba(0,0,0,0)', h.tone[0]]} start={{ x: 0, y: 0.25 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
                <View style={st.cHalfText}>
                  <Text style={st.cKick}>{h.kicker}</Text>
                  <Text style={[st.cTitle, { fontSize: wide ? 26 : 20 }]} numberOfLines={2}>{h.title}</Text>
                  <Row gap={8} style={{ marginTop: 8 }}>
                    <View style={st.cTag}><Text style={st.cTagT}>{h.tag}</Text></View>
                    <Icon name="arrow_forward" size={16} color="#fff" />
                  </Row>
                </View>
              </View>
            )}
          </PressScale>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ offer tags */
export function OfferTags() {
  const list = useCatalogue();
  const tags = useMemo(() => {
    const out: { id: string; label: string; sub: string; icon: string; go: () => void }[] = [];
    for (const b of PRICE_BANDS) {
      const n = list.filter((p) => ('max' in b ? p.price <= b.max : p.price >= b.min)).length;
      if (n) out.push({ id: b.id, label: b.label, sub: `${n} styles`, icon: 'sell', go: goShop({ band: b.id }) });
    }
    const cats = new Map<string, Product[]>();
    for (const p of list) cats.set(p.category, [...(cats.get(p.category) ?? []), p]);
    [...cats.entries()].map(([c, l]) => ({ c, o: bestOff(l) })).filter((x) => x.o >= 10).sort((a, b) => b.o - a.o).slice(0, 4)
      .forEach((x) => out.push({ id: 'c' + x.c, label: `${x.c}`, sub: `Up to ${x.o}% off`, icon: 'local_offer', go: goShop({ cat: x.c }) }));
    return out;
  }, [list]);
  if (!tags.length) return null;
  const tones = GENZ ? [pal.bubble, pal.butter, pal.mint, pal.lilac, pal.peach, pal.sky] : ['#F6EEEC', '#F2F1EE', '#EEF1EC', '#F4F0E8'];
  return (
    <View style={st.sec}>
      <Text style={st.h}>{GENZ ? 'grab the deals' : 'Offers for you'}</Text>
      <View style={st.tagWrap}>
        {tags.map((t, k) => (
          <PressScale key={t.id} onPress={t.go}>
            <View style={[st.tag, { backgroundColor: tones[k % tones.length] }, GENZ ? [{ borderWidth: BW, borderColor: EDGE }, sticker(2)] : { borderWidth: 1, borderColor: colors.hairline }]} accessibilityRole="link" accessibilityLabel={`${t.label}, ${t.sub}`}>
              <Icon name={t.icon} size={15} color={ACCENT} />
              <View>
                <Text style={st.tagL}>{t.label}</Text>
                <Text style={st.tagS}>{t.sub}</Text>
              </View>
            </View>
          </PressScale>
        ))}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ spotlight banner */
function useEndsTonight() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  const min = Math.max(0, Math.floor((end.getTime() - now) / 60000));
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

export function SpotlightBanner() {
  const list = useCatalogue();
  const wide = useWide();
  const left = useEndsTonight();
  const pick = useMemo(() => {
    const cats = new Map<string, Product[]>();
    for (const p of list) cats.set(p.category, [...(cats.get(p.category) ?? []), p]);
    const best = [...cats.entries()].map(([c, l]) => ({ c, l, o: bestOff(l) })).sort((a, b) => b.o - a.o)[0];
    return best && best.o >= 10 ? best : null;
  }, [list]);
  if (!pick) return null;
  const imgs = pick.l.filter(hasPhoto).slice(0, wide ? 3 : 2);
  const h = wide ? 300 : 240;
  if (GENZ) {
    return (
      <PressScale onPress={goShop({ cat: pick.c })}>
        <View style={[st.sec, st.zSpot, { height: h }, sticker(5)]} accessibilityRole="link" accessibilityLabel={`${pick.c}, up to ${pick.o}% off`}>
          <View style={{ flex: 1, padding: 16, justifyContent: 'center', gap: 6 }}>
            <View style={st.zBadge}><Text style={st.zBadgeT}>today's pick</Text></View>
            <Text style={st.zSmall}>up to</Text>
            <Text style={[st.zBig, { fontSize: wide ? 56 : 42 }]}>{pick.o}%</Text>
            <Text style={st.zTitle}>off {pick.c.toLowerCase()}</Text>
            <Text style={st.zSmall}>ends in {left}</Text>
          </View>
          <View style={{ width: '48%', flexDirection: 'row' }}>
            {imgs.map((p) => <Photo key={p.id} src={p.image} label={p.title} style={{ flex: 1, borderLeftWidth: BW, borderLeftColor: EDGE }} />)}
          </View>
        </View>
      </PressScale>
    );
  }
  return (
    <PressScale onPress={goShop({ cat: pick.c })}>
      <View style={[st.sec, st.cSpot, { height: h }]} accessibilityRole="link" accessibilityLabel={`${pick.c}, up to ${pick.o}% off`}>
        <LinearGradient colors={['#0A0A0A', '#1F1416', '#3A1018']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={{ flex: 1, padding: wide ? 36 : 18, justifyContent: 'center' }}>
          <Text style={st.cKick}>THE SPOTLIGHT · ENDS IN {left.toUpperCase()}</Text>
          <Text style={[st.cTitle, { fontSize: wide ? 16 : 13, marginTop: 8, opacity: 0.85 }]}>Up to</Text>
          <Text style={[st.cBig, { fontSize: wide ? 64 : 46, lineHeight: wide ? 68 : 50 }]}>{pick.o}%</Text>
          <Text style={[st.cTitle, { fontSize: wide ? 26 : 19 }]}>off {pick.c}</Text>
          <View style={st.cCta}><Text style={st.cCtaT}>Shop the spotlight</Text><Icon name="arrow_forward" size={14} color={INK} /></View>
        </View>
        <View style={{ width: wide ? '50%' : '44%', flexDirection: 'row' }}>
          {imgs.map((p) => <Photo key={p.id} src={p.image} label={p.title} style={{ flex: 1, borderLeftWidth: 2, borderLeftColor: 'rgba(255,255,255,0.85)' }} />)}
        </View>
      </View>
    </PressScale>
  );
}

const st = StyleSheet.create({
  sec: { marginTop: 26 },
  h: { fontFamily: GENZ ? fonts.headExtra ?? fonts.bodySemi : fonts.headSemi ?? fonts.bodySemi, fontSize: 19, color: INK, marginBottom: 10 },
  // classic
  cHalf: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#111' },
  cHalfText: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14 },
  cKick: { fontFamily: fonts.bodySemi, fontSize: 10.5, letterSpacing: 1.6, color: '#FFD7DC' },
  cTitle: { fontFamily: fonts.serif, color: '#fff', marginTop: 4 },
  cTag: { backgroundColor: '#fff', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 4 },
  cTagT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: colors.maroon },
  cSpot: { borderRadius: 14, overflow: 'hidden', flexDirection: 'row' },
  cBig: { fontFamily: fonts.serif, color: '#fff', marginTop: 6 },
  cCta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#FFD7DC', paddingHorizontal: 14, height: 34, borderRadius: 17, marginTop: 14 },
  cCtaT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: INK },
  // gen-z
  zHalf: { borderRadius: 18, borderWidth: BW, borderColor: EDGE, overflow: 'hidden' },
  zHalfImg: { position: 'absolute', right: 0, top: 0, width: '52%', height: '62%', borderBottomLeftRadius: 16, borderLeftWidth: BW, borderBottomWidth: BW, borderColor: EDGE },
  zKick: { fontFamily: fonts.bodySemi, fontSize: 11.5, color: INK, opacity: 0.75 },
  zTitle: { fontFamily: fonts.headExtra ?? fonts.bodySemi, fontSize: 20, color: INK, lineHeight: 23 },
  zTag: { alignSelf: 'flex-start', backgroundColor: '#fff', borderWidth: BW, borderColor: EDGE, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginTop: 2 },
  zTagT: { fontFamily: fonts.bodySemi, fontSize: 12, color: INK },
  zSpot: { borderRadius: 20, borderWidth: BW, borderColor: EDGE, overflow: 'hidden', flexDirection: 'row', backgroundColor: pal.lilac },
  zBadge: { alignSelf: 'flex-start', backgroundColor: pal.sun, borderWidth: BW, borderColor: EDGE, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, transform: [{ rotate: '-4deg' }] },
  zBadgeT: { fontFamily: fonts.bodySemi, fontSize: 12, color: INK },
  zBig: { fontFamily: fonts.headExtra ?? fonts.bodySemi, color: pal.hot, letterSpacing: -1 },
  zSmall: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: INK, opacity: 0.8 },
  // shared
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: GENZ ? 999 : 10 },
  tagL: { fontFamily: fonts.bodySemi, fontSize: 13, color: INK },
  tagS: { fontFamily: fonts.body, fontSize: 11.5, color: MUTED },
});
