/** Search in plain words: "red saree under 5000 for a wedding". Shows what it understood, and says so when it had to loosen the request. */
import { byRank } from '@/smart/rank';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, fonts, GENZ, radius } from '@/theme';
import { Button, Chip, Row, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { ProductRail, useCatalogue } from '@/components/home/StoreFront';
import { Grid } from '@/components/next/Grid';
import { Empty, Head, INK, MUTED, Round } from '@/components/next/kit';
import { smartSearch, understood } from '@/smart/search';
import { FAMILY_INFO, Family, familyOf } from '@/smart/colour';
import { byPrice, priceText } from '@/data/price';
import { useApp } from '@/store/useApp';
import { PRICES_HIDDEN } from '@/theme/prices';
import { useShop } from '@/store/useShop';

const EXAMPLES = GENZ
  ? [PRICES_HIDDEN ? 'black co-ords for a party' : 'black co-ords under 3000', 'something for a concert', 'pink dress for date night', 'gym set in green', 'saree for bestie’s wedding']
  : ['red saree for a wedding', 'yellow outfit for haldi', 'cotton kurti under 1500', 'emerald lehenga', 'office wear under 2500'];
const SORTS = ['Best match', 'Price: low', 'Price: high', 'Rating'] as const;
const PAGE = 40;

export default function Search() {
  const params = useLocalSearchParams<{ q?: string }>();
  const first = typeof params.q === 'string' ? params.q.slice(0, 120) : '';
  const [text, setText] = useState(first);
  const [q, setQ] = useState(first);
  const [sort, setSort] = useState<(typeof SORTS)[number]>('Best match');
  const [n, setN] = useState(PAGE);
  const list = useCatalogue();
  const { searches, searched, clearSearches, recent } = useShop();
  const products = useApp((s) => s.products);
  useEffect(() => { const t = setTimeout(() => { setQ(text); setN(PAGE); }, 220); return () => clearTimeout(t); }, [text]);
  useEffect(() => { if (typeof params.q === 'string') setText(params.q.slice(0, 120)); }, [params.q]);

  const res = useMemo(() => (q.trim().length > 1 ? smartSearch(list, q) : null), [q, list]);
  const hits = useMemo(() => {
    if (!res) return [];
    if (sort === 'Best match') return res.hits;
    return [...res.hits].sort(sort === 'Price: low' ? byPrice('low') : sort === 'Price: high' ? byPrice('high') : (a, b) => b.rating - a.rating || byRank(a, b));
  }, [res, sort]);
  const suggestions = useMemo(() => {
    const t = text.trim().toLowerCase();
    return t.length > 1 ? list.filter((p) => p.title.toLowerCase().includes(t)).slice(0, 4) : [];
  }, [text, list]);
  const families = useMemo(() => { const m = new Map<Family, number>(); list.forEach((p) => { const f = familyOf(p.color); m.set(f, (m.get(f) ?? 0) + 1); }); return [...m.entries()].filter(([f, c]) => c > 2 && f !== 'multi').sort((a, b) => b[1] - a[1]).map(([f]) => f); }, [list]);
  const seen = useMemo(() => recent.flatMap((id) => products.find((p) => p.id === id) ?? []).slice(0, 12), [recent, products]);
  const sorts = SORTS.filter((x) => (x !== 'Rating' || res?.hits.some((p) => p.reviews)) && (!PRICES_HIDDEN || !/Price/.test(x)));
  const run = (t: string) => { setText(t); setQ(t); searched(t); };

  return (
    <Screen
      header={
        <Row gap={10} style={{ paddingHorizontal: 16, paddingVertical: 10 }}>
          <Round icon="arrow_back" label="Back" size={42} bg={colors.surfaceLow} fg={INK} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/home'))} />
          <View style={s.box}>
            <Icon name="search" size={21} color={MUTED} />
            <TextInput
              autoFocus={!first}
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => searched(text)}
              returnKeyType="search"
              maxLength={120}
              placeholder={GENZ ? 'Say what you want to wear' : 'Colour, fabric, occasion or price'}
              placeholderTextColor={MUTED}
              accessibilityLabel="Search the shop"
              style={[s.input, { outlineStyle: 'none' } as object]}
            />
            {text ? <Pressable onPress={() => { setText(''); setQ(''); }} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search"><Icon name="close" size={20} color={MUTED} /></Pressable>
              : <Pressable onPress={() => router.push('/tryon/share')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Use a photo or link"><Icon name="photo_camera" size={20} color={colors.primary} /></Pressable>}
          </View>
        </Row>
      }
    >
      {!res ? (
        <View style={{ gap: 30, paddingTop: 14 }}>
          {searches.length ? (
            <View>
              <Head title="Your searches" more={clearSearches} moreLabel="Clear" />
              <Row gap={8} style={{ flexWrap: 'wrap' }}>{searches.map((x) => <Chip key={x} label={x} icon="history" onPress={() => run(x)} />)}</Row>
            </View>
          ) : null}
          <View>
            <Head title={GENZ ? 'Just say it' : 'Ask in your own words'} sub={PRICES_HIDDEN ? 'Mix colour, occasion and fabric in one line.' : 'Mix colour, occasion, fabric and price in one line.'} />
            <View>
              {EXAMPLES.map((x) => (
                <Pressable key={x} onPress={() => run(x)} style={s.ex} accessibilityRole="button">
                  <Text style={s.exT}>{x}</Text><Icon name="north_east" size={18} color={MUTED} />
                </Pressable>
              ))}
            </View>
          </View>
          <View>
            <Head title="Search by colour" />
            <Row gap={12} style={{ flexWrap: 'wrap' }}>
              {families.map((f) => (
                <Pressable key={f} onPress={() => run(f === 'metallic' ? 'rose gold' : f === 'white' ? 'ivory' : f)} style={{ width: 66, alignItems: 'center', gap: 6 }} accessibilityRole="button" accessibilityLabel={`Search ${FAMILY_INFO[f].name}`}>
                  <View style={[s.dot, { backgroundColor: FAMILY_INFO[f].swatch }]} />
                  <Text style={s.dotT} numberOfLines={2}>{FAMILY_INFO[f].name}</Text>
                </Pressable>
              ))}
            </Row>
          </View>
          {seen.length ? <ProductRail title="Recently viewed" items={seen} /> : null}
        </View>
      ) : (
        <View style={{ paddingTop: 4 }}>
          {suggestions.length && q !== text ? null : suggestions.length && hits.length > 4 ? (
            <View style={{ marginBottom: 12 }}>
              {suggestions.slice(0, 3).map((p) => (
                <Pressable key={p.id} onPress={() => { searched(text); router.push(`/product/${p.id}`); }} style={s.sug} accessibilityRole="link">
                  <Photo src={p.image} label={p.title} rounded={8} style={{ width: 38, height: 48 }} />
                  <Text style={[s.exT, { flex: 1 }]} numberOfLines={1}>{p.title}</Text>
                  <Text style={s.exP}>{priceText(p)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <Row gap={6} style={{ flexWrap: 'wrap', marginBottom: 10 }}>
            {understood(res.query).map((x) => <View key={x} style={s.got}><Text style={s.gotT}>{x}</Text></View>)}
          </Row>
          {res.relaxed ? <Text style={s.note} accessibilityLiveRegion="polite">Nothing matched all of that, so these ignore {res.relaxed}.</Text> : null}
          {hits.length ? (
            <>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 12 }}>
                <Text style={s.count} accessibilityLiveRegion="polite">{hits.length} {hits.length === 1 ? 'piece' : 'pieces'}</Text>
                <Row gap={6} style={{ flexWrap: 'wrap' }}>{sorts.length > 1 && sorts.map((x) => <Chip key={x} label={x} active={sort === x} onPress={() => setSort(x)} />)}</Row>
              </Row>
              <Grid items={hits.slice(0, n)} />
              {hits.length > n ? <Button title={`Show more (${hits.length - n} left)`} kind="outline" style={{ alignSelf: 'center', marginTop: 16 }} onPress={() => setN(n + PAGE)} /> : null}
            </>
          ) : (
            <Empty icon="search_off" title="Nothing here yet" text="We do not have that piece. Try fewer words, or bring it from another shop and see it on your own photo.">
              <Button title="Use a link or photo" icon="link" small onPress={() => router.push('/tryon/share')} />
              <Button title="Have it stitched" kind="outline" small onPress={() => router.push('/custom/request')} />
            </Empty>
          )}
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  box: { flex: 1, height: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceLowest, borderWidth: 1.5, borderColor: colors.primary },
  input: { flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 16, color: INK, height: '100%' },
  ex: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 50, borderBottomWidth: 1, borderBottomColor: colors.hairline },
  exT: { fontFamily: GENZ ? fonts.bodySemi : fonts.serif, fontSize: GENZ ? 15 : 20, color: INK },
  exP: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: INK },
  sug: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: 1, borderBottomColor: colors.hairline },
  dot: { width: 50, height: 50, borderRadius: 25, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' },
  dotT: { fontFamily: fonts.bodyMedium, fontSize: 11.5, lineHeight: 14, color: INK, textAlign: 'center' },
  got: { paddingHorizontal: 12, height: 30, borderRadius: 15, justifyContent: 'center', backgroundColor: colors.primarySoft },
  gotT: { fontFamily: fonts.bodySemi, fontSize: 12.5, color: colors.primary },
  note: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20, color: colors.maroon, marginBottom: 12 },
  count: { fontFamily: fonts.bodySemi, fontSize: 14, color: INK },
});
