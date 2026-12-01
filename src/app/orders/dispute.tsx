import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Chip, Field, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { COMMERCE, rupee } from '@/config/pricing';
import { orders } from '@/services/api';

const CATS = ['Bodice & Armhole Tightness', 'Hemline / Heel Offset', 'Embroidery Motif Shift', 'Fabric Flaw', 'Wrong Colour', 'Other'];
const METRICS = [
  { n: 'Armhole Girth', spec: 42.6, got: 39.8 },
  { n: 'Waistband Girth', spec: 74.5, got: 74.2 },
];
const OPTIONS = [
  { k: 'A', t: 'Boutique alteration & express courier', d: 'Boutique lets out the seam allowance to restore the spec. Pickup tomorrow.', cost: 'Free (boutique pays)', rec: true },
  { k: 'B', t: 'Local tailor credit', d: `${rupee(2500)} from escrow paid to a verified tailor near you; the rest stays held.`, cost: rupee(2500) },
  { k: 'C', t: 'Full remake', d: 'Boutique re-cuts the piece from the 3D pattern. All escrow stays held until it passes your try-on.', cost: '7 days' },
];

export default function Dispute() {
  const [cat, setCat] = useState(CATS[0]);
  const [details, setDetails] = useState('');
  const [opt, setOpt] = useState('A');
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState('');
  const [filed, setFiled] = useState<string | null>(null);
  const deadline = useState(() => Date.now() + COMMERCE.disputeResponseHours * 3600e3 - 44 * 3600e3)[0];

  useEffect(() => {
    const t = () => { const ms = deadline - Date.now(); setLeft(`${Math.floor(ms / 3600e3)}h ${Math.floor((ms % 3600e3) / 60e3)}m`); };
    t();
    const iv = setInterval(t, 30e3);
    return () => clearInterval(iv);
  }, [deadline]);

  const submit = async () => {
    if (details.trim().length < 10) return toast('Describe the issue in a sentence or two');
    setBusy(true);
    const r = await orders.raiseDispute('AF-8942', cat, details);
    setBusy(false);
    setFiled(r.id);
    toast('Dispute filed — pending payment frozen');
  };

  return (
    <Screen
      header={<BackHeader title="Alterations & Disputes" sub="Order #AF-8942" />}
      footer={filed ? <Button title="Back to Order" onPress={() => router.replace('/orders/AF-8942')} /> : <Button title={`Submit • Option ${opt}`} icon="gavel" loading={busy} onPress={submit} />}
    >
      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Tag label={filed ? `Under Review • ${filed}` : 'New claim'} icon="person" color={colors.secondary} bg={colors.goldSoft} />
          <Row gap={4}><Icon name="lock_clock" size={16} color={colors.maroon} /><T v="labelLg" color={colors.maroon}>{left} left</T></Row>
        </Row>
        <T v="titleSm" style={{ marginTop: 8 }}>Royal Zari Bridal Lehenga Set</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>You vs. Shree Boutique Studio</T>
        <Row gap={8} style={st.frozen}>
          <Icon name="shield" size={18} color={colors.primary} />
          <Num v="labelLg" style={{ flex: 1 }}>{rupee(5400)} final milestone frozen in escrow</Num>
        </Row>
      </Card>

      <T v="titleSm" style={{ marginTop: 18, marginBottom: 8 }}>What's the issue?</T>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {CATS.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}
      </Row>
      <Field style={{ marginTop: 12 }} placeholder="e.g. Armhole pinches when I lift my arm, about 3 cm tight" value={details} onChangeText={setDetails} multiline />

      <Card style={{ marginTop: 14 }}>
        <Row gap={8}><Icon name="view_in_ar" color={colors.primary} /><T v="titleSm">3D Spec vs. Delivered Garment</T></Row>
        {METRICS.map((m) => {
          const diff = m.got - m.spec;
          const bad = Math.abs(diff) > 0.5;
          return (
            <View key={m.n} style={{ marginTop: 12 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="labelLg">{m.n}</T>
                <Tag label={bad ? `${diff.toFixed(1)} cm • out of spec` : 'In tolerance'} icon={bad ? 'warning' : 'check'} color={bad ? colors.maroon : colors.primary} bg={bad ? colors.maroonSoft : colors.primarySoft} />
              </Row>
              <Row gap={10} style={{ marginTop: 6 }}>
                <View style={st.metric}><T v="labelSm" color={colors.onSurfaceVariant}>Pattern spec</T><Num v="titleSm">{m.spec} cm</Num></View>
                <View style={st.metric}><T v="labelSm" color={colors.onSurfaceVariant}>Measured</T><Num v="titleSm" color={bad ? colors.maroon : colors.onSurface}>{m.got} cm</Num></View>
              </Row>
            </View>
          );
        })}
        <T v="labelSm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>Tolerance ±0.5 cm</T>
      </Card>

      <Row style={{ justifyContent: 'space-between', marginTop: 16, marginBottom: 8 }}>
        <T v="titleSm">Proof (photos / video)</T>
        <Button title="Add Proof" icon="add" small kind="ghost" onPress={() => toast('Opens camera / gallery')} />
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {['Pinch point', 'Tape measure', 'Arm lift (0:12)'].map((x, i) => (
          <View key={x}>
            <Photo src={`proof-${i}`} label="" icon={i === 2 ? 'play_circle' : 'photo_camera'} rounded={radius.md} style={{ width: 110, height: 120 }} />
            <T v="labelSm" color={colors.onSurfaceVariant}>{x}</T>
          </View>
        ))}
      </ScrollView>

      <T v="titleSm" style={{ marginTop: 18, marginBottom: 8 }}>Choose a resolution</T>
      <View style={{ gap: 10 }}>
        {OPTIONS.map((o) => (
          <Pressable key={o.k} onPress={() => setOpt(o.k)} style={[st.opt, opt === o.k && { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primarySoft }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={6}><T v="labelLg" color={colors.primary}>Option {o.k}</T>{o.rec ? <Tag label="Recommended" icon="verified" color="#fff" bg={colors.primary} /> : null}</Row>
              <T v="labelLg">{o.cost}</T>
            </Row>
            <T v="titleSm" style={{ marginTop: 4 }}>{o.t}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{o.d}</T>
          </Pressable>
        ))}
      </View>
      <Notice style={{ marginTop: 14 }} icon="forum" title="Dressmate Concierge" text={`An independent tailor reviews your proof and the boutique's reply within ${COMMERCE.disputeResponseHours} hours. Money stays locked until resolved.`} />
    </Screen>
  );
}

const st = StyleSheet.create({
  frozen: { marginTop: 10, backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 10 },
  metric: { flex: 1, backgroundColor: colors.surfaceLow, borderRadius: radius.md, padding: 10 },
  opt: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
});
