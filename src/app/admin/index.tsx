import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@/theme';
import { Button, Card, Chip, Divider, Field, IconBtn, Num, Row, Screen, SectionHeader, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { COMMERCE, COSTS, TryOnMode, TryOnPrice, orderEconomics, rupee, unitEconomics } from '@/config/pricing';
import { AdminStats, admin } from '@/services/api';

const SLOTS: TryOnPrice['providerSlot'][] = ['budget', 'premium', 'premium_max', 'on_device'];
const MODES: TryOnMode[] = ['quick', 'normal', 'dual', 'design', 'hd', 'live'];

/** Admin monitor — prices, provider routing, caps. Refuses any loss-making price. */
export default function Admin() {
  const prices = useApp((s) => s.prices);
  const logout = useApp((s) => s.logout);
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(prices)) as typeof prices);
  // real figures only: no backend means "NOT CONNECTED", never a made-up number
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsError, setStatsError] = useState('');
  useEffect(() => { admin.stats().then(setStats).catch((e) => setStatsError((e as Error).message)); }, []);
  const patch = (m: TryOnMode, p: Partial<TryOnPrice>) => setDraft((d) => ({ ...d, [m]: { ...d[m], ...p } }));
  const losses = MODES.filter((m) => m !== 'live' && unitEconomics(draft[m]).profit <= 0);

  // Prices customers pay are set on the server (server/app/pricing.py) and checked there on every job.
  // This screen only checks the profit of a price you are thinking about; it never claims to change live prices.
  const check = () => {
    if (losses.length) return toast(`Loss-making price: ${losses.join(', ')}. Raise it first`);
    toast('Profit check passed. Live prices are set on the server, so this screen does not change them');
  };

  return (
      <Screen
        header={
          <Row style={{ paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.ghost }}>
            <Icon name="admin_panel_settings" color={colors.primary} />
            <T v="titleLg" style={{ flex: 1, marginLeft: 8 }}>Admin Monitor</T>
            <IconBtn name="logout" onPress={() => { logout(); router.replace('/login'); }} />
          </Row>
        }
        footer={<Button title={losses.length ? 'Fix loss-making prices' : 'Check profit (not saved)'} icon="fact_check" disabled={losses.length > 0} onPress={check} />}
      >
        <Card onPress={() => router.push('/admin/ops' as never)} style={{ marginTop: 12, padding: 14 }}>
          <Row>
            <Icon name="monitor_heart" color={colors.primary} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <T v="titleSm">AURA Autonomous Command Center</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>8 operations agents: uptime, bugs, payments, security, AI, data, support, releases</T>
            </View>
            <Icon name="chevron_right" color={colors.onSurfaceVariant} />
          </Row>
        </Card>
        <Row gap={10} style={{ marginTop: 12 }}>
          {([
            ['Try-ons, last 24 h', stats ? stats.tryons_24h.toLocaleString('en-IN') : '—'],
            ['AI success rate, 24 h', stats ? (stats.success_rate_24h == null ? 'No jobs yet' : `${stats.success_rate_24h}%`) : '—'],
            ['Open custom orders', stats ? String(stats.open_custom_orders) : '—'],
          ] as const).map(([l, v]) => (
            <Card key={l} style={{ flex: 1, padding: 12 }}><T v="labelSm" color={colors.onSurfaceVariant}>{l}</T><Num v="titleLg">{v}</Num></Card>
          ))}
        </Row>
        <T v="bodySm" color={statsError ? colors.maroon : colors.onSurfaceVariant} style={{ marginTop: 6 }}>
          {statsError ? statsError : stats ? `Live from the database at ${new Date(stats.measured_at).toLocaleTimeString()}` : 'Loading live figures…'}
        </T>

        <SectionHeader title="Try-On Router & Profit Check" sub={`Worst case: ₹${COSTS.fxInrPerUsd}/USD, 15% wallet bonus, GST, gateway, ${COSTS.riskBufferPct}% buffer`} />
        <View style={{ gap: 12 }}>
          {MODES.map((m) => {
            const e = unitEconomics(draft[m]);
            const loss = m !== 'live' && e.profit <= 0;
            return (
              <Card key={m} style={loss ? { borderColor: colors.maroon, borderWidth: 1.5 } : undefined}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="titleSm">{draft[m].label}</T>
                  {m === 'live' ? <Tag label="On-device" /> : (
                    <Tag label={loss ? `LOSS ₹${Math.abs(e.profit).toFixed(2)}` : `Profit ≥ ₹${e.profit.toFixed(2)}`} icon={loss ? 'warning' : 'trending_up'} color={loss ? colors.maroon : colors.primary} bg={loss ? colors.maroonSoft : colors.primarySoft} />
                  )}
                </Row>
                {m !== 'live' ? (
                  <>
                    <Row gap={10} style={{ marginTop: 10 }}>
                      <Field style={{ flex: 1 }} label="Price ₹ (incl. GST)" keyboardType="decimal-pad" value={String(draft[m].price)} onChangeText={(t) => patch(m, { price: Number(t.replace(/[^\d.]/g, '') || 0) })} />
                      <Field style={{ flex: 1 }} label="Max API $ / call" keyboardType="decimal-pad" value={String(draft[m].maxProviderUsd)} onChangeText={(t) => patch(m, { maxProviderUsd: Number(t.replace(/[^\d.]/g, '') || 0) })} />
                      <Field style={{ width: 80 }} label="Cap/day" keyboardType="number-pad" value={String(draft[m].dailyCap)} onChangeText={(t) => patch(m, { dailyCap: Number(t.replace(/\D/g, '') || 0) })} />
                    </Row>
                    <Num v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>
                      Keep {rupee(e.keep, { decimals: true })} − worst cost {rupee(e.cost, { decimals: true })} • minimum safe price {rupee(e.minPrice)}
                    </Num>
                    <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 8 }}>
                      {SLOTS.filter((s) => s !== 'on_device').map((p) => <Chip key={p} label={p.replace('_', ' ')} active={draft[m].providerSlot === p} onPress={() => patch(m, { providerSlot: p })} />)}
                    </Row>
                  </>
                ) : null}
              </Card>
            );
          })}
        </View>

        <SectionHeader title="Commerce Rules" />
        <Card>
          {[
            ['Ready-to-wear commission', `${COMMERCE.readyToWearCommissionPct}% + GST`],
            ['Custom stitching commission', `${COMMERCE.customCommissionPct}% + GST`],
            ['Minimum order / quote', `${rupee(COMMERCE.minOrder)} / ${rupee(COMMERCE.minCustomQuote)}`],
            ['Free shipping above', rupee(COMMERCE.freeShippingAbove)],
            ['Worst profit on min order', rupee(orderEconomics(COMMERCE.minOrder).profit, { decimals: true })],
            ['Escrow milestones', COMMERCE.escrowMilestones.map((x) => x.pct + '%').join(' / ')],
            ['Cash on delivery', COMMERCE.codEnabled ? 'On' : 'Off (prepaid only)'],
          ].map(([k, v], i, a) => (
            <View key={k}>
              <Row style={{ justifyContent: 'space-between', paddingVertical: 10 }}><T v="bodyMd" style={{ flex: 1 }}>{k}</T><Num v="titleSm">{v}</Num></Row>
              {i < a.length - 1 ? <Divider /> : null}
            </View>
          ))}
        </Card>
      </Screen>
  );
}
