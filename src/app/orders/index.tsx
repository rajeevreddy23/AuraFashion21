import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Num, Row, Screen, T, Tag } from '@/components/ui';
import { Photo } from '@/components/Photo';
import { ORDERS } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { Icon } from '@/components/Icon';
import { rupee } from '@/config/pricing';

export default function Orders() {
  const reqs = useApp((s) => s.customRequests);
  const open = reqs.filter((r) => r.status === 'bidding');
  const custom = reqs.filter((r) => r.status === 'accepted').map((r) => {
    const b = r.bids.find((x) => x.id === r.acceptedBidId)!;
    return { id: r.orderId!, title: r.title, boutique: b.boutique, customer: 'You', total: b.total, kind: 'custom' as const, stage: 0, image: r.variantId ?? 'royal-zari-lehenga', targetDispatch: `in ${b.days} days` };
  });
  const all = [...custom, ...ORDERS];
  return (
    <Screen header={<BackHeader title="My Orders" />}>
      {open.length ? (
        <Card style={{ marginTop: 12, backgroundColor: colors.goldSoft }} onPress={() => router.push({ pathname: '/custom/bids', params: { id: open[0].id } })}>
          <Row gap={10}>
            <Icon name="gavel" color={colors.secondary} />
            <View style={{ flex: 1 }}>
              <T v="titleSm">{open.length} quote request{open.length > 1 ? 's' : ''} getting bids</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{open[0].title} • {open[0].bids.length} bids</T>
            </View>
            <Icon name="chevron_right" color={colors.secondary} />
          </Row>
        </Card>
      ) : null}
      <View style={{ gap: 12, marginTop: 12 }}>
        {all.map((o) => (
          <Card key={o.id} onPress={() => router.push(o.kind === 'custom' ? `/orders/${o.id}` : '/orders/delivery')}>
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <Photo src={o.image} label="" rounded={radius.base} style={{ width: 72, height: 92 }} />
              <View style={{ flex: 1, gap: 3 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="labelMd" color={colors.onSurfaceVariant}>#{o.id}</T>
                  <Tag label={o.kind === 'custom' ? 'Custom • Escrow' : 'Ready-to-Wear'} color={o.kind === 'custom' ? colors.secondary : colors.primary} bg={o.kind === 'custom' ? colors.goldSoft : colors.primarySoft} />
                </Row>
                <T v="titleSm">{o.title}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{o.boutique}</T>
                <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
                  <Num v="titleLg">{rupee(o.total)}</Num>
                  <T v="labelMd" color={colors.primary}>{o.kind === 'custom' ? `Stage ${o.stage + 1} of 4` : o.targetDispatch}</T>
                </Row>
              </View>
            </Row>
          </Card>
        ))}
      </View>
      <Button title="Request a custom stitching quote" icon="design_services" kind="outline" style={{ marginTop: 16 }} onPress={() => router.push('/custom/request')} />
    </Screen>
  );
}
