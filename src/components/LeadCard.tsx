import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { rupee } from '@/config/pricing';
import { ago, CustomOrder } from '@/services/customOrders';
import { OrderThumb } from './OrderBits';
import { Button, Card, Num, Row, T, Tag } from './ui';

/** One shopper's request, as the boutique sees it before quoting. */
export function LeadCard({ o }: { o: CustomOrder }) {
  return (
    <Card>
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <OrderThumb o={o} />
        <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
          <T v="labelMd" color={colors.onSurfaceVariant}>{o.customer} • {ago(o.createdAt)}</T>
          <T v="titleSm" numberOfLines={2}>{o.title}</T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {o.deadline ? <Tag label={`Needed in ${o.deadline}`} icon="schedule" /> : null}
            {o.measurements ? <Tag label="Measurements" icon="straighten" color={colors.primary} bg={colors.primarySoft} /> : null}
            {o.preference === 'own' ? <Tag label="Own fabric" /> : null}
          </Row>
        </View>
      </Row>
      <Row style={{ justifyContent: 'space-between', marginTop: 12 }} gap={10}>
        <View style={{ flex: 1 }}>
          <T v="labelSm" color={colors.onSurfaceVariant}>Budget</T>
          <Num v="titleSm">{o.budget ? `${rupee(o.budget[0])} – ${rupee(o.budget[1])}` : 'Not given'}</Num>
        </View>
        <Button title="Send a quote" icon="request_quote" small onPress={() => router.push({ pathname: '/boutique/quote', params: { id: o.id } })} />
      </Row>
    </Card>
  );
}
