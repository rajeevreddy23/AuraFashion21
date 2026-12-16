/** "Describe a look" → an editable design spec → applied to the design (undoable). */
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Icon } from '@/components/Icon';
import { Button, Row, T, toast } from '@/components/ui';
import { useApp } from '@/store/useApp';
import { FABRIC_PRESETS } from './model';
import { ACCESSORY_KINDS } from './accessories';
import { applySpec, COLOURS, DesignSpec, parseDescription } from './designAssistant';

const uid = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const EXAMPLE = 'Maroon bridal lehenga in Kanchipuram silk, heavy flare, gold zari border with peacock motifs, elbow sleeves, sweetheart neck, necklace and kamarbandh';

type Key = Exclude<keyof DesignSpec, 'accessories'>;
const OPTIONS: Record<Key, { label: string; values: unknown[]; show: (v: never) => string }> = {
  type: { label: 'Garment', values: ['lehenga', 'saree', 'gown', 'blouse'], show: (v: string) => v[0].toUpperCase() + v.slice(1) },
  occasion: { label: 'Occasion', values: ['Wedding (bride)', 'Reception', 'Sangeet', 'Mehendi', 'Haldi', 'Festive', 'Party', 'Everyday'], show: (v: string) => v },
  colour: { label: 'Main colour', values: COLOURS.map((c) => ({ name: c.name, hex: c.hex })), show: (v: { name: string }) => v.name },
  accent: { label: 'Accent / border', values: COLOURS.map((c) => ({ name: c.name, hex: c.hex })), show: (v: { name: string }) => v.name },
  fabric: { label: 'Fabric', values: FABRIC_PRESETS.map((f) => f.name), show: (v: string) => v },
  silhouette: { label: 'Silhouette', values: ['straight', 'a-line', 'flared', 'ball'], show: (v: string) => ({ straight: 'Straight', 'a-line': 'A-line', flared: 'Flared', ball: 'Heavy flare (ball)' })[v] ?? v },
  sleeve: { label: 'Sleeves', values: ['sleeveless', 'cap', 'elbow', 'full'], show: (v: string) => v[0].toUpperCase() + v.slice(1) },
  neckline: { label: 'Neckline', values: ['high', 'round', 'sweetheart', 'deep'], show: (v: string) => v[0].toUpperCase() + v.slice(1) },
  work: { label: 'Work', values: ['zari', 'sequin', 'mirror', 'resham', 'print', 'none'], show: (v: string) => ({ zari: 'Zari', sequin: 'Sequins', mirror: 'Mirror (abhla)', resham: 'Resham thread', print: 'Print', none: 'Plain' })[v] ?? v },
  motif: { label: 'Motif', values: ['paisley', 'peacock', 'lotus', 'leaf', 'star', 'butti'], show: (v: string) => v[0].toUpperCase() + v.slice(1) },
};

export default function AssistantPanel() {
  const update = useApp((s) => s.updateDesign);
  const [text, setText] = useState('');
  const [spec, setSpec] = useState<DesignSpec | null>(null);
  const cycle = (k: Key) => {
    if (!spec) return;
    const o = OPTIONS[k];
    const cur = JSON.stringify(spec[k].value);
    const i = o.values.findIndex((v) => JSON.stringify(v) === cur);
    setSpec({ ...spec, [k]: { value: o.values[(i + 1) % o.values.length], from: 'you' } } as DesignSpec);
  };
  const toggleAcc = (kind: DesignSpec['accessories']['value'][number]) => {
    if (!spec) return;
    const has = spec.accessories.value.includes(kind);
    setSpec({ ...spec, accessories: { value: has ? spec.accessories.value.filter((x) => x !== kind) : [...spec.accessories.value, kind], from: 'you' } });
  };
  return (
    <View>
      <T v="bodySm" color={colors.onSurfaceVariant}>
        Describe the outfit in your own words. The assistant reads the keywords (on this device — it is not a generative AI) and fills a spec you can check and change before applying.
      </T>
      <TextInput value={text} onChangeText={setText} placeholder={EXAMPLE} placeholderTextColor={colors.outline} multiline style={st.input} maxLength={500} accessibilityLabel="Describe the outfit" />
      <Row gap={8}>
        <Button title="Read description" icon="auto_awesome" small onPress={() => setSpec(parseDescription(text.trim() || EXAMPLE))} />
        {!text ? <Button title="Use example" small kind="ghost" onPress={() => setText(EXAMPLE)} /> : null}
      </Row>
      {spec && (
        <View style={{ marginTop: 10 }}>
          {(Object.keys(OPTIONS) as Key[]).map((k) => (
            <Pressable key={k} onPress={() => cycle(k)} style={st.row} accessibilityRole="button" accessibilityLabel={`${OPTIONS[k].label}: ${(OPTIONS[k].show as (v: unknown) => string)(spec[k].value)}. Tap to change`}>
              <T v="labelMd" color={colors.onSurfaceVariant} style={{ width: 110 }}>{OPTIONS[k].label}</T>
              {(k === 'colour' || k === 'accent') && <View style={[st.sw, { backgroundColor: (spec[k].value as { hex: string }).hex }]} />}
              <T color={colors.onSurface} v="labelLg" style={{ flex: 1 }} numberOfLines={1}>{(OPTIONS[k].show as (v: unknown) => string)(spec[k].value)}</T>
              <T v="labelSm" color={spec[k].from ? colors.primary : colors.outline}>{spec[k].from === 'you' ? 'edited' : spec[k].from ? `“${spec[k].from}”` : 'default'}</T>
              <Icon name="sync" size={16} color={colors.outline} />
            </Pressable>
          ))}
          <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginTop: 8, marginBottom: 4 }}>Accessories</T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {ACCESSORY_KINDS.map((a) => {
              const on = spec.accessories.value.includes(a.kind);
              return (
                <Pressable key={a.kind} onPress={() => toggleAcc(a.kind)} style={[st.chip, on && { backgroundColor: colors.primary, borderColor: colors.primary }]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                  <T v="labelSm" color={on ? colors.white : colors.onSurface}>{a.name.split(' (')[0]}</T>
                </Pressable>
              );
            })}
          </Row>
          <Button title="Apply to this design" icon="check" style={{ marginTop: 12 }} onPress={() => { update((x) => applySpec(x, spec, uid)); toast('Applied — undo to go back'); }} />
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  input: { minHeight: 70, borderWidth: 1, borderColor: colors.ghost, borderRadius: radius.base, padding: 10, marginVertical: 8, color: colors.onSurface, backgroundColor: colors.surfaceLowest, textAlignVertical: 'top' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  sw: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  chip: { borderWidth: 1, borderColor: colors.ghost, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
});
