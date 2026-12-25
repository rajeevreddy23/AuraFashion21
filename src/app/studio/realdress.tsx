/**
 * PHASE 4 — "Create My Real Dress".
 * Design → choose ONE participating boutique → measurements + notes → boutique reviews feasibility, price and
 * date → user accepts and pays once → boutique gets the manufacturing request → user tracks status.
 * Nothing is stitched without boutique review; fit is not promised before a trial.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Field, Notice, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { MaterialCard } from '@/components/MaterialCard';
import { CustomOrder, niceDay, Material, OrderStatus, useCustomOrders } from '@/services/customOrders';
import { COMMERCE, rupee } from '@/config/pricing';
import { DEMO } from '@/services/api';
import { Measurements, payOnce, RealDressRequest, realDressApi } from '@/services/backend';
import { saveSketch } from '@/services/designSync';
import { newIdempotencyKey } from '@/services/security';
import { SketchArt } from '@/sketch/SketchArt';
import { useLibrary } from '@/sketch/store';
import type { DesignSpec } from '@/sketch/types';
import { TestNote } from '@/components/TestNote';
import { useApp } from '@/store/useApp';
import { ensureVerified } from '@/services/verify';

const STEPS = ['requested', 'quoted', 'accepted', 'paid', 'in_production', 'trial', 'delivered'] as const;
const LABEL: Record<string, string> = {
  requested: 'Sent to boutique', quoted: 'Quote received', accepted: 'Quote accepted', paid: 'Paid — sent for making',
  in_production: 'Being made', trial: 'Trial fitting', delivered: 'Delivered', rejected: 'Boutique declined', cancelled: 'Cancelled',
};
const FIELDS: { k: keyof Measurements; label: string; min: number; max: number }[] = [
  { k: 'bust', label: 'Bust', min: 50, max: 200 }, { k: 'waist', label: 'Waist', min: 40, max: 200 }, { k: 'hips', label: 'Hips', min: 50, max: 220 },
  { k: 'shoulder', label: 'Shoulder', min: 25, max: 70 }, { k: 'length', label: 'Garment length', min: 30, max: 200 }, { k: 'height', label: 'Height', min: 120, max: 220 },
];

type Row2 = { id: string; status: OrderStatus; boutique_id: string; quote?: number | null; feasible?: boolean | null; ready_by?: string | null; boutique_notes?: string; material: Material; title?: string };
const fromLive = (r: RealDressRequest): Row2 => ({ ...r, status: r.status as OrderStatus, material: r.material ?? { status: 'not_set', note: '' }, title: r.design?.name });
const fromDemo = (o: CustomOrder): Row2 => ({ id: o.id, status: o.status, boutique_id: o.boutiqueId, quote: o.quote, feasible: o.feasible, ready_by: o.ready_by, boutique_notes: o.boutique_notes, material: o.material, title: o.title });

/** Tailor's sheet from the studio written as plain notes for the boutique. */
function specNotes(spec: DesignSpec, ms: Record<string, number>) {
  const label: Record<string, string> = { armhole: 'Armhole', sleeveLen: 'Sleeve length', upperArm: 'Upper arm', topLen: 'Top/blouse length', frontNeck: 'Front neck depth', backNeck: 'Back neck depth', bottomLen: 'Skirt/pant length' };
  const extra = Object.entries(ms).filter(([k]) => label[k]).map(([k, v]) => `${label[k]} ${v} cm`);
  return [
    spec.size ? `Size ${spec.size}` : '',
    extra.length ? extra.join(', ') : '',
    spec.work && spec.work !== 'None' ? `Hand work: ${spec.work}` : '',
    spec.lining ? 'With lining' : '',
    spec.notes ?? '',
  ].filter(Boolean).join('. ');
}

