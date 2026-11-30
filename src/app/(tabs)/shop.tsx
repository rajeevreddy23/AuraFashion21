import React, { useMemo, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { colors } from '@/theme';
import { Button, Chip, Row, Screen, T } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { ProductCard, SearchBar, TopBar } from '@/components/shop';
import { useApp } from '@/store/useApp';
import { StyleSwitch, useWide } from '@/components/Nav';
import { lineOf, MODERN_CATS, TRAD_CATS } from '@/data/mock';


const SORTS = ['Popular', 'Price: Low', 'Price: High', 'Rating'] as const;

export default function Shop() {
  const params = useLocalSearchParams<{ cat?: string }>();
  const products = useApp((s) => s.products);
  const mode = useApp((s) => s.styleMode);
  const setMode = useApp((s) => s.setStyleMode);
  const CATS = ['All', ...(mode === 'modern' ? MODERN_CATS : TRAD_CATS)];
  const [cat, setCat] = useState(params.cat ?? 'All');
  // a category link from Home picks the matching collection
  React.useEffect(() => {
    if (!params.cat) return;
    setCat(params.cat);
    if ((MODERN_CATS as string[]).includes(params.cat)) setMode('modern');
    else if ((TRAD_CATS as string[]).includes(params.cat)) setMode('traditional');
  }, [params.cat, setMode]);
  React.useEffect(() => { if (cat !== 'All' && !CATS.includes(cat)) setCat('All'); }, [mode]);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<(typeof SORTS)[number]>('Popular');
  const [showSort, setShowSort] = useState(false);

  const list = useMemo(() => {
    let l = products.filter((p) => lineOf(p) === mode && (cat === 'All' || p.category === cat) && (!q || (p.title + p.fabric + p.color + p.boutique).toLowerCase().includes(q.toLowerCase())));
    if (sort === 'Price: Low') l = [...l].sort((a, b) => a.price - b.price);
    if (sort === 'Price: High') l = [...l].sort((a, b) => b.price - a.price);
    if (sort === 'Rating') l = [...l].sort((a, b) => b.rating - a.rating);
    if (sort === 'Popular') l = [...l].sort((a, b) => b.reviews - a.reviews);
    return l;
  }, [products, cat, q, sort, mode]);

  const { width } = useWindowDimensions();
  const wide = useWide();
  const cols = width >= 1200 ? 4 : wide ? 3 : 2;
  const rows: (typeof list)[] = [];
  for (let i = 0; i < list.length; i += cols) rows.push(list.slice(i, i + cols));

  return (
    <Screen header={<TopBar title={mode === 'modern' ? 'Modern edit' : 'Shop'} />} maxW={wide ? 1240 : undefined}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <StyleSwitch />
        <T v="labelMd" color={colors.onSurfaceVariant}>{list.length} {mode === 'modern' ? 'modern fits' : 'pieces'}</T>
      </Row>
      <Row gap={10}>
        <View style={{ flex: 1 }}>
          <SearchBar value={q} onChangeText={setQ} placeholder={mode === 'modern' ? 'Search co-ords, corsets, cargos...' : 'Search sarees, lehenga, anarkali...'} />
        </View>
        <Button title="" icon="tune" kind={showSort ? 'primary' : 'outline'} style={{ width: 52, height: 52, borderRadius: 26, paddingHorizontal: 0 }} onPress={() => setShowSort(!showSort)} />
      </Row>
      {showSort ? (
        <Row gap={8} style={{ marginTop: 12, flexWrap: 'wrap' }}>
          {SORTS.map((s) => <Chip key={s} label={s} active={sort === s} onPress={() => setSort(s)} icon="sort" />)}
        </Row>
      ) : null}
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
              {Array.from({ length: cols - r.length }, (_, k) => <View key={k} style={{ flex: 1 }} />)}
            </Row>
          ))}
        </View>
      )}
    </Screen>
  );
}
