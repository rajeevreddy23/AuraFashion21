import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, radius, shadow } from '@/theme';
import { BackHeader, IconBtn, Row, Screen, T, Tag, toast } from '@/components/ui';
import { shareUrl } from '@/studio/share';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { GROUPS } from '@/studio/toolCatalog';

/** Pro Studio — the whole professional toolset in one workspace. */
export default function ProStudio() {
  const d = useApp((s) => s.activeDesign());
  return (
    <Screen header={<BackHeader title="Pro Studio" sub={`Working on: ${d.name}`} right={<IconBtn name="share" onPress={async () => {
      try {
        const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://aura-fashion-hazel.vercel.app';
        const url = shareUrl(origin, d);
        await Clipboard.setStringAsync(url);
        toast('3D view link copied. Anyone with the link can view this design.');
      } catch (e) { toast(e instanceof Error ? e.message : 'Could not make a link'); }
    }} />} />}>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.hero}>
        <T v="eyebrow" color={colors.goldLight}>Professional workspace</T>
        <T style={{ fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: '#fff', marginTop: 6 }}>Pattern to production, in one place</T>
        <T v="bodySm" color="rgba(255,255,255,0.8)" style={{ marginTop: 6 }}>Every tool edits the same garment, so a change in the pattern shows in 3D, the fit report, the colorways and the tech pack.</T>
      </LinearGradient>
      {GROUPS.map((g) => (
        <View key={g.title} style={{ marginTop: 20 }}>
          <T v="titleLg">{g.title}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>{g.sub}</T>
          <View style={st.grid}>
            {g.tools.map((t) => (
              <Pressable key={t.href} style={st.tool} onPress={() => router.push(t.href as never)} accessibilityRole="button" accessibilityLabel={t.title}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={st.ic}><Icon name={t.icon} size={20} color={colors.goldLight} /></View>
                  {t.badge ? <Tag label={t.badge} color="#fff" bg={colors.primary} /> : null}
                </Row>
                <T v="titleSm" style={{ marginTop: 10 }}>{t.title}</T>
                <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={3}>{t.sub}</T>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { marginTop: 8, borderRadius: radius.xl, padding: 20, ...shadow },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  tool: { width: '47%', flexGrow: 1, minWidth: 150, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
  ic: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
