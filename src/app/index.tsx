import { useState } from 'react';
import { Redirect } from 'expo-router';
import { useApp } from '@/store/useApp';
import StitchSplash, { splashAlreadyShown } from '@/components/StitchSplash';

export default function Index() {
  const user = useApp((s) => s.user);
  const role = useApp((s) => s.role);
  const [intro, setIntro] = useState(() => !splashAlreadyShown());
  if (intro) return <StitchSplash onDone={() => setIntro(false)} />;
  if (!user) return <Redirect href="/login" />;
  if (role === 'boutique') return <Redirect href="/boutique" />;
  if (role === 'admin') return <Redirect href="/admin" />;
  return <Redirect href="/(tabs)" />;
}
