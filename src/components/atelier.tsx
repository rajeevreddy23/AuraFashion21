import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, gradients, radius, GENZ } from '@/theme';
import { T } from '@/components/ui';
import { Icon } from '@/components/Icon';

/** Classic atelier pieces shared by the design studio and the try-on studio: black panel, platinum hairlines, serif titles. */
const PLAT = GENZ ? colors.goldLight : '#D4D7DC';

export function AtelierHero({ eyebrow, title, sub, stats, children, style }: { eyebrow: string; title: string; sub?: string; stats?: { v: string; l: string }[]; children?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[a.hero, style]}>
      {/* fine frame inside the panel, like a couture card */}
      <View pointerEvents="none" style={a.frame} />
      <View style={a.eyeRow}>
        <View style={a.tick} />
        <T style={a.eyebrow}>{eyebrow}</T>
      </View>
      <T style={a.title}>{title}</T>
      <View style={a.rule} />
      {sub ? <T v="bodyMd" color="rgba(255,255,255,0.72)" style={{ marginTop: 10 }}>{sub}</T> : null}
      {stats?.length ? (
        <View style={a.stats}>
          {stats.map((s, i) => (
            <View key={s.l} style={[a.stat, i > 0 && a.statSep]}>
              <T style={a.statV}>{s.v}</T>
              <T style={a.statL}>{s.l}</T>
            </View>
          ))}
        </View>
      ) : null}
      {children}
    </LinearGradient>
  );
}

/** White-on-black and outline buttons for use on the dark hero. */
export function HeroBtn({ title, icon, onPress, ghost, style }: { title: string; icon?: string; onPress: () => void; ghost?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => [a.hb, ghost ? a.hbGhost : a.hbSolid, { transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      {icon ? <Icon name={icon} size={18} color={ghost ? '#fff' : '#000'} /> : null}
      <T style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: ghost ? '#fff' : '#000' }} numberOfLines={1}>{title}</T>
    </Pressable>
  );
}

/** Section title in the atelier style: small caps eyebrow, serif heading, optional action. */
export function AtelierSection({ eyebrow, title, action, onAction, style }: { eyebrow?: string; title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: 26, marginBottom: 12, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }, style]}>
      <View style={{ flex: 1 }}>
        {eyebrow ? <T v="eyebrow" color={colors.outline}>{eyebrow}</T> : null}
        <T style={{ fontFamily: fonts.serif, fontSize: 24, lineHeight: 28, color: colors.onSurface, marginTop: 2 }}>{title}</T>
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <T v="labelLg" color={colors.onSurface}>{action}</T>
          <Icon name="arrow_forward" size={16} color={colors.onSurface} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A tool tile: black square icon, title, one line, optional "New" mark. */
export function ToolTile({ icon, title, sub, badge, onPress, dark }: { icon: string; title: string; sub?: string; badge?: string; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title}
      style={({ pressed }) => [a.tile, dark && a.tileDark, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={[a.tileIc, dark && { backgroundColor: '#fff' }]}><Icon name={icon} size={20} color={dark ? '#000' : PLAT} /></View>
        {badge ? <T style={[a.badge, dark && { color: PLAT, borderColor: 'rgba(255,255,255,0.3)' }]}>{badge.toUpperCase()}</T> : null}
      </View>
      <T v="titleSm" color={dark ? '#fff' : colors.onSurface} style={{ marginTop: 12 }} numberOfLines={1}>{title}</T>
      {sub ? <T v="bodySm" color={dark ? 'rgba(255,255,255,0.65)' : colors.onSurfaceVariant} numberOfLines={2} style={{ marginTop: 2 }}>{sub}</T> : null}
    </Pressable>
  );
}

export const atelierGrid: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', gap: 10 };

const a = StyleSheet.create({
  hero: { marginTop: 8, borderRadius: radius.xl, padding: 22, paddingTop: 24, overflow: 'hidden' },
  frame: { position: 'absolute', left: 8, right: 8, top: 8, bottom: 8, borderRadius: Math.max(radius.xl - 6, 6), borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.22)' },
  eyeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tick: { width: 18, height: 1, backgroundColor: PLAT },
  eyebrow: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 2.4, color: PLAT, textTransform: 'uppercase' },
  title: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 40, color: '#FFFFFF', marginTop: 10, letterSpacing: 0.2 },
  rule: { width: 44, height: 1, backgroundColor: PLAT, marginTop: 12, opacity: 0.8 },
  stats: { flexDirection: 'row', marginTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.18)', paddingVertical: 12 },
  stat: { flex: 1, alignItems: 'center' },
  statSep: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255,255,255,0.18)' },
  statV: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, color: '#fff' },
  statL: { fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 1.4, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', marginTop: 2 },
  hb: { minHeight: 46, paddingHorizontal: 18, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  hbSolid: { backgroundColor: '#FFFFFF' },
  hbGhost: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)' },
  tile: { width: '47%', flexGrow: 1, minWidth: 148, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
  tileDark: { backgroundColor: '#0A0A0A', borderColor: '#0A0A0A' },
  tileIc: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  badge: { fontFamily: fonts.bodySemi, fontSize: 9, letterSpacing: 1.2, color: colors.onSurfaceVariant, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
});
