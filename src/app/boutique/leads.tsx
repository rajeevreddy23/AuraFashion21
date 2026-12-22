import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Chip, Notice, Row, Screen, T } from '@/components/ui';
import { LeadCard } from '@/components/LeadCard';
import { TestNote } from '@/components/TestNote';
import { Empty } from '@/components/next/kit';
import { useOrderList } from '@/services/customOrders';

export default function Leads() {
  const [sort, setSort] = useState<'new' | 'budget'>('new');
  const { list, state, refresh } = useOrderList('boutique');
  const leads = useMemo(() => list.filter((o) => o.status === 'requested').sort((a, b) => (sort === 'budget' ? (b.budget?.[1] ?? 0) - (a.budget?.[1] ?? 0) : b.createdAt - a.createdAt)), [list, sort]);
  return (
    <Screen header={<BackHeader title="Stitching Leads" sub="Shoppers waiting for a price" />}>
      <TestNote about="boutique" style={{ marginTop: 12 }} />
      {state === 'failed' ? <View style={{ gap: 10, marginTop: 14 }}><Notice tone="maroon" icon="cloud_off" text="Requests could not be loaded." /><Button title="Try again" kind="outline" onPress={refresh} /></View>
        : state === 'loading' ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 24, textAlign: 'center' }}>Loading requests…</T>
          : leads.length ? (
            <>
              {leads.length > 1 ? <Row gap={8} style={{ marginTop: 14 }}><Chip label="Newest" active={sort === 'new'} onPress={() => setSort('new')} /><Chip label="Highest budget" active={sort === 'budget'} onPress={() => setSort('budget')} /></Row> : null}
              <View style={{ gap: 12, marginTop: 14 }}>{leads.map((o) => <LeadCard key={o.id} o={o} />)}</View>
            </>
          ) : (
            <Empty icon="inbox" title="No requests waiting" text="New stitching requests land here with the design, budget and measurements, ready for your price.">
              <Button title="Orders in progress" icon="content_cut" onPress={() => router.push('/boutique/orders')} />
              <Button title="Upload a design" icon="add" kind="outline" onPress={() => router.push('/boutique/upload')} />
            </Empty>
          )}
    </Screen>
  );
}
