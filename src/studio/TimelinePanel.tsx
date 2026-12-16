/**
 * Motion timeline: a looping sequence of clips (walk → turn → sit …). The body follows the clips and the
 * cloth simulation reacts to the moves, so transitions (a skirt swinging out of a turn) are simulated too.
 */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Icon } from '@/components/Icon';
import { Row, T } from '@/components/ui';
import type { Clip, RigMotion } from './physics/rig';

export const MOTIONS: { k: RigMotion; l: string; icon: string }[] = [
  { k: 'drape', l: 'Stand', icon: 'accessibility_new' },
  { k: 'walk', l: 'Walk', icon: 'directions_walk' },
  { k: 'runway', l: 'Runway', icon: 'route' },
  { k: 'turn', l: 'Turn', icon: 'autorenew' },
  { k: 'twirl', l: 'Twirl', icon: 'cyclone' },
  { k: 'sit', l: 'Sit', icon: 'chair' },
];

export const DEFAULT_SEQUENCE: Clip[] = [
  { motion: 'walk', secs: 4 },
  { motion: 'turn', secs: 3 },
  { motion: 'twirl', secs: 3 },
  { motion: 'sit', secs: 4 },
];

export default function TimelinePanel({ seq, onChange, active, current }: { seq: Clip[]; onChange: (s: Clip[]) => void; active: boolean; current: number }) {
  const set = (i: number, c: Partial<Clip>) => onChange(seq.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= seq.length) return;
    const n = seq.slice();
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };
  const total = seq.reduce((s, c) => s + c.secs, 0);
  return (
    <View>
      {/* proportional strip */}
      <View style={st.strip}>
        {seq.map((c, i) => (
          <View key={i} style={[st.seg, { flex: c.secs, backgroundColor: active && i === current ? colors.primary : colors.surfaceContainer }]}>
            <T v="labelSm" numberOfLines={1} color={active && i === current ? colors.white : colors.onSurfaceVariant}>{MOTIONS.find((m) => m.k === c.motion)?.l}</T>
          </View>
        ))}
      </View>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginVertical: 6 }}>{seq.length} clips • {total.toFixed(0)} s loop</T>
      {seq.map((c, i) => (
        <Row key={i} gap={6} style={[st.row, active && i === current && { borderColor: colors.primary }]}>
          <T color={colors.onSurface} v="labelMd" style={{ width: 18 }}>{i + 1}</T>
          <Pressable onPress={() => { const at = MOTIONS.findIndex((m) => m.k === c.motion); set(i, { motion: MOTIONS[(at + 1) % MOTIONS.length].k }); }} style={st.pick} accessibilityRole="button" accessibilityLabel={`Clip ${i + 1}: ${c.motion}. Tap to change`}>
            <Icon name={MOTIONS.find((m) => m.k === c.motion)?.icon ?? 'motion_play'} size={16} color={colors.primary} />
            <T color={colors.onSurface} v="labelMd">{MOTIONS.find((m) => m.k === c.motion)?.l}</T>
          </Pressable>
          <Pressable onPress={() => set(i, { secs: Math.max(1, c.secs - 1) })} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Shorten clip ${i + 1}`}><Icon name="remove" size={18} /></Pressable>
          <T color={colors.onSurface} v="labelMd" style={{ minWidth: 26, textAlign: 'center' }}>{c.secs}s</T>
          <Pressable onPress={() => set(i, { secs: Math.min(20, c.secs + 1) })} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Lengthen clip ${i + 1}`}><Icon name="add" size={18} /></Pressable>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => move(i, -1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Move clip ${i + 1} earlier`}><Icon name="arrow_upward" size={18} color={i ? colors.onSurface : colors.outline} /></Pressable>
          <Pressable onPress={() => move(i, 1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Move clip ${i + 1} later`}><Icon name="arrow_downward" size={18} color={i < seq.length - 1 ? colors.onSurface : colors.outline} /></Pressable>
          <Pressable onPress={() => seq.length > 1 && onChange(seq.filter((_, j) => j !== i))} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Delete clip ${i + 1}`}><Icon name="delete" size={18} color={seq.length > 1 ? colors.error : colors.outline} /></Pressable>
        </Row>
      ))}
      <Pressable onPress={() => seq.length < 12 && onChange([...seq, { motion: 'walk', secs: 3 }])} style={st.add} accessibilityRole="button" accessibilityLabel="Add clip">
        <Icon name="add" size={18} color={colors.primary} />
        <T v="labelLg" color={colors.primary}>Add clip</T>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  strip: { flexDirection: 'row', height: 26, borderRadius: 8, overflow: 'hidden', gap: 2 },
  seg: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  row: { borderWidth: 1, borderColor: colors.ghost, borderRadius: radius.base, paddingHorizontal: 8, paddingVertical: 6, marginBottom: 6, backgroundColor: colors.surfaceLowest },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, minWidth: 86 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center', paddingVertical: 8, borderRadius: radius.base, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary },
});
