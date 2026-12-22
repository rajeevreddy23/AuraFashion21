import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Chip, Field, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { OrderThumb, TestTag, useChosenOrder } from '@/components/OrderBits';
import { TestNote } from '@/components/TestNote';
import { COMMERCE, rupee } from '@/config/pricing';
import { orders } from '@/services/api';
import { cleanText } from '@/services/security';
import { ago, CustomOrder, milestones, useCustomOrders } from '@/services/customOrders';

const CATS = ['Too tight or too loose', 'Length is off', 'Embroidery is different', 'Fabric flaw', 'Wrong colour', 'Late', 'Something else'];
const FIXES = [
  { t: 'Alter it', d: 'The boutique takes it back and corrects it.' },
  { t: 'Pay for a local tailor', d: 'Part of the money held goes to a tailor near you.' },
  { t: 'Make it again', d: 'The boutique cuts a new piece.' },
];

/** Ask for an alteration or report a problem on one order. Payments still held stay on hold meanwhile. */
export default function Dispute() {
  const { id, details } = useLocalSearchParams<{ id?: string; details?: string }>();
  const got = useChosenOrder(id, '/orders/dispute', 'Changes and problems', 'If a stitched outfit needs a change, you tell the boutique here and the payment waits.');
  return got.order ? <Claim key={got.order.id} o={got.order} first={typeof details === 'string' ? details.slice(0, 600) : ''} /> : got.screen;
}

function Claim({ o, first }: { o: CustomOrder; first: string }) {
  const patch = useCustomOrders((s) => s.patch);
  const [cat, setCat] = useState(CATS[0]);
  const [details, setDetails] = useState(first);
  const [fix, setFix] = useState(0);
  const [busy, setBusy] = useState(false);
  const held = milestones(o, COMMERCE.escrowMilestones).filter((s) => s.state !== 'approved').reduce((n, s) => n + s.amount, 0);
  const open = o.issue?.open;

  const submit = async () => {
    const text = cleanText(details, 800);
    if (text.length < 10) return toast('Describe the problem in a sentence or two');
    setBusy(true);
    try {
      const full = `${text}\nI would like: ${FIXES[fix].t.toLowerCase()}.`;
      await orders.raiseDispute(o.id, cat, full);
      patch(o.id, { issue: { at: Date.now(), category: cat, details: full, open: true } });
      toast('Reported. Payments still held stay on hold');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not send it'); } finally { setBusy(false); }
  };

  return (
    <Screen
      header={<BackHeader title="Changes and problems" sub={`#${o.id}`} />}
      footer={open ? (
        <View style={{ gap: 8 }}>
          <Button title="It is sorted out" icon="check" onPress={() => { patch(o.id, { issue: { ...o.issue!, open: false } }); toast('Marked as sorted'); router.replace(`/orders/${o.id}`); }} />
          <Button title="Back to the order" kind="outline" onPress={() => router.replace(`/orders/${o.id}`)} />
        </View>
      ) : <Button title="Send to the boutique" icon="send" loading={busy} onPress={submit} />}
    >
      <Card style={{ marginTop: 12 }}>
        <Row gap={12}>
          <OrderThumb o={o} w={64} h={80} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="titleSm">{o.title}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{o.boutiqueName}</T>
            <Row gap={6} style={{ flexWrap: 'wrap' }}><Num v="labelLg" color={colors.primary}>{rupee(held)} still held</Num><TestTag /></Row>
          </View>
        </Row>
      </Card>

      {open ? (
        <Card style={{ marginTop: 14 }}>
          <Row style={{ justifyContent: 'space-between' }}><Tag label="Open" icon="flag" color={colors.maroon} bg={colors.maroonSoft} /><T v="labelMd" color={colors.onSurfaceVariant}>{ago(o.issue!.at)}</T></Row>
          <T v="titleLg" style={{ marginTop: 10 }}>{o.issue!.category}</T>
          <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>{o.issue!.details}</T>
        </Card>
      ) : (
        <>
          <T v="titleSm" style={{ marginTop: 18, marginBottom: 8 }}>What is wrong?</T>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>{CATS.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}</Row>
          <Field style={{ marginTop: 12 }} label="Tell the boutique more" placeholder="e.g. The armhole pinches when I lift my arm, about 3 cm tight" value={details} onChangeText={setDetails} multiline maxLength={800} />
          <T v="titleSm" style={{ marginTop: 18, marginBottom: 8 }}>What would you like?</T>
          <View style={{ gap: 10 }}>
            {FIXES.map((f, i) => (
              <Pressable key={f.t} accessibilityRole="radio" accessibilityState={{ checked: fix === i }} onPress={() => setFix(i)} style={[st.opt, fix === i && { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primarySoft }]}>
                <T v="titleSm">{f.t}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{f.d}</T>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <Notice style={{ marginTop: 14 }} icon="forum" title="If you cannot agree" text={`An independent tailor looks at both sides within ${COMMERCE.disputeResponseHours} hours. Money still held is not released until then.`} />
      <TestNote about="order" style={{ marginTop: 10 }} />
    </Screen>
  );
}

const st = StyleSheet.create({ opt: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost } });
