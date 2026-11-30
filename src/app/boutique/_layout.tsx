import React from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import RoleGate from '@/components/RoleGate';
import { BoutiqueTabs } from '@/components/Nav';
import { colors } from '@/theme';

/** Every /boutique screen requires the 'boutique' role (granted by the server). Boutique tabs sit at the bottom on every device. */
export default function Layout() {
  return (
    <RoleGate role="boutique">
      <View style={{ flex: 1, backgroundColor: colors.surface }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
        <BoutiqueTabs />
      </View>
    </RoleGate>
  );
}
