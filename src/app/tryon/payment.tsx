import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Divider, Notice, Num, Radio, Row, Screen, StepBar, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { GarmentSummary, useGarment } from '@/components/tryon/GarmentSummary';
import { TestNote } from '@/components/TestNote';
import { useApp } from '@/store/useApp';
import { rupee, WALLET_PACKS, PLANS } from '@/config/pricing';
import { DEMO, payments, tryOn } from '@/services/api';
import { freeInfo, FreeInfo, hasInvite } from '@/services/freeTryOn';
import { ensureVerified } from '@/services/verify';

type Method = 'wallet' | 'upi' | 'card' | 'netbanking';

export default function Payment() {
  const t = useApp((s) => s.tryOn);
  const prices = useApp((s) => s.prices);
  const wallet = useApp((s) => s.wallet);
  const plan = useApp((s) => s.plan);
  const topUp = useApp((s) => s.topUp);
  const reserve = useApp((s) => s.reserve);
  const patch = useApp((s) => s.patchTryOn);
  const g = useGarment();
  const price = prices[t.mode].price;
  const enough = wallet >= price;
  const [method, setMethod] = useState<Method>(enough ? 'wallet' : 'upi');
  const [busy, setBusy] = useState(false);
  const planInfo = PLANS.find((p) => p.id === plan)!;
  const usage = useApp((s) => s.usage);
  const coveredByPlan = useApp.getState().canStartTryOn(t.mode).coveredByPlan;
  const settle = useApp((s) => s.settle);
  const recordTryOn = useApp((s) => s.recordTryOn);
  // Free try-on for a few days (Gemini on the website's own server). Paid try-on returns when this is off.
  const [free, setFree] = useState<FreeInfo>({ state: 'checking', invite: false, cap: 0 });
  useEffect(() => { if (DEMO) freeInfo().then(setFree); else setFree({ state: 'off', invite: false, cap: 0 }); }, []);
  const freeMode = DEMO && free.state !== 'off' && t.mode === 'quick' && !t.designId;
  const freeBlocked = freeMode && (free.state !== 'ready' || (free.invite && !hasInvite()));

  const pay = async () => {
    if (!(await ensureVerified())) return;
    if (busy) return; // double-tap guard (server also uses an idempotency key)
    if (!t.photo || !t.consent.self || !t.consent.terms) { toast('Upload a photo and accept consent first'); router.back(); return; }
    if (freeMode) {
      if (freeBlocked) return toast(free.state === 'ready' ? 'Free try-on is open by invite for now' : 'Free try-on is warming up. Please try again a little later.');
      setBusy(true);
      try {
        const job = await tryOn.create({ mode: t.mode, personUrl: t.photo.uri, category: String(g.category), free: true, sample: t.photo.sample, garmentImage: g.image ?? t.shared?.uri, productId: t.productId, variantId: t.variantId });
        patch({ jobId: job.id, txnId: reserve(0, `Free try-on • ${g.title}`), resultUri: undefined });
        router.replace('/tryon/progress');
      } catch (e) { toast(String((e as Error).message || e)); } finally { setBusy(false); }
      return;
    }
    const gate = useApp.getState().canStartTryOn(t.mode);
    if (!gate.ok) return toast(gate.reason ?? 'Not available');
    setBusy(true);
    let txnId: string | null = null;
    try {
      const charge = gate.coveredByPlan ? 0 : price;
      if (charge > 0 && method !== 'wallet') {
        // Direct UPI/card: the exact amount is collected, credited, then held for this job.
        const r = await payments.topUp(charge, method);
        if (!r.ok) throw new Error('Payment failed — nothing was charged');
        topUp(charge);
      }
      txnId = reserve(charge, `${prices[t.mode].label} • ${g.title}`);
      // photos are uploaded (EXIF-stripped) by tryOn.create; saved models / imported dresses are sent by id only
      const personUrl = t.photo.uri;
      const person2Url = t.photo2?.uri;
      const garmentUrl = t.shared?.uri;
      // Server uses productId+variantId / designId to fetch the garment itself and prices the job from its own table.
      const job = await tryOn.create({ mode: t.mode, personUrl, person2Url, garmentUrl, personAssetId: t.photo.modelId, garmentAssetId: t.shared?.assetId, productId: t.productId, variantId: t.variantId, designId: t.designId, category: String(g.category), genders: t.personGenders });
      recordTryOn(t.mode, gate.coveredByPlan);
      patch({ jobId: job.id, txnId, resultUri: undefined });
      router.replace('/tryon/progress');
    } catch (e) {
      if (txnId) settle(txnId, false); // release the hold — never keep money for a job that did not start
      toast(String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };

  const Method = ({ k, icon, title, sub, right }: { k: Method; icon: string; title: string; sub: string; right?: React.ReactNode }) => (
    <Pressable onPress={() => setMethod(k)} style={[st.method, method === k && { borderColor: colors.primary, borderWidth: 1.5 }]}>
      <View style={st.mIcon}><Icon name={icon} size={22} color={colors.onSurface} /></View>
      <View style={{ flex: 1 }}>
        <T v="titleLg">{title}</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>{sub}</T>
        {right}
      </View>
      <Radio on={method === k} />
    </Pressable>
  );

  return (
    <Screen
      header={<BackHeader title="AI Virtual Try-On" right={<Icon name="auto_awesome" color={colors.gold} />} />}
      footer={
        <View>
          {freeMode ? (
            <Button title={free.state === 'checking' ? 'Checking free try-on…' : freeBlocked ? (free.state === 'ready' ? 'Free try-on is invite only' : 'Free try-on is warming up') : 'Try On Free'} icon="auto_awesome" loading={busy || free.state === 'checking'} onPress={pay} disabled={freeBlocked} />
          ) : (
          <Button title={coveredByPlan ? 'Use Plan Credit & Generate' : `Pay ${rupee(price)} & Generate Try-On`} icon="bolt" loading={busy} onPress={pay} disabled={method === 'wallet' && !enough && !coveredByPlan} />
          )}
          <Row gap={4} style={{ justifyContent: 'center', marginTop: 6 }}>
            <Icon name="lock" size={12} color={colors.onSurfaceVariant} />
            <T v="labelSm" color={colors.onSurfaceVariant}>Encrypted checkout • Powered by Razorpay</T>
          </Row>
        </View>
      }
    >
      <StepBar step={2} steps={['Upload', 'Payment', 'Result']} />
      {freeMode ? (
        <View style={{ gap: 12, marginTop: 12 }}>
          <GarmentSummary showChange={false} feeLabel="Mode:" />
          <Notice
            icon="redeem"
            title={free.state === 'warming' ? 'Free try-on is warming up' : 'Try-on is free for a few days'}
            text={free.state === 'warming'
              ? 'We are switching on the free try-on. Please check back a little later. Nothing is charged.'
              : `Nothing is charged.${free.cap ? ` Up to ${free.cap} free try-ons a day each.` : ''} Your photo is used once for this picture and is not stored. The result shows how the outfit could look, not an exact fit.`}
          />
          {free.invite && !hasInvite() ? <Notice icon="lock" title="Invite only for now" text="Free try-on is open to people with an invite link. Open the link you were sent to try it." /> : null}
        </View>
      ) : (
      <>
      <Row style={st.saveBar}>
        <Row gap={6}><Icon name="bolt" size={16} color={colors.secondary} /><T v="labelLg" color={colors.onSurface}>Ultra Low-Cost Try-On</T></Row>
        <T v="labelMd" color={colors.secondary}>Pay only if it succeeds</T>
      </Row>

      <View style={st.bill}>
        <GarmentSummary showChange={false} feeLabel="Mode:" />
        <View style={{ gap: 8, marginTop: 14 }}>
          <Row style={{ justifyContent: 'space-between' }}><T v="bodyMd" color={colors.onSurfaceVariant}>{prices[t.mode].label} Fee</T><Num v="bodyMd">{rupee(price, { decimals: true })}</Num></Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={4}><T v="bodyMd" color={colors.onSurfaceVariant}>AI Generation</T><Icon name="auto_awesome" size={14} color={colors.primary} /></Row>
            <T v="labelLg" color={colors.primary}>Included</T>
          </Row>
          <Row style={{ justifyContent: 'space-between' }}><T v="bodyMd" color={colors.onSurfaceVariant}>Platform Fee</T><Num v="bodyMd">{rupee(0, { decimals: true })}</Num></Row>
          {coveredByPlan ? <Row style={{ justifyContent: 'space-between' }}><T v="bodyMd" color={colors.primary}>{planInfo.name} plan credit ({t.mode === 'hd' ? planInfo.includedHd - usage.hdUsed : planInfo.includedDesignTryOns - usage.designUsed} left)</T><Num v="bodyMd" color={colors.primary}>-{rupee(price, { decimals: true })}</Num></Row> : null}
          <Divider />
          <Row style={{ justifyContent: 'space-between' }}>
            <View><T v="titleLg">Total Payable</T><T v="bodySm" color={colors.onSurfaceVariant}>1 generation</T></View>
            <Num v="headlineMd" color={colors.primary}>{rupee(coveredByPlan ? 0 : price, { decimals: true })}</Num>
          </Row>
        </View>
      </View>

      <Pressable onPress={() => enough && setMethod('wallet')} style={[st.wallet, method === 'wallet' && { borderColor: colors.primary, borderWidth: 1.5 }]}>
        <Row gap={12}>
          <View style={st.coin}><Icon name="toll" size={26} color={colors.secondary} /></View>
          <View style={{ flex: 1 }}>
            <Row gap={6}><T v="titleLg">Dressmate Wallet</T><Tag label={enough ? 'Active' : 'Low balance'} color={enough ? colors.primary : colors.maroon} bg={enough ? colors.primarySoft : colors.maroonSoft} /></Row>
            <Num v="bodyMd" color={colors.onSurfaceVariant}>Balance: {rupee(wallet, { decimals: true })} ({Math.floor(wallet / prices.normal.price)} normal try-ons)</Num>
          </View>
          <Radio on={method === 'wallet'} />
        </Row>
        <Row style={st.packRow}>
          {WALLET_PACKS.map((p) => (
            <Pressable
              key={p.id}
              style={st.pack}
              onPress={async () => {
                const r = await payments.topUp(p.pay, 'upi');
                if (r.ok) { topUp(p.pay, p.bonus); setMethod('wallet'); toast(`Wallet +${rupee(p.pay + p.bonus)}`); }
              }}
            >
              <Num v="titleSm">{rupee(p.pay)}</Num>
              <T v="labelSm" color={p.bonus ? colors.primary : colors.onSurfaceVariant}>{p.bonus ? `+${rupee(p.bonus)} bonus` : p.tag}</T>
            </Pressable>
          ))}
        </Row>
      </Pressable>

      <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginTop: 18, marginBottom: 8 }}>OTHER PAYMENT METHODS</T>
      <View style={{ gap: 10 }}>
        <Method k="upi" icon="account_balance_wallet" title="UPI Instant Pay" sub="Google Pay, PhonePe, Paytm, BHIM" right={<Row gap={6} style={{ marginTop: 8, flexWrap: 'wrap' }}>{['GPay', 'PhonePe', 'Paytm', 'BHIM'].map((x) => <Tag key={x} label={x} />)}</Row>} />
        <Method k="card" icon="credit_card" title="Credit / Debit Card" sub="Visa, Mastercard, RuPay" />
        <Method k="netbanking" icon="account_balance" title="Net Banking" sub="All Major Indian Banks" />
      </View>

      <TestNote about="pay" style={{ marginTop: 16 }} />
      <Notice
        style={{ marginTop: 10 }}
        icon="shield"
        title="Zero-Loss Guarantee"
        text={`Your ${rupee(price)} is held and charged only when your image is generated. If it fails or takes longer than 60 seconds, it goes back to your wallet automatically.`}
      />
      </>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  saveBar: { justifyContent: 'space-between', backgroundColor: colors.goldSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.base },
  bill: { marginTop: 12, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  wallet: { marginTop: 14, backgroundColor: colors.goldSoft, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  coin: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' },
  packRow: { gap: 8, marginTop: 12 },
  pack: { flex: 1, alignItems: 'center', backgroundColor: colors.surfaceLow, borderRadius: radius.md, paddingVertical: 8 },
  method: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  mIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
});
