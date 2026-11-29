import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { CormorantGaramond_500Medium, CormorantGaramond_600SemiBold, CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond';
import { MaterialIcons, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '@/theme';
import { ToastHost } from '@/components/ui';
import { ShareIntentProvider } from 'expo-share-intent';
import { ShareIntentRouter } from '@/components/ShareIntentRouter';
import { areaFor, TopNav, useWide } from '@/components/Nav';

export default function RootLayout() {
  const wide = useWide();
  const area = areaFor(usePathname());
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
  if (!loaded)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  return (
    <ShareIntentProvider options={{ resetOnBackground: true }}>
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {wide && area !== 'none' ? <TopNav area={area} /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface }, animation: 'slide_from_right' }} />
      <ToastHost />
      <ShareIntentRouter />
    </SafeAreaProvider>
    </ShareIntentProvider>
  );
}
