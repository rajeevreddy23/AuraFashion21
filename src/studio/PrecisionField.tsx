/** A measurement you can set to the millimetre: type a value, or nudge by 1 mm / 1 cm. */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, radius } from '@/theme';
import { Row, T } from '@/components/ui';

export default function PrecisionField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(value.toFixed(1));
  useEffect(() => setText(value.toFixed(1)), [value]);
  const clamp = (v: number) => Math.round(Math.min(max, Math.max(min, v)) * 10) / 10;
  const commit = () => {
    const v = parseFloat(text.replace(',', '.'));
    if (Number.isFinite(v)) onChange(clamp(v));
    else setText(value.toFixed(1));
  };
  const nudge = (d: number) => onChange(clamp(value + d));
  return (
    <Row gap={6} style={st.row}>
      <T v="labelLg" style={{ flex: 1 }} numberOfLines={1}>{label}</T>
      {([-1, -0.1] as const).map((d) => (
        <Pressable key={d} onPress={() => nudge(d)} style={st.btn} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${label} minus ${d === -1 ? '1 cm' : '1 mm'}`}>
          <T v="labelSm">{d === -1 ? '−1cm' : '−1mm'}</T>
        </Pressable>
      ))}
      <View style={st.inputWrap}>
        <TextInput value={text} onChangeText={setText} onBlur={commit} onSubmitEditing={commit} keyboardType="decimal-pad" style={st.input} accessibilityLabel={`${label} in centimetres`} selectTextOnFocus />
        <T v="labelSm" color={colors.onSurfaceVariant}>cm</T>
      </View>
      {([0.1, 1] as const).map((d) => (
        <Pressable key={d} onPress={() => nudge(d)} style={st.btn} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${label} plus ${d === 1 ? '1 cm' : '1 mm'}`}>
          <T v="labelSm">{d === 1 ? '+1cm' : '+1mm'}</T>
        </Pressable>
      ))}
    </Row>
  );
}

const st = StyleSheet.create({
  row: { paddingVertical: 5 },
  btn: { borderWidth: 1, borderColor: colors.ghost, borderRadius: radius.base, paddingHorizontal: 6, paddingVertical: 5, backgroundColor: colors.surfaceLow },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 2, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.base, paddingHorizontal: 6, backgroundColor: '#fff' },
  input: { width: 50, paddingVertical: 5, textAlign: 'right', color: colors.onSurface, fontFamily: 'DMSans_600SemiBold' },
});
