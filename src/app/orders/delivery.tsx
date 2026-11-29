import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Card, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { COMMERCE, rupee } from '@/config/pricing';
import { orders } from '@/services/api';

const CHECKS = [
  ['Tamper-evident seal intact', 'Seal number matches the dispatch record'],
  ['Tech pack & stitching log', 'Signed by the tailor, with a spare fabric swatch'],
  ['All garment pieces present', 'Skirt • Blouse • Dupatta'],
  ['Dust bag & hanger', 'Protects zari from tarnishing'],
];

/** Doorstep delivery & acceptance window — final escrow release. */
export default function Delivery() {
  const deliveredAt = useState(() => Date.now() - 9.6 * 3600e3)[0];
  const [left, setLeft] = useState('');
  const [checked, setChecked] = useState<number[]>([0]);
  const [busy, setBusy] = useState(false);
  const total = 13500;
  const finalAmt = Math.round((total * COMMERCE.escrowMilestones[2].pct) / 100);

  useEffect(() => {
    const tick = () => {
      const ms = deliveredAt + COMMERCE.acceptanceWindowHours * 3600e3 - Date.now();
      const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3), s = Math.floor((ms % 60e3) / 1000);
      setLeft(`${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [deliveredAt]);

  return (
    <Screen
      header={<BackHeader title="Delivery & Unboxing" sub="Order #AF-8942" />}
      footer={
        <View style={{ gap: 8 }}>
          <Button title={`Accept & Release ${rupee(finalAmt)}`} icon="verified" loading={busy} disabled={checked.length < CHECKS.length} onPress={async () => { setBusy(true); await orders.approveMilestone('AF-8942', 'delivery'); setBusy(false); toast('Thank you! Final payment released'); router.replace('/orders'); }} />
          <Button title="Raise a Dispute" icon="flag" kind="danger" onPress={() => router.push('/orders/dispute')} />
        </View>
      }
    >
      <LinearGradient colors={[colors.primary, colors.primary]} style={st.hero}>
        <Row gap={8}><Icon name="check_circle" color={colors.primaryFixed} /><T v="titleSm" color="#fff">Delivered • package handed over</T></Row>
        <T v="labelMd" color="rgba(255,255,255,0.8)" style={{ marginTop: 12 }}>FITTING & ACCEPTANCE WINDOW</T>
        <Num style={{ fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 30, color: '#fff' }}>{left}</Num>
        <T v="bodySm" color="rgba(255,255,255,0.85)">Try it on with your heels & jewellery. If you don't raise a dispute in this window, the final payment is released automatically.</T>
      </LinearGradient>

      <Card style={{ marginTop: 14 }}>
        <Row gap={10}>
          <Icon name="lock" color={colors.secondary} />
          <View style={{ flex: 1 }}>
            <T v="titleSm">{rupee(finalAmt)} final milestone held in escrow</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>Nothing is paid to the boutique for this stage until you approve.</T>
          </View>
        </Row>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Row gap={12}>
          <Photo src="crimson-zardozi-lehenga" label="" rounded={radius.base} style={{ width: 64, height: 80 }} />
          <View style={{ flex: 1 }}>
            <Tag label="3 Pcs • Bespoke" color={colors.secondary} bg={colors.goldSoft} />
            <T v="titleSm" style={{ marginTop: 4 }}>Royal Zari Bridal Lehenga Set</T>
            <Num v="bodySm" color={colors.onSurfaceVariant}>Order total {rupee(total)} • Shree Boutique Studio</Num>
          </View>
        </Row>
      </Card>

      <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 8 }}>
        <T v="headlineSm">Unboxing Checklist</T>
        <T v="labelLg" color={colors.primary}>{checked.length} / {CHECKS.length}</T>
      </Row>
      <View style={{ gap: 8 }}>
        {CHECKS.map(([t, s], i) => {
          const on = checked.includes(i);
          return (
            <Pressable key={t} onPress={() => setChecked((c) => (on ? c.filter((x) => x !== i) : [...c, i]))} style={[st.check, on && { borderColor: colors.primary }]}>
              <View style={[st.box, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>{on ? <Icon name="check" size={14} color="#fff" /> : null}</View>
              <View style={{ flex: 1 }}><T v="titleSm">{t}</T><T v="bodySm" color={colors.onSurfaceVariant}>{s}</T></View>
            </Pressable>
          );
        })}
      </View>
      <Button title="Add Unboxing Proof" icon="videocam" kind="outline" style={{ marginTop: 12 }} onPress={() => toast('Upload opens your gallery')} />
      <Notice style={{ marginTop: 12 }} tone="gold" icon="lightbulb" title="Tailor's tip" text="Try the outfit with the innerwear and heels you will wear on the day before approving." />
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { marginTop: 12, borderRadius: radius.xl, padding: 18 },
  check: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center' },
});
