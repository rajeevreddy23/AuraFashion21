import React from 'react';
import { Stack } from 'expo-router';
import RoleGate from '@/components/RoleGate';
import { colors } from '@/theme';

/** Every /boutique screen requires the 'boutique' role (granted by the server). */
export default function Layout() {
  return (
    <RoleGate role="boutique">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
    </RoleGate>
  );
}
