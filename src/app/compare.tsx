/** Two or three pieces side by side, with the better value marked where one is clearly better. */
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, GENZ } from '@/theme';
import { BackHeader, Button, Screen } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { ProductArt } from '@/components/shop';
import { off } from '@/components/home/StoreFront';
import { Empty, hasPhoto, INK, MUTED, Round } from '@/components/next/kit';
import { adviseSize, measured } from '@/smart/size';
import { FAMILY_INFO, familyOf } from '@/smart/colour';
import { OCCASION_NAME, OccasionKey, suits } from '@/smart/search';
import { Product } from '@/data/mock';
import { priceText } from '@/data/price';
import { useApp } from '@/store/useApp';
import { PRICES_HIDDEN } from '@/theme/prices';
import { useShop } from '@/store/useShop';

type Line = { label: string; of: (p: Product) => string; best?: (p: Product) => number };

export default function Compare() {
  const ids = useShop((s) => s.compare);
  const toggle = useShop((s) => s.toggleCompare);
  const products = useApp((s) => s.products);
  const body = useApp((s) => s.measurements);
  const { width } = useWindowDimensions();
  const items = useMemo(() => ids.flatMap((id) => products.find((p) => p.id === id) ?? []), [ids, products]);
  const occasions = (p: Product) => (Object.keys(OCCASION_NAME) as OccasionKey[]).filter((o) => suits(p, o)).slice(0, 4).map((o) => OCCASION_NAME[o]).join(', ') || 'Everyday';
  const lines: Line[] = [
    ...(PRICES_HIDDEN ? [] : [
      { label: 'Price', of: (p: Product) => priceText(p), best: (p: Product) => -(p.price ?? Infinity) },
      { label: 'Off MRP', of: (p: Product) => (off(p) ? `${off(p)}%` : 'None'), best: off },
    ]),
    { label: 'Rating', of: (p) => (p.rating && p.reviews ? `${p.rating.toFixed(1)} from ${p.reviews}` : 'No reviews yet'), best: (p) => (p.reviews ? p.rating : 0) },
    { label: 'Fabric', of: (p) => p.fabric },
    { label: 'Colour', of: (p) => `${p.color} (${FAMILY_INFO[familyOf(p.color)].name.toLowerCase()})` },
    { label: 'Good for', of: occasions },
    { label: 'Sizes', of: (p) => p.sizes.join(', ') },
    { label: 'Your size', of: (p) => p.sizes.some((x) => /^free/i.test(x)) || measured(body) ? adviseSize(body, p.sizes).size ?? 'Not offered' : 'Use Find my size first' },
    { label: 'Designs', of: (p) => `${p.variants.length}`, best: (p) => p.variants.length },
    { label: 'Add motifs', of: (p) => (p.customizable ? 'Yes' : 'No') },
    { label: 'Boutique', of: (p) => p.boutique },
  ];
  const col = Math.max(150, Math.min(300, (Math.min(width, 1100) - 32) / Math.max(items.length, 2) - 10));

  return (
    <Screen header={<BackHeader title="Compare" sub={items.length ? 'The better number is marked' : undefined} />}>
      {items.length < 2 ? (
        <Empty icon="compare_arrows" title="Pick two pieces" text="Open a product and tap Compare, or tick pieces in your wishlist. You can put three side by side.">
          <Button title="Open wishlist" small onPress={() => router.push('/wishlist')} />
          <Button title="Browse the shop" kind="outline" small onPress={() => router.push('/(tabs)/shop')} />
        </Empty>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 12 }}>
          <View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {items.map((p) => (
                <View key={p.id} style={{ width: col }}>
                  <Pressable onPress={() => router.push(`/product/${p.id}`)} accessibilityRole="link" accessibilityLabel={p.title}>
                    <Photo src={p.image} label={p.title} rounded={14} style={{ width: col, height: col * 1.32 }} art={hasPhoto(p) ? undefined : <ProductArt p={p} />} />
                    <Text style={s.name} numberOfLines={2}>{p.title}</Text>
                  </Pressable>
                  <Round icon="close" label={`Remove ${p.title}`} size={36} onPress={() => toggle(p.id)} style={{ position: 'absolute', right: 8, top: 8 }} />
                </View>
              ))}
            </View>
            {lines.map((l) => {
              const v = l.best ? items.map(l.best) : [];
              const top = Math.max(...v);
              const clear = v.length > 0 && v.filter((x) => x === top).length === 1;
              return (
                <View key={l.label} style={s.line}>
                  <Text style={s.label}>{l.label}</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {items.map((p, i) => (
                      <View key={p.id} style={{ width: col, flexDirection: 'row', gap: 5, alignItems: 'flex-start' }}>
                        {clear && v[i] === top ? <Icon name="check_circle" size={17} color="#1E7B4F" style={{ marginTop: 2 }} /> : null}
                        <Text style={[s.val, clear && v[i] === top && { fontFamily: fonts.bodyBold }]}>{l.of(p)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              {items.map((p) => <Button key={p.id} title="Choose this" small style={{ width: col }} onPress={() => router.push(`/product/${p.id}`)} />)}
            </View>
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}
const s = StyleSheet.create({
  name: { fontFamily: GENZ ? fonts.headExtra : fonts.serif, fontSize: GENZ ? 15 : 20, lineHeight: GENZ ? 20 : 23, color: INK, marginTop: 10, minHeight: GENZ ? 40 : 46 },
  line: { paddingVertical: 11, borderTopWidth: 1, borderTopColor: colors.hairline },
  label: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: MUTED, marginBottom: 3 },
  val: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 14.5, lineHeight: 20, color: INK },
});
