import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { ShopStrip } from '@/components/home/Premium';
import { colors, GENZ } from '@/theme';
import { inMode, SHOP_CATS } from '@/data/mock';
import { Button, Chip, Row, Screen, T, useColumns } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { ProductCard, SearchBar, TopBar } from '@/components/shop';
import { useApp } from '@/store/useApp';

const CATS = SHOP_CATS[GENZ ? 'genz' : 'classic'];
const SORTS = ['Popular', 'Price: Low', 'Price: High', 'Rating'] as const;

export default function Shop() {
  const params = useLocalSearchParams<{ cat?: string; q?: string }>();
  const allProducts = useApp((s) => s.products);
  const products = useMemo(() => allProducts.filter((p) => inMode(p, GENZ)), [allProducts]);
  const [cat, setCat] = useState(params.cat && CATS.includes(params.cat) ? params.cat : 'All');
  const [q, setQ] = useState(typeof params.q === 'string' ? params.q.slice(0, 60) : '');
  const [sort, setSort] = useState<(typeof SORTS)[number]>('Popular');
  const [showSort, setShowSort] = useState(false);

  const list = useMemo(() => {
    let l = products.filter((p) => (cat === 'All' || p.category === cat) && (!q || (p.title + p.fabric + p.color + p.boutique).toLowerCase().includes(q.toLowerCase())));
    if (sort === 'Price: Low') l = [...l].sort((a, b) => a.price - b.price);
    if (sort === 'Price: High') l = [...l].sort((a, b) => b.price - a.price);
    if (sort === 'Rating') l = [...l].sort((a, b) => b.rating - a.rating);
    if (sort === 'Popular') l = [...l].sort((a, b) => b.reviews - a.reviews);
    return l;
  }, [products, cat, q, sort]);

  // 2 columns on phones, up to 5 on a desktop
  const cols = useColumns(210, 5);
  const rows: (typeof list)[] = [];
  for (let i = 0; i < list.length; i += cols) rows.push(list.slice(i, i + cols));

  return (
    <Screen header={<TopBar title="Shop" />}>
      <Row gap={10}>
        <View style={{ flex: 1 }}>
          <SearchBar value={q} onChangeText={setQ} />
        </View>
        <Button title="" icon="tune" kind={showSort ? 'primary' : 'outline'} style={{ width: 52, height: 52, borderRadius: 26, paddingHorizontal: 0 }} onPress={() => setShowSort(!showSort)} />
      </Row>
      <ShopStrip />
      {showSort ? (
        <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
          {SORTS.map((s) => <Chip key={s} label={s} active={sort === s} onPress={() => setSort(s)} icon="sort" />)}
        </Row>
      ) : null}
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>
        {GENZ ? 'fresh mix ✦ co-ords, crop tops, bodycon & jumpsuits — plus festive fusion' : 'The regular collection — sarees, lehengas, kurtis, anarkalis & salwar suits'}
      </T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
        {CATS.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}
      </ScrollView>

      {list.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: 60, gap: 8 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="checkroom" size={32} color={colors.outline} />
          </View>
          <T v="headlineSm">No matching pieces found</T>
          <T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>Try clearing your search or exploring another category.</T>
          <Button title="Clear filters" kind="outline" small onPress={() => { setQ(''); setCat('All'); }} />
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
        </View>
      )}
    </Screen>
  );
}
