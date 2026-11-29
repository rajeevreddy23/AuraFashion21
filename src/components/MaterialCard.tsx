/**
 * Customer view of the material (fabric) for a custom dress.
 * The boutique decides after the quote: "we have the material" or "we need yours".
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@/theme';
import { Button, Row, T } from './ui';
import { Icon } from './Icon';
import { COMMERCE, rupee } from '@/config/pricing';
import { canSetMaterial, Material, OrderStatus } from '@/services/customOrders';

const STEPS = ['Boutique confirms', 'Material ready'];

export function MaterialCard({ material, status, busy, onPickup, onSelfDrop }: {
  material: Material; status: OrderStatus; busy?: boolean; onPickup?: () => void; onSelfDrop?: () => void;
}) {
  if (status === 'requested' || status === 'quoted' || status === 'rejected' || status === 'cancelled') {
    return (
      <View style={st.card}>
        <Head icon="inventory_2" title="Material" tone="muted" label="After you accept" />
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>
          Once you accept the quote, the boutique tells you whether it already has the fabric or needs yours.
        </T>
      </View>
    );
  }
  const m = material;
  if (m.status === 'not_set') {
    return (
      <View style={st.card}>
        <Head icon="hourglass_top" title="Material" tone="muted" label="Waiting for boutique" />
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>The boutique is checking its stock. You'll see here if they need your fabric.</T>
        <Progress done={0} />
      </View>
    );
  }
  if (m.status === 'at_boutique') {
    return (
      <View style={[st.card, st.ok]}>
        <Head icon="verified" title="Material available" tone="ok" label="Nothing to send" />
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>The boutique has the material for this design{m.note ? `: ${m.note}` : ''}.</T>
        <Progress done={2} />
      </View>
    );
  }
  if (m.status === 'needed') {
    return (
      <View style={[st.card, st.need]}>
        <Head icon="local_shipping" title="Boutique needs your material" tone="need" label="Action needed" />
        <View style={st.note}><T v="bodyMd">{m.note}</T></View>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>Stitching starts once the boutique confirms it received the fabric.</T>
        {canSetMaterial(status) ? (
          <Row gap={8} style={{ marginTop: 12 }}>
            <Button title="I'll drop it off" kind="outline" small style={{ flex: 1 }} onPress={onSelfDrop} disabled={busy} />
            <Button title={`Book pickup ${rupee(COMMERCE.fabricPickupFee)}`} kind="primary" small style={{ flex: 1.2 }} onPress={onPickup} loading={busy} />
          </Row>
        ) : null}
        <Progress done={1} />
      </View>
    );
  }
  if (m.status === 'sent') {
    return (
      <View style={st.card}>
        <Head icon="move_to_inbox" title="Material on its way" tone="muted" label={m.method === 'pickup' ? 'Pickup booked' : 'Drop-off'} />
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>
          {m.method === 'pickup' ? 'Our courier will collect the fabric from your address.' : 'Please drop the fabric at the boutique.'} The boutique will confirm when it arrives.
        </T>
        <Progress done={1} />
      </View>
    );
  }
  return (
    <View style={[st.card, st.ok]}>
      <Head icon="task_alt" title="Material received" tone="ok" label="Transferred" />
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>The boutique confirmed it received your fabric{m.note ? ` (${m.note})` : ''}.</T>
      <Progress done={2} />
    </View>
  );
}

function Head({ icon, title, label, tone }: { icon: string; title: string; label: string; tone: 'ok' | 'need' | 'muted' }) {
  const c = tone === 'ok' ? colors.success : tone === 'need' ? colors.secondary : colors.onSurfaceVariant;
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Row gap={10}>
        <View style={[st.icon, { borderColor: c }]}><Icon name={icon} size={18} color={c} /></View>
        <T v="titleSm">{title}</T>
      </Row>
      <T v="eyebrow" color={c}>{label}</T>
    </Row>
  );
}

function Progress({ done }: { done: number }) {
  return (
    <Row gap={6} style={{ marginTop: 12 }}>
      {STEPS.map((s, i) => (
        <View key={s} style={{ flex: 1 }}>
          <View style={[st.bar, { backgroundColor: i < done ? colors.charcoal : colors.hairline }]} />
          <T v="labelSm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>{s}</T>
        </View>
      ))}
    </Row>
  );
}

const st = StyleSheet.create({
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  ok: { borderColor: '#CFE0D6' },
  need: { borderColor: colors.gold, backgroundColor: colors.goldSoft },
  icon: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceLowest },
  note: { marginTop: 10, padding: 10, borderRadius: radius.md, backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline },
  bar: { height: 3, borderRadius: 2 },
});
