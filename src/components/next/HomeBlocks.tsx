/** Home page blocks for the newer features, and the category line for laptops. */
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, FRESH, GENZ, pal } from '@/theme';

import { MiniCard, useCatalogue } from '@/components/home/StoreFront';
import { useWide } from '@/components/Nav';
import { FAMILY_INFO, Family } from '@/smart/colour';
import { picksFor, profileOf } from '@/smart/taste';
import { countdown, sorted } from '@/smart/planner';
import { SHOP_CATS } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { PRICES_HIDDEN } from '@/theme/prices';
import { useShop } from '@/store/useShop';
import { FromTop, hasCut, Head, Jharokha, Pinned, WallTone } from './kit';

/** Categories in one line under the laptop menu, the way a shop's own site has them. */
export function CategoryLine() {
  const cats = SHOP_CATS[GENZ ? 'genz' : 'classic'].filter((c) => c !== 'All');
  if (!useWide()) return null;
  return (
    <View style={s.line}>
      {cats.slice(0, 10).map((c) => (
        <Pressable key={c} onPress={() => router.push({ pathname: '/(tabs)/shop', params: { cat: c } })} style={(st) => [s.lineI, (st as { hovered?: boolean }).hovered && { borderBottomColor: colors.primary }]} accessibilityRole="link"><Text style={s.lineT}>{c}</Text></Pressable>
      ))}
    </View>
  );
}

