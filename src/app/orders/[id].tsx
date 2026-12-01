import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Card, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { ORDERS, Order } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { COMMERCE, rupee } from '@/config/pricing';
import { orders } from '@/services/api';
import { payOnce } from '@/services/backend';
import { materialReady, useCustomOrders } from '@/services/customOrders';
import { MaterialCard } from '@/components/MaterialCard';

/** Escrow & Milestone Tracker (customer view of a custom-stitching order). */
export default function EscrowTracker() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const reqs = useApp((st) => st.customRequests);
  const fromReq = reqs.find((r) => r.orderId === id);
  const bid = fromReq?.bids.find((b) => b.id === fromReq.acceptedBidId);
  const o: Order =
    ORDERS.find((x) => x.id === id) ??
    (fromReq && bid
      ? { id: id!, title: fromReq.title, boutique: bid.boutique, customer: 'You', total: bid.total, kind: 'custom', stage: 0, image: fromReq.productId ? (fromReq.variantId ?? 'royal-zari-lehenga') : 'royal-zari-lehenga', targetDispatch: `in ${bid.days} days` }
      : ORDERS[0]);
  const co = useCustomOrders((x) => x.list.find((c) => c.id === id));
  const setMaterial = useCustomOrders((x) => x.setMaterial);
  const matOk = co ? materialReady(co.material) : true;
  const [stage, setStage] = useState(o.stage); // index of the milestone awaiting approval (0 = intake done)
  const [busy, setBusy] = useState(false);

  const steps = [
    { key: 'intake', label: matOk ? 'Material Ready & Inspected' : 'Waiting for Material', pct: 0, icon: 'inventory_2', desc: matOk ? 'Fabric available at the boutique or received from you, and checked.' : 'The boutique needs material before cutting can start — see Material above.', go: '/orders/logistics' },
    ...COMMERCE.escrowMilestones.map((m) => ({
      key: m.key,
      label: m.label,
      pct: m.pct,
      icon: m.key === 'cut' ? 'content_cut' : m.key === 'trial' ? 'checkroom' : 'local_shipping',
      desc: m.key === 'cut' ? 'Kali panels cut to your saved measurements. Video proof from the boutique.' : m.key === 'trial' ? 'Embroidery + trial fitting against your 3D avatar spec.' : `Paid only after you approve, or automatically ${COMMERCE.acceptanceWindowHours}h after delivery if no dispute.`,
      go: m.key === 'trial' ? '/orders/trial' : m.key === 'delivery' ? '/orders/delivery' : undefined,
    })),
  ];
  const amt = (pct: number) => Math.round((o.total * pct) / 100);
  const released = steps.slice(1, stage + 1).reduce((s, x) => s + amt(x.pct), 0);
  const current = steps[stage + 1];

  const release = async () => {
    if (!current) return;
    setBusy(true);
    await orders.approveMilestone(o.id, current.key);
    setBusy(false);
    setStage(stage + 1);
    toast(`${rupee(amt(current.pct))} released to ${o.boutique}`);
  };

  return (
    <Screen
      header={<BackHeader title="Order Tracker" right={<Tag label="Escrow" icon="verified_user" color={colors.primary} bg={colors.primarySoft} />} />}
      footer={
        current && !matOk ? (
          <Notice tone="gold" icon="inventory_2" text="Milestones unlock once the material is ready at the boutique." />
        ) : current ? (
          <View style={{ gap: 8 }}>
            <Button title={`Release ${rupee(amt(current.pct))}`} icon="lock_open" loading={busy} onPress={release} />
            <Row gap={8}>
              <Button title="Request Revision" icon="build" kind="outline" small style={{ flex: 1 }} onPress={() => toast('Revision request sent to boutique')} />
              <Button title="Raise Dispute" icon="flag" kind="danger" small style={{ flex: 1 }} onPress={() => router.push('/orders/dispute')} />
            </Row>
          </View>
        ) : (
          <Button title="Leave a Review" icon="star" kind="gold" onPress={() => toast('Thanks for your review!')} />
        )
      }
    >
      <LinearGradient colors={[colors.primary, colors.primary]} style={[st.hero, shadow]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="labelMd" color="rgba(255,255,255,0.8)">Order #{o.id}</T>
          <Tag label="100% Protected" icon="shield_lock" color={colors.primaryDark} bg={colors.primaryFixed} />
        </Row>
        <T v="labelMd" color="rgba(255,255,255,0.8)" style={{ marginTop: 10 }}>Total Escrow Value</T>
        <Num style={{ fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 34, color: '#fff' }}>{rupee(o.total)}</Num>
        <Row gap={10} style={{ marginTop: 10 }}>
          <View style={st.stat}><T v="labelSm" color="rgba(255,255,255,0.75)">Released</T><Num v="titleSm" color="#fff">{rupee(released)}</Num></View>
          <View style={st.stat}><T v="labelSm" color="rgba(255,255,255,0.75)">Held safely</T><Num v="titleSm" color="#fff">{rupee(o.total - released)}</Num></View>
          <View style={st.stat}><T v="labelSm" color="rgba(255,255,255,0.75)">Stage</T><Num v="titleSm" color="#fff">{Math.min(stage + 2, 4)} of 4</Num></View>
        </Row>
      </LinearGradient>

      <Card style={{ marginTop: 14 }}>
        <Row gap={12}>
          <Photo src={o.image} label="" rounded={radius.base} style={{ width: 64, height: 80 }} />
          <View style={{ flex: 1 }}>
            <Tag label="Bespoke" color={colors.secondary} bg={colors.goldSoft} />
            <T v="titleSm" style={{ marginTop: 4 }}>{o.title}</T>
            <Row gap={4}><Icon name="storefront" size={14} color={colors.onSurfaceVariant} /><T v="bodySm" color={colors.onSurfaceVariant}>{o.boutique}</T></Row>
            <Row gap={4}><Icon name="event" size={14} color={colors.onSurfaceVariant} /><T v="bodySm" color={colors.onSurfaceVariant}>Target dispatch: {o.targetDispatch}</T></Row>
          </View>
        </Row>
      </Card>

      {co ? (
        <View style={{ marginTop: 14 }}>
          <MaterialCard material={co.material} status={co.status} busy={busy}
            onPickup={async () => { setBusy(true); try { if (await payOnce('fabric_pickup', co.id, 'Fabric pickup')) { setMaterial(co.id, { status: 'sent', method: 'pickup' }); toast('Pickup booked'); } } finally { setBusy(false); } }}
            onSelfDrop={() => { setMaterial(co.id, { status: 'sent', method: 'self_drop' }); toast('Marked as drop-off'); }} />
        </View>
      ) : null}

      <Notice style={{ marginTop: 14 }} icon="account_balance" title="Milestone escrow" text="Your money is held by our payment partner and paid to the boutique only when you approve each stage." />

      <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 10 }}>
        <T v="headlineSm">Escrow Milestones</T>
        <T v="labelMd" color={colors.onSurfaceVariant}>4 Stages</T>
      </Row>
      {steps.map((s, i) => {
        const done = i <= stage;
        const active = i === stage + 1;
        return (
          <Row key={s.key} gap={12} style={{ alignItems: 'stretch' }}>
            <View style={{ alignItems: 'center', width: 32 }}>
              <View style={[st.node, done && { backgroundColor: colors.primary }, active && { backgroundColor: colors.goldSoft, borderColor: colors.gold, borderWidth: 2 }]}>
                <Icon name={done ? 'check' : active ? s.icon : 'lock'} size={16} color={done ? '#fff' : active ? colors.secondary : colors.outline} />
              </View>
              {i < steps.length - 1 ? <View style={[st.rail, done && { backgroundColor: colors.primary }]} /> : null}
            </View>
            <View style={[st.ms, active && { borderColor: colors.gold, borderWidth: 1.5, ...shadow }]}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="labelMd" color={done ? colors.primary : active ? colors.secondary : colors.outline}>
                  Milestone {i + 1} • {done ? 'Approved' : active ? 'Action Required' : 'Locked'}
                </T>
                <Num v="labelLg">{s.pct ? `${s.pct}% (${rupee(amt(s.pct))})` : '₹0 (Intake)'}</Num>
              </Row>
              <T v="titleSm" style={{ marginTop: 4 }}>{s.label}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{s.desc}</T>
              {(done || active) && s.go ? (
                <Button title="View proof" icon="photo_library" small kind="ghost" style={{ alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 0 }} onPress={() => router.push(s.go!)} />
              ) : null}
            </View>
          </Row>
        );
      })}
      <Notice style={{ marginTop: 6 }} tone="gold" icon="gavel" title="Dressmate Mediation" text={`If anything doesn't match the agreed spec, money stays locked while an independent tailor reviews within ${COMMERCE.disputeResponseHours} hours.`} />
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { marginTop: 12, borderRadius: radius.xl, padding: 18 },
  stat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.md, padding: 8 },
  node: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  rail: { flex: 1, width: 2, backgroundColor: colors.surfaceHigh, marginVertical: 2 },
  ms: { flex: 1, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost, marginBottom: 12 },
});
