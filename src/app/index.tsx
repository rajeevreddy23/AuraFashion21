import { useState } from 'react';
import { Redirect } from 'expo-router';
import { useApp } from '@/store/useApp';
import CinematicIntro, { introAlreadyShown } from '@/components/CinematicIntro';

export default function Index() {
  const user = useApp((s) => s.user);
  const role = useApp((s) => s.role);
  const [intro, setIntro] = useState(() => !introAlreadyShown());
  // signed out: the splash plays on its own black screen and fades out, then the login page opens. Nothing is
  // drawn under the splash, so no picture of the login page shows through it before the real one opens.
  if (!user) {
    if (!intro) return <Redirect href="/login" />;
    return <CinematicIntro onDone={() => setIntro(false)} />;
  }
  if (intro) return <CinematicIntro onDone={() => setIntro(false)} />;
  if (role === 'boutique') return <Redirect href="/boutique" />;
  if (role === 'admin') return <Redirect href="/admin" />;
  return <Redirect href="/(tabs)/home" />;
}
