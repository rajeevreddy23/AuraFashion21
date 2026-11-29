import React from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import RoleGate from '@/components/RoleGate';
import { BoutiqueTabs, useWide } from '@/components/Nav';
import { colors } from '@/theme';

/** Every /boutique screen requires the 'boutique' role (granted by the server). Phone: boutique tabs at the bottom; laptop: top navbar + footer. */
export default function Layout() {
  const wide = useWide();
  return (
    <RoleGate role="boutique">
      <View style={{ flex: 1, backgroundColor: colors.surface }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
        {wide ? null : <BoutiqueTabs />}
      </View>
    </RoleGate>
  );
}
