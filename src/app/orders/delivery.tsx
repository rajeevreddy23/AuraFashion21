import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Notice, Num, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { OrderThumb, TestTag, useChosenOrder } from '@/components/OrderBits';
import { COMMERCE, rupee } from '@/config/pricing';
import { orders } from '@/services/api';
import { CustomOrder, happenedAt, milestones, TEST_MODE, useCustomOrders } from '@/services/customOrders';

const CHECKS = [
  ['The parcel arrived sealed', 'No tears, damp patches or opened tape'],
  ['Every piece is here', 'Count them against what you ordered'],
  ['Colour and work match', 'Compare with your design in daylight'],
  ['It fits', 'Try it on with the innerwear and heels you will wear'],
];

/** Doorstep check: the last payment is released only from here. */
export default function Delivery() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const got = useChosenOrder(id, '/orders/delivery', 'Delivery check', 'When a stitched outfit reaches you, you check it here before the last payment is released.');
  return got.order ? <Check o={got.order} refresh={got.refresh} /> : got.screen;
}

function Check({ o, refresh }: { o: CustomOrder; refresh: () => void }) {
  const patch = useCustomOrders((s) => s.patch);
  const [checked, setChecked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30e3); return () => clearInterval(t); }, []);
  const steps = milestones(o, COMMERCE.escrowMilestones);
  const last = steps[steps.length - 1];
  const at = happenedAt(o, 'delivered');
  const left = at ? at + COMMERCE.acceptanceWindowHours * 3600e3 - now : 0;
  const early = steps.find((s) => s.state === 'ready' && s.key !== 'delivery');

  const accept = async () => {
    setBusy(true);
    try {
      await orders.approveMilestone(o.id, 'delivery');
      patch(o.id, { released: [...(o.released ?? []), 'delivery'] });
      refresh();
      toast(TEST_MODE ? 'Delivery accepted (test order)' : 'Accepted. The last payment is released');
      router.replace(`/orders/${o.id}`);
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not update'); } finally { setBusy(false); }
  };

  return (
    <Screen
      header={<BackHeader title="Delivery check" sub={`#${o.id}`} />}
      footer={last.state === 'ready' ? (
        <View style={{ gap: 8 }}>
          <Button title={`Accept and release ${rupee(last.amount)}`} icon="verified" loading={busy} disabled={checked.length < CHECKS.length} onPress={accept} />
          <Button title="Something is wrong" icon="flag" kind="danger" onPress={() => router.push({ pathname: '/orders/dispute', params: { id: o.id } })} />
        </View>
      ) : <Button title="Back to the order" kind="outline" onPress={() => router.replace(`/orders/${o.id}`)} />}
    >
      <View style={st.hero}>
        <Row style={{ justifyContent: 'space-between' }} gap={8}>
          <Row gap={8} style={{ flex: 1 }}><Icon name={last.state === 'approved' ? 'check_circle' : 'local_shipping'} color="#fff" /><T v="titleSm" color="#fff">{last.state === 'approved' ? 'You accepted this delivery' : o.status === 'delivered' ? 'Marked as delivered' : 'Not delivered yet'}</T></Row>
          <TestTag />
        </Row>
        {last.state === 'ready' && left > 0 ? (
          <>
            <T v="labelMd" color="rgba(255,255,255,0.8)" style={{ marginTop: 12 }}>Time to check it</T>
            <Num style={{ fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 30, color: '#fff' }}>{Math.floor(left / 3600e3)} h {Math.floor((left % 3600e3) / 60e3)} min</Num>
          </>
        ) : null}
        <T v="bodySm" color="rgba(255,255,255,0.85)" style={{ marginTop: 6 }}>{last.state === 'approved' ? 'Every payment for this order is settled.' : early ? `Approve "${early.label}" first.` : o.status === 'delivered' ? `Try it on and report any problem within ${COMMERCE.acceptanceWindowHours} hours of delivery.` : 'This page opens up when the boutique marks the order as delivered.'}</T>
      </View>
      <Card style={{ marginTop: 14 }}>
        <Row gap={12}>
          <OrderThumb o={o} w={64} h={80} />
          <View style={{ flex: 1, gap: 3 }}>
            <T v="titleSm">{o.title}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{o.boutiqueName}</T>
            <Num v="bodySm" color={colors.onSurfaceVariant}>{rupee(last.amount)} of {rupee(o.quote ?? 0)} {last.state === 'approved' ? 'released' : 'still held'}</Num>
          </View>
        </Row>
      </Card>
      {last.state === 'ready' ? (
        <>
          <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 8 }}>
            <T v="headlineSm">Check before you accept</T>
            <T v="labelLg" color={colors.primary}>{checked.length} / {CHECKS.length}</T>
          </Row>
          <View style={{ gap: 8 }}>
            {CHECKS.map(([t, s], i) => {
              const on = checked.includes(i);
              return (
                <Pressable key={t} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t} onPress={() => setChecked((c) => (on ? c.filter((x) => x !== i) : [...c, i]))} style={[st.check, on && { borderColor: colors.primary }]}>
                  <View style={[st.box, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>{on ? <Icon name="check" size={14} color="#fff" /> : null}</View>
                  <View style={{ flex: 1 }}><T v="titleSm">{t}</T><T v="bodySm" color={colors.onSurfaceVariant}>{s}</T></View>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
      {o.issue?.open ? <Notice style={{ marginTop: 14 }} tone="maroon" icon="flag" title="You reported a problem" text="The last payment stays on hold until it is settled." /> : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { marginTop: 12, borderRadius: radius.xl, padding: 18, backgroundColor: colors.primary },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center' },
});