function Tile({ tone, title, text, href, h, flex = 1, art }: { tone: WallTone; title: string; text: string; href: string; h: number; flex?: number; art: React.ReactNode }) {
  return (
    <Pressable onPress={() => router.push(href as never)} accessibilityRole="link" accessibilityLabel={`${title}. ${text}`} style={({ pressed }) => [s.tile, { flex, height: h, backgroundColor: tone.bg, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      {art}
      <View style={{ position: 'absolute', left: 18, right: 14, top: 16, pointerEvents: 'none' }}>
        <Text style={[s.tT, { color: tone.fg }]}>{title}</Text>
        <Text style={[s.tS, { color: tone.fg }]}>{text}</Text>
      </View>
    </Pressable>
  );
}

/** Four doors into the new features. Each one shows a piece of the real thing. */
export function NewDoors() {
  const wide = useWide();
  const list = useCatalogue();
  const taste = useShop((x) => x.taste);
  const plan = useShop((x) => x.plan);
  const profile = useMemo(() => profileOf(list, taste), [list, taste]);
  const next = sorted(plan.events).find((e) => countdown(e.date) !== 'Done');
  const tones: WallTone[] = GENZ
    ? [{ bg: FRESH ? '#CDBBFF' : pal.lilac, fg: '#14141F' }, { bg: '#FFD95A', fg: '#14141F' }, { bg: '#14141F', fg: '#C8F53B' }, { bg: '#FFB3C7', fg: '#14141F' }]
    : [{ bg: '#EADFD0', fg: '#241317' }, { bg: '#6E1622', fg: '#F7E3C3' }, { bg: '#0D3A30', fg: '#F0DDB4' }, { bg: '#E3D3DF', fg: '#2A1030' }];
  const drops = list.filter((p) => hasCut(p.image));
  const h = wide ? 330 : 264;
  const cards = GENZ ? [drops[3]?.image, drops[9]?.image, drops[14]?.image] : ['rosegold-crystal-front', 'purple-silk-front', 'emerald-zardozi-front'];
  const mini = (src: string | undefined, i: number, bg: string) => src ? (
    <View key={i} style={[s.mini, { transform: [{ rotate: `${(i - 1) * 9}deg` }, { translateX: (i - 1) * (wide ? 62 : 38) }, { translateY: Math.abs(i - 1) * 12 }], zIndex: i === 1 ? 2 : 1, width: wide ? 124 : 88, height: wide ? 172 : 122 }]}>
      {hasCut(src) ? <Pinned src={src} bg={bg} style={{ flex: 1 }} /> : <FromTop src={src} ratio={src.startsWith('emerald') ? 1.939 : 2.37} />}
    </View>
  ) : null;
  const match = (
    <Tile key="m" flex={wide ? 1.35 : 1} h={h} tone={tones[0]} title={profile ? profile.name : GENZ ? 'Swipe your style' : 'Find your style'} text={profile ? 'See what suits you today' : 'Yes or no, we learn'} href="/match"
      art={<View style={s.fan}>{cards.map((c, i) => mini(c, i, ['#FFB3C7', '#C8F53B', '#9ED8FF'][i]))}</View>} />
  );
  const days = plan.events.length ? sorted(plan.events).slice(0, 3).map((e) => e.name) : GENZ ? ['Haldi', 'Sangeet', 'Big day'] : ['Mehendi', 'Sangeet', 'Wedding'];
  const planner = (
    <Tile key="p" h={h} tone={tones[1]} title={next ? `${next.name}: ${countdown(next.date).toLowerCase()}` : GENZ ? 'Plan every fit' : 'Plan the wedding'} text={next ? 'Open your plan' : PRICES_HIDDEN ? 'Dates and outfits' : 'Dates, outfits and budget'} href="/planner"
      art={<View style={{ position: 'absolute', left: 18, right: 18, bottom: 18, gap: 7 }}>{days.map((d, i) => <View key={d + i} style={[s.dayRow, { backgroundColor: GENZ ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.12)' }]}><View style={[s.dayDot, { backgroundColor: ['#3E7A45', '#8A3FA0', GENZ ? '#E0245A' : '#E3C48A'][i] }]} /><Text style={[s.dayT, { color: tones[1].fg }]} numberOfLines={1}>{d}</Text></View>)}</View>} />
  );
  const fam: Family[] = ['red', 'yellow', 'green', 'blue', 'purple', 'pink', 'metallic', 'black'];
  const search = (
    <Tile key="s" h={h} tone={tones[2]} title="Just ask" text={GENZ ? (PRICES_HIDDEN ? '“black co-ords for a party”' : '“black co-ords under 3000”') : '“red saree for a wedding”'} href="/search"
      art={<View style={s.dots}>{fam.map((f) => <View key={f} style={{ width: wide ? 44 : 30, height: wide ? 44 : 30, borderRadius: 22, backgroundColor: FAMILY_INFO[f].swatch, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }} />)}</View>} />
  );
  const poster = (
    <Tile key="c" flex={wide ? 1.15 : 1} h={h} tone={tones[3]} title="Look cards" text={GENZ ? 'Post it before you wear it' : 'Eight templates to share a look'} href="/lookcard"
      art={<View style={{ position: 'absolute', right: wide ? 26 : 14, bottom: -14, transform: [{ rotate: '5deg' }] }}>{GENZ ? <View style={{ width: wide ? 150 : 102, height: wide ? 212 : 146, backgroundColor: '#5B2EFF', borderRadius: 8, overflow: 'hidden' }}><Pinned src={drops[6]?.image} bg="#C8F53B" style={{ flex: 1 }} /><Text style={s.posterT}>Outfit sorted</Text></View> : <Jharokha w={wide ? 150 : 102} h={wide ? 216 : 148} wall="#371044"><FromTop src="purple-silk-front" ratio={2.433} /></Jharokha>}</View>} />
  );
  return wide ? <View style={{ flexDirection: 'row', gap: 14 }}>{match}{planner}{search}{poster}</View> : <View style={{ gap: 12 }}><View style={{ flexDirection: 'row', gap: 12 }}>{match}{planner}</View><View style={{ flexDirection: 'row', gap: 12 }}>{search}{poster}</View></View>;
}

/** Ranked by the shopper's own likes and saves; before there are any, shows what they looked at last. */
export function ForYou() {
  const list = useCatalogue();
  const wide = useWide();
  const taste = useShop((x) => x.taste);
  const recent = useShop((x) => x.recent);
  const wish = useApp((x) => x.wishlist);
  const picks = useMemo(() => picksFor(list, { likes: [...new Set([...taste.likes, ...wish])], passes: taste.passes }, 14), [list, taste, wish]);
  const seen = useMemo(() => recent.flatMap((id) => list.find((p) => p.id === id) ?? []).slice(0, 14), [recent, list]);
  const w = wide ? 210 : 152;
  const rail = (items: typeof list) => <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>{items.map((p) => <MiniCard key={p.id} p={p} w={w} />)}</ScrollView>;
  if (!picks.length && !seen.length) return null;
  return (
    <View style={{ gap: 30 }}>
      {picks.length ? <View><Head title={GENZ ? 'So you' : 'Chosen for you'} sub="From what you liked and saved" more={() => router.push('/match')} moreLabel="Tune it" />{rail(picks)}</View> : null}
      {seen.length > 1 ? <View><Head title="Pick up where you left off" />{rail(seen)}</View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 4 },
  lineI: { paddingHorizontal: 14, height: 42, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  lineT: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.onSurface },
  tile: { borderRadius: 22, overflow: 'hidden', minWidth: 0 },
  tT: { fontFamily: GENZ ? fonts.display : fonts.serif, fontSize: GENZ ? 20 : 25, lineHeight: GENZ ? 23 : 27, letterSpacing: GENZ ? -0.7 : 0 },
  tS: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 17, marginTop: 4, opacity: 0.86 },
  fan: { position: 'absolute', left: 0, right: 0, bottom: -26, alignItems: 'center', justifyContent: 'center', height: 190, flexDirection: 'row' },
  mini: { position: 'absolute', borderRadius: 14, overflow: 'hidden', borderWidth: 3, borderColor: '#fff' },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 34, borderRadius: 10, paddingHorizontal: 10 },
  dayDot: { width: 10, height: 10, borderRadius: 5 },
  dayT: { fontFamily: fonts.bodySemi, fontSize: 13.5, flex: 1 },
  dots: { position: 'absolute', left: 18, right: 18, bottom: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  posterT: { fontFamily: fonts.display, fontSize: 17, lineHeight: 17, letterSpacing: -0.8, color: '#C8F53B', padding: 8 },
});
