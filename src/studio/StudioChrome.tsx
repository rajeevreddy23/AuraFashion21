import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Button, IconBtn, Row, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { PLANS, PREMIUM_FREE, rupee, STUDIO_UNLOCK_PRICE } from '@/config/pricing';

export type Need = 'free' | 'creator' | 'pro';
const RANK = { free: 0, creator: 1, pro: 2 };

export function useEntitled(need: Need) {
  const plan = useApp((s) => s.plan);
  const unlocked = useApp((s) => s.studioUnlocked);
  return PREMIUM_FREE || unlocked || RANK[plan] >= RANK[need];
}

/** Call before a premium action. Returns true if allowed, otherwise nudges to upgrade. */
export function guard(need: Need) {
  const { plan, studioUnlocked } = useApp.getState();
  if (PREMIUM_FREE || studioUnlocked || RANK[plan] >= RANK[need]) return true;
  toast(`Advanced tool — unlock once for ${rupee(STUDIO_UNLOCK_PRICE)} (no subscription)`);
  router.push('/wallet');
  return false;
}

export function PlanBanner({ need, feature }: { need: Need; feature: string }) {
  const ok = useEntitled(need);
  if (ok) return null;
  const p = PLANS.find((x) => x.id === need)!;
  return (
    <View style={st.banner}>
      <Icon name="workspace_premium" size={20} color={colors.secondary} />
      <View style={{ flex: 1 }}>
        <T color={colors.onSurface} v="labelLg">Preview mode — {feature}</T>
        <T v="bodySm" color={colors.onSurfaceVariant}>Unlock once for {rupee(STUDIO_UNLOCK_PRICE)} — no subscription (or optional {p.name} pack)</T>
      </View>
      <Button title="Unlock" small kind="gold" onPress={() => router.push('/wallet')} />
    </View>
  );
}

/** Dressmate Studio app-bar used by Fabric lab / Avatar rig */
export function StudioTopBar() {
  return (
    <Row style={st.top}>
      <View style={st.logo}><Icon name="view_in_ar" size={20} color="#fff" /></View>
      <View style={{ flex: 1 }}>
        <T color={colors.onSurface} v="titleLg">Dressmate Studio</T>
        <T v="labelSm" color={colors.secondary}>BRIDAL 3D ENGINE</T>
      </View>
      <IconBtn name="notifications_none" onPress={() => router.push('/notifications')} />
      <IconBtn name="close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/design'))} />
    </Row>
  );
}

const NAV = [
  { icon: 'dashboard_customize', label: 'Studio', href: '/studio/drape' },
  { icon: 'architecture', label: 'Patterns', href: '/studio/pattern' },
  { icon: 'brush', label: 'Motifs', href: '/studio/motifs' },
  { icon: 'texture', label: 'Fabrics', href: '/studio/fabric' },
  { icon: 'animation', label: 'Fit', href: '/studio/strain' },
  { icon: 'space_dashboard', label: 'Pro', href: '/studio/pro' },
] as const;

export function StudioNav({ bare = true }: { bare?: boolean }) {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  return (
    <View style={[st.nav, { paddingBottom: bare ? 0 : Math.max(insets.bottom, 8) }, bare && { borderTopWidth: 0 }]}>
      {NAV.map((n) => {
        const on = path === n.href;
        return (
          <Pressable key={n.href} onPress={() => router.replace(n.href)} style={st.navItem}>
            <View style={[st.navPill, on && st.navOn]}>
              <Icon name={n.icon} size={20} color={on ? colors.goldLight : colors.onSurfaceVariant} />
            </View>
            <T v="labelSm" color={on ? colors.primary : colors.onSurfaceVariant} style={{ letterSpacing: 0.5 }}>{n.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.goldSoft, borderRadius: radius.lg, padding: 12, marginTop: 12 },
  top: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  logo: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  nav: { flexDirection: 'row', backgroundColor: colors.surfaceLowest, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 8 },
  navItem: { flex: 1, alignItems: 'center', gap: 3 },
  navPill: { width: 40, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: radius.base },
  navOn: { backgroundColor: colors.primary, width: 52 },
});
