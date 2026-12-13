import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, Row, Screen, Segmented, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { AtelierHero, AtelierSection } from '@/components/atelier';
import { useApp } from '@/store/useApp';
import type { Design } from '@/studio/model';
import { FlatSketch } from '@/studio/FlatSketch';
import Viewport3D from '@/studio/Viewport3D';
import type { Motion, View3D } from '@/studio/Garment3D';
import { composeLook } from '@/studio/layering';
import { outfitFit } from '@/studio/outfitFit';

type Slot = 'top' | 'bottom' | 'drape';
const SLOTS: { key: Slot; title: string; sub: string; icon: string }[] = [
  { key: 'top', title: 'Top', sub: 'Blouse, neckline and sleeves', icon: 'checkroom' },
  { key: 'bottom', title: 'Bottom', sub: 'Skirt, saree or gown', icon: 'straighten' },
  { key: 'drape', title: 'Drape', sub: 'Dupatta over the top', icon: 'gesture' },
];
const LAYERS = [{ id: 'blouse', label: 'Top' }, { id: 'skirt', label: 'Bottom' }, { id: 'dupatta', label: 'Drape' }, { id: 'accessories', label: 'Jewellery' }];

/** Layer pieces from different designs into one 3D look: top, bottom and dupatta simulated together on one avatar. */
export default function Layers() {
  const { width } = useWindowDimensions();
  const designs = useApp((s) => s.designs);
  const active = useApp((s) => s.activeDesign());
  const createDesign = useApp((s) => s.createDesign);
  const [pick, setPick] = useState<Record<Slot, string | null>>({ top: active.id, bottom: active.id, drape: active.type === 'blouse' ? null : active.id });
  const [slot, setSlot] = useState<Slot>('top');
  const [hide, setHide] = useState<string[]>([]);
  const [view, setView] = useState<View3D>('front');
  const [motion, setMotion] = useState<Motion>('drape');
  const byId = (id: string | null) => (id ? designs.find((d) => d.id === id) ?? null : null);
  const top = byId(pick.top) ?? active, bottom = byId(pick.bottom) ?? active, drape = byId(pick.drape);
  const look = useMemo(() => composeLook({ top, bottom, drape }, hide), [top, bottom, drape, hide]);
  const fit = useMemo(() => outfitFit([look], active.body), [look, active.body]);
  const options = slot === 'bottom' ? designs.filter((d) => d.type !== 'blouse') : slot === 'drape' ? designs.filter((d) => d.type !== 'blouse') : designs;

  const save = () => {
    const src = look;
    createDesign(src.type, src.name, (x) => {
      const id = x.id;
      Object.assign(x, JSON.parse(JSON.stringify(src)), { id, updatedAt: Date.now(), version: 1, hidden: src.hidden.filter((h) => h === 'dupatta' && !drape) });
    });
    toast('Saved the look as a new design');
    router.push('/studio/drape');
  };

  const vpH = Math.min(560, Math.max(380, width * 0.95));
  return (
    <Screen header={<BackHeader title="Layer a look" sub="Drag the model to turn" />}>
      <AtelierHero
        eyebrow="3D layering"
        title="One look, many pieces"
        sub="Take the top from one design, the bottom from another and the dupatta from a third. They drape together on one model, the dupatta lying over the blouse."
        stats={[{ v: `${[pick.top, pick.bottom, pick.drape].filter(Boolean).length}`, l: 'Layers' }, { v: `${fit.pieces[0]?.score ?? 0}`, l: 'Fit' }, { v: fit.pieces[0]?.length ? (fit.pieces[0].length.ok ? 'Right' : 'Check') : '—', l: 'Length' }]}
      />

      <View style={[st.stage, { height: vpH }]}>
        <Viewport3D design={look} motion={motion} playing view={view} style={{ flex: 1 }} />
      </View>
      <View style={{ gap: 10, marginTop: 12 }}>
        <Segmented small value={view} onChange={setView} items={[{ key: 'front', label: 'Front' }, { key: 'side', label: 'Side' }, { key: 'back', label: 'Back' }, { key: '360', label: 'Turntable' }]} />
        <Segmented small value={motion} onChange={setMotion} items={[{ key: 'drape', label: 'Still' }, { key: 'walk', label: 'Walk' }, { key: 'twirl', label: 'Twirl' }, { key: 'runway', label: 'Runway' }]} />
      </View>

      <AtelierSection eyebrow="Layers" title="Show or hide each layer" />
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {LAYERS.map((l) => {
          const off = hide.includes(l.id) || (l.id === 'dupatta' && !drape);
          return (
            <Pressable key={l.id} onPress={() => setHide((h) => (h.includes(l.id) ? h.filter((x) => x !== l.id) : [...h, l.id]))} style={[st.layer, !off && st.layerOn]} accessibilityRole="switch" accessibilityState={{ checked: !off }}>
              <Icon name={off ? 'visibility_off' : 'visibility'} size={16} color={off ? colors.outline : '#fff'} />
              <T v="labelLg" color={off ? colors.outline : '#fff'}>{l.label}</T>
            </Pressable>
          );
        })}
      </Row>

      <AtelierSection eyebrow="Pieces" title="Choose a piece for each layer" />
      <Row gap={8}>
        {SLOTS.map((s) => {
          const on = s.key === slot;
          const d = byId(pick[s.key]);
          return (
            <Pressable key={s.key} onPress={() => setSlot(s.key)} style={[st.slot, on && st.slotOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Icon name={s.icon} size={18} color={on ? '#fff' : colors.onSurface} />
              <T v="labelLg" color={on ? '#fff' : colors.onSurface}>{s.title}</T>
              <T v="labelSm" color={on ? 'rgba(255,255,255,0.7)' : colors.onSurfaceVariant} numberOfLines={1}>{d ? d.name : 'None'}</T>
            </Pressable>
          );
        })}
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, marginTop: 12 }}>
        {slot === 'drape' ? (
          <Pressable onPress={() => setPick((p) => ({ ...p, drape: null }))} style={[st.piece, !pick.drape && st.pieceOn, { justifyContent: 'center', width: 106 }]} accessibilityRole="button">
            <Icon name="block" size={28} color={colors.outline} />
            <T v="labelMd" style={{ marginTop: 6 }}>No dupatta</T>
          </Pressable>
        ) : null}
        {options.map((d: Design) => {
          const on = pick[slot] === d.id;
          return (
            <Pressable key={d.id} onPress={() => setPick((p) => ({ ...p, [slot]: d.id }))} style={[st.piece, on && st.pieceOn]} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={d.name}>
              <FlatSketch d={d} width={90} height={140} />
              <T v="labelMd" numberOfLines={1} style={{ marginTop: 4, width: 100, textAlign: 'center' }}>{d.name}</T>
              {on ? <View style={st.tick}><Icon name="check" size={14} color="#fff" /></View> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {fit.notes.length || fit.pieces[0]?.length ? (
        <View style={st.card}>
          <T v="eyebrow" color={colors.outline}>On your measurements</T>
          <T style={st.cardTitle}>{fit.pieces[0]?.length?.label ?? 'Top only'}</T>
          <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 6 }}>
            {fit.pieces[0]?.cells.map((c) => <T key={c.point} v="labelSm" color={colors.onSurfaceVariant}>{c.point}: {c.verdict}</T>)}
          </Row>
        </View>
      ) : null}

      <Row gap={10} style={{ marginTop: 14, flexWrap: 'wrap' }}>
        <Button title="Save as a new design" icon="library_add" kind="dark" onPress={save} />
        <Button title="Stylist notes" icon="auto_awesome" kind="outline" onPress={() => router.push('/studio/stylist')} />
      </Row>
    </Screen>
  );
}

const st = StyleSheet.create({
  stage: { marginTop: 16, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#0A0A0A' },
  layer: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: '#fff' },
  layerOn: { backgroundColor: '#0A0A0A', borderColor: '#0A0A0A' },
  slot: { flex: 1, padding: 12, gap: 2, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  slotOn: { backgroundColor: '#0A0A0A', borderColor: '#0A0A0A' },
  piece: { alignItems: 'center', padding: 8, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLow },
  pieceOn: { borderColor: '#0A0A0A', borderWidth: 1.5, backgroundColor: '#fff' },
  tick: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  card: { marginTop: 14, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  cardTitle: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 24, color: colors.onSurface, marginTop: 4 },
});
