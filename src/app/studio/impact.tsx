import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, LabeledSlider, Num, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { AtelierHero, AtelierSection } from '@/components/atelier';
import { useApp } from '@/store/useApp';
import { FIBRES, fibreOf, greenerSwap, impactOf } from '@/studio/impact';
import { FabricSlot } from '@/studio/model';

const SLOT: Record<FabricSlot, string> = { skirt: 'Skirt / body', blouse: 'Blouse / bodice', dupatta: 'Dupatta / drape', lining: 'Lining' };
const GRADE_NOTE = { A: 'Very low', B: 'Low', C: 'Moderate', D: 'High', E: 'Very high' } as const;
const fmt = (n: number, d = 1) => (n >= 100 ? Math.round(n).toLocaleString('en-IN') : n.toFixed(d));

/** Impact report: carbon, water and end-of-life for the design's real fabric use, with greener swaps and care. */
export default function ImpactScreen() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [wears, setWears] = useState(20);
  const im = useMemo(() => impactOf(d), [d]);
  const top = [...im.slots].sort((a, b) => b.co2 - a.co2)[0];

  return (
    <Screen header={<BackHeader title="Impact report" sub={d.name} />}>
      <AtelierHero
        eyebrow="Responsible design"
        title={`Grade ${im.grade}`}
        sub={`${GRADE_NOTE[im.grade]} footprint for one ${d.type}. Estimated from the fabric this pattern really cuts.`}
        stats={[{ v: `${fmt(im.co2)}`, l: 'kg CO₂e' }, { v: `${fmt(im.water / 1000)}k`, l: 'Litres water' }, { v: `${im.recyclablePct}%`, l: 'Biodegradable' }]}
      />

      <AtelierSection eyebrow="Per wear" title="Wear it more, it costs less" />
      <View style={st.card}>
        <LabeledSlider label="Times you expect to wear it" value={wears} display={`${wears}`} min={1} max={150} onChange={(v) => setWears(Math.round(v))} />
        <Row style={{ marginTop: 12, justifyContent: 'space-between' }}>
          <View>
            <Num v="headlineMd">{fmt(im.co2 / wears, 2)} kg</Num>
            <T v="bodySm" color={colors.onSurfaceVariant}>CO₂e per wear</T>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Num v="headlineMd">{fmt(im.water / wears, 0)} L</Num>
            <T v="bodySm" color={colors.onSurfaceVariant}>water per wear</T>
          </View>
        </Row>
      </View>

      <AtelierSection eyebrow="Breakdown" title="Where it comes from" />
      {im.slots.map((s) => {
        const pct = im.co2 ? s.co2 / im.co2 : 0;
        const f = d.fabrics[s.slot];
        const swap = greenerSwap(f);
        return (
          <View key={s.slot} style={[st.card, { marginBottom: 10 }]}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <T v="eyebrow" color={colors.outline}>{SLOT[s.slot]}</T>
                <T v="titleSm" style={{ marginTop: 2 }}>{s.fabric}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{FIBRES[s.fibre].label} · {fmt(s.kg * 1000, 0)} g of fabric</T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Num v="titleLg">{fmt(s.co2)} kg</Num>
                <T v="bodySm" color={colors.onSurfaceVariant}>{Math.round(pct * 100)}%</T>
              </View>
            </Row>
            <View style={st.bar}><View style={[st.barFill, { width: `${Math.max(2, pct * 100)}%` }]} /></View>
            {swap ? (
              <Row gap={10} style={st.swap}>
                <Icon name="eco" size={18} color={colors.onSurface} />
                <View style={{ flex: 1 }}>
                  <T v="labelLg">Try {swap.name}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>Similar weight ({swap.gsm} gsm), about {Math.round((1 - FIBRES[fibreOf(swap)].co2 / FIBRES[s.fibre].co2) * 100)}% less carbon per kg.</T>
                </View>
                <Button title="Use" small kind="outline" onPress={() => { update((x) => { x.fabrics[s.slot] = { ...swap, color: x.fabrics[s.slot].color }; }); toast(`${SLOT[s.slot]} is now ${swap.name}`); }} />
              </Row>
            ) : null}
          </View>
        );
      })}

      {top ? (
        <View style={st.dark}>
          <T v="eyebrow" color="rgba(255,255,255,0.6)">Biggest lever</T>
          <T style={{ fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, color: '#fff', marginTop: 4 }}>{SLOT[top.slot]} in {FIBRES[top.fibre].label.toLowerCase()}</T>
          <T v="bodySm" color="rgba(255,255,255,0.7)" style={{ marginTop: 4 }}>It is {Math.round((top.co2 / Math.max(im.co2, 0.001)) * 100)}% of the footprint. A shorter length, fewer panels or a lighter fabric here moves the grade the most.</T>
        </View>
      ) : null}

      <AtelierSection eyebrow="Aftercare" title="Care label" />
      <View style={st.card}>
        {Array.from(new Set(im.slots.map((s) => s.fibre))).map((fb) => (
          <Row key={fb} gap={10} style={{ paddingVertical: 8, alignItems: 'flex-start' }}>
            <Icon name="local_laundry_service" size={18} color={colors.onSurface} />
            <View style={{ flex: 1 }}>
              <T v="labelLg">{FIBRES[fb].label}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{FIBRES[fb].care}</T>
            </View>
          </Row>
        ))}
      </View>
      <T v="bodySm" color={colors.outline} style={{ marginTop: 12 }}>Estimates use average cradle-to-gate figures per kg of fabric from public life-cycle studies. Real values depend on the mill, dye house and transport.</T>
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.surfaceContainer, marginTop: 12, overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: colors.onSurface },
  swap: { marginTop: 12, padding: 10, borderRadius: radius.md, backgroundColor: colors.surfaceLow, alignItems: 'center' },
  dark: { marginTop: 14, padding: 16, borderRadius: radius.lg, backgroundColor: '#0A0A0A' },
});
