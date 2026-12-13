import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { AtelierHero, AtelierSection, HeroBtn } from '@/components/atelier';
import { useApp } from '@/store/useApp';
import { FlatSketch } from '@/studio/FlatSketch';
import { NoteArea, stylistReport } from '@/studio/stylist';

const AREAS: ('All' | NoteArea)[] = ['All', 'Colour', 'Proportion', 'Fabric', 'Jewellery', 'Hair & shoes'];
const TONE = { good: { icon: 'check_circle', label: 'Works' }, tip: { icon: 'auto_awesome', label: 'Finishing touch' }, fix: { icon: 'error_outline', label: 'Fix first' } } as const;

/** Stylist notes: a stylist's read of the design, with one-tap fixes. */
export default function Stylist() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [area, setArea] = useState<(typeof AREAS)[number]>('All');
  const r = useMemo(() => stylistReport(d), [d]);
  const shown = r.notes.filter((n) => area === 'All' || n.area === area);
  const fixable = r.notes.filter((n) => n.fix && n.tone !== 'good');

  const apply = (ids: string[]) => {
    const list = r.notes.filter((n) => ids.includes(n.id) && n.fix);
    if (!list.length) return;
    update((x) => { for (const n of list) n.fix!(x); });
    toast(list.length > 1 ? `Applied ${list.length} stylist fixes` : `${list[0].fixLabel}: done`);
  };

  return (
    <Screen header={<BackHeader title="Stylist notes" sub={d.name} />}>
      <AtelierHero
        eyebrow="Your stylist"
        title={r.headline}
        sub={`Read for: ${r.occasion}. Notes on colour, proportion, fabric, jewellery, hair and shoes, each with a fix you can apply.`}
        stats={[{ v: `${r.score}`, l: 'Style score' }, { v: `${r.notes.filter((n) => n.tone === 'fix').length}`, l: 'To fix' }, { v: `${r.notes.filter((n) => n.tone === 'tip').length}`, l: 'Touches' }]}
      >
        <Row gap={10} style={{ marginTop: 16, flexWrap: 'wrap' }}>
          {fixable.length ? <HeroBtn title={`Apply all ${fixable.length}`} icon="auto_fix_high" onPress={() => apply(fixable.map((n) => n.id))} /> : null}
          <HeroBtn ghost title="See it in 3D" icon="view_in_ar" onPress={() => router.push('/studio/drape')} />
        </Row>
      </AtelierHero>

      <View style={st.lookRow}>
        <View style={st.flat}><FlatSketch d={d} width={110} height={170} /></View>
        <View style={{ flex: 1, gap: 8 }}>
          <T v="eyebrow" color={colors.outline}>Palette</T>
          <Row gap={6}>
            {r.palette.map((c, i) => <View key={i} style={[st.sw, { backgroundColor: c }]} />)}
          </Row>
          <T v="bodySm" color={colors.onSurfaceVariant}>{d.fabrics.skirt.name} · {d.type} · {d.pattern.skirtLength ? `${d.pattern.skirtLength} cm long` : 'blouse'}</T>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 16 }}>
        {AREAS.map((a) => {
          const on = a === area;
          return (
            <Pressable key={a} onPress={() => setArea(a)} style={[st.chip, on && st.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <T v="labelLg" color={on ? '#fff' : colors.onSurface}>{a}</T>
            </Pressable>
          );
        })}
      </ScrollView>

      <AtelierSection eyebrow="Notes" title={area === 'All' ? 'The stylist’s read' : area} />
      {shown.map((n) => (
        <View key={n.id} style={[st.note, n.tone === 'fix' && st.noteFix, n.tone === 'good' && st.noteGood]}>
          <Row gap={8}>
            <Icon name={TONE[n.tone].icon} size={18} color={n.tone === 'fix' ? colors.error : colors.onSurface} />
            <T v="eyebrow" color={colors.outline}>{n.area} · {TONE[n.tone].label}</T>
          </Row>
          <T style={st.noteTitle}>{n.title}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>{n.text}</T>
          {n.fix && n.tone !== 'good' ? <Button title={n.fixLabel ?? 'Apply'} small kind={n.tone === 'fix' ? 'dark' : 'outline'} icon="auto_fix_high" style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={() => apply([n.id])} /> : null}
        </View>
      ))}

      <View style={st.foot}>
        <T v="bodySm" color="rgba(255,255,255,0.7)">The stylist reads colour theory, your measurements and the design’s own numbers on this device. Every fix can be undone.</T>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  lookRow: { flexDirection: 'row', gap: 14, marginTop: 16, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff', alignItems: 'center' },
  flat: { padding: 6, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
  sw: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: '#fff' },
  chipOn: { backgroundColor: '#0A0A0A', borderColor: '#0A0A0A' },
  note: { padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff', marginBottom: 10 },
  noteFix: { borderColor: colors.error },
  noteGood: { backgroundColor: colors.surfaceLow },
  noteTitle: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 26, color: colors.onSurface, marginTop: 6, marginBottom: 4 },
  foot: { marginTop: 10, padding: 14, borderRadius: radius.lg, backgroundColor: '#0A0A0A' },
});
