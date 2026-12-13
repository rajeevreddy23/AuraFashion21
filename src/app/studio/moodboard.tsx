import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { AtelierHero, AtelierSection } from '@/components/atelier';
import { useApp } from '@/store/useApp';
import { MoodItem } from '@/studio/model';
import { FlatSketch } from '@/studio/FlatSketch';

const MAX_ITEMS = 24;
const PRESET = ['#0A0A0A', '#F4F1EA', '#8C1D2C', '#0B5D3F', '#1F3A5F', '#C2185B', '#D4D7DC', '#B88A3E', '#6A1B4D', '#E8D7C8', '#3E4A6B', '#F2C6CF'];
const uid = () => `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const isHex = (h: string) => /^#([0-9a-f]{6})$/i.test(h);

/** Mood board: reference photos, colour story and notes kept with the design, and one tap to dress the design in the palette. */
export default function MoodBoard() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const items = d.moodboard ?? [];
  const [note, setNote] = useState('');
  const [hex, setHex] = useState('#');

  const add = (it: Omit<MoodItem, 'id'>) => {
    if (items.length >= MAX_ITEMS) return toast(`A board holds ${MAX_ITEMS} items`);
    update((x) => { x.moodboard = [...(x.moodboard ?? []), { id: uid(), ...it }]; });
  };
  const remove = (id: string) => update((x) => { x.moodboard = (x.moodboard ?? []).filter((m) => m.id !== id); });

  const addPhoto = async () => {
    if (items.filter((m) => m.kind === 'image').length >= 8) return toast('A board holds 8 photos');
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, exif: false });
    if (r.canceled || !r.assets[0]) return;
    try {
      const a = r.assets[0];
      const ctx = ImageManipulator.manipulate(a.uri);
      ctx.resize(a.width >= a.height ? { width: 420 } : { height: 420 });
      const img = await (await ctx.renderAsync()).saveAsync({ compress: 0.62, format: SaveFormat.JPEG, base64: true });
      if (!img.base64) throw new Error('Could not read the photo');
      add({ kind: 'image', uri: `data:image/jpeg;base64,${img.base64}`, tall: a.height > a.width * 1.1 });
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not add the photo'); }
  };

  const swatches = items.filter((m) => m.kind === 'swatch' && m.color).map((m) => m.color!);
  const applyPalette = () => {
    if (swatches.length < 2) return toast('Add at least two colours first');
    update((x) => {
      x.fabrics.skirt.color = swatches[0];
      x.fabrics.blouse.color = swatches[1];
      x.fabrics.dupatta.color = swatches[2] ?? swatches[0];
      if (swatches[3]) x.fabrics.skirt.zari = swatches[3];
    });
    toast('Design dressed in the board colours');
  };
  const fromDesign = () => {
    const have = new Set(swatches.map((c) => c.toLowerCase()));
    const cs = [d.fabrics.skirt.color, d.fabrics.blouse.color, d.fabrics.dupatta.color, d.fabrics.skirt.zari].filter((c) => !have.has(c.toLowerCase()));
    if (!cs.length) return toast('These colours are already on the board');
    update((x) => { x.moodboard = [...(x.moodboard ?? []), ...cs.map((c) => ({ id: uid(), kind: 'swatch' as const, color: c }))].slice(0, MAX_ITEMS); });
  };

  // two-column masonry: place each item in the shorter column
  const cols: MoodItem[][] = [[], []];
  const hgt = [0, 0];
  for (const m of items) {
    const h = m.kind === 'image' ? (m.tall ? 240 : 160) : m.kind === 'note' ? 120 : 110;
    const c = hgt[0] <= hgt[1] ? 0 : 1;
    cols[c].push(m); hgt[c] += h;
  }

  return (
    <Screen header={<BackHeader title="Mood board" sub={d.name} />}>
      <AtelierHero eyebrow="Inspiration" title="Mood board" sub="Collect references, set the colour story and write the brief. It stays with this design." />

      <AtelierSection eyebrow="Add" title="Collect" />
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        <Button title="Photo" icon="add_photo_alternate" small onPress={addPhoto} />
        <Button title="Design colours" icon="palette" small kind="outline" onPress={fromDesign} />
        <Button title="Use palette on design" icon="format_paint" small kind="outline" onPress={applyPalette} />
      </Row>
      <View style={st.panel}>
        <T v="labelMd" color={colors.onSurfaceVariant}>Colour</T>
        <Row gap={8} style={{ flexWrap: 'wrap', marginTop: 8 }}>
          {PRESET.map((c) => (
            <Pressable key={c} onPress={() => add({ kind: 'swatch', color: c })} style={[st.dot, { backgroundColor: c }]} accessibilityRole="button" accessibilityLabel={`Add colour ${c}`} />
          ))}
        </Row>
        <Row gap={8} style={{ marginTop: 10 }}>
          <TextInput value={hex} onChangeText={setHex} autoCapitalize="none" maxLength={7} placeholder="#RRGGBB" placeholderTextColor={colors.outline} style={st.input} accessibilityLabel="Colour code" />
          <Button title="Add" small kind="outline" onPress={() => (isHex(hex) ? (add({ kind: 'swatch', color: hex.toUpperCase() }), setHex('#')) : toast('Use a code like #8C1D2C'))} />
        </Row>
        <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginTop: 14 }}>Note</T>
        <Row gap={8} style={{ marginTop: 8 }}>
          <TextInput value={note} onChangeText={setNote} maxLength={140} placeholder="e.g. Temple border, sheer sleeves, evening sangeet" placeholderTextColor={colors.outline} style={[st.input, { flex: 1 }]} accessibilityLabel="Note" />
          <Button title="Add" small kind="outline" onPress={() => { if (note.trim()) { add({ kind: 'note', text: note.trim() }); setNote(''); } }} />
        </Row>
      </View>

      <AtelierSection eyebrow={`${items.length} of ${MAX_ITEMS}`} title="The board" />
      {swatches.length ? (
        <View style={st.story}>
          {swatches.slice(0, 8).map((c, i) => <View key={`${c}${i}`} style={{ flex: 1, backgroundColor: c }} />)}
        </View>
      ) : null}
      <Row gap={10} style={{ alignItems: 'flex-start', marginTop: 10 }}>
        <View style={{ flex: 1, gap: 10 }}>
          <View style={st.flatCard}><FlatSketch d={d} width={130} height={200} /><T v="eyebrow" color={colors.outline} style={{ marginTop: 6 }}>Your design</T></View>
          {cols[0].map((m) => <Tile key={m.id} m={m} onRemove={() => remove(m.id)} />)}
        </View>
        <View style={{ flex: 1, gap: 10 }}>
          {cols[1].map((m) => <Tile key={m.id} m={m} onRemove={() => remove(m.id)} />)}
          {!items.length ? <T v="bodySm" color={colors.onSurfaceVariant}>Add photos, colours and notes to start the board.</T> : null}
        </View>
      </Row>
    </Screen>
  );
}

function Tile({ m, onRemove }: { m: MoodItem; onRemove: () => void }) {
  return (
    <View style={st.tile}>
      {m.kind === 'image' && m.uri ? <Image source={{ uri: m.uri }} style={{ width: '100%', height: m.tall ? 240 : 160 }} resizeMode="cover" /> : null}
      {m.kind === 'swatch' ? (
        <View>
          <View style={{ height: 80, backgroundColor: m.color }} />
          <T v="labelMd" style={{ padding: 8 }}>{m.color}</T>
        </View>
      ) : null}
      {m.kind === 'note' ? <T style={{ fontFamily: fonts.serifItalic, fontSize: 18, lineHeight: 23, padding: 14, color: colors.onSurface }}>“{m.text}”</T> : null}
      <Pressable onPress={onRemove} hitSlop={8} style={st.x} accessibilityRole="button" accessibilityLabel="Remove from board">
        <Icon name="close" size={14} color="#fff" />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  panel: { marginTop: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
  input: { minWidth: 120, height: 38, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.md, paddingHorizontal: 10, color: colors.onSurface, fontFamily: fonts.body },
  story: { flexDirection: 'row', height: 26, borderRadius: radius.sm, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  flatCard: { alignItems: 'center', paddingVertical: 12, borderRadius: radius.lg, backgroundColor: colors.surfaceLow },
  tile: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  x: { position: 'absolute', right: 6, top: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
