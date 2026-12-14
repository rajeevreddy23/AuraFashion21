import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Divider, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { useCustomOrders } from '@/services/customOrders';
import { COMMERCE, rupee } from '@/config/pricing';
import { payments } from '@/services/api';
import FamilyPreview from '@/components/group/FamilyPreview';
import { OCCASIONS, OUTFITS, THEMES } from '@/data/groupThemes';
import { ensureVerified } from '@/services/verify';

/** Customer compares boutique bids and pays the chosen one into escrow. */
export default function Bids() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const reqs = useApp((s) => s.customRequests);
  const accept = useApp((s) => s.acceptBid);
  const req = reqs.find((r) => r.id === id) ?? reqs[0];
  const [busy, setBusy] = useState<string | null>(null);

  if (!req)
    return (
      <Screen header={<BackHeader title="My Quote Requests" />}>
        <View style={{ alignItems: 'center', paddingVertical: 60, gap: 10 }}>
          <Icon name="gavel" size={40} color={colors.outline} />
          <T v="titleSm">No requests yet</T>
          <Button title="Design something" onPress={() => router.replace('/(tabs)/design')} />
        </View>
      </Screen>
    );

  const pay = async (bidId: string, total: number) => {
    if (!(await ensureVerified())) return;
    setBusy(bidId);
    const pickup = 0; // fabric pickup is booked later, only if the boutique asks for your material
    // Server re-reads the bid amount from its DB; the client only sends ids.
    const r = await payments.payCustomBid(req.id, bidId);
    setBusy(null);
    if (!r.ok) return toast('Payment failed — nothing was charged');
    accept(req.id, bidId, r.orderId);
    const bid = req.bids.find((b) => b.id === bidId);
    // boutique confirms the material after acceptance; the customer's preference is only a hint
    useCustomOrders.getState().add({ id: r.orderId, source: 'bid', title: req.title, boutiqueId: bid?.id ?? 'b1', boutiqueName: bid?.boutique ?? 'Boutique', customer: 'You',
      status: 'paid', quote: total, feasible: true, preference: req.fabric, material: { status: 'not_set', note: '' }, createdAt: Date.now() });
    toast(`${rupee(total + pickup)} held in escrow • order ${r.orderId}`);
    router.replace(`/orders/${r.orderId}`);
  };

  const sorted = [...req.bids].sort((a, b) => a.total - b.total);
  return (
    <Screen header={<BackHeader title="Boutique Bids" sub={req.title} />}>
      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Tag label={req.status === 'accepted' ? 'Bid accepted' : `Open • closes in ${COMMERCE.bidWindowHours}h`} icon={req.status === 'accepted' ? 'check_circle' : 'timer'} color={req.status === 'accepted' ? colors.primary : colors.secondary} bg={req.status === 'accepted' ? colors.primarySoft : colors.goldSoft} />
          <T v="labelMd" color={colors.onSurfaceVariant}>{req.id}</T>
        </Row>
        <Num v="bodyMd" style={{ marginTop: 8 }}>Budget {rupee(req.budget[0])} – {rupee(req.budget[1])} • {req.deadline} • {req.fabric === 'own' ? 'your fabric' : 'boutique fabric'}</Num>
      </Card>
      {req.group ? (() => {
        const g = req.group;
        const th = THEMES.find((x) => x.id === g.themeId) ?? THEMES[0];
        return (
          <Card style={{ marginTop: 12 }}>
            <Row gap={6}><Icon name="family_restroom" size={18} color={colors.primary} /><T v="titleSm">{OCCASIONS.find((o) => o.id === g.occasion)?.label} · {th.name}</T></Row>
            <FamilyPreview members={g.members} theme={th} mode={g.style} height={150} />
            {g.members.map((m) => (
              <Row key={m.id} style={{ justifyContent: 'space-between', marginTop: 4 }}>
                <T v="bodyMd">{m.name}</T><T v="bodySm" color={colors.onSurfaceVariant}>{OUTFITS[m.outfit].label}</T>
              </Row>
            ))}
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>One boutique stitches every outfit{g.oneFabric ? ', from one fabric lot' : ''}.</T>
          </Card>
        );
      })() : null}

      <T v="headlineSm" style={{ marginTop: 18, marginBottom: 10 }}>{sorted.length} bids received</T>
      <View style={{ gap: 12 }}>
        {sorted.map((b, i) => {
          const chosen = req.acceptedBidId === b.id;
          return (
            <Card key={b.id} selected={chosen}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Row gap={6}><Icon name="storefront" size={18} color={colors.primary} /><T v="titleSm">{b.boutique}</T><Icon name="verified" size={16} color={colors.primary} /></Row>
                  <Row gap={4}><Icon name="star" size={14} color={colors.gold} /><T v="bodySm" color={colors.onSurfaceVariant}>{b.rating} • ready in {b.days} days{b.trial ? ' • trial included' : ''}</T></Row>
                </View>
                {i === 0 ? <Tag label="Lowest" color="#fff" bg={colors.primary} /> : null}
              </Row>
              <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>{b.note}</T>
              <Divider style={{ marginVertical: 10 }} />
              <Row style={{ justifyContent: 'space-between' }}>
                <View>
                  <Num v="headlineSm">{rupee(b.total)}</Num>
                  <T v="labelSm" color={colors.onSurfaceVariant}>{COMMERCE.escrowMilestones.map((m) => rupee(Math.round((b.total * m.pct) / 100))).join(' → ')}</T>
                </View>
                {req.status === 'accepted' ? (
                  chosen ? <Button title="View order" small onPress={() => router.push(`/orders/${req.orderId}`)} /> : null
                ) : (
                  <Button title="Accept & Pay" icon="lock" small loading={busy === b.id} disabled={!!busy} onPress={() => pay(b.id, b.total)} />
                )}
              </Row>
            </Card>
          );
        })}
      </View>
      <Notice style={{ marginTop: 14 }} icon="shield" title="Escrow protected" text="The full amount is held by our payment partner and released to the boutique only when you approve each stage. Disputes freeze the remaining money." />
    </Screen>
  );
}
