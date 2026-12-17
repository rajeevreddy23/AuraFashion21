import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Card, Divider, Field, Num, Row, Screen, SectionHeader, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { MIN_TOPUP, PLANS, PREMIUM_FREE, rupee, STUDIO_UNLOCK_PRICE, WALLET_PACKS } from '@/config/pricing';
import { payOnce, walletApi } from '@/services/backend';
import { DEMO, payments } from '@/services/api';
import { ensureVerified } from '@/services/verify';

export default function Wallet() {
  const wallet = useApp((s) => s.wallet);
  const txns = useApp((s) => s.txns);
  const topUp = useApp((s) => s.topUp);
  const plan = useApp((s) => s.plan);
  const setPlan = useApp((s) => s.setPlan);
  const studioUnlocked = useApp((s) => s.studioUnlocked);
  const unlockStudio = useApp((s) => s.unlockStudio);
  const prices = useApp((s) => s.prices);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  // With the server connected, the balance shown is the server's real one, never a local number.
  const syncFromServer = useCallback(async () => {
    if (DEMO) return;
    try {
      const w = await walletApi.get();
      if (typeof w.balance === 'number') useApp.setState({ wallet: w.balance });
    } catch {
      /* signed out or offline: keep what is shown */
    }
  }, []);
  useEffect(() => { syncFromServer(); }, [syncFromServer]);

  const add = async (amount: number, bonus = 0, id = 'custom') => {
    if (busy) return; // one payment at a time: a second tap must not open a second checkout
    if (amount < MIN_TOPUP) return toast(`Minimum top-up is ${rupee(MIN_TOPUP)}`);
    // The server only sells fixed packs (it decides the price), so a typed amount works in demo mode only.
    if (!DEMO && id === 'custom') return toast('Pick one of the packs above to add money');
    setBusy(id);
    try {
      const ok = DEMO ? (await payments.topUp(amount, 'upi')).ok : await payOnce('wallet_topup', id, `Wallet top-up ${rupee(amount)}`);
      if (ok) {
        if (DEMO) topUp(amount, bonus); else await syncFromServer();
        toast(`${rupee(amount + bonus)} added to wallet`);
      }
    } catch (e) {
      toast((e as Error).message || 'Payment could not start. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen header={<BackHeader title="Wallet & Plans" />}>
      <LinearGradient colors={[colors.primary, colors.primary]} style={[st.balance, shadow]}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="labelMd" color="rgba(255,255,255,0.8)">DRESSMATE WALLET BALANCE</T>
          <Icon name="toll" size={22} color={colors.secondaryContainer} />
        </Row>
        <Num style={{ fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 40, color: '#fff', marginTop: 6 }}>{rupee(wallet, { decimals: true })}</Num>
        <T v="bodySm" color="rgba(255,255,255,0.8)">
          = {Math.floor(wallet / prices.normal.price)} normal or {Math.floor(wallet / prices.dual.price)} dual try-ons • usable only inside Dressmate, not withdrawable
        </T>
      </LinearGradient>

      <SectionHeader title="Add Money" sub="UPI • Cards • Net banking via Razorpay" />
      <Row gap={10}>
        {WALLET_PACKS.map((p) => (
          <Pressable key={p.id} onPress={() => add(p.pay, p.bonus, p.id)} style={[st.pack, p.id === 'pack50' && { borderColor: colors.primary, borderWidth: 1.5 }]}>
            {p.bonus ? <Tag label={`+${rupee(p.bonus)}`} color="#fff" bg={colors.primary} style={{ position: 'absolute', top: -10 }} /> : null}
            <Num v="headlineSm">{rupee(p.pay)}</Num>
            <T v="labelSm" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>{p.tag}</T>
            {busy === p.id ? <T v="labelSm" color={colors.primary}>Processing…</T> : null}
          </Pressable>
        ))}
      </Row>
      <Row gap={10} style={{ marginTop: 12 }}>
        <Field style={{ flex: 1 }} placeholder={`Other amount (min ${rupee(MIN_TOPUP)})`} keyboardType="number-pad" value={custom} onChangeText={(t) => setCustom(t.replace(/\D/g, ''))} icon="currency_rupee" />
        <Button title="Add" loading={busy === 'custom'} onPress={() => add(Number(custom || 0))} />
      </Row>

      <SectionHeader title="Try-On Prices" />
      <Card style={{ paddingVertical: 6 }}>
        {(['quick', 'normal', 'dual', 'design', 'hd', 'live'] as const).map((k, i) => (
          <View key={k}>
            <Row style={{ paddingVertical: 10 }} gap={10}>
              <Icon name={k === 'quick' ? 'bolt' : k === 'normal' ? 'person' : k === 'dual' ? 'group' : k === 'design' ? 'design_services' : k === 'hd' ? 'hd' : 'view_in_ar'} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <T v="titleSm">{prices[k].label}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{prices[k].description}</T>
              </View>
              <Num v="titleLg" color={colors.primary}>{prices[k].price ? rupee(prices[k].price) : 'Free'}</Num>
            </Row>
            {i < 5 ? <Divider /> : null}
          </View>
        ))}
      </Card>

      <SectionHeader title="Advanced Studio" sub="One-time purchase • no subscription" />
      <Card selected={studioUnlocked}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={8}><Icon name="workspace_premium" color={colors.secondary} /><T v="headlineSm">Advanced Studio</T></Row>
          <Num v="headlineSm">{rupee(STUDIO_UNLOCK_PRICE)}<T v="bodySm" color={colors.onSurfaceVariant}> once</T></Num>
        </Row>
        <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>3D drape, fabric physics lab, avatar fit rig, strain inspection, tech-pack export, HD image downloads and 500 saved designs. Yours for life.</T>
        {PREMIUM_FREE ? <Tag label="Free for everyone right now" color={colors.primary} bg={colors.primarySoft} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : studioUnlocked ? <Tag label="Unlocked" color={colors.primary} bg={colors.primarySoft} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : (
          <Button title={`Unlock for ${rupee(STUDIO_UNLOCK_PRICE)}`} kind="gold" style={{ marginTop: 12 }} loading={busy === 'unlock'}
            onPress={async () => { setBusy('unlock'); try { if (await payOnce('studio_unlock', 'advanced', 'Advanced Studio')) { unlockStudio(); toast('Advanced Studio unlocked'); } } catch (e) { toast((e as Error).message); } finally { setBusy(null); } }} />
        )}
      </Card>

      {PREMIUM_FREE ? null : <>
      <SectionHeader title="Optional monthly packs" sub="Not required for any feature — cancel anytime" />
      <View style={{ gap: 12 }}>
        {PLANS.map((p) => {
          const on = plan === p.id;
          return (
            <Card key={p.id} selected={on}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Row gap={8}>
                  <Icon name={p.id === 'pro' ? 'diamond' : p.id === 'creator' ? 'workspace_premium' : 'person'} color={p.id === 'free' ? colors.onSurfaceVariant : colors.secondary} />
                  <T v="headlineSm">{p.name}</T>
                  {on ? <Tag label="Current" color={colors.primary} bg={colors.primarySoft} /> : null}
                </Row>
                <Num v="headlineSm">{p.price ? `${rupee(p.price)}` : 'Free'}<T v="bodySm" color={colors.onSurfaceVariant}>{p.price ? ' /month' : ''}</T></Num>
              </Row>
              <View style={{ gap: 6, marginTop: 10 }}>
                {p.perks.map((x) => (
                  <Row key={x} gap={8}><Icon name="check" size={16} color={colors.primary} /><T v="bodyMd" style={{ flex: 1 }}>{x}</T></Row>
                ))}
              </View>
              {!on ? (
                <Button
                  title={p.price ? `Optional: ${rupee(p.price)}/mo` : 'Switch to Free'}
                  kind={p.id === 'pro' ? 'gold' : 'outline'}
                  style={{ marginTop: 12 }}
                  loading={busy === p.id}
                  onPress={async () => { if (!(await ensureVerified())) return; setBusy(p.id); try { const r = await payments.subscribe(p.id); if (r.ok) { setPlan(p.id); toast(`${p.name} plan active`); } } catch (e) { toast((e as Error).message || 'Could not start the plan. Please try again.'); } finally { setBusy(null); } }}
                />
              ) : null}
            </Card>
          );
        })}
      </View>
      </>}

      <SectionHeader title="Transactions" />
      <Card style={{ paddingVertical: 4 }}>
        {txns.slice(0, 20).map((t, i) => (
          <View key={t.id}>
            <Row style={{ paddingVertical: 10 }} gap={10}>
              <Icon name={t.amount > 0 ? 'south_west' : 'north_east'} size={18} color={t.amount > 0 ? colors.success : colors.maroon} />
              <View style={{ flex: 1 }}>
                <T v="bodyMd" numberOfLines={1}>{t.label}</T>
                <T v="labelSm" color={colors.onSurfaceVariant}>{new Date(t.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} • {t.status}</T>
              </View>
              <Num v="titleSm" color={t.status === 'refunded' ? colors.outline : t.amount > 0 ? colors.success : colors.onSurface} style={t.status === 'refunded' ? { textDecorationLine: 'line-through' } : undefined}>
                {t.amount > 0 ? '+' : '−'}{rupee(Math.abs(t.amount))}
              </Num>
            </Row>
            {i < Math.min(txns.length, 20) - 1 ? <Divider /> : null}
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  balance: { marginTop: 12, borderRadius: radius.xl, padding: 20 },
  pack: { flex: 1, alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.lg, paddingVertical: 16, paddingHorizontal: 6, borderWidth: 1, borderColor: colors.ghost, gap: 2 },
});
