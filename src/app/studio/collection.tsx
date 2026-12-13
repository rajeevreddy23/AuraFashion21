import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, LabeledSlider, Row, Screen, Segmented, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { AtelierHero, AtelierSection, HeroBtn } from '@/components/atelier';
import { useApp } from '@/store/useApp';
import { FlatSketch } from '@/studio/FlatSketch';
import { planCollection, SIZE_CURVES } from '@/studio/collection';
import { rupee } from '@/config/pricing';

type Curve = keyof typeof SIZE_CURVES;

/** Collection planner and line sheet: designs → a costed production line with size split, fabric buy list and carbon. */
export default function Collection() {
  const designs = useApp((s) => s.designs);
  const setActive = useApp((s) => s.setActiveDesign);
  const [name, setName] = useState('Festive Edit 2027');
  const [picked, setPicked] = useState<string[]>(() => designs.map((d) => d.id));
  const [units, setUnits] = useState<Record<string, number>>({});
  const [curve, setCurve] = useState<Curve>('core');
  const [margin, setMargin] = useState(55);
  const chosen = useMemo(() => designs.filter((d) => picked.includes(d.id)), [designs, picked]);
  const plan = useMemo(() => planCollection(chosen, units, curve, margin), [chosen, units, curve, margin]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const setU = (id: string, n: number) => setUnits((u) => ({ ...u, [id]: Math.max(0, Math.min(999, n)) }));
  const print = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.print();
    else toast('Open Dressmate on the web to print or save the line sheet as PDF');
  };

  return (
    <Screen header={<BackHeader title="Collection planner" sub="Line sheet and buy plan" />}>
      <AtelierHero
        eyebrow="Collection"
        title={name || 'Untitled collection'}
        sub="Group designs into a season. See what each style costs and sells for, how many to make in each size, the fabric to buy and the carbon of the whole run."
        stats={[{ v: `${chosen.length}`, l: 'Styles' }, { v: `${plan.units}`, l: 'Pieces' }, { v: `${plan.marginPct}%`, l: 'Margin' }]}
      >
        <Row gap={10} style={{ marginTop: 16, flexWrap: 'wrap' }}>
          <HeroBtn title="Print line sheet" icon="print" onPress={print} />
          <HeroBtn ghost title="Tech packs" icon="description" onPress={() => router.push('/studio/techpack')} />
        </Row>
      </AtelierHero>

      <AtelierSection eyebrow="Setup" title="Name, sizes and margin" />
      <View style={st.card}>
        <T v="labelMd" color={colors.onSurfaceVariant}>Collection name</T>
        <TextInput value={name} onChangeText={setName} style={st.input} placeholder="e.g. Festive Edit 2027" placeholderTextColor={colors.outline} />
        <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginTop: 12, marginBottom: 6 }}>Size split</T>
        <Segmented small value={curve} onChange={(v) => setCurve(v as Curve)} items={(Object.keys(SIZE_CURVES) as Curve[]).map((k) => ({ key: k, label: SIZE_CURVES[k].label }))} />
        <View style={{ marginTop: 12 }}>
          <LabeledSlider label="Target margin" value={margin} min={30} max={75} step={1} display={`${margin}%`} onChange={setMargin} />
        </View>
      </View>

      <AtelierSection eyebrow="Styles" title="Choose the styles" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {designs.map((d) => {
          const on = picked.includes(d.id);
          return (
            <Pressable key={d.id} onPress={() => toggle(d.id)} style={[st.piece, on && st.pieceOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={d.name}>
              <FlatSketch d={d} width={80} height={124} />
              <T v="labelMd" numberOfLines={1} style={{ marginTop: 4, width: 92, textAlign: 'center' }}>{d.name}</T>
              {on ? <View style={st.tick}><Icon name="check" size={14} color="#fff" /></View> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      <AtelierSection eyebrow="Line sheet" title="Each style in the run" />
      {plan.lines.map((l, i) => (
        <View key={l.design.id} style={st.line}>
          <View style={st.lineFlat}><FlatSketch d={l.design} width={70} height={110} /></View>
          <View style={{ flex: 1, gap: 4 }}>
            <T v="eyebrow" color={colors.outline}>Style {String(i + 1).padStart(2, '0')} · {l.design.type}</T>
            <T style={st.lineTitle} numberOfLines={1}>{l.design.name}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>Cost {rupee(l.unitCost)} · Retail {rupee(l.retail)} · {l.metres.toFixed(1)} m · Carbon {l.grade}</T>
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 2 }}>
              {Object.entries(l.bySize).map(([s, n]) => <View key={s} style={st.size}><T v="labelSm">{s} {n}</T></View>)}
            </Row>
            <Row gap={8} style={{ marginTop: 6 }}>
              <Pressable onPress={() => setU(l.design.id, l.units - 5)} style={st.step} accessibilityLabel="Five fewer"><Icon name="remove" size={16} /></Pressable>
              <T v="labelLg">{l.units} pieces</T>
              <Pressable onPress={() => setU(l.design.id, l.units + 5)} style={st.step} accessibilityLabel="Five more"><Icon name="add" size={16} /></Pressable>
              <Pressable onPress={() => { setActive(l.design.id); router.push('/studio/stylist'); }} style={{ marginLeft: 'auto' }}><T v="labelMd" style={{ textDecorationLine: 'underline' }}>Style notes</T></Pressable>
            </Row>
          </View>
        </View>
      ))}
      {!plan.lines.length ? <T v="bodySm" color={colors.onSurfaceVariant}>Choose at least one style above.</T> : null}

      {plan.lines.length ? (
        <>
          <AtelierSection eyebrow="Totals" title="The season in numbers" />
          <View style={st.totals}>
            {[
              ['To invest', rupee(plan.investment)],
              ['Sales (after GST)', rupee(plan.revenue)],
              ['Profit', rupee(plan.profit)],
              ['Carbon', `${plan.co2.toLocaleString('en-IN')} kg`],
            ].map(([k, v]) => (
              <View key={k} style={st.total}>
                <T style={st.totalV}>{v}</T>
                <T v="labelSm" color="rgba(255,255,255,0.6)">{k}</T>
              </View>
            ))}
          </View>

          <AtelierSection eyebrow="Buy plan" title="Fabric to order" />
          <View style={st.card}>
            {plan.buy.map((b) => (
              <Row key={b.sku} style={st.buyRow}>
                <View style={{ flex: 1 }}>
                  <T v="labelLg">{b.fabric}</T>
                  <T v="labelSm" color={colors.onSurfaceVariant}>{b.sku}</T>
                </View>
                <T style={st.buyM}>{b.metres.toLocaleString('en-IN')} m</T>
              </Row>
            ))}
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>Metres include 12% cutting wastage at 110 cm usable width. Costs use the tech pack rates and ₹180 an hour for tailoring.</T>
          </View>
          <Button title="Print or save as PDF" icon="print" kind="dark" style={{ marginTop: 14, alignSelf: 'flex-start' }} onPress={print} />
        </>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  input: { marginTop: 6, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.serif, fontSize: 20, color: colors.onSurface },
  piece: { alignItems: 'center', padding: 8, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLow },
  pieceOn: { borderColor: '#0A0A0A', borderWidth: 1.5, backgroundColor: '#fff' },
  tick: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff', marginBottom: 10 },
  lineFlat: { padding: 4, borderRadius: radius.md, backgroundColor: colors.surfaceLow, alignSelf: 'flex-start' },
  lineTitle: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 24, color: colors.onSurface },
  size: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: colors.surfaceLow },
  step: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.outlineVariant, alignItems: 'center', justifyContent: 'center' },
  totals: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: radius.lg, backgroundColor: '#0A0A0A', padding: 8 },
  total: { width: '50%', padding: 12 },
  totalV: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 28, color: '#fff' },
  buyRow: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.ghost },
  buyM: { fontFamily: fonts.serif, fontSize: 20, color: colors.onSurface },
});
