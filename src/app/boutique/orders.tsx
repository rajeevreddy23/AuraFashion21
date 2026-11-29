/**
 * Boutique — Custom Orders.
 * Review a customer's design → send quote → after the customer accepts, say whether the material is
 * available here or needed from the customer → confirm when it arrives → production steps.
 * A boutique only ever sees orders sent to its own boutique (enforced by the server).
 */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, Notice, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { COMMERCE, rupee } from '@/config/pricing';
import { DEMO } from '@/services/api';
import { boutiqueOrdersApi, RealDressRequest } from '@/services/backend';
import { canSetMaterial, CustomOrder, Material, materialReady, OrderStatus, useCustomOrders } from '@/services/customOrders';

type Item = { id: string; title: string; customer: string; status: OrderStatus; quote?: number | null; ready_by?: string | null; notes?: string; measurements?: Record<string, number>; material: Material; preference?: 'boutique' | 'own' };
const fromLive = (r: RealDressRequest): Item => ({ id: r.id, title: r.design?.name ?? 'Custom design', customer: 'Customer', status: r.status as OrderStatus, quote: r.quote, ready_by: r.ready_by, notes: r.notes, measurements: r.measurements, material: r.material ?? { status: 'not_set', note: '' } });
const fromDemo = (o: CustomOrder): Item => ({ id: o.id, title: o.title, customer: o.customer, status: o.status, quote: o.quote, ready_by: o.ready_by, notes: o.notes, measurements: o.measurements, material: o.material, preference: o.preference });

const STATUS: Record<string, string> = {
  requested: 'New request', quoted: 'Quote sent', accepted: 'Accepted — awaiting payment', paid: 'Paid', in_production: 'In production',
  trial: 'Trial fitting', delivered: 'Delivered', rejected: 'Declined', cancelled: 'Cancelled',
};
const MAT: Record<string, { label: string; color: string }> = {
  not_set: { label: 'Material: not confirmed', color: colors.error },
  at_boutique: { label: 'Material: available here', color: colors.success },
  needed: { label: 'Material: waiting for customer', color: colors.secondary },
  sent: { label: 'Material: on its way', color: colors.secondary },
  received: { label: 'Material: received', color: colors.success },
};

export default function BoutiqueOrders() {
  const demo = useCustomOrders();
  const [live, setLive] = useState<RealDressRequest[]>([]);
  const [filter, setFilter] = useState<'action' | 'all'>('action');
  const refresh = async () => { if (!DEMO) setLive(await boutiqueOrdersApi.list().catch(() => [])); };
  useEffect(() => { refresh(); }, []);
  const items: Item[] = DEMO ? demo.list.map(fromDemo) : live.map(fromLive);
  const needsAction = (i: Item) => i.status === 'requested' || (canSetMaterial(i.status) && (i.material.status === 'not_set' || i.material.status === 'sent')) || (i.status === 'paid' && materialReady(i.material));
  const shown = filter === 'action' ? items.filter(needsAction) : items;

  return (
    <Screen header={<BackHeader title="Custom Orders" sub="Quotes, material and production" />}>
      <Row gap={8} style={{ marginTop: 12 }}>
        <Chip label="Needs action" active={filter === 'action'} count={items.filter(needsAction).length} onPress={() => setFilter('action')} />
        <Chip label="All orders" active={filter === 'all'} count={items.length} onPress={() => setFilter('all')} />
      </Row>
      {!shown.length ? <Notice tone="grey" style={{ marginTop: 14 }} text="Nothing needs your action right now." /> : null}
      <View style={{ gap: 12, marginTop: 14 }}>
        {shown.map((i) => <OrderCard key={i.id} item={i} onChanged={refresh} />)}
      </View>
    </Screen>
  );
}

