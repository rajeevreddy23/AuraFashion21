import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { Button, Card, IconBtn, Num, Row, Screen, SectionHeader, T, Tag } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { TestNote } from '@/components/TestNote';
import { Empty } from '@/components/next/kit';
import { LeadCard } from '@/components/LeadCard';
import { useApp } from '@/store/useApp';
import { useNotices } from '@/services/notices';
import { canSetMaterial, isPaid, useOrderList } from '@/services/customOrders';
import { COMMERCE, rupee } from '@/config/pricing';
import { priceText } from '@/data/price';
import { earnings } from '@/smart/orders';

export default function BoutiqueDashboard() {
  const switchView = useApp((s) => s.switchView);
  const name = useApp((s) => s.user?.name) || 'Your boutique';
  const all = useApp((s) => s.products);
  const products = useMemo(() => all.filter((p) => p.boutique === name), [all, name]);
  const { list } = useOrderList('boutique');
  const { unread } = useNotices();
  const leads = list.filter((o) => o.status === 'requested');
  const making = list.filter((o) => isPaid(o.status) && o.status !== 'delivered');
  const fabric = list.filter((o) => (canSetMaterial(o.status) && o.material.status === 'not_set') || o.material.status === 'sent').length;
  const money = earnings(list, COMMERCE.escrowMilestones, COMMERCE.customCommissionPct);

  const metrics = [
    { l: 'Released to you', v: rupee(money.released), s: `After the ${COMMERCE.customCommissionPct}% fee`, i: 'payments', wide: true, go: '/boutique/payouts' },
    { l: 'New requests', v: String(leads.length), s: leads.length ? 'Waiting for your quote' : 'None waiting', i: 'gavel', go: '/boutique/leads' },
    { l: 'Being made', v: String(making.length), s: fabric ? `${fabric} need a fabric update` : 'Fabric is up to date', i: 'content_cut', go: '/boutique/production' },
    { l: 'Held for you', v: rupee(money.held), s: 'Until customers approve', i: 'lock_clock', go: '/boutique/payouts' },
    { l: 'Your designs', v: String(products.length), s: 'In the shop', i: 'checkroom', go: '/boutique/upload' },
  ];
  const actions = [
    { l: 'Upload Design', i: 'add_photo_alternate', go: '/boutique/upload', badge: '' },
    { l: 'Stitching Leads', i: 'inventory_2', go: '/boutique/leads', badge: leads.length ? `${leads.length} new` : '' },
    { l: 'Custom Orders', i: 'content_cut', go: '/boutique/orders', badge: fabric ? `${fabric} to update` : '' },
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
            <T v="labelSm" color={colors.secondary}>Boutique studio</T>
          </View>
          <IconBtn name="notifications_none" badge={unread || undefined} onPress={() => router.push('/notifications')} />
          <IconBtn name="swap_horiz" accessibilityLabel="Switch to shopping" onPress={() => { switchView('shopper'); router.replace('/(tabs)/home'); }} />
        </Row>
      }
    >
      <View style={[st.hero, shadow]}>
        <Row gap={12}>
          <View style={st.mark}><T v="headlineSm" color={colors.primary}>{name[0].toUpperCase()}</T></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="headlineSm" numberOfLines={1}>{name}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{leads.length ? `${leads.length} ${leads.length === 1 ? 'customer is' : 'customers are'} waiting for a quote` : 'No quotes to send right now'}</T>
          </View>
        </Row>
      </View>
      <TestNote about="boutique" style={{ marginTop: 14 }} />

      <SectionHeader title="Overview" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {metrics.map((m) => (
          <Pressable key={m.l} accessibilityRole="link" onPress={() => router.push(m.go as never)} style={[st.metric, m.wide && { width: '100%' }]}>
            <Row style={{ justifyContent: 'space-between' }}><T v="labelMd" color={colors.onSurfaceVariant}>{m.l}</T><Icon name={m.i} size={18} color={colors.primary} /></Row>
            <Num v={m.wide ? 'headlineLg' : 'headlineMd'} style={{ marginTop: 4 }}>{m.v}</Num>
            <T v="labelSm" color={colors.onSurfaceVariant}>{m.s}</T>
          </Pressable>
        ))}
      </View>

      <SectionHeader title="Studio Actions" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {actions.map((a) => (
          <Pressable key={a.l} onPress={() => router.push(a.go as never)} style={st.action}>
            <View style={st.actionIcon}><Icon name={a.i} size={22} color={colors.primary} /></View>
            <T v="labelMd" style={{ textAlign: 'center' }}>{a.l}</T>
            {a.badge ? <Tag label={a.badge} color="#fff" bg={colors.maroon} style={{ position: 'absolute', top: -8, right: -4 }} /> : null}
          </Pressable>
        ))}
      </View>

      <SectionHeader title="New requests" action={leads.length > 3 ? 'See all' : undefined} onAction={() => router.push('/boutique/leads')} />
      {leads.length ? <View style={{ gap: 12 }}>{leads.slice(0, 3).map((o) => <LeadCard key={o.id} o={o} />)}</View>
        : <Card><Row gap={12}><Icon name="inbox" color={colors.primary} /><T v="bodyMd" color={colors.onSurfaceVariant} style={{ flex: 1 }}>When a shopper asks for a quote, it appears here with the design, budget and measurements.</T></Row></Card>}

      <SectionHeader title="Your designs" action={products.length ? 'Add another' : undefined} onAction={() => router.push('/boutique/upload')} />
      {products.length ? (
        <View style={{ gap: 10 }}>
          {products.slice(0, 5).map((p) => (
            <Card key={p.id} onPress={() => router.push(`/product/${p.id}`)}>
              <Row gap={12}>
                <Photo src={p.image} label="" rounded={radius.base} style={{ width: 56, height: 70 }} />
                <View style={{ flex: 1 }}><T v="titleSm" numberOfLines={1}>{p.title}</T><Num v="bodySm" color={colors.onSurfaceVariant}>{priceText(p)} • {p.category}</Num></View>
                <Icon name="chevron_right" color={colors.outline} />
              </Row>
            </Card>
          ))}
        </View>
      ) : (
        <Empty icon="add_photo_alternate" title="Add your first design" text="Upload a photo, set a price, and shoppers can try it on before they buy.">
          <Button title="Upload a design" icon="add" onPress={() => router.push('/boutique/upload')} />
        </Empty>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  top: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  logo: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  hero: { marginTop: 12, backgroundColor: '#fff', borderRadius: radius.xl, padding: 16, borderWidth: 1, borderColor: colors.ghost },
  mark: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  metric: { width: '47%', flexGrow: 1, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  action: { flexGrow: 1, flexBasis: 96, alignItems: 'center', gap: 6, backgroundColor: '#fff', borderRadius: radius.lg, paddingVertical: 12, borderWidth: 1, borderColor: colors.ghost },
  actionIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});
