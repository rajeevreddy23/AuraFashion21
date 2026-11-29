import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Divider, Field, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { LEADS } from '@/data/mock';
import { COMMERCE, rupee } from '@/config/pricing';
import { boutique } from '@/services/api';

const LINES = [
  { k: 'base', l: 'Base Stitching & Tailoring', s: 'Skirt + Choli + Dupatta', def: 7500 },
  { k: 'emb', l: 'Hand Embroidery & Zardozi Finishing', s: 'Border touch-ups', def: 3500 },
  { k: 'lining', l: 'Lining & Can-Can Layers', s: 'Double flare stiffener', def: 1600 },
  { k: 'trims', l: 'Fall, Pico & Latkan Trims', s: 'Matching potli tassels', def: 900 },
];

export default function Quote() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const lead = LEADS.find((l) => l.id === id) ?? LEADS[0];
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(LINES.map((l) => [l.k, String(l.def)])));
  const [days, setDays] = useState(14);
  const [trial, setTrial] = useState(true);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const total = LINES.reduce((s, l) => s + Number(vals[l.k] || 0), 0) + (trial ? 0 : 0);
  const fee = Math.round((total * COMMERCE.customCommissionPct) / 100);
  const inRange = total >= lead.budget[0] && total <= lead.budget[1];
  const win = Math.max(5, Math.min(97, Math.round(100 - Math.max(0, total - lead.lowest) / 80 - (inRange ? 0 : 25) - Math.max(0, days - 14) * 2)));

  const submit = async () => {
    if (total < COMMERCE.minCustomQuote) return toast(`Minimum quote is ${rupee(COMMERCE.minCustomQuote)}`);
    if (total > 1000000) return toast('Quote looks too high');
    setBusy(true);
    await boutique.submitQuote(lead.id, total, days);
    setBusy(false);
    toast('Quote submitted to customer');
    router.back();
  };

  return (
    <Screen header={<BackHeader title="Send Quote" />} footer={<Button title={`Submit Quote • ${rupee(total)}`} icon="send" loading={busy} onPress={submit} />}>
      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Tag label="Priority Lead" icon="verified" color={colors.secondary} bg={colors.goldSoft} />
          <T v="labelMd" color={colors.maroon}>Expires in {lead.closesIn}</T>
        </Row>
        <T v="titleLg" style={{ marginTop: 6 }}>{lead.title}</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>{lead.client} • {lead.area}</T>
        <Row gap={10} style={{ marginTop: 10 }}>
          <View style={st.info}><T v="labelSm" color={colors.onSurfaceVariant}>Client Budget</T><Num v="titleSm">{rupee(lead.budget[0])} – {rupee(lead.budget[1])}</Num></View>
          <View style={st.info}><T v="labelSm" color={colors.onSurfaceVariant}>Deliver By</T><T v="titleSm">{lead.deliveryBy}</T></View>
        </Row>
        <Row gap={8} style={{ marginTop: 10 }}>
          <Button title="Tech Pack" icon="description" kind="tonal" small style={{ flex: 1 }} onPress={() => router.push('/boutique/techpack')} />
          <Button title="3D Body Scan" icon="visibility" kind="tonal" small style={{ flex: 1 }} onPress={() => router.push('/studio/avatar')} />
        </Row>
      </Card>

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 4 }}>1. Price Breakdown</T>
      <T v="bodySm" color={colors.onSurfaceVariant}>All values in INR (₹)</T>
      <View style={{ gap: 10, marginTop: 10 }}>
        {LINES.map((l) => (
          <Row key={l.k} gap={10}>
            <View style={{ flex: 1 }}>
              <T v="titleSm">{l.l}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{l.s}</T>
            </View>
            <Field style={{ width: 120 }} icon="currency_rupee" keyboardType="number-pad" value={vals[l.k]} onChangeText={(t) => setVals({ ...vals, [l.k]: t.replace(/\D/g, '') })} />
          </Row>
        ))}
      </View>

      <Card style={{ marginTop: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="titleLg">Total Quote</T>
          <Num v="headlineMd">{rupee(total)}</Num>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <T v="bodyMd" color={colors.onSurfaceVariant}>Platform fee ({COMMERCE.customCommissionPct}%)</T>
          <Num v="bodyMd" color={colors.maroon}>−{rupee(fee)}</Num>
        </Row>
        <Divider style={{ marginVertical: 8 }} />
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="titleSm">You receive (via escrow milestones)</T>
          <Num v="titleLg" color={colors.primary}>{rupee(total - fee)}</Num>
        </Row>
        <Row gap={10} style={[st.win, { backgroundColor: win > 70 ? colors.primarySoft : win > 40 ? colors.goldSoft : colors.maroonSoft }]}>
          <Num v="headlineSm" color={win > 70 ? colors.primary : win > 40 ? colors.secondary : colors.maroon}>{win}%</Num>
          <View style={{ flex: 1 }}>
            <T v="labelLg">{win > 70 ? 'High' : win > 40 ? 'Medium' : 'Low'} win chance</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{inRange ? `Inside ${lead.client.split(' ')[0]}'s budget range` : 'Outside the customer budget range'} • lowest bid {rupee(lead.lowest)}</T>
          </View>
        </Row>
      </Card>

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 10 }}>2. Turnaround & Delivery</T>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View><T v="labelMd" color={colors.onSurfaceVariant}>Estimated completion</T><T v="titleLg">{days} days</T></View>
          <Row gap={6}>
            <Pressable style={st.step} onPress={() => setDays(Math.max(3, days - 1))}><Icon name="remove" size={18} /></Pressable>
            <Pressable style={st.step} onPress={() => setDays(Math.min(60, days + 1))}><Icon name="add" size={18} /></Pressable>
          </Row>
        </Row>
        <Pressable onPress={() => setTrial(!trial)} style={st.toggleRow}>
          <Icon name="checkroom" color={colors.primary} />
          <View style={{ flex: 1 }}><T v="titleSm">Include Trial Fitting</T><T v="bodySm" color={colors.onSurfaceVariant}>1 video or in-studio trial session</T></View>
          <View style={[st.switch, trial && { backgroundColor: colors.primary }]}><View style={[st.knob, trial && { alignSelf: 'flex-end' }]} /></View>
        </Pressable>
      </Card>
      <Field style={{ marginTop: 12 }} label="Note to customer (optional)" placeholder="Fabric suggestions, extra work included…" value={note} onChangeText={setNote} multiline />
    </Screen>
  );
}

const st = StyleSheet.create({
  info: { flex: 1, backgroundColor: colors.surfaceLow, borderRadius: radius.md, padding: 10 },
  win: { marginTop: 12, borderRadius: radius.md, padding: 10 },
  step: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  switch: { width: 44, height: 26, borderRadius: 13, backgroundColor: colors.surfaceHighest, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
});
