import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { canSetMaterial, useCustomOrders } from '@/services/customOrders';
import { router } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { Button, Card, IconBtn, Num, Row, Screen, SectionHeader, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useApp } from '@/store/useApp';
import { LEADS } from '@/data/mock';
import { COMMERCE, rupee } from '@/config/pricing';

export default function BoutiqueDashboard() {
  const switchView = useApp((s) => s.switchView);
  const all = useApp((s) => s.products);
  const products = useMemo(() => all.filter((p) => p.boutiqueId === 'b1'), [all]);
  const [req, setReq] = useState<'open' | 'approved' | 'declined'>('open');
  const [live, setLive] = useState(true);

  const metrics = [
    { l: 'Earned Revenue', v: rupee(128560), s: `+18.4% • after ${COMMERCE.readyToWearCommissionPct}% fee`, i: 'payments', wide: true },
    { l: 'Virtual Try-Ons', v: '1,250', s: '+320 this week', i: 'visibility' },
    { l: 'Live Catalog', v: String(products.length + 244), s: '12 new this month', i: 'checkroom' },
    { l: 'Stitching Bids', v: '8', s: '3 bids won', i: 'gavel' },
    { l: 'Shopper Requests', v: '5', s: 'Requires action', i: 'pending_actions' },
  ];
  const needMaterial = useCustomOrders((x) => x.list.filter((o) => o.status === 'requested' || (canSetMaterial(o.status) && o.material.status === 'not_set') || o.material.status === 'sent').length);
  const actions = [
    { l: 'Upload Design', i: 'add_photo_alternate', go: '/boutique/upload', badge: '' },
    { l: 'Stitching Leads', i: 'inventory_2', go: '/boutique/leads', badge: '8 New' },
    { l: 'Custom Orders', i: 'content_cut', go: '/boutique/orders', badge: needMaterial ? `${needMaterial} to update` : '' },
    { l: 'Model Library', i: 'person_pin', go: '/boutique/models', badge: '' },
    { l: 'Production', i: 'view_kanban', go: '/boutique/production', badge: '' },
    { l: 'Payouts', i: 'account_balance_wallet', go: '/boutique/payouts', badge: '' },
  ];

  return (
    <Screen
      header={
        <Row style={st.top}>
          <View style={st.logo}><Icon name="styler" size={20} color="#fff" /></View>
          <View style={{ flex: 1 }}>
            <T v="titleLg">Dressmate</T>
            <Row gap={4}><Icon name="verified" size={12} color={colors.secondary} /><T v="labelSm" color={colors.secondary}>STUDIO PARTNER</T></Row>
          </View>
          <IconBtn name="notifications_none" badge={5} onPress={() => router.push('/notifications')} />
          <IconBtn name="swap_horiz" onPress={() => { switchView('shopper'); router.replace('/(tabs)/home'); }} />
        </Row>
      }
    >
      <View style={[st.hero, shadow]}>
        <Row gap={12}>
          <Photo src="logo" icon="storefront" rounded={28} style={{ width: 56, height: 56 }} />
          <View style={{ flex: 1 }}>
            <T v="headlineSm">Shree Boutique Studio</T>
            <Row gap={6}>
              <Tag label="Verified Partner" icon="workspace_premium" color={colors.secondary} bg={colors.goldSoft} />
              <Row gap={2}><Icon name="star" size={14} color={colors.gold} /><T v="labelMd">4.92 (184)</T></Row>
            </Row>
          </View>
        </Row>
        <Pressable onPress={() => setLive(!live)} style={[st.live, !live && { backgroundColor: colors.surfaceContainer }]}>
          <View style={[st.dot, { backgroundColor: live ? '#2EBD6B' : colors.outline }]} />
          <T v="labelLg" style={{ flex: 1 }}>Live Bidding: {live ? 'Accepting' : 'Paused'}</T>
          <T v="labelMd" color={colors.primary}>{live ? 'Pause' : 'Resume'}</T>
        </Pressable>
      </View>

      <SectionHeader title="Studio Overview" sub="Last 30 days" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {metrics.map((m) => (
          <View key={m.l} style={[st.metric, m.wide && { width: '100%' }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="labelMd" color={colors.onSurfaceVariant}>{m.l}</T>
              <Icon name={m.i} size={18} color={colors.primary} />
            </Row>
            <Num v={m.wide ? 'headlineLg' : 'headlineMd'} style={{ marginTop: 4 }}>{m.v}</Num>
            <T v="labelSm" color={colors.primary}>{m.s}</T>
          </View>
        ))}
      </View>

      <SectionHeader title="Studio Actions" />
      <Row gap={10}>
        {actions.map((a) => (
          <Pressable key={a.l} onPress={() => router.push(a.go)} style={st.action}>
            <View style={st.actionIcon}><Icon name={a.i} size={22} color={colors.primary} /></View>
            <T v="labelMd" style={{ textAlign: 'center' }}>{a.l}</T>
            {a.badge ? <Tag label={a.badge} color="#fff" bg={colors.maroon} style={{ position: 'absolute', top: -8, right: -4 }} /> : null}
          </Pressable>
        ))}
      </Row>

      <SectionHeader title="Live Stitching Bids" action="Explore All" onAction={() => router.push('/boutique/leads')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
        {LEADS.map((l) => (
          <Card key={l.id} style={{ width: 270 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Tag label={l.category === 'Bridal' ? 'URGENT' : 'FAST-TRACK'} icon="local_fire_department" color="#fff" bg={l.category === 'Bridal' ? colors.maroon : colors.secondary} />
              <T v="labelMd" color={colors.onSurfaceVariant}>Closes {l.closesIn}</T>
            </Row>
            <T v="titleSm" numberOfLines={2} style={{ marginTop: 8 }}>{l.title}</T>
            <Row gap={4}><Icon name="person" size={14} color={colors.onSurfaceVariant} /><T v="bodySm" color={colors.onSurfaceVariant}>{l.client} • {l.area}</T></Row>
            <Row gap={4} style={{ marginTop: 6, flexWrap: 'wrap' }}>{l.tags.slice(0, 2).map((t) => <Tag key={t} label={t} />)}</Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
              <View><T v="labelSm" color={colors.onSurfaceVariant}>Client Budget</T><Num v="titleSm">{rupee(l.budget[0])} – {rupee(l.budget[1])}</Num></View>
              <Button title="Bid Now" icon="gavel" small onPress={() => router.push({ pathname: '/boutique/quote', params: { id: l.id } })} />
            </Row>
          </Card>
        ))}
      </ScrollView>

      {req === 'open' ? (
        <View style={st.req}>
          <Row gap={8}><Icon name="brush" color={colors.secondary} /><T v="titleSm" style={{ flex: 1 }}>Try-On / Customise Request</T></Row>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>Priya Sharma wants to try on & customise your "Embroidered Lehenga" (approval-required design).</T>
          <Row gap={8} style={{ marginTop: 10 }}>
            <Button title="Decline" kind="outline" small style={{ flex: 1 }} onPress={() => { setReq('declined'); toast('Request declined'); }} />
            <Button title="Approve" icon="check" small style={{ flex: 1 }} onPress={() => { setReq('approved'); toast('Approved — shopper notified'); }} />
          </Row>
        </View>
      ) : null}

      <SectionHeader title="AI Try-On Conversion" action="Manage All" onAction={() => router.push('/boutique/upload')} />
      <View style={{ gap: 10 }}>
        {products.slice(0, 3).map((p, i) => (
          <Card key={p.id}>
            <Row gap={12}>
              <Photo src={p.image} label="" rounded={radius.base} style={{ width: 56, height: 70 }} />
              <View style={{ flex: 1 }}>
                <T v="titleSm" numberOfLines={1}>{p.title}</T>
                <Num v="bodySm" color={colors.onSurfaceVariant}>{rupee(p.price)} • {p.category}</Num>
                <Row gap={10} style={{ marginTop: 4 }}>
                  <Num v="labelMd" color={colors.primary}>{[412, 286, 190][i]} try-ons</Num>
                  <Num v="labelMd" color={colors.secondary}>{[18, 12, 9][i]}% → cart</Num>
                </Row>
              </View>
              <Icon name="chevron_right" color={colors.outline} />
            </Row>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  top: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  logo: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  hero: { marginTop: 12, backgroundColor: '#fff', borderRadius: radius.xl, padding: 16, borderWidth: 1, borderColor: colors.ghost },
  live: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, backgroundColor: colors.primarySoft, borderRadius: radius.base, paddingHorizontal: 14, paddingVertical: 9 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  metric: { width: '48%', flexGrow: 1, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  action: { flex: 1, alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: radius.lg, paddingVertical: 12, borderWidth: 1, borderColor: colors.ghost },
  actionIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  req: { marginTop: 18, backgroundColor: colors.goldSoft, borderRadius: radius.lg, padding: 14 },
});
