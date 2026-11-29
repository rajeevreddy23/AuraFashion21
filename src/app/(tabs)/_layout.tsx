import React, { useEffect, useRef, useState } from 'react';
import { router, Tabs } from 'expo-router';
import { Animated, LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, MAX_W } from '@/theme';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';

const TABS = [
  { name: 'index', title: 'Home', icon: 'home', on: 'home' },
  { name: 'shop', title: 'Shop', icon: 'storefront', on: 'storefront' },
  { name: 'design', title: 'Design', icon: 'draw', on: 'draw' },
  { name: 'community', title: 'Social', icon: 'people_outline', on: 'people' },
  { name: 'profile', title: 'Account', icon: 'person_outline', on: 'person' },
];
const ND = Platform.OS !== 'web';
const PILL_W = 58;

/** AURA tab bar: floating pearl dock, an aubergine pill that glides to the active tab with a champagne knot. */
function AuraTabBar({ state, navigation }: { state: { index: number; routes: { key: string; name: string }[] }; navigation?: { navigate: (n: string) => void } }) {
  const insets = useSafeAreaInsets();
  const wish = useApp((s) => s.wishlist.length);
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const slot = w / TABS.length;

  useEffect(() => {
    if (!w) return;
    pop.setValue(0.6);
    Animated.parallel([
      Animated.spring(x, { toValue: state.index * slot + slot / 2 - PILL_W / 2, useNativeDriver: ND, speed: 16, bounciness: 7 }),
      Animated.spring(pop, { toValue: 1, useNativeDriver: ND, speed: 14, bounciness: 12 }),
    ]).start();
  }, [state.index, w, slot, x, pop]);

  return (
    <View style={[st.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={st.dock}>
        <View style={st.bar} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
          {w ? (
            <Animated.View style={[st.pill, { transform: [{ translateX: x }, { scale: pop }] }]}>
              <View style={st.knot} />
            </Animated.View>
          ) : null}
          {state.routes.map((route, i) => {
            const t = TABS.find((y) => y.name === route.name);
            if (!t) return null;
            const focused = state.index === i;
            const go = () => {
              if (focused) return;
              if (navigation?.navigate) navigation.navigate(route.name);
              else router.navigate(route.name === 'index' ? '/(tabs)' : (`/(tabs)/${route.name}` as never));
            };
            return (
              <Pressable key={route.key} onPress={go} style={st.item} accessibilityRole="button" accessibilityLabel={t.title} accessibilityState={{ selected: focused }}>
                <View style={st.iconBox}>
                  <Icon name={focused ? t.on : t.icon} size={22} color={focused ? colors.goldLight : colors.onSurfaceVariant} />
                  {t.name === 'profile' && wish ? <View style={st.badge}><Text style={st.badgeText}>{wish}</Text></View> : null}
                </View>
                <Text style={[st.label, focused ? { color: colors.primary, fontFamily: fonts.bodyBold } : null]}>{t.title}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <AuraTabBar {...(p as unknown as Parameters<typeof AuraTabBar>[0])} />}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />
      ))}
    </Tabs>
  );
}

const st = StyleSheet.create({
  wrap: { backgroundColor: colors.surface, alignItems: 'stretch', paddingHorizontal: 12, paddingTop: 6 },
  dock: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', backgroundColor: '#FFFFFF', borderRadius: 26, borderWidth: 1, borderColor: colors.hairline,
    ...(Platform.OS === 'web' ? ({ boxShadow: '0 10px 30px rgba(43,18,48,0.14)' } as object) : { elevation: 14, shadowColor: '#2B1230', shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } }),
  },
  bar: { height: 64, flexDirection: 'row' },
  pill: { position: 'absolute', left: 0, top: 6, width: PILL_W, height: 34, borderRadius: 17, backgroundColor: colors.primary, alignItems: 'center' },
  knot: { position: 'absolute', top: -3, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.goldLight, borderWidth: 1, borderColor: '#FFFFFF' },
  item: { flex: 1, alignItems: 'center', paddingTop: 11, gap: 7 },
  iconBox: { height: 24, justifyContent: 'center', alignItems: 'center' },
  label: { fontSize: 10.5, letterSpacing: 0.3, color: colors.onSurfaceVariant, fontFamily: fonts.bodyMedium },
  badge: { position: 'absolute', top: -5, right: -11, minWidth: 15, height: 15, borderRadius: 8, backgroundColor: colors.maroon, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1.5, borderColor: '#FFFFFF' },
  badgeText: { color: '#fff', fontSize: 8.5, fontFamily: fonts.bodyBold },
});
