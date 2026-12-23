import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Chip, Field, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useApp } from '@/store/useApp';
import { COMMERCE, rupee } from '@/config/pricing';
import { motifCostEstimate } from '@/studio/motifs';
import { cleanText } from '@/services/security';
import { customRequests } from '@/services/api';
import { newRequestId, TEST_MODE, useCustomOrders } from '@/services/customOrders';
import { TestNote } from '@/components/TestNote';
import { measured } from '@/smart/size';

const BASE_STITCH: Record<string, number> = { lehenga: 6500, gown: 3500, saree: 1500, blouse: 1200 };
const DEADLINES = ['2 weeks', '3 weeks', '1 month', '6 weeks'];

/** Customer posts a custom stitching request; verified boutiques bid on it. */
export default function CustomRequestScreen() {
  const params = useLocalSearchParams<{ designId?: string; productId?: string; variantId?: string }>();
  const designs = useApp((s) => s.designs);
  const products = useApp((s) => s.products);
  const m = useApp((s) => s.measurements);
  const me = useApp((s) => s.user?.name);
  const addReq = useCustomOrders((s) => s.add);
  const design = designs.find((d) => d.id === params.designId) ?? (params.productId ? designs.find((d) => d.sourceProductId === params.productId) : undefined);
  const product = products.find((p) => p.id === (params.productId ?? design?.sourceProductId));
  const variant = product?.variants.find((v) => v.id === params.variantId) ?? product?.variants[0];

  const motifCost = design ? design.motifs.reduce((s, x) => s + motifCostEstimate(design, x), 0) : 0;
  const base = BASE_STITCH[design?.type ?? (product?.category === 'Sarees' ? 'saree' : product?.category === 'Blouses' ? 'blouse' : 'lehenga')] ?? 3000;
  const estimate = Math.max(COMMERCE.minCustomQuote, Math.round((base + motifCost) / 100) * 100);
  const [lo, setLo] = useState(String(Math.round(estimate * 0.85 / 100) * 100));
  const [hi, setHi] = useState(String(Math.round(estimate * 1.2 / 100) * 100));
  const [deadline, setDeadline] = useState(DEADLINES[1]);
  const [fabric, setFabric] = useState<'boutique' | 'own'>('boutique');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const title = design?.name ?? (product ? `${product.title}, ${variant?.name}` : 'Custom outfit');
  const sized = measured(m);

  const submit = async () => {
    const a = Number(lo), b = Number(hi);
    if (!a || !b || a > b) return toast('Enter a valid budget range');
    if (a < COMMERCE.minCustomQuote) return toast(`Minimum budget is ${rupee(COMMERCE.minCustomQuote)}`);
    if (b > 1000000) return toast('Budget looks too high');
    if (!sized) { toast('Add your measurements first'); return router.push('/(tabs)/profile'); }
    setBusy(true);
    const payload = { title: cleanText(title, 80), designId: design?.id, productId: product?.id, variantId: variant?.id, budget: [a, b] as [number, number], deadline, fabric, notes: cleanText(notes, 500), estimate };
    try { await customRequests.create(payload); } catch (e) { setBusy(false); return toast(e instanceof Error ? e.message : 'Could not send, try again'); }
    const id = newRequestId();
    addReq({
      id, source: 'bid', status: 'requested', boutiqueId: '', boutiqueName: '', customer: me || 'Customer', createdAt: Date.now(), material: { status: 'not_set', note: '' },
      title: payload.title, designId: payload.designId, productId: payload.productId, variantId: payload.variantId, budget: payload.budget, deadline, preference: fabric, notes: payload.notes, measurements: { ...m },
    });
    setBusy(false);
    toast(TEST_MODE ? 'Request saved' : 'Request sent to boutiques');
    router.replace({ pathname: '/custom/bids', params: { id } });
  };

  return (
    <Screen header={<BackHeader title="Get Stitching Quotes" />} footer={<Button title="Post to Boutiques" icon="send" loading={busy} onPress={submit} />}>
      <Card style={{ marginTop: 12 }}>
        <Row gap={12}>
          {product ? <Photo src={variant?.image ?? product.image} label="" rounded={radius.base} style={{ width: 64, height: 84 }} /> : (
            <View style={[st.thumb, { backgroundColor: design?.fabrics.skirt.color ?? colors.surfaceLow }]}><Icon name="design_services" color="#fff" /></View>
          )}
          <View style={{ flex: 1 }}>
            <T v="titleSm">{title}</T>
            {design ? <T v="bodySm" color={colors.onSurfaceVariant}>{design.type} • {design.pattern.kaliCount} kali • {design.motifs.length} motif layers</T> : null}
            <Row gap={6} style={{ marginTop: 6, flexWrap: 'wrap' }}>
              {design ? <Tag label="2D pattern + 3D attached" icon="view_in_ar" color={colors.primary} bg={colors.primarySoft} /> : null}
              <Tag label={sized ? 'Measurements attached' : 'Measurements missing'} icon="straighten" color={sized ? colors.primary : colors.maroon} bg={sized ? colors.primarySoft : colors.maroonSoft} />
            </Row>
          </View>
        </Row>
        {!design && product ? (
          <Button title="Add small designs first" icon="brush" small kind="ghost" style={{ alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 0 }} onPress={() => router.back()} />
        ) : null}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <T v="titleSm">Price guide</T>
        <Row style={{ justifyContent: 'space-between', marginTop: 8 }}><T v="bodyMd" color={colors.onSurfaceVariant}>Stitching (typical)</T><Num v="bodyMd">{rupee(base)}</Num></Row>
        {motifCost ? <Row style={{ justifyContent: 'space-between', marginTop: 4 }}><T v="bodyMd" color={colors.onSurfaceVariant}>Small designs (estimate)</T><Num v="bodyMd">{rupee(motifCost)}</Num></Row> : null}
        {fabric === 'own' ? <Row style={{ justifyContent: 'space-between', marginTop: 4 }}><T v="bodyMd" color={colors.onSurfaceVariant}>Fabric pickup (only if boutique asks)</T><Num v="bodyMd">{rupee(COMMERCE.fabricPickupFee)}</Num></Row> : null}
        <Row style={{ justifyContent: 'space-between', marginTop: 6 }}><T v="titleSm">Suggested budget</T><Num v="titleSm" color={colors.primary}>≈ {rupee(estimate)}</Num></Row>
      </Card>

      <T v="titleSm" style={{ marginTop: 16, marginBottom: 8 }}>Your budget (₹)</T>
      <Row gap={10}>
        <Field style={{ flex: 1 }} label="From" keyboardType="number-pad" value={lo} onChangeText={(t) => setLo(t.replace(/\D/g, ''))} />
        <Field style={{ flex: 1 }} label="To" keyboardType="number-pad" value={hi} onChangeText={(t) => setHi(t.replace(/\D/g, ''))} />
      </Row>

      <T v="titleSm" style={{ marginTop: 16, marginBottom: 8 }}>Need it in</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>{DEADLINES.map((x) => <Chip key={x} label={x} active={deadline === x} onPress={() => setDeadline(x)} />)}</Row>

      <T v="titleSm" style={{ marginTop: 16, marginBottom: 4 }}>Fabric preference</T>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>The boutique confirms after the quote whether it has the material or needs yours.</T>
      <Row gap={10}>
        {([['boutique', 'Boutique supplies fabric', 'inventory_2'], ['own', 'I will give my fabric', 'local_shipping']] as const).map(([k, l, i]) => (
          <Pressable key={k} onPress={() => setFabric(k)} style={[st.opt, fabric === k && { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primarySoft }]}>
            <Icon name={i} color={colors.primary} />
            <T v="labelLg" style={{ textAlign: 'center' }}>{l}</T>
          </Pressable>
        ))}
      </Row>
      <Field style={{ marginTop: 14 }} label="Notes for the boutique (optional)" placeholder="Occasion, colour changes, sleeve style…" value={notes} onChangeText={setNotes} multiline maxLength={500} />
      <TestNote about="request" style={{ marginTop: 14 }} />
      <Notice style={{ marginTop: 10 }} icon="shield" title="Escrow protected" text={`You pay only after you accept a quote. The money is held and released in 3 steps (${COMMERCE.escrowMilestones.map((x) => x.pct + '%').join(' / ')}) as you approve.`} />
    </Screen>
  );
}

const st = StyleSheet.create({
  thumb: { width: 64, height: 84, borderRadius: radius.base, alignItems: 'center', justifyContent: 'center' },
  opt: { flex: 1, alignItems: 'center', gap: 6, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
});
