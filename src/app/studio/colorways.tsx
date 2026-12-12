import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, IconBtn, LabeledSlider, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import Viewport3D from '@/studio/Viewport3D';
import { useApp } from '@/store/useApp';
import type { Colorway, FabricSlot } from '@/studio/model';
import { applyColorway, captureColorway, contrast, fromPreset, harmony, HARMONIES, SLOTS, STORY_PRESETS, syncActive } from '@/studio/colorways';

const SLOT_NAME: Record<FabricSlot, string> = { skirt: 'Skirt', blouse: 'Blouse', dupatta: 'Dupatta', lining: 'Lining' };
const PICK = ['#9E1B32', '#C2185B', '#E26D2C', '#F2B90C', '#6B8E23', '#0B5D3F', '#0F5E6B', '#14324F', '#2E1A47', '#5A1A2B', '#C98C8F', '#E9B7C0', '#F6F0E6', '#111111', '#C9A24D', '#C8CCD2'];

function Swatches({ cw, size = 22 }: { cw: Colorway; size?: number }) {
  return (
    <Row gap={3}>
      {SLOTS.map((k) => <View key={k} style={{ width: size, height: size, borderRadius: 5, backgroundColor: cw.colors[k], borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' }} />)}
      <View style={{ width: size * 0.6, height: size, borderRadius: 5, backgroundColor: cw.zari, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' }} />
    </Row>
  );
}

/** Colorways — many colour stories of one garment, switched instantly in 3D (CLO / VStitcher style). */
export default function Colorways() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const { width } = useWindowDimensions();
  const [slot, setSlot] = useState<FabricSlot>('skirt');
  const [hex, setHex] = useState('');
  const list = d.colorways ?? [];
  const active = list.find((c) => c.id === d.activeColorway);

  const add = (cw: Colorway, apply = true) => {
    update((x) => {
      x.colorways = [...(x.colorways ?? []), cw];
      if (apply) applyColorway(x, cw);
    });
  };
  const saveCurrent = () => add(captureColorway(d, `Colorway ${list.length + 1}`), false);
  const apply = (cw: Colorway) => update((x) => applyColorway(x, cw));
  const remove = (id: string) => update((x) => { x.colorways = (x.colorways ?? []).filter((c) => c.id !== id); if (x.activeColorway === id) x.activeColorway = undefined; });
  const rename = (id: string, name: string) => update((x) => { const c = x.colorways?.find((y) => y.id === id); if (c) c.name = name.slice(0, 40); }, false);
  const paint = (color: string) => update((x) => { x.fabrics[slot].color = color; syncActive(x); });
  const paintZari = (color: string) => update((x) => { for (const k of SLOTS) x.fabrics[k].zari = color; syncActive(x); });
  const zariContrast = contrast(d.fabrics.skirt.zari, d.fabrics.skirt.color);
  const [ppPart, setPpPart] = useState<'skirt' | 'blouse' | 'dupatta'>('skirt');
  const pp = d.printPlace?.[ppPart] ?? { scale: 1, rotate: 0, dx: 0, dy: 0 };
  const hasPrint = d.motifs.some((m) => !m.at && m.zone.startsWith(ppPart) && m.zone.endsWith('allover'));
  const setPP = (patch: Partial<typeof pp>) => update((x) => { x.printPlace = { ...(x.printPlace ?? {}), [ppPart]: { ...pp, ...patch } }; }, false);

  return (
    <Screen pad={false} header={<BackHeader title="Colorways" sub={`${list.length} colour stories${active ? ` · ${active.name}` : ''}`} right={<IconBtn name="add" onPress={saveCurrent} accessibilityLabel="Save current colours as a colorway" />} />}>
      <View style={{ height: Math.min(460, Math.max(340, width * 0.85)), backgroundColor: '#EDEBE6' }}>
        <Viewport3D design={d} motion="drape" playing view="front" style={{ flex: 1 }} />
      </View>
      <View style={{ padding: 16, gap: 14 }}>
        <T v="eyebrow" color={colors.onSurfaceVariant}>Paint a part</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {SLOTS.map((k) => <Chip key={k} label={SLOT_NAME[k]} active={slot === k} onPress={() => setSlot(k)} />)}
        </Row>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {PICK.map((c) => <Pressable key={c} onPress={() => paint(c)} style={[st.sw, { backgroundColor: c }, d.fabrics[slot].color.toUpperCase() === c && st.swOn]} accessibilityLabel={`Paint ${SLOT_NAME[slot]} ${c}`} />)}
        </Row>
        <Row gap={8}>
          <TextInput value={hex} onChangeText={setHex} placeholder="#RRGGBB" autoCapitalize="characters" style={st.hex} maxLength={7} />
          <Button title="Apply hex" small kind="outline" onPress={() => (/^#[0-9A-Fa-f]{6}$/.test(hex) ? paint(hex.toUpperCase()) : toast('Use a colour like #9E1B32'))} />
        </Row>
        <Row gap={8} style={{ alignItems: 'center' }}>
          <T v="labelLg">Zari / metal</T>
          {['#C9A24D', '#C8CCD2', '#C98E77', '#B0703C', '#E8C77A'].map((c) => <Pressable key={c} onPress={() => paintZari(c)} style={[st.swSm, { backgroundColor: c }, d.fabrics.skirt.zari.toUpperCase() === c && st.swOn]} />)}
          <Tag label={zariContrast < 1.6 ? 'Low contrast on skirt' : 'Reads well'} color={zariContrast < 1.6 ? colors.error : colors.secondary} />
        </Row>

        <T v="eyebrow" color={colors.onSurfaceVariant}>Print placement</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {(['skirt', 'blouse', 'dupatta'] as const).map((k) => <Chip key={k} label={SLOT_NAME[k]} active={ppPart === k} onPress={() => setPpPart(k)} />)}
        </Row>
        {hasPrint ? (
          <>
            <LabeledSlider label="Print scale" value={pp.scale} display={`${pp.scale.toFixed(2)}×`} min={0.3} max={3} step={0.05} onChange={(v) => setPP({ scale: v })} />
            <LabeledSlider label="Rotate print" value={pp.rotate} display={`${Math.round(pp.rotate)}°`} min={-90} max={90} step={5} onChange={(v) => setPP({ rotate: v })} hint="45° gives a bias / diagonal print" />
            <LabeledSlider label="Move across" value={pp.dx} display={`${pp.dx.toFixed(1)} cm`} min={-20} max={20} step={0.5} onChange={(v) => setPP({ dx: v })} />
            <LabeledSlider label="Move down" value={pp.dy} display={`${pp.dy.toFixed(1)} cm`} min={-20} max={20} step={0.5} onChange={(v) => setPP({ dy: v })} />
            <Button title="Reset placement" small kind="outline" onPress={() => setPP({ scale: 1, rotate: 0, dx: 0, dy: 0 })} />
          </>
        ) : <T v="bodySm" color={colors.onSurfaceVariant}>No all-over print on the {SLOT_NAME[ppPart].toLowerCase()} yet. Add one in Motifs, Fabric Scan or the AI lab, then scale, turn and move it here.</T>}

        <T v="eyebrow" color={colors.onSurfaceVariant}>Generate from the skirt colour</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {HARMONIES.map((h) => <Chip key={h.id} label={h.label} icon="palette" onPress={() => add(harmony(d.fabrics.skirt.color, h.id))} />)}
        </Row>

        <T v="eyebrow" color={colors.onSurfaceVariant}>Festive stories</T>
        <View style={st.grid}>
          {STORY_PRESETS.map((p) => (
            <Pressable key={p.name} style={st.preset} onPress={() => add(fromPreset(p))}>
              <Swatches cw={{ id: '', name: p.name, colors: p.colors, zari: p.zari }} size={18} />
              <T v="labelLg" style={{ marginTop: 6 }} numberOfLines={1}>{p.name}</T>
            </Pressable>
          ))}
        </View>

        <Row style={{ justifyContent: 'space-between' }}>
          <T v="eyebrow" color={colors.onSurfaceVariant}>This design's colorways</T>
          <Button title="Save current" small kind="outline" icon="add" onPress={saveCurrent} />
        </Row>
        {list.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>No colorways yet. Save the current colours, or generate one above. Every colorway goes into the tech pack.</T> : null}
        {list.map((c) => (
          <View key={c.id} style={[st.row, d.activeColorway === c.id && st.rowOn]}>
            <Pressable onPress={() => apply(c)} style={{ flex: 1, gap: 6 }}>
              <Swatches cw={c} />
              <TextInput value={c.name} onChangeText={(t) => rename(c.id, t)} style={st.name} />
            </Pressable>
            {d.activeColorway === c.id ? <Icon name="check_circle" color={colors.secondary} /> : <Button title="Apply" small kind="outline" onPress={() => apply(c)} />}
            <IconBtn name="delete_outline" onPress={() => remove(c.id)} accessibilityLabel={`Delete ${c.name}`} />
          </View>
        ))}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  sw: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  swSm: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  swOn: { borderWidth: 3, borderColor: colors.primary },
  hex: { flex: 1, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.base, paddingHorizontal: 12, paddingVertical: 8, color: colors.onSurface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  preset: { width: '47%', flexGrow: 1, padding: 10, borderRadius: radius.lg, backgroundColor: colors.surfaceLow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost },
  rowOn: { borderColor: colors.primary, borderWidth: 2 },
  name: { fontSize: 14, color: colors.onSurface, paddingVertical: 2 },
});
