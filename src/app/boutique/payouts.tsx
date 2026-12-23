import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Card, Notice, Num, Row, Screen, T } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { TestNote } from '@/components/TestNote';
import { Empty } from '@/components/next/kit';
import { COMMERCE, rupee } from '@/config/pricing';
import { isPaid, milestones, useOrderList } from '@/services/customOrders';
import { earnings } from '@/smart/orders';

const LOOK = {
  approved: { icon: 'check_circle', color: colors.primary, label: 'Released' },
  ready: { icon: 'hourglass_top', color: colors.secondary, label: 'With the customer' },
  waiting: { icon: 'lock', color: colors.outline, label: 'Held' },
};

/** What each paid order has released to the boutique, and what is still held. */
export default function Payouts() {
  const { list, state } = useOrderList('boutique');
  const jobs = list.filter((o) => isPaid(o.status));
  const fee = COMMERCE.customCommissionPct;
  const sum = earnings(jobs, COMMERCE.escrowMilestones, fee);
  return (
    <Screen header={<BackHeader title="Payouts" />}>
      <View style={[st.hero, shadow]}>
        <T v="labelMd" color="rgba(255,255,255,0.85)">Released to you</T>
        <Num style={{ fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 36, color: '#fff', marginTop: 4 }}>{rupee(sum.released)}</Num>
        <T v="bodyMd" color="rgba(255,255,255,0.85)" style={{ marginTop: 4 }}>{rupee(sum.held)} still held until customers approve</T>
      </View>
      <TestNote about="boutique" style={{ marginTop: 14 }} />
      {jobs.length ? jobs.map((o) => (
        <Card key={o.id} style={{ marginTop: 14 }}>
          <T v="titleSm">{o.title}</T>
          <Num v="bodySm" color={colors.onSurfaceVariant}>#{o.id} • {o.customer} • {rupee(o.quote ?? 0)}</Num>
          {milestones(o, COMMERCE.escrowMilestones).map((m) => {
            const l = LOOK[m.state];
            const cut = Math.round((m.amount * fee) / 100);
            return (
              <Row key={m.key} style={{ paddingVertical: 8 }} gap={10}>
                <Icon name={l.icon} size={20} color={l.color} />
                <View style={{ flex: 1 }}><T v="labelLg">{m.label}</T><Num v="bodySm" color={colors.onSurfaceVariant}>{rupee(m.amount)} less {rupee(cut)} fee</Num></View>
                <View style={{ alignItems: 'flex-end' }}><Num v="titleSm">{rupee(m.amount - cut)}</Num><T v="labelSm" color={l.color}>{l.label}</T></View>
              </Row>
            );
          })}
        </Card>
      )) : state === 'loading' ? null : (
        <Empty icon="account_balance_wallet" title="No earnings yet" text="Once a customer accepts your quote and pays, each stage and what you receive for it is listed here.">
          <Button title="See waiting requests" icon="inbox" onPress={() => router.push('/boutique/leads')} />
        </Empty>
      )}
      <Notice style={{ marginTop: 14 }} icon="info" title="How fees work" text={`Dressmate keeps ${COMMERCE.readyToWearCommissionPct}% on ready-to-wear sales and ${fee}% on custom stitching (each plus GST). Payment and transfer charges are paid by Dressmate from this fee.`} />
    </Screen>
  );
}

const st = StyleSheet.create({ hero: { marginTop: 12, borderRadius: radius.xl, padding: 18, backgroundColor: colors.primary } });
