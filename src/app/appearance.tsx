import React from 'react';
import { Pressable, View } from 'react-native';
import { colors, GENZ, PALETTE, radius } from '@/theme';
import { GENZ_PALETTES, GenzPalette, ThemeMode } from '@/theme/mode';
import { switchMode } from '@/theme/switch';
import { BackHeader, Card, Screen, T } from '@/components/ui';
import { Icon } from '@/components/Icon';

/**
 * Pick the app's look. Classic, or Gen-Z in one of its palettes. Choosing one restarts the app in that look
 * (every style sheet is built from the theme once at start-up); the signed-in session and cart are kept.
 */
type Choice = { mode: ThemeMode; palette?: GenzPalette; name: string; blurb: string; swatch: string[] };
const CHOICES: Choice[] = [
  { mode: 'classic', name: 'Classic', blurb: 'White and black couture with silver details', swatch: ['#111111', '#8A8F98', '#8C1D2C', '#FFFFFF'] },
  ...GENZ_PALETTES.map((p) => ({ mode: 'genz' as const, palette: p.id, name: `Gen-Z: ${p.name}`, blurb: p.blurb, swatch: p.swatch })),
];

export default function Appearance() {
  const current = (c: Choice) => (c.mode === 'classic' ? !GENZ : GENZ && PALETTE === c.palette);
  return (
    <Screen header={<BackHeader title="Appearance" sub="Choose how Dressmate looks on this device" />}>
      {CHOICES.map((c) => {
        const on = current(c);
        return (
          <Pressable
            key={c.name}
            onPress={() => (on ? null : switchMode(c.mode, c.palette))}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${c.name}. ${c.blurb}`}
            style={{ marginBottom: 12 }}
          >
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: on ? 2 : 1, borderColor: on ? colors.primary : colors.outlineVariant }}>
              <View style={{ flexDirection: 'row' }}>
                {c.swatch.map((s, i) => (
                  <View key={i} style={{ width: 26, height: 26, borderRadius: radius.full, backgroundColor: s, marginLeft: i ? -8 : 0, borderWidth: 2, borderColor: colors.surfaceLowest }} />
                ))}
              </View>
              <View style={{ flex: 1 }}>
                <T v="titleSm">{c.name}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{c.blurb}</T>
              </View>
              <Icon name={on ? 'radio_button_checked' : 'radio_button_unchecked'} size={22} color={on ? colors.primary : colors.outline} />
            </Card>
          </Pressable>
        );
      })}
      <T v="bodySm" color={colors.onSurfaceVariant}>The app restarts in the new look. You stay signed in and your cart is kept.</T>
    </Screen>
  );
}
