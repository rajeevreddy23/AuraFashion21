import { byRank } from '@/smart/rank';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { CategoryCircles, DealOfTheDay, DealTiles, OfferTicker, PRICE_BANDS, ProductRail, PromoCarousel } from '@/components/home/StoreFront';
import { AppliedFilters, FilterPanel, SortFilterBar } from '@/components/ShopFilters';
import { applyFilter, discountOf, filterCount, NO_FILTER, ShopFilter } from '@/data/shopFilter';
import { byPrice, priceWithin } from '@/data/price';
import { colors, FRESH, GENZ } from '@/theme';
import { Deals, PromoBanner } from '@/components/home/FreshHome';
import { OfferTags, SplitBanners } from '@/components/home/StoreBanners';
import { inMode, SHOP_CATS } from '@/data/mock';
import { Button, Chip, Row, Screen, T, useColumns } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { ProductCard, SearchBar, TopBar } from '@/components/shop';
import { useApp } from '@/store/useApp';
import { PRICES_HIDDEN } from '@/theme/prices';
import { smartSearch } from '@/smart/search';
import { CategoryLine } from '@/components/next/HomeBlocks';
import { CoverflowDeck } from '@/components/next/SwipeDeck';

const CATS = SHOP_CATS[GENZ ? 'genz' : 'classic'];
/** Divides by 2, 3, 4 and 5 columns, so every page ends on a full row. */
const PAGE = 60;
const SORTS = ['Featured', 'Price: Low', 'Price: High', 'Rating', 'Discount'] as const;

