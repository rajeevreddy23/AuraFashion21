import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Chip, Num, Row, Screen, T, Tag } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { LEADS } from '@/data/mock';
import { rupee } from '@/config/pricing';

const FILTERS = ['All Requests', 'Bridal', 'Blouse & Saree', 'Fast Delivery'] as const;

export default function Leads() {
  const [f, setF] = useState<(typeof FILTERS)[number]>('All Requests');
  const [sort, setSort] = useState<'budget' | 'deadline'>('budget');
  const list = useMemo(() => {
    const l = LEADS.filter((x) => f === 'All Requests' || x.category === f);
    return [...l].sort((a, b) => (sort === 'budget' ? b.budget[1] - a.budget[1] : a.deliveryBy.localeCompare(b.deliveryBy)));
  }, [f, sort]);

  return (
    <Screen header={<BackHeader title="Custom Stitching Leads" sub="Live tailoring exchange" right={<Tag label={`${LEADS.length} Open`} icon="bolt" color={colors.secondary} bg={colors.goldSoft} />} />}>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 12 }}>Shoppers looking for custom tailoring, with ready 2D/3D patterns and saved measurements.</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        {FILTERS.map((x) => <Chip key={x} label={x} active={f === x} count={x === 'All Requests' ? LEADS.length : LEADS.filter((l) => l.category === x).length} onPress={() => setF(x)} />)}
      </ScrollView>
      <Row gap={8}>
        <Chip label="Budget" icon="sort" active={sort === 'budget'} onPress={() => setSort('budget')} />
        <Chip label="Deadline" icon="schedule" active={sort === 'deadline'} onPress={() => setSort('deadline')} />
        <Chip label="Near Me (25km)" icon="near_me" />
      </Row>

      <View style={{ gap: 12, marginTop: 14 }}>
        {list.map((l) => (
          <Card key={l.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={4}><Icon name="timer" size={16} color={colors.maroon} /><T v="labelMd" color={colors.maroon}>Bidding closes in {l.closesIn}</T></Row>
              {l.bids > 3 ? <Tag label="High Demand" icon="stars" color={colors.secondary} bg={colors.goldSoft} /> : null}
            </Row>
            {l.tags.includes('Drape Simulation Done') ? <Tag label="3D Rigged" icon="view_in_ar" color={colors.primary} bg={colors.primarySoft} style={{ marginTop: 8 }} /> : null}
            <T v="titleLg" style={{ marginTop: 6 }}>{l.title}</T>
            <Row gap={4}>
              <T v="bodySm" color={colors.onSurfaceVariant}>{l.client} •</T>
              <Icon name="location_on" size={13} color={colors.onSurfaceVariant} />
              <T v="bodySm" color={colors.onSurfaceVariant}>{l.area}</T>
              <Icon name="star" size={13} color={colors.gold} />
              <T v="bodySm" color={colors.onSurfaceVariant}>{l.rating} ({l.done} completed)</T>
            </Row>
            <Row gap={6} style={{ marginTop: 8, flexWrap: 'wrap' }}>
              {l.tags.map((t) => <Tag key={t} label={t} icon="check_circle" color={colors.primary} bg={colors.primarySoft} />)}
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 12, alignItems: 'flex-end' }}>
              <View>
                <T v="labelSm" color={colors.onSurfaceVariant}>Customer Budget</T>
                <Num v="titleLg">{rupee(l.budget[0])} – {rupee(l.budget[1])}</Num>
                <Num v="labelMd" color={colors.onSurfaceVariant}>{l.bids} bids • Lowest {rupee(l.lowest)}</Num>
              </View>
              <Button title="Submit Quote" icon="gavel" small onPress={() => router.push({ pathname: '/boutique/quote', params: { id: l.id } })} />
            </Row>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
