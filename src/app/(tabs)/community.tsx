/** Looks: the catalogue as a picture wall. Search it, filter by occasion, save, or turn a look into a card to share. */
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { colors, fonts, FRESH, GENZ, pal, radius } from '@/theme';
import { Button, Chip, Row, Screen, useColumns } from '@/components/ui';
import { Photo } from '@/components/Photo';
import { ProductArt, SearchBar, TopBar } from '@/components/shop';
import { useCatalogue } from '@/components/home/StoreFront';
import { useWide } from '@/components/Nav';
import { Empty, hasCut, hasPhoto, Head, INK, isBundled, MUTED, Pinned, Round } from '@/components/next/kit';
import { StoryRow } from '@/components/next/StoryRow';
import { OCCASION_NAME, OccasionKey, smartSearch, suits } from '@/smart/search';
import { deckFor, EMPTY_TASTE } from '@/smart/taste';
import { rupee } from '@/config/pricing';
import type { Product } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { useShop } from '@/store/useShop';

const OCCASIONS: OccasionKey[] = GENZ ? ['festival', 'party', 'date', 'daily', 'gym', 'sangeet', 'haldi'] : ['wedding', 'sangeet', 'haldi', 'mehendi', 'reception', 'festive', 'daily', 'office'];
const GROUNDS = GENZ ? ['#C8F53B', '#FFB3C7', '#9ED8FF', '#FFD95A', FRESH ? '#CDBBFF' : pal.lilac] : ['#EADFD0', '#E3D3DF', '#D9E3DB'];
/** height over width; varied so the wall has rhythm */
const SHAPES = [1.5, 1.2, 1.35, 1.62, 1.25];
const PAGE = 24;

/** Collection photos that ship with the app first, kinds mixed, so the top of the wall is always the strongest. */
function useWall() {
  const list = useCatalogue();
  return useMemo(() => {
    const own = deckFor(list.filter(isBundled), EMPTY_TASTE, list.length);
    return [...own, ...list.filter((p) => !isBundled(p))];
  }, [list]);
}

function Picture({ p, i, children, style }: { p: Product; i: number; children?: React.ReactNode; style: object }) {
  return hasCut(p.image)
    ? <View style={style}><Pinned src={p.image} bg={GROUNDS[i % GROUNDS.length]} style={StyleSheet.absoluteFill} />{children}</View>
    : <Photo src={p.image} label={p.title} style={style} art={hasPhoto(p) ? undefined : <ProductArt p={p} />}>{children}</Photo>;
}

/** Two looks, one choice. Every answer sharpens the picks on the home page. */
function ThisOrThat() {
  const list = useWall();
  const taste = useShop((s) => s.taste);
  const wide = useWide();
  const judged = taste.likes.length + taste.passes.length;
  const pair = useMemo(() => deckFor(list, taste, 2), [list, taste]);
  if (pair.length < 2) return null;
  const pick = (a: Product, b: Product) => { const { judge } = useShop.getState(); judge(b.id, false); judge(a.id, true); };
  return (
    <View style={{ width: '100%', maxWidth: 820, alignSelf: 'center' }}>
      <Head title="This or that?" sub={judged ? 'Your picks on the home page follow your answers' : 'Tap the one you would wear'} more={() => router.push('/match')} moreLabel="Your style" />
      <Row gap={12} style={{ alignItems: 'stretch' }}>
        {pair.map((p, i) => (
          <Pressable key={p.id} onPress={() => pick(p, pair[1 - i])} style={({ pressed }) => ({ flex: 1, minWidth: 0, transform: [{ scale: pressed ? 0.98 : 1 }] })} accessibilityRole="button" accessibilityLabel={`I prefer ${p.title}`}>
            <Picture p={p} i={judged + i} style={{ height: wide ? 420 : 250, borderRadius: radius.lg, overflow: 'hidden' }} />
            <Text style={s.name} numberOfLines={1}>{p.title}</Text>
          </Pressable>
        ))}
      </Row>
    </View>
  );
}

