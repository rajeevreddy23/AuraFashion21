import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Card, Divider, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { MaterialCard } from '@/components/MaterialCard';
import { OrderThumb, TestTag } from '@/components/OrderBits';
import { TestNote } from '@/components/TestNote';
import { Empty } from '@/components/next/kit';
import { COMMERCE, rupee } from '@/config/pricing';
import { orders } from '@/services/api';
import { payOnce, realDressApi } from '@/services/backend';
import { BoughtOrder, CustomOrder, happenedAt, isPaid, niceDay, materialReady, milestones, STATUS_LABEL, TEST_MODE, useCustomOrders, useOrderList } from '@/services/customOrders';
import { useApp } from '@/store/useApp';

const day = (at?: number) => (at ? new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default function OrderPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { list, state, refresh } = useOrderList('customer');
  const custom = list.find((o) => o.id === id);
  const bought = useCustomOrders((s) => s.bought.find((o) => o.id === id));
  if (bought) return <Bought o={bought} />;
  if (custom) return <Stitching o={custom} refresh={refresh} />;
  return (
    <Screen header={<BackHeader title="Order" />}>
      {state === 'loading' ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 24, textAlign: 'center' }}>Loading your order…</T> : (
        <Empty icon="receipt_long" title="This order is not on your account" text="It may belong to another sign-in, or the link may be old.">
          <Button title="My orders" icon="receipt_long" onPress={() => router.replace('/orders')} />
        </Empty>
      )}
    </Screen>
  );
}

