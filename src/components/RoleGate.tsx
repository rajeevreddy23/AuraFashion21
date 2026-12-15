import React from 'react';
import { Redirect } from 'expo-router';
import { Role, useApp } from '@/store/useApp';

/**
 * Hides a screen from users without the role. This is only UX — the backend MUST check the
 * role from the verified token on every boutique / admin API call.
 */
export default function RoleGate({ role, children }: { role: Role; children: React.ReactNode }) {
  const user = useApp((s) => s.user);
  const roles = useApp((s) => s.roles);
  if (!user) return <Redirect href="/login" />;
  if (!roles.includes(role)) return <Redirect href="/(tabs)/home" />;
  return <>{children}</>;
}
