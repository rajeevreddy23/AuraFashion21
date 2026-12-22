import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { TestNote } from '@/components/TestNote';
import { Empty } from '@/components/next/kit';
import { COMMERCE, rupee } from '@/config/pricing';
import { CustomOrder, isPaid, materialReady, moveOn, OrderStatus, useOrderList } from '@/services/customOrders';
import { daysUntil } from '@/smart/planner';
import { earnings } from '@/smart/orders';

const COLS: { key: OrderStatus; label: string; icon: string; next?: string }[] = [
  { key: 'paid', label: 'To start', icon: 'inventory_2', next: 'Start stitching' },
  { key: 'in_production', label: 'Stitching', icon: 'content_cut', next: 'Ready for trial' },
  { key: 'trial', label: 'Trial', icon: 'checkroom', next: 'Mark delivered' },
  { key: 'delivered', label: 'Delivered', icon: 'local_shipping' },
];
const due = (o: CustomOrder) => (o.ready_by && o.status !== 'delivered' ? daysUntil(o.ready_by) : null);

/** Every paid order by stage. */
export default function Production() {
  const { list, state, refresh } = useOrderList('boutique');
  const [busy, setBusy] = useState('');
  const jobs = list.filter((o) => isPaid(o.status));
  const soon = jobs.filter((o) => (due(o) ?? 99) <= 3).length;
  const { held } = earnings(jobs, COMMERCE.escrowMilestones, COMMERCE.customCommissionPct);

  const move = async (o: CustomOrder) => {
    setBusy(o.id);
    try { await moveOn(o); await refresh(); toast('Moved. The customer can see it'); } catch (e) { toast(e instanceof Error ? e.message : 'Could not update'); } finally { setBusy(''); }
  };

  if (!jobs.length) return (
    <Screen header={<BackHeader title="Production" />}>
      {state === 'loading' ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 24, textAlign: 'center' }}>Loading your orders…</T> : (
        <Empty icon="view_kanban" title="Nothing on the floor yet" text="When a customer accepts your quote and pays, the order shows up here and you move it from cutting to delivery.">
          <Button title="See waiting requests" icon="inbox" onPress={() => router.push('/boutique/leads')} />
        </Empty>
      )}
    </Screen>
  );

  return (
    <Screen pad={false} header={<BackHeader title="Production" />}>
      <TestNote about="boutique" style={{ marginTop: 12, marginHorizontal: 16 }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, padding: 16, paddingBottom: 14 }}>
        {[['Being made', String(jobs.filter((o) => o.status !== 'delivered').length)], ['Due in 3 days', String(soon)], ['Held for you', rupee(held)]].map(([l, v]) => (
          <View key={l} style={st.kpi}><T v="labelSm" color={colors.onSurfaceVariant}>{l}</T><Num v="titleLg">{v}</Num></View>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: 24 }}>
        {COLS.map((c) => {
          const here = jobs.filter((o) => o.status === c.key);
          return (
            <View key={c.key} style={st.col}>
              <Row gap={6} style={{ marginBottom: 10 }}><Icon name={c.icon} size={18} color={colors.primary} /><T v="titleSm" style={{ flex: 1 }}>{c.label}</T><Tag label={String(here.length)} /></Row>
              {here.map((o) => {
                const d = due(o);
                const late = d !== null && d <= 3;
                return (
                  <Pressable key={o.id} style={[st.job, late && { borderLeftColor: colors.maroon }]} onPress={() => router.push('/boutique/orders')}>
                    <T v="labelMd" color={colors.onSurfaceVariant}>#{o.id}</T>
                    <T v="titleSm" style={{ marginTop: 4 }}>{o.title}</T>
                    <T v="bodySm" color={late ? colors.maroon : colors.onSurfaceVariant}>{o.customer}{d === null ? '' : d < 0 ? ` • ${-d} days late` : d === 0 ? ' • due today' : ` • due in ${d} days`}</T>
                    {c.next ? (c.key === 'paid' && !materialReady(o.material)
                      ? <Button title="Update the fabric first" small kind="outline" style={{ marginTop: 8 }} onPress={() => router.push('/boutique/orders')} />
                      : <Button title={c.next} small kind="outline" style={{ marginTop: 8 }} loading={busy === o.id} onPress={() => move(o)} />) : null}
                  </Pressable>
                );
              })}
              {here.length === 0 ? <T v="bodySm" color={colors.outline}>Empty</T> : null}
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const st = StyleSheet.create({
  kpi: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, minWidth: 120, borderWidth: 1, borderColor: colors.ghost },
  col: { width: 250, backgroundColor: colors.surfaceLow, borderRadius: radius.lg, padding: 10 },
  job: { backgroundColor: '#fff', borderRadius: radius.md, padding: 10, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: colors.primary },
});
