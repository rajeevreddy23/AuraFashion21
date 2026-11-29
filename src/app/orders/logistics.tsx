import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Notice, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';

const STEPS = [
  { t: 'Client Pickup Completed', s: 'Bandra West, Mumbai', when: 'Dec 02 • 04:15 PM', done: true },
  { t: 'Sorted & Scanned at Hub', s: 'Mumbai Central Hub', when: 'Dec 03 • 09:20 PM', done: true },
  { t: 'Out for Studio Delivery', s: 'En route to Shree Boutique Studio, Santacruz West', when: 'Dec 04 • updated 18 mins ago', current: true },
  { t: 'Boutique Verification', s: 'Boutique checks fabric & uploads intake photos', when: 'Pending' },
];

/** Fabric Courier & Pickup Logistics — courier data comes from Shiprocket/Delhivery webhooks. */
export default function Logistics() {
  return (
    <Screen header={<BackHeader title="Fabric Pickup & Courier" right={<Tag label="Live" icon="sensors" color={colors.primary} bg={colors.primarySoft} />} />}>
      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="labelMd" color={colors.onSurfaceVariant}>Order #AF-8942</T>
          <Tag label="In Transit" icon="local_shipping" color={colors.secondary} bg={colors.goldSoft} />
        </Row>
        <T v="headlineSm" style={{ marginTop: 6 }}>Fabric In Transit</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>Your home → Shree Boutique Studio</T>
        <Row gap={8} style={st.eta}>
          <Icon name="schedule" size={18} color={colors.primary} />
          <T v="labelLg">Estimated arrival: Today by 3:00 PM</T>
        </Row>
        <Row gap={10} style={{ marginTop: 12 }}>
          <View style={st.pill}><T v="labelSm" color={colors.onSurfaceVariant}>Courier</T><T v="labelLg">Delhivery Express</T></View>
          <View style={st.pill}><T v="labelSm" color={colors.onSurfaceVariant}>AWB</T><T v="labelLg">BLRD-8849-IN</T></View>
          <View style={st.pill}><T v="labelSm" color={colors.onSurfaceVariant}>Seal</T><T v="labelLg">#TB-9021</T></View>
        </Row>
      </Card>

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 10 }}>Transit Timeline</T>
      {STEPS.map((s, i) => (
        <Row key={s.t} gap={12} style={{ alignItems: 'stretch' }}>
          <View style={{ alignItems: 'center', width: 28 }}>
            <View style={[st.node, s.done && { backgroundColor: colors.primary }, s.current && { backgroundColor: colors.gold }]}>
              <Icon name={s.done ? 'check' : s.current ? 'local_shipping' : 'storefront'} size={14} color={s.done || s.current ? '#fff' : colors.outline} />
            </View>
            {i < STEPS.length - 1 ? <View style={[st.rail, s.done && { backgroundColor: colors.primary }]} /> : null}
          </View>
          <View style={{ flex: 1, paddingBottom: 16 }}>
            <Row gap={6}><T v="titleSm">{s.t}</T>{s.current ? <Tag label="Current" color="#fff" bg={colors.gold} /> : null}</Row>
            <T v="bodySm" color={colors.onSurfaceVariant}>{s.s}</T>
            <T v="labelSm" color={colors.outline}>{s.when}</T>
          </View>
        </Row>
      ))}
      <Notice icon="verified" title="Tamper-evident bag" text="The seal number is checked at pickup and again by the boutique. Any mismatch freezes the order automatically." />
      <Row gap={10} style={{ marginTop: 14 }}>
        <Button title="Call Courier" icon="call" kind="outline" style={{ flex: 1 }} onPress={() => toast('Connecting via masked call…')} />
        <Button title="Tracker" icon="shield" style={{ flex: 1 }} onPress={() => router.push('/orders/AF-8942')} />
      </Row>
    </Screen>
  );
}

const st = StyleSheet.create({
  eta: { marginTop: 12, backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 10 },
  pill: { flex: 1, backgroundColor: colors.surfaceLow, borderRadius: radius.md, padding: 8 },
  node: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  rail: { flex: 1, width: 2, backgroundColor: colors.surfaceHigh, marginVertical: 2 },
});
