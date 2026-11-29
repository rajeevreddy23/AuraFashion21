import { Redirect } from 'expo-router';
import { useApp } from '@/store/useApp';

export default function Index() {
  const user = useApp((s) => s.user);
  const role = useApp((s) => s.role);
  if (!user) return <Redirect href="/login" />;
  if (role === 'boutique') return <Redirect href="/boutique" />;
  if (role === 'admin') return <Redirect href="/admin" />;
  return <Redirect href="/(tabs)" />;
}