/** A piece bought from the shop. */
function Bought({ o }: { o: BoughtOrder }) {
  const products = useApp((s) => s.products);
  const add = useApp((s) => s.addToCart);
  const again = () => {
    const still = o.items.filter((i) => products.some((p) => p.id === i.productId));
    if (!still.length) return toast('These pieces are no longer sold');
    still.forEach((i) => add({ productId: i.productId, variantId: i.variantId, size: i.size, qty: i.qty }));
    router.push('/cart');
  };
  const sub = o.total - o.shipping;
  return (
    <Screen header={<BackHeader title="Order" sub={`#${o.id}`} />} footer={<Button title="Buy these again" icon="shopping_bag" kind="outline" onPress={again} />}>
      <Card style={{ marginTop: 12 }}>
        <Row gap={10}>
          <View style={[st.node, { backgroundColor: o.test ? colors.goldSoft : colors.primarySoft }]}><Icon name={o.test ? 'science' : 'check'} size={18} color={o.test ? colors.secondary : colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <T v="titleLg">{o.test ? 'Test order saved' : 'Order placed'}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{day(o.at)}</T>
          </View>
        </Row>
        {o.test ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>Payments were not switched on when you placed this, so nothing was charged and nothing will be delivered.</T> : null}
      </Card>
      <View style={{ gap: 10, marginTop: 14 }}>
        {o.items.map((i) => (
          <Card key={`${i.productId}${i.variantId}${i.size}`} onPress={() => router.push(`/product/${i.productId}`)}>
            <Row gap={12}>
              <Photo src={i.image} label="" rounded={radius.base} style={{ width: 64, height: 82 }} />
              <View style={{ flex: 1, gap: 4 }}>
                <T v="titleSm">{i.title}</T>
                <Row gap={6}><Tag label={`Size ${i.size}`} /><Tag label={`Qty ${i.qty}`} /></Row>
                <Num v="titleSm">{rupee(i.price * i.qty)}</Num>
              </View>
            </Row>
          </Card>
        ))}
      </View>
      <Card style={{ marginTop: 14 }}>
        <Line k="Pieces" v={rupee(sub)} />
        <Line k="Delivery" v={o.shipping ? rupee(o.shipping) : 'Free'} />
        <Divider style={{ marginVertical: 8 }} />
        <Line k="Total" v={rupee(o.total)} strong />
      </Card>
      {o.to.line ? (
        <Card style={{ marginTop: 14 }}>
          <T v="titleSm">Deliver to</T>
          <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>{o.to.name}{'\n'}{o.to.line}{'\n'}{o.to.pin}</T>
        </Card>
      ) : null}
    </Screen>
  );
}
const Line = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => (
  <Row style={{ justifyContent: 'space-between', paddingVertical: 3 }}><T v={strong ? 'titleLg' : 'bodyMd'} color={strong ? undefined : colors.onSurfaceVariant}>{k}</T><Num v={strong ? 'titleLg' : 'bodyMd'}>{v}</Num></Row>
);

const ABOUT: Record<string, { icon: string; wait: string; ready: string }> = {
  cut: { icon: 'content_cut', wait: 'Opens when the boutique starts cutting your fabric.', ready: 'The boutique has started. Approve to release the first part.' },
  trial: { icon: 'checkroom', wait: 'Opens when the piece is ready to try.', ready: 'Try it on and check the fit before you approve.' },
  delivery: { icon: 'local_shipping', wait: 'Opens when the boutique marks it as delivered.', ready: 'Check the finished piece, then approve the last part.' },
};

/** A custom-stitched order: material, stages and what each payment waits for. */
function Stitching({ o, refresh }: { o: CustomOrder; refresh: () => Promise<void> }) {
  const patch = useCustomOrders((s) => s.patch);
  const setMaterial = useCustomOrders((s) => s.setMaterial);
  const [busy, setBusy] = useState(false);
  const steps = milestones(o, COMMERCE.escrowMilestones);
  const total = o.quote ?? 0;
  const released = steps.filter((s) => s.state === 'approved').reduce((n, s) => n + s.amount, 0);
  const ready = steps.find((s) => s.state === 'ready');
  const paid = isPaid(o.status);
  const done = steps.every((s) => s.state === 'approved');

  const act = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { toast(e instanceof Error ? e.message : 'Could not update'); } finally { setBusy(false); } };
  const approve = () => act(async () => {
    if (!ready) return;
    if (ready.key === 'delivery') return router.push({ pathname: '/orders/delivery', params: { id: o.id } });
    await orders.approveMilestone(o.id, ready.key);
    patch(o.id, { released: [...(o.released ?? []), ready.key] });
    await refresh();
    toast(TEST_MODE ? 'Stage approved (test order)' : `${rupee(ready.amount)} released to ${o.boutiqueName}`);
  });
  const material = (how: 'pickup' | 'self_drop') => act(async () => {
    if (how === 'pickup' && !(await payOnce('fabric_pickup', o.id, 'Fabric pickup'))) return toast('Pickup not booked, nothing was charged');
    if (TEST_MODE) setMaterial(o.id, { status: 'sent', method: how });
    else if (how === 'self_drop') await realDressApi.materialSent(o.id);
    await refresh();
    toast(how === 'pickup' ? 'Pickup saved' : 'Marked as drop-off');
  });

  if (!paid) return (
    <Screen header={<BackHeader title="Order" sub={`#${o.id}`} />}>
      <Empty icon="request_quote" title={STATUS_LABEL[o.status]} text="Tracking starts once you accept a quote and pay.">
        <Button title="See the request" onPress={() => router.replace({ pathname: '/custom/bids', params: { id: o.id } })} />
      </Empty>
    </Screen>
  );

  return (
    <Screen
      header={<BackHeader title="Order Tracker" sub={`#${o.id}`} right={<Tag label="Escrow" icon="verified_user" color={colors.primary} bg={colors.primarySoft} />} />}
      footer={o.issue?.open ? (
        <Button title="See the problem you reported" icon="flag" kind="outline" onPress={() => router.push({ pathname: '/orders/dispute', params: { id: o.id } })} />
      ) : (
        <View style={{ gap: 8 }}>
          {ready ? <Button title={ready.key === 'delivery' ? 'Check and accept delivery' : `Approve and release ${rupee(ready.amount)}`} icon="lock_open" loading={busy} onPress={approve} /> : null}
          <Button title="Ask for a change or report a problem" icon="flag" kind="outline" onPress={() => router.push({ pathname: '/orders/dispute', params: { id: o.id } })} />
        </View>
      )}
    >
      <View style={[st.hero, shadow]}>
        <Row style={{ justifyContent: 'space-between' }}><T v="labelMd" color="rgba(255,255,255,0.8)">Order total</T><TestTag /></Row>
        <Num style={{ fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 34, color: '#fff' }}>{rupee(total)}</Num>
        <Row gap={10} style={{ marginTop: 10 }}>
          {[['Released', rupee(released)], ['Held', rupee(total - released)], ['Approved', `${steps.filter((s) => s.state === 'approved').length} of ${steps.length}`]].map(([k, v]) => (
            <View key={k} style={st.stat}><T v="labelSm" color="rgba(255,255,255,0.75)">{k}</T><Num v="titleSm" color="#fff">{v}</Num></View>
          ))}
        </Row>
      </View>

      <Card style={{ marginTop: 14 }}>
        <Row gap={12}>
          <OrderThumb o={o} w={64} h={80} />
          <View style={{ flex: 1, gap: 3 }}>
            <T v="titleSm">{o.title}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{o.boutiqueName}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{STATUS_LABEL[o.status]}{o.ready_by ? ` • ready by ${niceDay(o.ready_by)}` : ''}</T>
          </View>
        </Row>
      </Card>
      {o.issue?.open ? <Notice tone="maroon" icon="flag" style={{ marginTop: 14 }} title="You reported a problem" text={`${o.issue.category}. Remaining payments stay on hold until it is settled.`} /> : null}
      <View style={{ marginTop: 14 }}>
        <MaterialCard material={o.material} status={o.status} busy={busy} onPickup={() => material('pickup')} onSelfDrop={() => material('self_drop')} />
      </View>

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 10 }}>Stages and payments</T>
      {steps.map((s, i) => {
        const a = ABOUT[s.key];
        const ok = s.state === 'approved', now = s.state === 'ready';
        return (
          <Row key={s.key} gap={12} style={{ alignItems: 'stretch' }}>
            <View style={{ alignItems: 'center', width: 32 }}>
              <View style={[st.node, ok && { backgroundColor: colors.primary }, now && { backgroundColor: colors.goldSoft, borderColor: colors.gold, borderWidth: 2 }]}>
                <Icon name={ok ? 'check' : now ? a.icon : 'lock'} size={16} color={ok ? '#fff' : now ? colors.secondary : colors.outline} />
              </View>
              {i < steps.length - 1 ? <View style={[st.rail, ok && { backgroundColor: colors.primary }]} /> : null}
            </View>
            <View style={[st.ms, now && { borderColor: colors.gold, borderWidth: 1.5, ...shadow }]}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="labelMd" color={ok ? colors.primary : now ? colors.secondary : colors.outline}>{ok ? 'Approved' : now ? 'Ready for you' : 'Waiting'}</T>
                <Num v="labelLg">{rupee(s.amount)} ({s.pct}%)</Num>
              </Row>
              <T v="titleSm" style={{ marginTop: 4 }}>{s.label}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{ok ? 'Released to the boutique.' : now ? a.ready : s.key === 'cut' && !materialReady(o.material) ? 'Opens once the fabric is at the boutique and cutting starts.' : a.wait}</T>
              {now && s.key === 'trial' ? <Button title="Open the trial checklist" icon="straighten" small kind="outline" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => router.push({ pathname: '/orders/trial', params: { id: o.id } })} /> : null}
            </View>
          </Row>
        );
      })}
      {done ? <Notice icon="celebration" title="All done" text="Every stage is approved. Enjoy wearing it." /> : null}

      {o.log?.length ? (
        <>
          <T v="headlineSm" style={{ marginTop: 14, marginBottom: 8 }}>What happened</T>
          <Card>
            {[['requested', 'Request sent'], ['quoted', 'Quote received'], ['paid', 'Quote accepted and paid'], ['in_production', 'Stitching started'], ['trial', 'Ready for trial'], ['delivered', 'Delivered']].flatMap(([k, l]) => {
              const at = happenedAt(o, k as 'paid');
              return at ? [<Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 6 }}><T v="bodyMd">{l}</T><T v="bodySm" color={colors.onSurfaceVariant}>{day(at)}</T></Row>] : [];
            })}
          </Card>
        </>
      ) : null}
      <TestNote about="order" style={{ marginTop: 14 }} />
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { marginTop: 12, borderRadius: radius.xl, padding: 18, backgroundColor: colors.primary },
  stat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.md, padding: 8 },
  node: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  rail: { flex: 1, width: 2, backgroundColor: colors.surfaceHigh, marginVertical: 2 },
  ms: { flex: 1, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost, marginBottom: 12 },
});
