import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { AtelierHero, AtelierSection } from '@/components/atelier';
import { useApp } from '@/store/useApp';
import { Body, SIZES } from '@/studio/model';
import { FlatSketch } from '@/studio/FlatSketch';
import { bodyOfSize, VERDICT_COLOR } from '@/studio/fitRun';
import { outfitFit } from '@/studio/outfitFit';

/** Full-outfit fit check: put up to three of your designs on one body and see each piece's fit, the lengths and how they go together. */
export default function OutfitFit() {
  const designs = useApp((s) => s.designs);
  const active = useApp((s) => s.activeDesign());
  const setActive = useApp((s) => s.setActiveDesign);
  const [picked, setPicked] = useState<string[]>([active.id]);
  const [bodyKey, setBodyKey] = useState<string>('mine');
  const body: Body = useMemo(() => (bodyKey === 'mine' ? active.body : bodyOfSize(active, bodyKey as (typeof SIZES)[number])), [bodyKey, active]);
  const pieces = useMemo(() => picked.map((id) => designs.find((d) => d.id === id)).filter(Boolean) as typeof designs, [picked, designs]);
  const r = useMemo(() => outfitFit(pieces, body), [pieces, body]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? (toast('An outfit holds up to 3 pieces'), p) : [...p, id]));

  return (
    <Screen header={<BackHeader title="Outfit fit check" />}>
      <AtelierHero
        eyebrow="Fit session"
        title={pieces.length ? `Outfit fit ${r.score}` : 'Outfit fit check'}
        sub="Put up to three of your pieces on one body. See each piece's fit, where each hem ends and how the pieces go together."
        stats={[{ v: `${pieces.length}`, l: 'Pieces' }, { v: `${body.height}`, l: 'Height cm' }, { v: `${r.notes.filter((n) => !n.ok).length}`, l: 'To fix' }]}
      />

      <AtelierSection eyebrow="Body" title="Who wears it" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {['mine', ...SIZES].map((k) => {
          const on = k === bodyKey;
          return (
            <Pressable key={k} onPress={() => setBodyKey(k)} style={[st.chip, on && st.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
              <T v="labelLg" color={on ? '#fff' : colors.onSurface}>{k === 'mine' ? 'My measurements' : `Size ${k}`}</T>
            </Pressable>
          );
        })}
      </ScrollView>

      <AtelierSection eyebrow="Pieces" title="Build the outfit" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {designs.map((d) => {
          const on = picked.includes(d.id);
          return (
            <Pressable key={d.id} onPress={() => toggle(d.id)} style={[st.piece, on && st.pieceOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={d.name}>
              <FlatSketch d={d} width={90} height={140} />
              <T v="labelMd" numberOfLines={1} style={{ marginTop: 4, width: 100, textAlign: 'center' }}>{d.name}</T>
              {on ? <View style={st.tick}><Icon name="check" size={14} color="#fff" /></View> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {r.pieces.map((p) => (
        <View key={p.design.id} style={st.card}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T v="eyebrow" color={colors.outline}>{p.design.type}</T>
              <T style={{ fontFamily: fonts.serif, fontSize: 20, lineHeight: 24, color: colors.onSurface }} numberOfLines={1}>{p.design.name}</T>
            </View>
            <T style={{ fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: colors.onSurface }}>{p.score}</T>
          </Row>
          <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 10 }}>
            {p.cells.map((c) => (
              <View key={c.point} style={st.cell}>
                <View style={[st.dot, { backgroundColor: VERDICT_COLOR[c.verdict] }]} />
                <T v="labelMd">{c.point}</T>
                <T v="labelSm" color={colors.onSurfaceVariant}>{c.ease > 0 ? '+' : ''}{c.ease} cm · {c.verdict}</T>
              </View>
            ))}
          </Row>
          {p.length ? (
            <Row gap={8} style={{ marginTop: 10 }}>
              <Icon name="height" size={18} color={p.length.ok ? colors.onSurface : colors.error} />
              <T v="bodySm" color={p.length.ok ? colors.onSurface : colors.error}>{p.length.label}</T>
            </Row>
          ) : null}
          <Button title="Adjust this piece" small kind="outline" icon="tune" style={{ alignSelf: 'flex-start', marginTop: 12 }} onPress={() => { setActive(p.design.id); router.push('/studio/pattern'); }} />
        </View>
      ))}

      {r.notes.length ? (
        <>
          <AtelierSection eyebrow="Together" title="How the pieces work together" />
          {r.notes.map((n) => (
            <Row key={n.title} gap={10} style={[st.note, !n.ok && st.noteBad]}>
              <Icon name={n.ok ? 'check_circle' : 'error_outline'} size={20} color={n.ok ? '#D4D7DC' : '#FFB4B4'} />
              <View style={{ flex: 1 }}>
                <T v="labelLg" color="#fff">{n.title}</T>
                <T v="bodySm" color="rgba(255,255,255,0.7)">{n.text}</T>
              </View>
            </Row>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: '#fff' },
  chipOn: { backgroundColor: '#0A0A0A', borderColor: '#0A0A0A' },
  piece: { alignItems: 'center', padding: 8, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLow },
  pieceOn: { borderColor: '#0A0A0A', borderWidth: 1.5, backgroundColor: '#fff' },
  tick: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  card: { marginTop: 14, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  cell: { minWidth: 96, flexGrow: 1, padding: 8, borderRadius: radius.md, backgroundColor: colors.surfaceLow },
  dot: { width: 8, height: 8, borderRadius: 4, marginBottom: 4 },
  note: { padding: 14, borderRadius: radius.lg, backgroundColor: '#0A0A0A', marginBottom: 8, alignItems: 'flex-start' },
  noteBad: { backgroundColor: '#1A0E10' },
});
