import React from 'react';
import { Stack } from 'expo-router';
import RoleGate from '@/components/RoleGate';
import { colors } from '@/theme';

/** Every /admin screen requires the 'admin' role (granted by the server). */
export default function Layout() {
  return (
    <RoleGate role="admin">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
    </RoleGate>
  );
}