function Look({ p, i }: { p: Product; i: number }) {
  const saved = useApp((x) => x.wishlist.includes(p.id));
  const toggle = useApp((x) => x.toggleWish);
  // the buttons sit beside the link, not inside it, so each one can be reached and pressed on its own
  return (
    <View style={s.look}>
      <Pressable onPress={() => router.push(`/product/${p.id}`)} accessibilityRole="link" accessibilityLabel={`${p.title}, ${rupee(p.price)}`}>
        <Picture p={p} i={i} style={{ width: '100%', aspectRatio: 1 / SHAPES[i % SHAPES.length], borderRadius: radius.lg, overflow: 'hidden' }} />
        <Text style={s.name} numberOfLines={1}>{p.title}</Text>
        <Text style={s.price}>{rupee(p.price)}</Text>
      </Pressable>
      <Row gap={6} style={s.acts}>
        <Round icon="ios_share" label={`Make a look card with ${p.title}`} size={36} onPress={() => router.push({ pathname: '/lookcard', params: { p: p.id } })} />
        <Round icon={saved ? 'favorite' : 'favorite_border'} fg={saved ? colors.maroon : undefined} label={saved ? `Remove ${p.title} from wishlist` : `Save ${p.title} to wishlist`} size={36} onPress={() => toggle(p.id)} />
      </Row>
    </View>
  );
}

export default function Looks() {
  // every tab is mounted at startup; the wall waits until this one is opened, so other pages never load its photos
  const [opened, setOpened] = useState(false);
  useFocusEffect(useCallback(() => setOpened(true), []));
  return opened ? <Wall /> : <Screen header={<TopBar title="Looks" />}>{null}</Screen>;
}

function Wall() {
  const all = useWall();
  const [q, setQ] = useState('');
  const [occasion, setOccasion] = useState<OccasionKey | null>(null);
  const [n, setN] = useState(PAGE);
  const cols = useColumns(220, 5);
  const found = useMemo(() => {
    const base = q.trim() ? smartSearch(all, q).hits : all;
    return occasion ? base.filter((p) => suits(p, occasion)) : base;
  }, [all, q, occasion]);
  const shown = found.slice(0, n);
  const columns = useMemo(() => {
    const c = Array.from({ length: cols }, () => ({ h: 0, items: [] as { p: Product; i: number }[] }));
    shown.forEach((p, i) => { const t = c.reduce((a, b) => (b.h < a.h - 0.01 ? b : a)); t.items.push({ p, i }); t.h += SHAPES[i % SHAPES.length] + 0.25; });
    return c;
  }, [shown, cols]);
  const quiet = !q.trim() && !occasion;
  const choose = (o: OccasionKey | null) => { setOccasion(o); setN(PAGE); };

  return (
    <Screen header={<TopBar title="Looks" />}>
      <SearchBar value={q} onChangeText={(t) => { setQ(t); setN(PAGE); }} placeholder={GENZ ? 'Try “pink for a party”' : 'Try “green silk saree”'} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
        <Chip label="All looks" active={!occasion} onPress={() => choose(null)} />
        {OCCASIONS.map((o) => <Chip key={o} label={OCCASION_NAME[o]} active={occasion === o} onPress={() => choose(occasion === o ? null : o)} />)}
      </ScrollView>
      {quiet ? <View style={{ gap: 28, marginBottom: 28, marginTop: 4 }}><StoryRow /><ThisOrThat /></View> : null}
      {found.length ? (
        <>
          <Head title={occasion ? `${OCCASION_NAME[occasion]} looks` : q.trim() ? 'What we found' : 'The wall'} sub={`${found.length} ${found.length === 1 ? 'look' : 'looks'}`} />
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            {columns.map((c, k) => <View key={k} style={{ flex: 1, minWidth: 0, gap: 18 }}>{c.items.map(({ p, i }) => <Look key={p.id} p={p} i={i} />)}</View>)}
          </View>
          {found.length > n ? <Button title="Show more looks" kind="outline" style={{ marginTop: 22, alignSelf: 'center' }} onPress={() => setN(n + PAGE)} /> : null}
        </>
      ) : (
        <Empty icon="search" title="No looks like that yet" text="Try another colour or occasion.">
          <Button title="Show all looks" onPress={() => { setQ(''); choose(null); }} />
        </Empty>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  look: { position: 'relative' },
  acts: { position: 'absolute', right: 8, top: 8 },
  name: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: INK, marginTop: 8 },
  price: { fontFamily: fonts.bodyMedium, fontSize: 13, color: MUTED, marginTop: 1 },
});
