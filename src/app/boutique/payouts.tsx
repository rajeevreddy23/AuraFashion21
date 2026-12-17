import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Card, Divider, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { COMMERCE, rupee } from '@/config/pricing';
import { boutique, DEMO } from '@/services/api';

export default function Payouts() {
  // The sample balances and bank account below are demo data. With a real server they are hidden,
  // because payouts are not built on the server yet and real boutiques must never see made-up money.
  const [available, setAvailable] = useState(DEMO ? 38400 : 0);
  const [busy, setBusy] = useState(false);
  const settled = DEMO ? 128560 : 0;
  const locked = DEMO ? 24650 : 0;
  const bank = DEMO ? 'HDFC Bank ••8921' : 'Bank account not linked yet';

  const withdraw = async () => {
    if (busy) return;
    if (!DEMO) return toast('Payouts are not live yet. Your earnings stay safe in escrow.');
    if (available <= 0) return toast('Nothing to withdraw');
    setBusy(true);
    try {
      const r = await boutique.withdraw(available);
      if (!r.ok) return toast('Withdrawal failed. Please try again.');
      toast(`${rupee(available)} sent to ${bank}`);
      setAvailable(0);
    } catch (e) {
      toast((e as Error).message || 'Withdrawal failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<BackHeader title="Payouts & Settlement" right={<Tag label="Escrow Guaranteed" icon="verified_user" color={colors.primary} bg={colors.primarySoft} />} />}>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 12 }}>Withdraw to your verified bank account or UPI. Settlements usually arrive within the same working day.</T>
      <LinearGradient colors={[colors.primary, colors.primary]} style={[st.hero, shadow]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}><Icon name="account_balance_wallet" color={colors.primaryFixed} /><T v="labelMd" color="rgba(255,255,255,0.85)">Available for withdrawal</T></Row>
          <Tag label={DEMO ? 'Demo' : 'Not live yet'} color={colors.primaryDark} bg={colors.primaryFixed} />
        </Row>
        <Num style={{ fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 36, color: '#fff', marginTop: 6 }}>{rupee(available, { decimals: true })}</Num>
        <Row gap={8} style={{ marginTop: 6 }}>
          <T v="labelMd" color="#fff">{bank}</T>
          {DEMO ? <Tag label="GSTIN Verified" icon="check_circle" color={colors.primaryDark} bg={colors.primaryFixed} /> : null}
        </Row>
        <Button title={`Withdraw ${rupee(available)}`} icon="bolt" kind="gold" style={{ marginTop: 14 }} loading={busy} disabled={!available} onPress={withdraw} />
      </LinearGradient>

      <Row gap={10} style={{ marginTop: 12 }}>
        <Card style={{ flex: 1 }}>
          <T v="labelMd" color={colors.onSurfaceVariant}>Total Settled</T>
          <Num v="titleLg">{rupee(settled)}</Num>
          <T v="labelSm" color={colors.success}>+18.4% this month</T>
        </Card>
        <Card style={{ flex: 1 }}>
          <Row gap={4}><Icon name="lock_clock" size={14} color={colors.secondary} /><T v="labelMd" color={colors.onSurfaceVariant}>In Escrow</T></Row>
          <Num v="titleLg">{rupee(locked)}</Num>
          <T v="labelSm" color={colors.onSurfaceVariant}>3 active custom orders</T>
        </Card>
      </Row>

      <T v="headlineSm" style={{ marginTop: 20, marginBottom: 10 }}>Order #AF-8942 • Milestones</T>
      <Card>
        <T v="titleSm">Royal Zari Bridal Lehenga • Meera Sengupta</T>
        <Num v="bodySm" color={colors.onSurfaceVariant}>Escrow total {rupee(13500)}</Num>
        <Divider style={{ marginVertical: 10 }} />
        {COMMERCE.escrowMilestones.map((m, i) => {
          const gross = Math.round((13500 * m.pct) / 100);
          const fee = Math.round((gross * COMMERCE.customCommissionPct) / 100);
          const state = i === 0 ? 'Released' : i === 1 ? 'Awaiting customer' : 'Locked';
          return (
            <Row key={m.key} style={{ paddingVertical: 8 }} gap={10}>
              <Icon name={i === 0 ? 'check_circle' : i === 1 ? 'hourglass_top' : 'lock'} size={20} color={i === 0 ? colors.primary : i === 1 ? colors.secondary : colors.outline} />
              <View style={{ flex: 1 }}>
                <T v="labelLg">{m.label}</T>
                <Num v="bodySm" color={colors.onSurfaceVariant}>{m.pct}% • gross {rupee(gross)} − {COMMERCE.customCommissionPct}% fee {rupee(fee)}</Num>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Num v="titleSm">{rupee(gross - fee)}</Num>
                <T v="labelSm" color={i === 0 ? colors.primary : colors.onSurfaceVariant}>{state}</T>
              </View>
            </Row>
          );
        })}
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Row gap={8}><Icon name="info" color={colors.primary} /><T v="titleSm">How fees work</T></Row>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>
          Dressmate keeps {COMMERCE.readyToWearCommissionPct}% on ready-to-wear sales and {COMMERCE.customCommissionPct}% on custom stitching (each + GST, shown on your monthly invoice). Payment-gateway and transfer charges are paid by Dressmate from this fee.
        </T>
      </Card>
      <Button title="Back to dashboard" kind="ghost" style={{ marginTop: 12 }} onPress={() => router.replace('/boutique')} />
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { marginTop: 12, borderRadius: radius.xl, padding: 18 },
});
