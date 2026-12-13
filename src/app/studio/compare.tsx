import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, Row, Screen, T, toast } from '@/components/ui';
import { AtelierHero, AtelierSection } from '@/components/atelier';
import { useApp } from '@/store/useApp';
import { Design } from '@/studio/model';
import { FlatSketch } from '@/studio/FlatSketch';
import { diffSummary, restoreVersion, saveVersion, useVersions, Version } from '@/studio/projectStore';
import { bom, costSheet, fabricConsumption } from '@/studio/techpack';
import { impactOf } from '@/studio/impact';
import { recommendSize, sizeRun } from '@/studio/fitRun';
import { rupee } from '@/config/pricing';

type Src = { key: string; label: string; sub: string; d: Design; version?: Version };
const NONE: Version[] = [];
const when = (t: number) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function metrics(d: Design) {
  const metres = fabricConsumption(d).reduce((n, c) => n + c.metres, 0);
  const cost = costSheet(bom(d), d).total;
  const im = impactOf(d);
  const rows = sizeRun(d);
  const best = recommendSize(rows);
  const score = rows.find((r) => r.size === best)?.score ?? 0;
  return [
    { k: 'Fabric used', v: `${metres.toFixed(2)} m`, n: metres, better: 'low' as const },
    { k: 'Making cost', v: rupee(Math.round(cost)), n: cost, better: 'low' as const },
    { k: 'Carbon', v: `${im.co2.toFixed(1)} kg · ${im.grade}`, n: im.co2, better: 'low' as const },
    { k: 'Best size', v: `${best} · fit ${score}`, n: score, better: 'high' as const },
    { k: 'Skirt length', v: `${d.pattern.skirtLength} cm`, n: d.pattern.skirtLength },
    { k: 'Kalis', v: `${d.pattern.kaliCount}`, n: d.pattern.kaliCount },
    { k: 'Flare', v: `${Math.round(d.pattern.flare * 100)}%`, n: d.pattern.flare },
    { k: 'Blouse fabric', v: d.fabrics.blouse.name, n: NaN },
    { k: 'Skirt fabric', v: d.fabrics.skirt.name, n: NaN },
  ];
}

