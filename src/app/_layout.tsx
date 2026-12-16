import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Platform } from 'react-native';
import { PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { CormorantGaramond_500Medium, CormorantGaramond_600SemiBold, CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '@/theme';
import { ToastHost } from '@/components/ui';
import { restoreStash } from '@/theme/switch';
import { startProjectPersistence } from '@/studio/projectStore';
import { ShareIntentProvider } from 'expo-share-intent';
import { ShareIntentRouter } from '@/components/ShareIntentRouter';
import { RouteSeo } from '@/components/Seo';

export default function RootLayout() {
  const pathname = usePathname();
  const [restored, setRestored] = useState(false);
  useEffect(() => { restoreStash().finally(() => setRestored(true)); }, []);
  useEffect(() => { startProjectPersistence(); }, []);
  const [loaded] = useFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    CormorantGaramond_500Medium,
    CormorantGaramond_600SemiBold,
    CormorantGaramond_500Medium_Italic,
    ...MaterialIcons.font,
    ...MaterialCommunityIcons.font,
  });
  // On the web, show the app after at most a moment even if a font is still downloading (it swaps in when ready).
  const [fontWait, setFontWait] = useState(Platform.OS === 'web');
  useEffect(() => { if (!fontWait) return; const t = setTimeout(() => setFontWait(false), 700); return () => clearTimeout(t); }, [fontWait]);
  if ((!loaded && (Platform.OS !== 'web' || fontWait)) || !restored)
    return (
      <View style={{ flex: 1, backgroundColor: '#000000' }} />
    );
  return (
    <ShareIntentProvider options={{ resetOnBackground: true }}>
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <RouteSeo path={pathname} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface }, animation: 'slide_from_right' }}>
        {/* the intro hands over to login on black, so no white screen shows between them */}
        <Stack.Screen name="index" options={{ contentStyle: { backgroundColor: '#000000' }, animation: 'none' }} />
        <Stack.Screen name="login" options={{ contentStyle: { backgroundColor: '#000000' }, animation: 'none' }} />
      </Stack>
      <ToastHost />
      <ShareIntentRouter />
    </SafeAreaProvider>
    </ShareIntentProvider>
  );
}
