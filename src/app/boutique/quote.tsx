import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Divider, Field, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { OrderThumb } from '@/components/OrderBits';
import { TestNote } from '@/components/TestNote';
import { Empty } from '@/components/next/kit';
import { COMMERCE, rupee } from '@/config/pricing';
import { CustomOrder, sendQuote, useOrderList } from '@/services/customOrders';
import { cleanText } from '@/services/security';
import { dayKey } from '@/smart/planner';
import { useApp } from '@/store/useApp';

const LINES = [
  { k: 'base', l: 'Stitching and tailoring', s: 'Cutting, sewing, finishing' },
  { k: 'emb', l: 'Embroidery', s: 'Hand or machine work' },
  { k: 'lining', l: 'Lining and layers', s: 'Lining, can-can' },
  { k: 'trims', l: 'Trims', s: 'Fall, pico, latkan, hooks' },
];

export default function Quote() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { list, state } = useOrderList('boutique');
  const o = list.find((x) => x.id === id && x.status === 'requested');
  if (o) return <Form o={o} />;
  return (
    <Screen header={<BackHeader title="Send Quote" />}>
      {state === 'loading' ? <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 24, textAlign: 'center' }}>Loading the request…</T> : (
        <Empty icon="request_quote" title="Nothing to quote here" text="This request is already answered or was cancelled.">
          <Button title="See waiting requests" onPress={() => router.replace('/boutique/leads')} />
        </Empty>
      )}
    </Screen>
  );
}

function Form({ o }: { o: CustomOrder }) {
  const me = useApp((s) => s.user?.name) || 'Boutique';
  const [vals, setVals] = useState<Record<string, string>>({});
  const [days, setDays] = useState(14);
  const [trial, setTrial] = useState(true);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const total = LINES.reduce((s, l) => s + Number(vals[l.k] || 0), 0);
  const fee = Math.round((total * COMMERCE.customCommissionPct) / 100);
  const by = new Date(Date.now() + days * 86400e3);
  const over = o.budget && total > o.budget[1];

  const act = async (fn: () => Promise<void>, ok: string) => { setBusy(true); try { await fn(); toast(ok); router.back(); } catch (e) { toast(e instanceof Error ? e.message : 'Could not send it'); } finally { setBusy(false); } };
  const submit = () => {
    if (total < COMMERCE.minCustomQuote) return toast(`Minimum quote is ${rupee(COMMERCE.minCustomQuote)}`);
    if (total > 1000000) return toast('Quote looks too high');
    const notes = [trial ? 'Includes one trial fitting.' : '', cleanText(note, 260)].filter(Boolean).join(' ');
    return act(() => sendQuote(o.id, { feasible: true, amount: total, ready_by: dayKey(by), notes }, me), 'Quote sent');
  };
  const decline = () => act(() => sendQuote(o.id, { feasible: false, notes: cleanText(note, 260) }, me), 'Request declined');

  return (
    <Screen header={<BackHeader title="Send Quote" sub={`#${o.id}`} />} footer={
      <Row gap={10}>
        <Button title="Cannot make it" kind="outline" style={{ flex: 1 }} disabled={busy} onPress={decline} />
        <Button title={total ? `Send ${rupee(total)}` : 'Send quote'} icon="send" style={{ flex: 1.4 }} loading={busy} onPress={submit} />
      </Row>}>
      <Card style={{ marginTop: 12 }}>
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <OrderThumb o={o} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="labelMd" color={colors.onSurfaceVariant}>{o.customer}</T>
            <T v="titleLg">{o.title}</T>
            {o.budget ? <Num v="bodyMd">Budget {rupee(o.budget[0])} – {rupee(o.budget[1])}</Num> : null}
            {o.deadline ? <T v="bodySm" color={colors.onSurfaceVariant}>Needed in {o.deadline}</T> : null}
          </View>
        </Row>
        {o.notes ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>“{o.notes}”</T> : null}
        {o.measurements ? <Row gap={6} style={{ marginTop: 10, flexWrap: 'wrap' }}>{Object.entries(o.measurements).map(([k, v]) => <Tag key={k} label={`${k.replace(/([A-Z])/g, ' $1').toLowerCase()} ${v} cm`} />)}</Row> : null}
      </Card>

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 10 }}>Your price</T>
      <View style={{ gap: 10 }}>
        {LINES.map((l) => (
          <Row key={l.k} gap={10}>
            <View style={{ flex: 1 }}><T v="titleSm">{l.l}</T><T v="bodySm" color={colors.onSurfaceVariant}>{l.s}</T></View>
            <Field style={{ width: 128 }} accessibilityLabel={`${l.l} in rupees`} icon="currency_rupee" placeholder="0" keyboardType="number-pad" value={vals[l.k] ?? ''} onChangeText={(t) => setVals({ ...vals, [l.k]: t.replace(/\D/g, '').slice(0, 6) })} />
          </Row>
        ))}
      </View>
      <Card style={{ marginTop: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}><T v="titleLg">Customer pays</T><Num v="headlineMd">{rupee(total)}</Num></Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><T v="bodyMd" color={colors.onSurfaceVariant}>Dressmate fee ({COMMERCE.customCommissionPct}%)</T><Num v="bodyMd" color={colors.maroon}>−{rupee(fee)}</Num></Row>
        <Divider style={{ marginVertical: 8 }} />
        <Row style={{ justifyContent: 'space-between' }}><T v="titleSm">You receive, in stages</T><Num v="titleLg" color={colors.primary}>{rupee(total - fee)}</Num></Row>
        {over ? <T v="bodySm" color={colors.maroon} style={{ marginTop: 8 }}>This is {rupee(total - o.budget![1])} above the customer's budget.</T> : null}
      </Card>

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 10 }}>When it will be ready</T>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View><T v="titleLg">{days} days</T><T v="bodySm" color={colors.onSurfaceVariant}>Ready by {by.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}</T></View>
          <Row gap={6}>
            <Pressable accessibilityRole="button" accessibilityLabel="One day less" style={st.step} onPress={() => setDays(Math.max(3, days - 1))}><Icon name="remove" size={18} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="One day more" style={st.step} onPress={() => setDays(Math.min(60, days + 1))}><Icon name="add" size={18} /></Pressable>
          </Row>
        </Row>
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: trial }} onPress={() => setTrial(!trial)} style={st.toggleRow}>
          <Icon name="checkroom" color={colors.primary} />
          <T v="titleSm" style={{ flex: 1 }}>Include one trial fitting</T>
          <View style={[st.switch, trial && { backgroundColor: colors.primary }]}><View style={[st.knob, trial && { alignSelf: 'flex-end' }]} /></View>
        </Pressable>
      </Card>
      <Field style={{ marginTop: 14 }} label="Note to the customer (optional)" placeholder="Fabric suggestions, what you would change" value={note} onChangeText={setNote} multiline maxLength={260} />
      <TestNote about="boutique" style={{ marginTop: 14 }} />
    </Screen>
  );
}

const st = StyleSheet.create({
  step: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  switch: { width: 44, height: 26, borderRadius: 13, backgroundColor: colors.surfaceHighest, padding: 3, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: radius.md, backgroundColor: '#fff' },
});