function OrderCard({ item, onChanged }: { item: Item; onChanged: () => Promise<void> }) {
  const demo = useCustomOrders();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(item.material.note || '');
  const [mode, setMode] = useState<'have' | 'need'>(item.preference === 'own' ? 'need' : 'have');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [qNotes, setQNotes] = useState('');

  const run = async (fn: () => Promise<unknown> | void, ok: string) => {
    setBusy(true);
    try { await fn(); await onChanged(); toast(ok); } catch (e) { toast(e instanceof Error ? e.message : 'Could not update'); } finally { setBusy(false); }
  };

  const saveMaterial = () => {
    const n = note.trim().slice(0, 300);
    if (mode === 'need' && n.length < 3) return toast('Write what material you need (e.g. 3.5 m silk + 1 m lining)');
    return run(() => (DEMO ? demo.setMaterial(item.id, { status: mode === 'have' ? 'at_boutique' : 'needed', note: n }) : boutiqueOrdersApi.material(item.id, mode, n)),
      mode === 'have' ? 'Customer sees: material available' : 'Customer asked to send material');
  };
  const received = () => run(() => (DEMO ? demo.setMaterial(item.id, { status: 'received' }) : boutiqueOrdersApi.material(item.id, 'received')), 'Material received — you can start');
  const sendQuote = (feasible: boolean) => {
    const amt = Number(amount);
    if (feasible && (!Number.isFinite(amt) || amt < COMMERCE.minCustomQuote)) return toast(`Minimum quote ${rupee(COMMERCE.minCustomQuote)}`);
    if (feasible && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return toast('Ready-by date as YYYY-MM-DD');
    return run(() => (DEMO
      ? demo.patch(item.id, feasible ? { status: 'quoted', feasible: true, quote: amt, ready_by: date, boutique_notes: qNotes.trim() } : { status: 'rejected', feasible: false, boutique_notes: qNotes.trim() })
      : boutiqueOrdersApi.quote(item.id, { feasible, amount: feasible ? amt : undefined, ready_by: feasible ? date : undefined, notes: qNotes.trim() })), feasible ? 'Quote sent' : 'Request declined');
  };
  const next: Partial<Record<OrderStatus, 'in_production' | 'trial' | 'delivered'>> = { paid: 'in_production', in_production: 'trial', trial: 'delivered' };
  const step = next[item.status];
  const advance = () => {
    if (step === 'in_production' && !materialReady(item.material)) return toast('Material must be available before stitching starts');
    return run(() => (DEMO ? demo.patch(item.id, { status: step! }) : boutiqueOrdersApi.status(item.id, step!)), 'Status updated for the customer');
  };
  const m = MAT[item.material.status];

  return (
    <View style={st.card}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T v="eyebrow" color={colors.onSurfaceVariant}>#{item.id}</T>
          <T v="titleLg" numberOfLines={1}>{item.title}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>{item.customer}{item.quote ? ` • ${rupee(item.quote)}` : ''}{item.ready_by ? ` • ready ${item.ready_by}` : ''}</T>
        </View>
        <Tag label={STATUS[item.status] ?? item.status} color={colors.charcoal} bg={colors.surfaceLow} />
      </Row>

      {item.measurements ? (
        <Row gap={6} style={{ marginTop: 10, flexWrap: 'wrap' }}>
          {Object.entries(item.measurements).filter(([k]) => k !== 'unit').map(([k, v]) => <Tag key={k} label={`${k} ${v}`} />)}
        </Row>
      ) : null}
      {item.notes ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>“{item.notes}”</T> : null}

      {item.status === 'requested' ? (
        <View style={st.box}>
          <T v="titleSm">Review & quote</T>
          <Row gap={8} style={{ marginTop: 8 }}>
            <TextInput value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, '').slice(0, 6))} placeholder="Final price ₹" placeholderTextColor={colors.outline} keyboardType="number-pad" style={[st.input, { flex: 1 }]} />
            <TextInput value={date} onChangeText={(t) => setDate(t.slice(0, 10))} placeholder="Ready by YYYY-MM-DD" placeholderTextColor={colors.outline} style={[st.input, { flex: 1.3 }]} />
          </Row>
          <TextInput value={qNotes} onChangeText={setQNotes} maxLength={300} placeholder="What is feasible, changes, trial…" placeholderTextColor={colors.outline} style={[st.input, { marginTop: 8 }]} />
          <Row gap={8} style={{ marginTop: 10 }}>
            <Button title="Not feasible" kind="outline" small style={{ flex: 1 }} onPress={() => sendQuote(false)} disabled={busy} />
            <Button title="Send quote" small style={{ flex: 1.3 }} onPress={() => sendQuote(true)} loading={busy} />
          </Row>
        </View>
      ) : null}

      {canSetMaterial(item.status) || ['trial', 'delivered'].includes(item.status) ? (
        <View style={st.box}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T v="titleSm">Material</T>
            <T v="eyebrow" color={m.color}>{m.label}</T>
          </Row>
          {item.preference ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>Customer preference: {item.preference === 'own' ? 'will give own fabric' : 'boutique supplies fabric'}</T> : null}

          {item.material.status === 'not_set' || item.material.status === 'at_boutique' || item.material.status === 'needed' ? (
            <>
              <Row gap={8} style={{ marginTop: 10 }}>
                {([['have', 'We have the material', 'inventory_2'], ['need', "Need customer's material", 'local_shipping']] as const).map(([k, l, ic]) => (
                  <Pressable key={k} onPress={() => setMode(k)} style={[st.opt, mode === k && st.optOn]}>
                    <Icon name={ic} size={18} color={mode === k ? colors.charcoal : colors.onSurfaceVariant} />
                    <T v="labelMd" style={{ flex: 1 }}>{l}</T>
                  </Pressable>
                ))}
              </Row>
              <TextInput value={note} onChangeText={setNote} maxLength={300}
                placeholder={mode === 'need' ? 'What to send, e.g. 3.5 m silk + 1 m lining' : 'Optional: which fabric you will use'}
                placeholderTextColor={colors.outline} style={[st.input, { marginTop: 8 }]} />
              <Button title={item.material.status === 'not_set' ? 'Update customer' : 'Change material update'} small style={{ marginTop: 10 }} onPress={saveMaterial} loading={busy} />
            </>
          ) : null}
          {item.material.status === 'sent' ? (
            <View style={{ marginTop: 8 }}>
              <T v="bodySm" color={colors.onSurfaceVariant}>Customer {item.material.method === 'pickup' ? 'booked a courier pickup' : 'will drop it off'}: {item.material.note}</T>
              <Button title="Mark material received" small style={{ marginTop: 10 }} onPress={received} loading={busy} />
            </View>
          ) : null}
          {item.material.status === 'received' ? <T v="bodySm" color={colors.success} style={{ marginTop: 6 }}>Received from customer: {item.material.note}</T> : null}
        </View>
      ) : null}

      {step && item.status !== 'accepted' ? (
        <Button title={step === 'in_production' ? 'Start stitching' : step === 'trial' ? 'Ready for trial' : 'Mark delivered'} kind={step === 'in_production' && !materialReady(item.material) ? 'tonal' : 'dark'}
          style={{ marginTop: 12 }} onPress={advance} disabled={busy} />
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  box: { marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.ivory, borderWidth: 1, borderColor: colors.hairline },
  opt: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  optOn: { borderColor: colors.charcoal, borderWidth: 1.5 },
  input: { borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 9, color: colors.onSurface, backgroundColor: colors.surfaceLowest },
});
