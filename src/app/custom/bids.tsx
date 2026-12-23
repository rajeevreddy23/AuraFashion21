import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { CustomOrderCard, OrderThumb, TestTag } from '@/components/OrderBits';
import { TestNote } from '@/components/TestNote';
import { Empty } from '@/components/next/kit';
import { ago, niceDay, CustomOrder, isOpen, isPaid, STATUS_LABEL, TEST_MODE, useCustomOrders, useOrderList } from '@/services/customOrders';
import { COMMERCE, rupee } from '@/config/pricing';
import { payOnce, realDressApi } from '@/services/backend';
import FamilyPreview from '@/components/group/FamilyPreview';
import { OCCASIONS, OUTFITS, THEMES } from '@/data/groupThemes';
import { ensureVerified } from '@/services/verify';

/** Requests sent to boutiques and the quotes that came back. */
export default function Quotes() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { list, state, refresh } = useOrderList('customer');
  const one = list.find((o) => o.id === id) ?? (!id && list.length === 1 ? list[0] : undefined);
  if (one) return <Request o={one} refresh={refresh} />;
  return (
    <Screen header={<BackHeader title="My Quote Requests" />}>
      {list.length ? (
        <View style={{ gap: 12, marginTop: 14 }}>
          {[...list].sort((a, b) => Number(isOpen(b.status)) - Number(isOpen(a.status)) || b.createdAt - a.createdAt).map((o) => <CustomOrderCard key={o.id} o={o} />)}
          <Button title="Ask for another quote" icon="add" kind="outline" onPress={() => router.push('/custom/request')} />
        </View>
      ) : state === 'loading' ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 24, textAlign: 'center' }}>Loading your requests…</T> : (
        <Empty icon="request_quote" title="No quote requests yet" text="Pick a dress or draw your own, say what you want to spend, and boutiques answer with a price and a date.">
          <Button title="Ask for a quote" icon="send" onPress={() => router.push('/custom/request')} />
          <Button title="Design something first" icon="brush" kind="outline" onPress={() => router.replace('/(tabs)/design')} />
        </Empty>
      )}
    </Screen>
  );
}