export default function RealDress() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const doc = useLibrary((s) => s.sketches.find((x) => x.id === id));
  const [boutiques, setBoutiques] = useState<{ id: string; name: string }[]>([]);
  const [boutique, setBoutique] = useState<string | null>(null);
  const [m, setM] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState<RealDressRequest[]>([]);
  const me = useApp((s) => s.user?.name);
  const demo = useCustomOrders();
  const key = useRef(newIdempotencyKey());

  // the studio's tailor's sheet fills the measurements and notes, so the user doesn't type them twice
  const prefilled = useRef(false);
  useEffect(() => {
    if (!doc?.spec || prefilled.current) return;
    prefilled.current = true;
    const ms = doc.spec.measures ?? {};
    const len = ms.bottomLen ?? ms.topLen;
    const pick: Record<string, number | undefined> = { bust: ms.bust, waist: ms.waist, hips: ms.hips, shoulder: ms.shoulder, length: len, height: ms.height };
    setM(Object.fromEntries(Object.entries(pick).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)])));
    setNotes(specNotes(doc.spec, ms).slice(0, 1000));
  }, [doc]);

  const requests: Row2[] = DEMO ? demo.list.filter((r) => r.sketchId === id).map(fromDemo) : live.map(fromLive);
  const refresh = async () => { if (!DEMO) setLive(await realDressApi.mine().catch(() => [])); };
  useEffect(() => { realDressApi.boutiques().then(setBoutiques).catch(() => toast('Could not load boutiques')); refresh(); }, []);

  if (!doc) return <Screen header={<BackHeader title="Create My Real Dress" />}><Notice tone="grey" text="Design not found on this device." /></Screen>;
  const preview = doc.renders.find((r) => r.saved) ?? doc.renders[0];

  const parse = (): Measurements | null => {
    const out: Partial<Measurements> = {};
    for (const f of FIELDS) {
      const v = Number(m[f.k]);
      if (!Number.isFinite(v) || v < f.min || v > f.max) { toast(`${f.label}: enter ${f.min}–${f.max} cm`); return null; }
      out[f.k] = Math.round(v * 10) / 10;
    }
    return out as Measurements;
  };

  const submit = async () => {
    if (!(await ensureVerified())) return;
    if (!boutique) return toast('Choose a boutique');
    const meas = parse();
    if (!meas) return;
    setBusy(true);
    try {
      if (DEMO) {
        const rid2 = 'RD-' + Date.now().toString().slice(-5);
        const bName = boutiques.find((b) => b.id === boutique)?.name ?? 'Boutique';
        demo.add({ id: rid2, source: 'design', title: doc.name, boutiqueId: boutique, boutiqueName: bName, customer: me || 'Customer', status: 'requested', sketchId: doc.id, notes,
          measurements: meas as unknown as Record<string, number>, material: { status: 'not_set', note: '' }, createdAt: Date.now() });
      } else {
        const saved = await saveSketch(doc);
        await realDressApi.create({ design_id: saved.serverId!, boutique_id: boutique, preview_asset_id: preview?.assetId, measurements: meas, notes: notes.trim().slice(0, 1000) }, key.current);
        key.current = newIdempotencyKey();
        await refresh();
      }
      toast(DEMO ? 'Request saved' : 'Request sent. The boutique will review it');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not send');
    } finally {
      setBusy(false);
    }
  };

  const accept = async (r: Row2) => {
    setBusy(true);
    try {
      if (DEMO) {
        const ok = await payOnce('custom_order', r.id, 'Custom dress');
        if (ok) demo.patch(r.id, { status: 'paid' });
      } else {
        await realDressApi.accept(r.id);
        const ok = await payOnce('custom_order', r.id, `Custom dress ${r.title ?? ''}`);
        if (!ok) toast('Payment not completed — your quote stays accepted for 48 h');
        await refresh();
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Payment failed');
    } finally {
      setBusy(false);
    }
  };
  const decline = async (r: Row2) => {
    if (DEMO) demo.patch(r.id, { status: 'cancelled' });
    else { await realDressApi.cancel(r.id).catch(() => toast('Could not cancel')); await refresh(); }
  };
  /** material the boutique asked for: courier pickup (paid once) or self drop-off (free) */
  const sendMaterial = async (r: Row2, how: 'pickup' | 'self_drop') => {
    setBusy(true);
    try {
      if (how === 'pickup') {
        const ok = await payOnce('fabric_pickup', r.id, 'Fabric pickup');
        if (!ok) return toast('Pickup not booked — nothing was charged');
        if (DEMO) demo.setMaterial(r.id, { status: 'sent', method: 'pickup' });
        toast('Pickup booked — courier will contact you');
      } else {
        if (DEMO) demo.setMaterial(r.id, { status: 'sent', method: 'self_drop' });
        else await realDressApi.materialSent(r.id);
        toast('Marked as drop-off — the boutique will confirm on arrival');
      }
      await refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not update');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<BackHeader title="Create My Real Dress" sub={doc.name} />}>
      <Row gap={12} style={{ marginTop: 10 }}>
        <View style={st.preview}>
          {preview ? <Image source={{ uri: preview.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : <SketchArt view={doc.views.front} uid="rd-front" showGuide={false} />}
        </View>
        <View style={{ flex: 1 }}>
          <T v="eyebrow" color={colors.secondary}>From design to dress</T>
          <T v="headlineMd" style={{ marginTop: 2 }}>Have it made by a boutique</T>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>The boutique checks your design, confirms what is possible, and quotes a final price and date. You only pay after you accept.</T>
        </View>
      </Row>

      {requests.length ? (
        <View style={{ marginTop: 18, gap: 10 }}>
          <T v="titleLg">Your requests</T>
          {requests.map((r) => {
            const idx = STEPS.indexOf(r.status as (typeof STEPS)[number]);
            const bName = boutiques.find((b) => b.id === r.boutique_id)?.name ?? 'Boutique';
            return (
              <View key={r.id} style={st.req}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="titleSm">{bName}</T>
                  <T v="labelMd" color={r.status === 'rejected' || r.status === 'cancelled' ? colors.error : colors.primary}>{LABEL[r.status] ?? r.status}</T>
                </Row>
                {idx >= 0 ? (
                  <Row gap={4} style={{ marginTop: 8 }}>
                    {STEPS.map((s, i) => <View key={s} style={[st.step, { backgroundColor: i <= idx ? colors.charcoal : colors.surfaceContainer }]} />)}
                  </Row>
                ) : null}
                {r.status === 'quoted' && r.feasible ? (
                  <View style={st.quote}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T v="bodyMd">Final price</T>
                      <T v="headlineMd">{rupee(r.quote ?? 0)}</T>
                    </Row>
                    <T v="bodySm" color={colors.onSurfaceVariant}>Ready by {niceDay(r.ready_by)}. {r.boutique_notes}</T>
                    <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>Paid into escrow and released in stages ({COMMERCE.escrowMilestones.map((x) => `${x.pct}%`).join(' / ')}) as the boutique completes each step.</T>
                    <Row gap={8} style={{ marginTop: 10 }}>
                      <Button title="Decline" kind="outline" small style={{ flex: 1 }} onPress={() => decline(r)} />
                      <Button title={`Accept & Pay ${rupee(r.quote ?? 0)}`} kind="dark" small style={{ flex: 1.6 }} loading={busy} onPress={() => accept(r)} />
                    </Row>
                  </View>
                ) : null}
                {r.status === 'rejected' && r.boutique_notes ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>{r.boutique_notes}</T> : null}
                <View style={{ marginTop: 10 }}>
                  <MaterialCard material={r.material} status={r.status} busy={busy} onPickup={() => sendMaterial(r, 'pickup')} onSelfDrop={() => sendMaterial(r, 'self_drop')} />
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 20 }}>1 • Choose a boutique</T>
      <View style={{ gap: 8, marginTop: 8 }}>
        {!boutiques.length ? <T v="bodySm" color={colors.onSurfaceVariant}>Loading boutiques that take custom orders…</T> : null}
        {boutiques.map((b) => (
          <Pressable key={b.id} onPress={() => setBoutique(b.id)} style={[st.bq, boutique === b.id && st.bqOn]}>
            <Icon name="storefront" size={20} color={boutique === b.id ? colors.charcoal : colors.onSurfaceVariant} />
            <T v="titleSm" style={{ flex: 1 }}>{b.name}</T>
            <Icon name="verified" size={18} color={colors.primary} />
          </Pressable>
        ))}
      </View>

      <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 18 }}>2 • Measurements (cm)</T>
      <View style={st.grid}>
        {FIELDS.map((f) => (
          <View key={f.k} style={{ width: '48%' }}>
            <Field label={f.label} keyboardType="decimal-pad" value={m[f.k] ?? ''} onChangeText={(t) => setM((x) => ({ ...x, [f.k]: t.replace(/[^0-9.]/g, '').slice(0, 5) }))} placeholder={`${f.min}–${f.max}`} />
          </View>
        ))}
      </View>
      <T v="bodySm" color={colors.onSurfaceVariant}>Encrypted on our server and shared only with the boutique you choose.</T>

      <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 18 }}>3 • Notes for the boutique</T>
      <TextInput value={notes} onChangeText={setNotes} maxLength={1000} multiline placeholder="Fabric preference, lining, occasion date, budget…" placeholderTextColor={colors.outline} style={st.input} />

      <Button title="Send for Review" kind="dark" style={{ marginTop: 14 }} loading={busy} onPress={submit} />
      <TestNote about="request" style={{ marginTop: 14 }} />
      <Notice tone="gold" icon="info" style={{ marginTop: 14 }} title="Before anything is stitched"
        text="AI images are not sewing patterns. The boutique must review and confirm feasibility and price; exact fit is confirmed only at the trial fitting." />
      <Pressable onPress={() => router.push({ pathname: doc.kind ? '/studio/design2d' : '/studio/sketch', params: { id: doc.id } })} style={{ marginTop: 12 }}>
        <T v="labelLg" color={colors.primary}>Change the design first</T>
      </Pressable>
    </Screen>
  );
}

const st = StyleSheet.create({
  preview: { width: 120, height: 160, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  req: { padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  step: { flex: 1, height: 4, borderRadius: 2 },
  quote: { marginTop: 10, padding: 10, borderRadius: radius.md, backgroundColor: colors.ivory, borderWidth: 1, borderColor: colors.hairline },
  bq: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  bqOn: { borderColor: colors.charcoal, borderWidth: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginTop: 8, marginBottom: 6 },
  input: { marginTop: 8, minHeight: 80, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.md, padding: 10, color: colors.onSurface, textAlignVertical: 'top', backgroundColor: colors.surfaceLowest },
});
