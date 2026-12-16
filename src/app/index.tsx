import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import { useApp } from '@/store/useApp';
import CinematicIntro, { introAlreadyShown, removeBoot } from '@/components/CinematicIntro';
import Login from './login';

export default function Index() {
  const user = useApp((s) => s.user);
  const role = useApp((s) => s.role);
  const [intro, setIntro] = useState(() => !introAlreadyShown());
  useEffect(() => { if (!intro) removeBoot(); }, [intro]);
  // signed out: the login page sits under the intro, and the film fades away straight into it
  if (!user) {
    if (!intro) return <Redirect href="/login" />;
    return (
      <View style={{ flex: 1 }}>
        <Login />
        <CinematicIntro overlay onDone={() => setIntro(false)} />
      </View>
    );
  }
  if (intro) return <CinematicIntro onDone={() => setIntro(false)} />;
  if (role === 'boutique') return <Redirect href="/boutique" />;
  if (role === 'admin') return <Redirect href="/admin" />;
  return <Redirect href="/(tabs)/home" />;
}
