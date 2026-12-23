import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { Button, Row, T, Tag } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useApp } from '@/store/useApp';
import { rupee } from '@/config/pricing';
import { Platform } from 'react-native';
import { DEMO } from '@/services/api';

/** "Selected Garment Summary Card" used on every try-on step. */
export function useGarment() {
  const t = useApp((s) => s.tryOn);
  const products = useApp((s) => s.products);
  const designs = useApp((s) => s.designs);
  const p = t.productId ? products.find((x) => x.id === t.productId) : undefined;
  const v = p ? p.variants.find((x) => x.id === t.variantId) ?? p.variants[0] : undefined;
  const d = t.designId ? designs.find((x) => x.id === t.designId) : undefined;
  if (p && v) return { title: `${p.title} — ${v.name}`, by: p.boutique, image: v.image, category: p.category, verified: true, price: (p.price ?? 0) + v.extra };
  if (d) return { title: d.name, by: 'Your Studio Design', image: undefined as string | undefined, category: d.type, verified: false, price: 0, design: d };
  if (t.shared) return { title: t.shared.title, by: 'Private upload', image: t.shared.uri, category: t.shared.category, verified: false, price: 0 };
  return { title: 'Choose a dress', by: '', image: undefined, category: 'Lehenga', verified: false, price: 0 };
}

export function GarmentSummary({ showChange = true, feeLabel = 'Try-On Pass:' }: { showChange?: boolean; feeLabel?: string }) {
  const g = useGarment();
  const mode = useApp((s) => s.tryOn.mode);
  const price = useApp((s) => s.prices[mode].price);
  return (
    <View style={{ flexDirection: 'row', gap: 12, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost }}>
      {'design' in g && g.design ? (
        <View style={{ width: 64, height: 84, borderRadius: radius.base, backgroundColor: colors.surfaceLow, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 }}>
          <View style={{ width: 16, height: 14, borderRadius: 3, backgroundColor: g.design.fabrics.blouse.color }} />
          <View style={{ width: 0, height: 0, borderLeftWidth: 20, borderRightWidth: 20, borderBottomWidth: 46, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: g.design.fabrics.skirt.color }} />
        </View>
      ) : (
        <Photo src={g.image} label="" rounded={radius.base} style={{ width: 64, height: 84 }} />
      )}
      <View style={{ flex: 1, gap: 3 }}>
        <Row gap={4}>
          {g.verified ? <Icon name="verified" size={14} color={colors.primary} /> : <Icon name="lock" size={13} color={colors.onSurfaceVariant} />}
          <T v="labelMd" color={colors.secondary} numberOfLines={1}>{g.by.toUpperCase()}</T>
        </Row>
        <T v="titleSm" numberOfLines={2}>{g.title}</T>
        <Row gap={6}>
          <T v="labelMd" color={colors.onSurfaceVariant}>{feeLabel}</T>
          <Tag label={`${mode === 'quick' && DEMO && Platform.OS === 'web' ? 'Free' : rupee(price)} • ${{ quick: 'Quick', normal: 'Normal', dual: 'Dual', design: 'Design', hd: 'HD Max', live: 'Live' }[mode]}`} color={colors.primary} bg={colors.primarySoft} />
        </Row>
      </View>
      {showChange ? <Button title="Change" kind="ghost" small onPress={() => router.push('/(tabs)/shop')} /> : null}
    </View>
  );
}