export default function Shop() {
  const params = useLocalSearchParams<{ cat?: string; q?: string; band?: string }>();
  const allProducts = useApp((s) => s.products);
  const products = useMemo(() => allProducts.filter((p) => inMode(p, GENZ)), [allProducts]);
  const [cat, setCat] = useState(params.cat && CATS.includes(params.cat) ? params.cat : 'All');
  const [q, setQ] = useState(typeof params.q === 'string' ? params.q.slice(0, 60) : '');
  const [sort, setSort] = useState<(typeof SORTS)[number]>('Featured');
  const [showSort, setShowSort] = useState(false);
  const [filter, setFilter] = useState<ShopFilter>(NO_FILTER);
  const [showFilter, setShowFilter] = useState(false);
  const [band, setBand] = useState<string>(PRICE_BANDS.some((b) => b.id === params.band) ? String(params.band) : '');
  // the Shop tab stays mounted, so links from Home (a category, a search or a price band) have to update it too
  useEffect(() => {
    if (params.cat && CATS.includes(params.cat)) setCat(params.cat);
    if (typeof params.q === 'string') setQ(params.q.slice(0, 60));
    if (params.band && PRICE_BANDS.some((b) => b.id === params.band)) setBand(String(params.band));
  }, [params.cat, params.q, params.band]);

  const list = useMemo(() => {
    const b = PRICE_BANDS.find((x) => x.id === band);
    // the exact words first; when nothing contains them, read the request the way the Search page does
    const plain = q ? products.filter((p) => (p.title + p.fabric + p.color + p.boutique + p.tags.join(' ')).toLowerCase().includes(q.toLowerCase())) : [];
    const asked = q && !plain.length ? smartSearch(products, q).hits : [];
    let l = products.filter((p) => (cat === 'All' || p.category === cat)
      && (!b || priceWithin(p, b))
      && (!q || (plain.length ? plain.includes(p) : asked.includes(p))));
    if (sort === 'Price: Low') l = [...l].sort(byPrice('low'));
    if (sort === 'Price: High') l = [...l].sort(byPrice('high'));
    if (sort === 'Rating') l = [...l].sort((a, b) => b.rating - a.rating);
    if (sort === 'Featured') l = [...l].sort(byRank);
    if (sort === 'Discount') l = [...l].sort((a, b) => discountOf(b) - discountOf(a));
    return applyFilter(l, filter);
  }, [products, cat, q, sort, band, filter]);
  const sorts = SORTS.filter((x) => (x !== 'Rating' || products.some((p) => p.reviews)) && (!PRICES_HIDDEN || !/Price|Discount/.test(x)));
  const nFilters = filterCount(filter);
  const browsing = !q && cat === 'All' && !band && !nFilters;
  const yours = useMemo(() => [...products].filter((p) => p.customizable).sort(byRank).slice(0, 12), [products]);
  const value = useMemo(() => [...products].filter((p) => priceWithin(p, { max: 2999 })).sort(byRank).slice(0, 12), [products]);

  // 2 columns on phones, up to 5 on a desktop
  const cols = useColumns(210, 5);
  // a page at a time: every card loads its own photo
  const [pages, setPages] = useState(1);
  useEffect(() => setPages(1), [cat, q, sort, band, filter]);
  const shown = list.slice(0, pages * PAGE);
  const rows: (typeof list)[] = [];
  for (let i = 0; i < shown.length; i += cols) rows.push(shown.slice(i, i + cols));

  return (
    <Screen header={<TopBar title="Shop" />}>
      <CategoryLine />
      <Row gap={10}>
        <View style={{ flex: 1 }}>
          <SearchBar value={q} onChangeText={setQ} />
        </View>
        <Button title="" icon="tune" kind={showSort ? 'primary' : 'outline'} style={{ width: 52, height: 52, borderRadius: 26, paddingHorizontal: 0 }} onPress={() => setShowSort(!showSort)} />
      </Row>
      {q ? null : (
        <View style={{ marginTop: 14 }}>
          {FRESH ? <PromoBanner /> : <PromoCarousel compact />}
        </View>
      )}
      <View style={{ marginTop: 14, marginHorizontal: -16 }}>
        <OfferTicker />
      </View>
      <View style={{ marginTop: 12 }}>
        <CategoryCircles active={cat} onPick={setCat} />
      </View>
      {browsing && GENZ ? <View style={{ marginTop: 22 }}><CoverflowDeck title="flick through the drop" sub="Pick a class, swipe the cards, tap one to open it." /></View> : null}
      {browsing ? <><DealTiles /><SplitBanners /><OfferTags />{FRESH ? <View style={{ marginTop: 26 }}><Deals /></View> : <DealOfTheDay />}<ProductRail title="Made your way" sub="Change the colour, sleeves or border before you order" items={yours} more={() => setFilter({ ...NO_FILTER, custom: true })} /><ProductRail title="Best value under ₹2,999" sub="Great picks that are easy on the wallet" items={value} more={() => setBand('u5')} /></> : null}
      <SortFilterBar sortLabel={sorts.length > 1 ? sort : undefined} onSort={() => { setShowSort(!showSort); setShowFilter(false); }} filters={nFilters} open={showFilter} onFilter={() => { setShowFilter(!showFilter); setShowSort(false); }} />
      {showFilter ? <FilterPanel base={products} value={filter} onApply={(f) => { setFilter(f); setShowFilter(false); }} onClose={() => setShowFilter(false)} /> : null}
      <AppliedFilters f={filter} onChange={setFilter} />
      {PRICE_BANDS.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 10 }}>
          {PRICE_BANDS.map((b) => <Chip key={b.id} label={b.label} active={band === b.id} onPress={() => setBand(band === b.id ? '' : b.id)} />)}
        </ScrollView>
      ) : <View style={{ height: 10 }} />}
      {showSort ? (
        <Row gap={8} style={{ marginBottom: 8, flexWrap: 'wrap' }}>
          {sorts.map((x) => <Chip key={x} label={x} active={sort === x} onPress={() => { setSort(x); setShowSort(false); }} />)}
        </Row>
      ) : null}
      <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <T v="titleSm">{cat === 'All' ? (GENZ ? 'Everything' : 'All styles') : cat}</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>{list.length} {list.length === 1 ? 'style' : 'styles'}</T>
      </Row>

      {list.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 60, gap: 8 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="checkroom" size={32} color={colors.outline} />
          </View>
          <T v="headlineSm">No matching pieces found</T>
          <T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>Try clearing your search or exploring another category.</T>
          <Button title="Clear filters" kind="outline" small onPress={() => { setQ(''); setCat('All'); setBand(''); setFilter(NO_FILTER); }} />
          <Button title="Try on any dress from a link" kind="ghost" small icon="link" onPress={() => router.push('/tryon/share')} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {rows.map((r, i) => (
            <Row key={i} gap={12} style={{ alignItems: 'stretch' }}>
              {r.map((p) => <ProductCard key={p.id} p={p} />)}
              {Array.from({ length: cols - r.length }, (_, k) => <View key={`pad${k}`} style={{ flex: 1 }} />)}
            </Row>
          ))}
          {shown.length < list.length ? <Button title={`Show more (${list.length - shown.length} left)`} kind="outline" style={{ alignSelf: 'center', marginTop: 8 }} onPress={() => setPages(pages + 1)} /> : null}
        </View>
      )}
    </Screen>
  );
}