function Request({ o, refresh }: { o: CustomOrder; refresh: () => Promise<void> }) {
  const patch = useCustomOrders((s) => s.patch);
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { toast(e instanceof Error ? e.message : 'Could not update'); } finally { setBusy(false); } };
  const pay = () => act(async () => {
    if (!(await ensureVerified())) return;
    if (!TEST_MODE && o.status === 'quoted') await realDressApi.accept(o.id);
    // the server reads the amount from its own record; only the id is sent
    if (!(await payOnce('custom_order', o.id, o.title))) { await refresh(); return toast('Payment not completed, nothing was charged'); }
    if (TEST_MODE) patch(o.id, { status: 'paid' }); else await refresh();
    toast(TEST_MODE ? 'Test order started. No money was taken' : `${rupee(o.quote ?? 0)} held in escrow`);
    router.replace(`/orders/${o.id}`);
  });
  const cancel = () => act(async () => {
    if (TEST_MODE || o.id.startsWith('REQ-')) patch(o.id, { status: 'cancelled' }); else { await realDressApi.cancel(o.id); await refresh(); }
    toast('Request cancelled');
  });
  const quoted = o.status === 'quoted' || o.status === 'accepted';
  const g = o.group;
  const theme = THEMES.find((x) => x.id === g?.themeId) ?? THEMES[0];

  return (
    <Screen header={<BackHeader title="Quote Request" sub={`#${o.id}`} />}
      footer={quoted ? (
        <Row gap={10}>
          <Button title="No, thanks" kind="outline" style={{ flex: 1 }} disabled={busy} onPress={cancel} />
          <Button title={`Pay ${rupee(o.quote ?? 0)}`} icon="lock" style={{ flex: 1.7 }} loading={busy} onPress={pay} />
        </Row>
      ) : isPaid(o.status) ? <Button title="Track the order" icon="receipt_long" onPress={() => router.push(`/orders/${o.id}`)} /> : undefined}>
      <Card style={{ marginTop: 12 }}>
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <OrderThumb o={o} />
          <View style={{ flex: 1, gap: 5, minWidth: 0 }}>
            <Row gap={6} style={{ flexWrap: 'wrap' }}><Tag label={STATUS_LABEL[o.status]} color={colors.primary} bg={colors.primarySoft} /><TestTag /></Row>
            <T v="titleLg">{o.title}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{o.boutiqueName || 'Open to every boutique'} • {ago(o.createdAt)}</T>
            {o.budget ? <Num v="bodyMd">Budget {rupee(o.budget[0])} – {rupee(o.budget[1])}</Num> : null}
            {o.deadline ? <T v="bodySm" color={colors.onSurfaceVariant}>Needed in {o.deadline}{o.preference ? `, ${o.preference === 'own' ? 'your fabric' : 'boutique fabric'}` : ''}</T> : null}
          </View>
        </Row>
        {o.notes ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>“{o.notes}”</T> : null}
      </Card>

      {g ? (
        <Card style={{ marginTop: 12 }}>
          <Row gap={6}><Icon name="family_restroom" size={18} color={colors.primary} /><T v="titleSm">{OCCASIONS.find((x) => x.id === g.occasion)?.label} · {theme.name}</T></Row>
          <FamilyPreview members={g.members} theme={theme} mode={g.style} height={150} />
          {g.members.map((m) => (
            <Row key={m.id} style={{ justifyContent: 'space-between', marginTop: 4 }}><T v="bodyMd">{m.name}</T><T v="bodySm" color={colors.onSurfaceVariant}>{OUTFITS[m.outfit]?.label}</T></Row>
          ))}
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>One boutique stitches every outfit{g.oneFabric ? ', from one fabric lot' : ''}.</T>
        </Card>
      ) : null}

      {quoted ? (
        <Card selected style={{ marginTop: 14 }}>
          <Row gap={6}><Icon name="storefront" size={18} color={colors.primary} /><T v="titleSm" style={{ flex: 1 }}>{o.boutiqueName}</T></Row>
          <Num v="headlineLg" style={{ marginTop: 8 }}>{rupee(o.quote ?? 0)}</Num>
          {o.ready_by ? <T v="bodyMd">Ready by {niceDay(o.ready_by)}</T> : null}
          {o.boutique_notes ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>{o.boutique_notes}</T> : null}
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>Released in stages as you approve: {COMMERCE.escrowMilestones.map((m) => rupee(Math.round(((o.quote ?? 0) * m.pct) / 100))).join(', then ')}.</T>
        </Card>
      ) : o.status === 'requested' ? (
        <>
          <Empty icon="hourglass_top" title="Waiting for a quote" text="You will see the price, the date and the boutique's notes here, and get a notification. You pay nothing until you accept." />
          <Button title="Cancel this request" kind="ghost" loading={busy} onPress={cancel} />
        </>
      ) : o.status === 'rejected' ? <Notice tone="maroon" icon="info" style={{ marginTop: 14 }} title={`${o.boutiqueName || 'The boutique'} cannot make this one`} text={o.boutique_notes || 'You can change the design or the budget and ask again.'} /> : null}
      {o.status === 'rejected' || o.status === 'cancelled' ? <Button title="Ask again" icon="refresh" style={{ marginTop: 14 }} onPress={() => router.push({ pathname: '/custom/request', params: { ...(o.designId ? { designId: o.designId } : null), ...(o.productId ? { productId: o.productId } : null), ...(o.variantId ? { variantId: o.variantId } : null) } })} /> : null}
      <TestNote about={quoted ? 'pay' : 'request'} style={{ marginTop: 14 }} />
      {quoted ? <Notice style={{ marginTop: 10 }} icon="shield" title="Held until you approve" text="The full amount is held and released to the boutique stage by stage. If you report a problem, what is left stays on hold." /> : null}
    </Screen>
  );
}
