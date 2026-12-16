/** Jewellery & accessories: add, adjust and remove. Chains and tassels are simulated in the 3D view. */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Icon } from '@/components/Icon';
import { LabeledSlider, Row, T } from '@/components/ui';
import type { Design } from './model';
import { Accessory, ACCESSORY_KINDS, AccessoryKind, METALS } from './accessories';

const uid = () => `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export default function AccessoryPanel({ design, onChange }: { design: Design; onChange: (list: Accessory[]) => void }) {
  const list = design.accessories ?? [];
  const add = (kind: AccessoryKind) => {
    const k = ACCESSORY_KINDS.find((x) => x.kind === kind)!;
    onChange([...list, { uid: uid(), kind, metal: kind === 'necklace' ? 'gold' : 'antique', size: k.size[2], bead: kind === 'buttons' ? 12 : kind === 'latkan' || kind === 'back-dori' ? 4 : 6 }]);
  };
  const set = (u: string, p: Partial<Accessory>) => onChange(list.map((a) => (a.uid === u ? { ...a, ...p } : a)));
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 8 }}>
        {ACCESSORY_KINDS.map((k) => {
          const blocked = (k.kind === 'latkan' && design.type === 'blouse') || list.some((a) => a.kind === k.kind);
          return (
            <Pressable key={k.kind} onPress={() => !blocked && add(k.kind)} style={[st.add, blocked && { opacity: 0.45 }]} accessibilityRole="button" accessibilityLabel={`Add ${k.name}`} accessibilityState={{ disabled: blocked }}>
              <Icon name={k.icon} size={18} color={colors.primary} />
              <T color={colors.onSurface} v="labelSm" numberOfLines={2} style={{ textAlign: 'center' }}>{k.name}</T>
            </Pressable>
          );
        })}
      </ScrollView>
      {!list.length && <T v="bodySm" color={colors.onSurfaceVariant}>Tap one to add it. Chains, necklaces and tassels hang and swing with real physics.</T>}
      {list.map((a) => {
        const k = ACCESSORY_KINDS.find((x) => x.kind === a.kind)!;
        return (
          <View key={a.uid} style={st.card}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row gap={6}><Icon name={k.icon} size={18} color={colors.primary} /><T color={colors.onSurface} v="titleSm">{k.name}</T></Row>
              <Pressable onPress={() => onChange(list.filter((x) => x.uid !== a.uid))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${k.name}`}>
                <Icon name="delete" size={20} color={colors.error} />
              </Pressable>
            </Row>
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>{k.sub}</T>
            <Row gap={6} style={{ flexWrap: 'wrap', marginBottom: 8 }}>
              {METALS.map((m) => (
                <Pressable key={m.metal} onPress={() => set(a.uid, { metal: m.metal })} style={[st.metal, a.metal === m.metal && { borderColor: colors.primary, borderWidth: 2 }]} accessibilityRole="button" accessibilityLabel={m.name} accessibilityState={{ selected: a.metal === m.metal }}>
                  <View style={[st.dot, { backgroundColor: m.color }]} />
                  <T color={colors.onSurface} v="labelSm">{m.name}</T>
                </Pressable>
              ))}
            </Row>
            <LabeledSlider label={a.kind === 'buttons' ? 'Count' : 'Length'} value={a.size} display={`${Math.round(a.size)} ${k.unit}`} min={k.size[0]} max={k.size[1]} step={1} onChange={(v) => set(a.uid, { size: v })} />
            <LabeledSlider label={a.kind === 'buttons' ? 'Button size' : 'Bead size'} value={a.bead} display={`${a.bead} mm`} min={2} max={a.kind === 'buttons' ? 20 : 12} step={1} onChange={(v) => set(a.uid, { bead: v })} />
          </View>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  add: { width: 96, alignItems: 'center', gap: 4, padding: 8, borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLow },
  card: { borderWidth: 1, borderColor: colors.ghost, borderRadius: radius.base, padding: 10, marginTop: 8, backgroundColor: colors.surfaceLowest },
  metal: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: colors.ghost, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
});
