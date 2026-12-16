/** Chip for the dark studio workspace: charcoal at rest, platinum when selected. */
import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Chip as AppChip } from '@/components/ui';
import { GENZ, radius, type } from '@/theme';
import { Icon } from '@/components/Icon';
import { colors } from './atelier';

type Props = { label: string; active?: boolean; onPress?: () => void; icon?: string; style?: StyleProp<ViewStyle>; count?: number };

export function Chip(p: Props) {
  if (GENZ) return <AppChip {...p} />;
  const { label, active, onPress, icon, style, count } = p;
  const fg = active ? colors.onPrimary : colors.onSurface;
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.on, style]} accessibilityRole="button" accessibilityState={{ selected: !!active }}>
      {icon ? <Icon name={icon} size={16} color={active ? colors.onPrimary : colors.onSurfaceVariant} /> : null}
      <Text style={[type.labelMd, { color: fg }]}>{label}</Text>
      {count !== undefined ? (
        <View style={s.count}><Text style={[type.labelSm, { color: fg }]}>{count}</Text></View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 15, borderRadius: radius.full, borderWidth: 1, borderColor: colors.inputBorder, backgroundColor: colors.surfaceContainer },
  on: { backgroundColor: colors.primary, borderColor: colors.primary },
  count: { minWidth: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: 'rgba(127,127,127,0.25)', alignItems: 'center' },
});