/** Compare two versions (or two designs) side by side: flats, numbers that matter, and what changed. */
export default function CompareScreen() {
  const active = useApp((s) => s.activeDesign());
  const designs = useApp((s) => s.designs);
  const versions = useVersions((s) => s.byDesign[active.id] ?? NONE);
  const sources: Src[] = useMemo(() => [
    { key: 'now', label: 'Now', sub: 'Current design', d: active },
    ...versions.map((v) => ({ key: v.id, label: v.label, sub: when(v.at), d: JSON.parse(v.json) as Design, version: v })),
    ...designs.filter((x) => x.id !== active.id).map((x) => ({ key: `d-${x.id}`, label: x.name, sub: 'Other design', d: x })),
  ], [active, versions, designs]);
  const [aKey, setA] = useState(sources[1]?.key ?? 'now');
  const [bKey, setB] = useState('now');
  const A = sources.find((s) => s.key === aKey) ?? sources[0];
  const B = sources.find((s) => s.key === bKey) ?? sources[0];
  const ma = useMemo(() => metrics(A.d), [A.d]);
  const mb = useMemo(() => metrics(B.d), [B.d]);
  const changes = useMemo(() => (A.d.id === B.d.id ? diffSummary(A.d, B.d) : []), [A.d, B.d]);

  const Picker = ({ value, onPick, tag }: { value: string; onPick: (k: string) => void; tag: string }) => (
    <View style={{ marginTop: 8 }}>
      <T v="eyebrow" color={colors.outline}>{tag}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 6 }}>
        {sources.map((s) => {
          const on = s.key === value;
          return (
            <Pressable key={s.key} onPress={() => onPick(s.key)} style={[st.pick, on && st.pickOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <T v="labelLg" color={on ? '#fff' : colors.onSurface} numberOfLines={1}>{s.label}</T>
              <T v="labelSm" color={on ? 'rgba(255,255,255,0.65)' : colors.onSurfaceVariant} numberOfLines={1}>{s.sub}</T>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  const win = (i: number) => {
    const a = ma[i], b = mb[i];
    if (!('better' in a) || !a.better || Number.isNaN(a.n) || Math.abs(a.n - b.n) < 1e-6) return 0;
    return (a.better === 'low' ? a.n < b.n : a.n > b.n) ? -1 : 1;
  };

  return (
    <Screen header={<BackHeader title="Compare" sub={active.name} />}>
      <AtelierHero eyebrow="Side by side" title="Compare versions" sub="Put two versions, or two designs, next to each other. See the shape, the cost, the fabric and the fit before you choose." />
      {versions.length === 0 ? (
        <View style={st.empty}>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ flex: 1 }}>Save a version of this design first, then change it and compare the two.</T>
          <Button title="Save version" small icon="bookmark_add" onPress={() => { const v = saveVersion(); toast(`${v.label} saved`); setA(v.id); }} />
        </View>
      ) : null}
      <Picker tag="Left" value={aKey} onPick={setA} />
      <Picker tag="Right" value={bKey} onPick={setB} />

      <Row gap={10} style={{ marginTop: 12, alignItems: 'stretch' }}>
        {[A, B].map((s, i) => (
          <View key={i} style={st.col}>
            <View style={st.flat}><FlatSketch d={s.d} width={150} height={230} /></View>
            <T style={{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 22, marginTop: 10, color: colors.onSurface }} numberOfLines={1}>{s.label}</T>
            <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{s.sub}</T>
          </View>
        ))}
      </Row>

      <AtelierSection eyebrow="The numbers" title="What each one costs you" />
      <View style={st.table}>
        {ma.map((r, i) => {
          const w = win(i);
          const diff = r.v !== mb[i].v;
          return (
            <Row key={r.k} style={[st.tr, i > 0 && st.trSep]}>
              <T v="labelMd" color={colors.onSurfaceVariant} style={{ width: 96 }}>{r.k}</T>
              <T v="labelLg" style={[st.cell, w === -1 && st.win]} numberOfLines={2}>{r.v}</T>
              <T v="labelLg" style={[st.cell, w === 1 && st.win, !diff && { color: colors.outline }]} numberOfLines={2}>{mb[i].v}</T>
            </Row>
          );
        })}
      </View>
      <T v="bodySm" color={colors.outline} style={{ marginTop: 6 }}>Underlined values are the better one of the two.</T>

      {changes.length ? (
        <>
          <AtelierSection eyebrow="Changes" title="What changed" />
          <View style={st.table}>
            {changes.map((c) => <T key={c} v="bodySm" style={{ paddingVertical: 4 }}>• {c}</T>)}
          </View>
        </>
      ) : null}

      {A.version ? (
        <Button title={`Go back to ${A.label}`} icon="restore" kind="outline" style={{ marginTop: 16 }} onPress={() => { restoreVersion(A.version!); setA('now'); toast(`Restored ${A.label} (undo to go back)`); }} />
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  empty: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.lg, backgroundColor: colors.surfaceLow },
  pick: { minWidth: 110, maxWidth: 180, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: '#fff' },
  pickOn: { backgroundColor: '#0A0A0A', borderColor: '#0A0A0A' },
  col: { flex: 1, padding: 10, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff', alignItems: 'center' },
  flat: { width: '100%', alignItems: 'center', backgroundColor: colors.surfaceLow, borderRadius: radius.md, paddingVertical: 8 },
  table: { padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  tr: { paddingVertical: 9, gap: 8, alignItems: 'flex-start' },
  trSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outlineVariant },
  cell: { flex: 1 },
  win: { textDecorationLine: 'underline', fontFamily: fonts.bodyBold },
});
