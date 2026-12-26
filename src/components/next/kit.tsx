/** Small shared pieces for the newer pages: headings, buttons, sheets, photos that take the colour behind them. */
import React, { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Image, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, FRESH, GENZ, radius } from '@/theme';
import { Icon } from '@/components/Icon';
import { Row } from '@/components/ui';
import { IMAGES } from '@/data/images';
import { CUTS } from '@/data/images.cut';
import { Product } from '@/data/mock';
import { archPath } from './arch';

export interface WallTone { bg: string; fg: string }
export const INK = colors.onSurface;
export const MUTED = colors.onSurfaceVariant;
/** Photos that ship with the app, so a hero or a story never opens on an empty frame. */
export const isBundled = (p: Product) => !!IMAGES[p.image];
export const hasPhoto = (p: Product) => !!IMAGES[p.image] || /^(https?:|file:|data:)/.test(p.image);

/** True when the person asked their device for less movement. */
export function useReducedMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setOn(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => { live = false; sub?.remove?.(); };
  }, []);
  return on;
}

/** Keyboard shortcuts on the website (arrows, escape). */
export function useKeys(fn: (key: string) => void) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const h = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; if (t && /INPUT|TEXTAREA/.test(t.tagName)) return; fn(e.key); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [fn]);
}

export function Head({ title, sub, more, moreLabel = 'View all', big }: { title: string; sub?: string; more?: () => void; moreLabel?: string; big?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 }} gap={12}>
      <View style={{ flex: 1 }}>
        {GENZ ? null : <View style={k.rule} />}
        <Text accessibilityRole="header" style={[k.h, big && k.hBig]}>{title}</Text>
        {sub ? <Text style={k.sub}>{sub}</Text> : null}
      </View>
      {more ? (
        <Pressable onPress={more} style={k.more} hitSlop={8} accessibilityRole="link" accessibilityLabel={`${moreLabel}: ${title}`}>
          <Text style={k.moreT}>{moreLabel}</Text><Icon name="chevron_right" size={17} color={colors.primary} />
        </Pressable>
      ) : null}
    </Row>
  );
}

export function Pill({ label, onPress, icon, bg = colors.primary, fg = '#fff', line, style, a11y }: { label: string; onPress: () => void; icon?: string; bg?: string; fg?: string; line?: string; style?: StyleProp<ViewStyle>; a11y?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? label} style={({ pressed }) => [k.pill, { backgroundColor: bg, borderColor: line ?? bg, opacity: pressed ? 0.85 : 1 }, style]}>
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={[k.pillT, { color: fg }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Round({ icon, onPress, label, size = 44, bg = 'rgba(255,255,255,0.92)', fg = '#14141A', style }: { icon: string; onPress: () => void; label: string; size?: number; bg?: string; fg?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.93 : 1 }] }, style]}>
      <Icon name={icon} size={Math.round(size * 0.48)} color={fg} />
    </Pressable>
  );
}

/** A garment cut out of its photo and set on a colour, in its own true colours. Only for photos that have a cutout. */
export const hasCut = (src?: string) => !!src && src in CUTS;
export function Pinned({ src, bg, style, scale = 1 }: { src?: string; bg: string; style?: StyleProp<ViewStyle>; scale?: number }) {
  return (
    <View style={[{ backgroundColor: bg, overflow: 'hidden' }, style]}>
      {src && CUTS[src] ? <Image source={CUTS[src]} resizeMode="contain" style={[k.fill, { transform: [{ scale: scale * 0.94 }] }, Platform.OS === 'web' ? ({ filter: 'drop-shadow(0 14px 14px rgba(20,20,31,0.28))' } as object) : null] as never} /> : null}
    </View>
  );
}

/** A full-length photo laid from the top, so the face always shows. `ratio` is height over width. */
export function FromTop({ src, ratio, shift = 0.02, zoom = 1 }: { src: string; ratio: number; shift?: number; zoom?: number }) {
  const [b, setB] = useState({ w: 0, h: 0 });
  const w = Math.max(b.w, b.h / (ratio * (1 - shift))) * zoom;
  const source = IMAGES[src];
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} onLayout={(e) => setB({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {source && b.w ? <Image source={source} resizeMode="cover" style={{ position: 'absolute', left: (b.w - w) / 2, top: -w * ratio * shift, width: w, height: w * ratio }} /> : null}
    </View>
  );
}

/** A photo seen through that window. The wall colour is painted over everything outside the arch. */
export function Jharokha({ w, h, wall, line = '#D9B777', children }: { w: number; h: number; wall: string; line?: string; children: React.ReactNode }) {
  const [hole, edge] = useMemo(() => [archPath(w, h, 7), archPath(w, h, 1)], [w, h]);
  return (
    <View style={{ width: w, height: h, overflow: 'hidden', backgroundColor: wall }}>
      {children}
      <Svg width={w} height={h} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        <Path d={`M-1 -1 H${w + 1} V${h + 1} H-1 Z ${hole}`} fill={wall} fillRule="evenodd" />
        <Path d={edge} fill="none" stroke={line} strokeWidth={1.2} />
      </Svg>
    </View>
  );
}

/** Bottom sheet on phones, centred panel on larger screens. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={k.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[k.sheet, { paddingBottom: Math.max(18, insets.bottom) }]}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <Text style={[k.h, { flex: 1 }]} numberOfLines={1}>{title}</Text>
            <Round icon="close" label="Close" onPress={onClose} size={38} bg={colors.surfaceLow} fg={INK} />
          </Row>
          <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text: string; children?: React.ReactNode }) {
  return (
    <View style={k.empty}>
      <View style={k.emptyIc}><Icon name={icon} size={30} color={colors.primary} /></View>
      <Text style={[k.h, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[k.sub, { textAlign: 'center', maxWidth: 360, fontSize: 14, lineHeight: 21 }]}>{text}</Text>
      <Row gap={10} style={{ marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' }}>{children}</Row>
    </View>
  );
}

export const k = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  h: { fontFamily: GENZ ? fonts.headExtra : fonts.serif, fontSize: GENZ ? 20 : 28, lineHeight: GENZ ? 25 : 32, letterSpacing: GENZ ? -0.5 : 0, color: INK },
  rule: { width: 28, height: 1.5, backgroundColor: colors.gold, marginBottom: 10, opacity: 0.8 },
  hBig: { fontSize: GENZ ? 30 : 38, lineHeight: GENZ ? 34 : 42 },
  sub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: MUTED, marginTop: 3 },
  more: { flexDirection: 'row', alignItems: 'center', height: 32 },
  moreT: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.primary },
  pill: { minHeight: 46, paddingHorizontal: 20, borderRadius: GENZ && !FRESH ? 14 : 999, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  pillT: { fontFamily: fonts.bodyBold, fontSize: 14 },
  scrim: { flex: 1, backgroundColor: 'rgba(10,8,12,0.55)', justifyContent: Platform.OS === 'web' ? 'center' : 'flex-end', alignItems: 'center', padding: Platform.OS === 'web' ? 16 : 0 },
  sheet: { width: '100%', maxWidth: 560, maxHeight: '88%', backgroundColor: colors.surfaceLowest, borderRadius: radius.xl, padding: 18 },
  empty: { alignItems: 'center', paddingVertical: 56, paddingHorizontal: 16, gap: 6 },
  emptyIc: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
});
