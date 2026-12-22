import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { Button, Card, Divider, Notice, Num, Row, Screen, SectionHeader, Segmented, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { TopBar } from '@/components/shop';
import { ThemeSwitch } from '@/components/Nav';
import { useApp } from '@/store/useApp';
import { PLANS, rupee } from '@/config/pricing';
import { Body } from '@/studio/model';
import { forgetMe } from '@/store/useShop';
import { measured } from '@/smart/size';
import { MemberCard } from '@/components/home/Premium';

const GROUPS: { title: string; rows: { key: keyof Body; label: string }[] }[] = [
  { title: 'Upper Bodice / Choli', rows: [{ key: 'bust', label: 'Bust Apex Circumference' }, { key: 'underbust', label: 'Underbust Ribcage Band' }, { key: 'shoulder', label: 'Shoulder Width' }, { key: 'bicep', label: 'Bicep Girth' }, { key: 'armLength', label: 'Arm Length' }] },
  { title: 'Waist & Lower', rows: [{ key: 'waist', label: 'Natural Waist' }, { key: 'hip', label: 'Low Hip' }, { key: 'height', label: 'Height' }, { key: 'heel', label: 'Usual Heel Height' }] },
];

export default function Profile() {
  const user = useApp((s) => s.user);
  const wallet = useApp((s) => s.wallet);
  const plan = useApp((s) => s.plan);
  const m = useApp((s) => s.measurements);
  const setM = useApp((s) => s.setMeasurements);
  const logout = useApp((s) => s.logout);
  const roles = useApp((s) => s.roles);
  const switchView = useApp((s) => s.switchView);
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [sure, setSure] = useState(false);
  const [editing, setEditing] = useState(false);
  const fmt = (v: number) => (unit === 'cm' ? `${v.toFixed(1)} cm` : `${(v / 2.54).toFixed(1)} in`);

  const menu = [
    { icon: 'receipt_long', label: 'My Orders & Escrow', go: () => router.push('/orders') },
    { icon: 'account_balance_wallet', label: 'Wallet & Plans', go: () => router.push('/wallet') },
    { icon: 'verified_user', label: 'Login & security', go: () => router.push('/security') },
    { icon: 'person_pin', label: 'My Models', go: () => router.push('/models') },
    { icon: 'favorite_border', label: 'Wishlist', go: () => router.push('/wishlist') },
    { icon: 'gavel', label: 'Changes and problems', go: () => router.push('/orders/dispute') },
    roles.includes('boutique')
      ? { icon: 'storefront', label: 'Switch to Boutique Studio', go: () => { switchView('boutique'); router.replace('/boutique'); } }
      : { icon: 'storefront', label: 'Become a Boutique Partner (KYC)', go: () => toast('Apply with GSTIN/PAN + bank account — verified in 48h') },
    { icon: 'palette', label: 'Appearance: Classic or Gen-Z looks', go: () => router.push('/appearance' as never) },
    { icon: 'privacy_tip', label: sure ? 'Tap again to delete your saved data' : 'Delete my data on this device', go: () => { if (!sure) return setSure(true); setSure(false); forgetMe(); toast('Bag, wishlist, orders, plans and measurements deleted from this device'); } },
  ];

  return (
    <Screen header={<TopBar title="Profile" />}>
      <MemberCard planName={PLANS.find((p) => p.id === plan)?.name ?? 'Free'} />
      <Pressable onPress={() => router.push('/wallet')} style={[st.wallet, { marginTop: 12 }]} accessibilityRole="link">
        <View style={st.coin}><Icon name="toll" size={22} color={colors.secondary} /></View>
        <View style={{ flex: 1 }}>
          <T v="titleSm">Dressmate Wallet</T>
          <Num v="bodySm" color={colors.onSurfaceVariant}>Balance {rupee(wallet)}</Num>
        </View>
        <Button title="Add Money" small kind="primary" onPress={() => router.push('/wallet')} />
      </Pressable>

      <SectionHeader title="My Measurements" sub="Used for try-on fit, 3D avatar & custom stitching" />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6} style={{ flex: 1, minWidth: 0 }}>
            <Icon name="lock" size={16} color={colors.primary} />
            <T v="labelMd" color={colors.primary} style={{ flex: 1 }}>Private • shared only when you allow</T>
          </Row>
          <Segmented small style={{ width: 100, flexShrink: 0 }} value={unit} onChange={setUnit} items={[{ key: 'cm', label: 'CM' }, { key: 'in', label: 'IN' }]} />
        </Row>
        {measured(m) ? null : <Notice tone="gold" icon="straighten" style={{ marginTop: 12 }} title="These are standard sizes, not yours" text="Tap Edit and enter your own, so try-on, size advice and stitching fit you." />}
        {GROUPS.map((g) => (
          <View key={g.title} style={{ marginTop: 14 }}>
            <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginBottom: 6 }}>{g.title.toUpperCase()}</T>
            {g.rows.map((r, i) => (
              <View key={r.key}>
                <Row style={{ justifyContent: 'space-between', paddingVertical: 10 }}>
                  <T v="bodyMd">{r.label}</T>
                  {editing ? (
                    <Row gap={4}>
                      <Pressable onPress={() => setM({ [r.key]: Math.round((m[r.key] - 0.5) * 10) / 10 })} style={st.step}><Icon name="remove" size={16} /></Pressable>
                      <Num v="titleSm" style={{ width: 64, textAlign: 'center' }}>{fmt(m[r.key])}</Num>
                      <Pressable onPress={() => setM({ [r.key]: Math.round((m[r.key] + 0.5) * 10) / 10 })} style={st.step}><Icon name="add" size={16} /></Pressable>
                    </Row>
                  ) : (
                    <Num v="titleSm">{fmt(m[r.key])}</Num>
                  )}
                </Row>
                {i < g.rows.length - 1 ? <Divider /> : null}
              </View>
            ))}
          </View>
        ))}
        <Row gap={8} style={{ marginTop: 12 }}>
          <Button title={editing ? 'Save' : 'Edit'} icon={editing ? 'check' : 'edit'} kind={editing ? 'primary' : 'outline'} small style={{ flex: 1 }} onPress={() => { setEditing(!editing); if (editing) toast('Measurements saved'); }} />
          <Button title="Open 3D Avatar" icon="view_in_ar" kind="tonal" small style={{ flex: 1 }} onPress={() => router.push('/studio/avatar')} />
        </Row>
      </Card>

      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 }}>
        <View style={{ flex: 1 }}>
          <T v="titleLg">App theme</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>Gen-Z (playful) or Classic (couture). Changes every page.</T>
        </View>
        <ThemeSwitch />
      </Card>
      <SectionHeader title="Account" />
      <Card style={{ paddingVertical: 4 }}>
        {menu.map((x, i) => (
          <View key={x.label}>
            <Pressable onPress={x.go} style={st.menu}>
              <Icon name={x.icon} size={22} color={colors.primary} />
              <T v="bodyLg" style={{ flex: 1 }}>{x.label}</T>
              <Icon name="chevron_right" color={colors.outline} />
            </Pressable>
            {i < menu.length - 1 ? <Divider /> : null}
          </View>
        ))}
      </Card>
      <Button title="Log out" kind="danger" icon="logout" style={{ marginTop: 16 }} onPress={() => { logout(); router.replace('/login'); }} />
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: '#fff', borderRadius: radius.xl, padding: 16, borderWidth: 1, borderColor: colors.ghost },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, padding: 12, borderRadius: radius.lg, backgroundColor: colors.goldSoft },
  coin: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' },
  step: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
  menu: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
});
