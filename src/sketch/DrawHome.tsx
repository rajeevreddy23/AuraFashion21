/** Design tab — "Draw" section: a blank board of your own, on a woman / man model or plain paper. */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { Row, SectionHeader, T } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { SketchArt } from './SketchArt';
import { templateSpec } from './garment';
import { DesignLibrary } from './SketchHome';
import { useLibrary } from './store';

const START: { figure: 'female' | 'male' | 'none'; label: string; sub: string }[] = [
  { figure: 'female', label: 'Woman model', sub: 'Draw on a shaded female model' },
  { figure: 'male', label: 'Man model', sub: 'Draw on a shaded male model' },
  { figure: 'none', label: 'Plain paper', sub: 'Blank page, no model' },
];

export function DrawHome() {
  const sketches = useLibrary((s) => s.sketches).filter((d) => d.views.front.garment.template === 'custom');
  const open = (figure: 'female' | 'male' | 'none') => router.push({ pathname: '/studio/sketch', params: { template: 'custom', figure, draw: '1', t: Date.now() } });
  return (
    <>
      <SectionHeader title="Start drawing" sub="Pen, brush, curves, shapes and eraser — draw any dress you can imagine" />
      <Row gap={10} style={{ alignItems: 'stretch' }}>
        {START.map((x) => (
          <Pressable key={x.figure} onPress={() => open(x.figure)} style={st.card} testID={`draw-${x.figure}`}>
            <View style={st.art}>
              <SketchArt uid={`draw-${x.figure}`} view={{ garment: templateSpec('custom'), showGarment: false, layers: [], figure: x.figure }} showGuide background="transparent" />
            </View>
            <View style={{ padding: 10 }}>
              <Row gap={6}><Icon name="draw" size={16} color={colors.primary} /><T v="titleSm" numberOfLines={1}>{x.label}</T></Row>
              <T v="labelSm" color={colors.onSurfaceVariant} numberOfLines={2} style={{ marginTop: 2 }}>{x.sub}</T>
            </View>
          </Pressable>
        ))}
      </Row>

      <View style={st.tips}>
        <Icon name="tips_and_updates" size={20} color={colors.secondary} />
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ flex: 1 }}>Pen for outlines, Brush for colour, Curve for clean seams, Eraser to fix. Add motifs and buttons from Decor. Save it and try it on.</T>
      </View>

      <DesignLibrary open="draw" />

      <SectionHeader title="My drawings" sub={sketches.length ? `${sketches.length} freehand designs` : 'Your freehand drawings appear here'} />
      <View style={st.grid}>
        {sketches.map((d) => (
          <Pressable key={d.id} style={st.mine} onPress={() => router.push({ pathname: '/studio/sketch', params: { id: d.id } })}>
            <SketchArt uid={`mine-${d.id}`} view={d.views.front} showGuide background="transparent" />
          </Pressable>
        ))}
      </View>
    </>
  );
}

const st = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, overflow: 'hidden', ...shadow },
  art: { aspectRatio: 3 / 4, backgroundColor: colors.surfaceLow },
  tips: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 14, padding: 12, borderRadius: radius.lg, backgroundColor: colors.goldSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  mine: { width: '31%', minWidth: 96, aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline },
});
