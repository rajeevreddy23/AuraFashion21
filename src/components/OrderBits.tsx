/** Pieces shared by the order screens, so a custom order and a shop order look and behave the same everywhere. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { rupee } from '@/config/pricing';
import { useApp } from '@/store/useApp';
import { ago, BoughtOrder, CustomOrder, isOpen, isPaid, STATUS_LABEL, TEST_MODE, useOrderList } from '@/services/customOrders';
import { Empty } from './next/kit';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { BackHeader, Button, Card, Num, Row, Screen, T, Tag } from './ui';

export function OrderThumb({ o, w = 72, h = 92 }: { o: CustomOrder; w?: number; h?: number }) {
  const p = useApp((s) => s.products.find((x) => x.id === o.productId));
  const tint = useApp((s) => s.designs.find((d) => d.id === o.designId)?.fabrics.skirt.color);
  if (p) return <Photo src={p.variants.find((v) => v.id === o.variantId)?.image ?? p.image} label="" rounded={radius.base} style={{ width: w, height: h }} />;
  return <View style={[st.thumb, { width: w, height: h }, tint ? { backgroundColor: tint } : null]}><Icon name={o.group ? 'family_restroom' : 'design_services'} size={26} color={tint ? '#fff' : colors.primary} /></View>;
}

export const TestTag = () => (TEST_MODE ? <Tag label="Test order" icon="science" color={colors.secondary} bg={colors.goldSoft} /> : null);

export function CustomOrderCard({ o, onPress }: { o: CustomOrder; onPress?: () => void }) {
  const go = onPress ?? (() => router.push(isPaid(o.status) ? `/orders/${o.id}` : { pathname: '/custom/bids', params: { id: o.id } }));
  const off = o.status === 'rejected' || o.status === 'cancelled';
  return (
    <Card onPress={go}>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <OrderThumb o={o} />
        <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Tag label={o.issue?.open ? 'Problem reported' : STATUS_LABEL[o.status]} color={off || o.issue?.open ? colors.maroon : isOpen(o.status) ? colors.secondary : colors.primary} bg={off || o.issue?.open ? colors.maroonSoft : isOpen(o.status) ? colors.goldSoft : colors.primarySoft} />
            <TestTag />
          </Row>
          <T v="titleSm" numberOfLines={2}>{o.title}</T>
          <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{o.boutiqueName || 'Open to every boutique'} • {ago(o.createdAt)}</T>
          <Num v="titleLg">{o.quote ? rupee(o.quote) : o.budget ? `${rupee(o.budget[0])} – ${rupee(o.budget[1])}` : 'Price after review'}</Num>
        </View>
        <Icon name="chevron_right" color={colors.outline} />
      </Row>
    </Card>
  );
}

export function BoughtCard({ o }: { o: BoughtOrder }) {
  const n = o.items.reduce((s, i) => s + i.qty, 0);
  return (
    <Card onPress={() => router.push(`/orders/${o.id}`)}>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <Photo src={o.items[0].image} label="" rounded={radius.base} style={{ width: 72, height: 92 }} />
        <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>{o.test ? <Tag label="Test order" icon="science" color={colors.secondary} bg={colors.goldSoft} /> : <Tag label="Order placed" color={colors.primary} bg={colors.primarySoft} />}</Row>
          <T v="titleSm" numberOfLines={2}>{o.items[0].title}{o.items.length > 1 ? ` and ${o.items.length - 1} more` : ''}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>{n} {n === 1 ? 'piece' : 'pieces'} • {ago(o.at)}</T>
          <Num v="titleLg">{rupee(o.total)}</Num>
        </View>
        <Icon name="chevron_right" color={colors.outline} />
      </Row>
    </Card>
  );
}

/** The paid order a page is about. With no order chosen it lists the ones to pick from, or an empty state. */
export function useChosenOrder(id: string | undefined, path: '/orders/dispute' | '/orders/trial' | '/orders/delivery', title: string, empty: string): { order: CustomOrder; screen: null; refresh: () => void } | { order: null; screen: React.ReactElement } {
  const { list, state, refresh } = useOrderList('customer');
  const paid = list.filter((o) => isPaid(o.status));
  const order = paid.find((o) => o.id === id) ?? (!id && paid.length === 1 ? paid[0] : undefined);
  if (order) return { order, screen: null, refresh };
  return {
    order: null,
    screen: (
      <Screen header={<BackHeader title={title} />}>
        {state === 'loading' ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 24, textAlign: 'center' }}>Loading your orders…</T>
          : paid.length ? (
            <View style={{ gap: 12, marginTop: 14 }}>
              <T v="titleLg">Which order is it about?</T>
              {paid.map((o) => <CustomOrderCard key={o.id} o={o} onPress={() => router.replace({ pathname: path, params: { id: o.id } })} />)}
            </View>
          ) : (
            <Empty icon="receipt_long" title="No order to show here" text={empty}>
              <Button title="My orders" icon="receipt_long" onPress={() => router.replace('/orders')} />
              <Button title="Get something stitched" icon="content_cut" kind="outline" onPress={() => router.push('/custom/request')} />
            </Empty>
          )}
      </Screen>
    ),
  };
}

const st = StyleSheet.create({ thumb: { borderRadius: radius.base, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' } });
