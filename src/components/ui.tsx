import React, { useRef, useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, usePathname } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import { BW, colors, EDGE, fonts, GENZ, radius, shadow, space, sticker, tabular, type } from '@/theme';
import { Icon } from './Icon';
import { areaFor, homeFor, SiteFooter, useWide } from './Nav';

/* ------------------------------------------------------------------ Text */
type Variant = keyof typeof type;
export function T({ v = 'bodyMd', color, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  // Guard against overlapping lines: a bigger fontSize override without its own lineHeight gets a safe one.
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  const base = type[v] as TextStyle;
  const fix = flat?.fontSize && !flat.lineHeight && flat.fontSize * 1.12 > (base.lineHeight ?? 0) ? { lineHeight: Math.round(flat.fontSize * 1.18) } : null;
  return <Text {...rest} style={[base, { color: color ?? colors.onSurface }, style, fix]} />;
}
export const Num = (p: TextProps & { v?: Variant; color?: string }) => <T {...p} style={[tabular, p.style]} />;

/* ------------------------------------------------------------------ Button */
type BtnKind = 'primary' | 'outline' | 'ghost' | 'gold' | 'tonal' | 'danger' | 'dark';
export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  iconRight,
  disabled,
  loading,
  style,
  small,
  textStyle,
}: {
  title: string;
  onPress?: () => void;
  kind?: BtnKind;
  icon?: string;
  iconRight?: string;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  textStyle?: StyleProp<TextStyle>;
}) {
  const k = {
    primary: { bg: colors.primary, fg: colors.white, bd: GENZ ? EDGE : colors.primary },
    dark: { bg: colors.night, fg: colors.goldLight, bd: colors.night }, // main buy / try action: aubergine night + champagne
    outline: { bg: '#FFFFFF', fg: colors.primary, bd: GENZ ? EDGE : colors.outlineVariant },
    ghost: { bg: 'transparent', fg: colors.primary, bd: 'transparent' },
    gold: { bg: colors.goldLight, fg: colors.night, bd: GENZ ? EDGE : colors.goldLight },
    tonal: { bg: colors.surfaceContainer, fg: colors.onSurface, bd: colors.surfaceContainer },
    danger: { bg: 'transparent', fg: colors.maroon, bd: colors.maroon },
  }[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        small && { minHeight: 36, paddingHorizontal: 14 },
        (kind === 'primary' || kind === 'dark') && !disabled ? s.btnLift : null,
        { backgroundColor: k.bg, borderColor: k.bd, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={k.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={small ? 16 : 20} color={k.fg} /> : null}
          <Text style={[type.labelLg, { color: k.fg, fontSize: small ? 13 : 15, fontFamily: fonts.bodyBold, flexShrink: 1 }, textStyle]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {title}
          </Text>
          {iconRight ? <Icon name={iconRight} size={small ? 16 : 20} color={k.fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

/** Premium round icon button: ivory disc, hairline ring, soft lift; `plain` for a bare icon. */
export function IconBtn({ name, onPress, color = colors.onSurface, bg, size = 20, badge, style, plain, accessibilityLabel }: { name: string; onPress?: () => void; color?: string; bg?: string; size?: number; badge?: number | string; style?: StyleProp<ViewStyle>; plain?: boolean; accessibilityLabel?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? name.replace(/_/g, ' ')}
      style={({ pressed }) => [s.iconBtn, !plain && s.iconRing, bg ? { backgroundColor: bg, borderColor: 'transparent' } : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }, style]}>
      <Icon name={name} size={size} color={color} />
      {badge ? (
        <View style={s.badge}>
          <Text style={s.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ Card / Chip / Tag */
export const Card = ({ children, style, onPress, selected }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; selected?: boolean }) => {
  const st = [s.card, selected && { borderColor: GENZ ? EDGE : colors.gold, borderWidth: 2, backgroundColor: colors.goldSoft }, style];
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [st, { transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      {children}
    </Pressable>
  ) : (
    <View style={st}>{children}</View>
  );
};

export function Chip({ label, active, onPress, icon, style, count }: { label: string; active?: boolean; onPress?: () => void; icon?: string; style?: StyleProp<ViewStyle>; count?: number }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && { backgroundColor: colors.primary, borderColor: GENZ ? EDGE : colors.primary }, style]}>
      {icon ? <Icon name={icon} size={16} color={active ? colors.white : colors.onSurfaceVariant} /> : null}
      <Text style={[type.labelMd, { color: active ? colors.white : colors.onSurface }]}>{label}</Text>
      {count !== undefined ? (
        <View style={[s.chipCount, active && { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
          <Text style={[type.labelSm, { color: active ? colors.white : colors.onSurfaceVariant }]}>{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export const Tag = ({ label, color = colors.onSurfaceVariant, bg = colors.tag, icon, style }: { label: string; color?: string; bg?: string; icon?: string; style?: StyleProp<ViewStyle> }) => (
  <View style={[s.tag, { backgroundColor: bg }, style]}>
    {icon ? <Icon name={icon} size={12} color={color} /> : null}
    <Text style={[type.labelSm, { color, fontSize: 11 }]}>{label}</Text>
  </View>
);

export const Divider = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[{ height: 1, backgroundColor: colors.ghost }, style]} />;

export const Row = ({ children, style, gap = 8 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
);

export function SectionHeader({ title, action, onAction, sub }: { title: string; action?: string; onAction?: () => void; sub?: string }) {
  return (
    <View style={s.sectionH}>
      <View style={{ flex: 1 }}>
        <T v="headlineSmSerif">{title}</T>
        {sub ? <T v="bodySm" color={colors.onSurfaceVariant}>{sub}</T> : null}
      </View>
      {action ? (
        <Pressable onPress={onAction} style={s.sectionAction}>
          <T v="labelMd" color={colors.primary} style={{ fontFamily: fonts.bodySemi }}>{action}</T>
          <Icon name="arrow_forward" size={14} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ Screen & headers */
/** the content width a page gets on a screen this wide */
export function contentWidth(w: number) {
  if (w < 680) return w;
  if (w < 1024) return Math.min(w - 48, 860);
  return Math.min(w - 96, 1180);
}

/** how many cards fit in a row: at least `min` px each, between 2 and `max` columns */
export function useColumns(min = 170, max = 6) {
  const { width } = useWindowDimensions();
  const inner = Math.min(contentWidth(width), width) - 32;
  return Math.max(2, Math.min(max, Math.floor(inner / min)));
}

export function Screen({
  children,
  header,
  footer,
  scroll = true,
  bg = colors.surface,
  pad = true,
  contentStyle,
  siteFooter = true,
  maxW: maxWProp,
}: {
  maxW?: number;
  siteFooter?: boolean;
  children: React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  bg?: string;
  pad?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const { width: screenW } = useWindowDimensions();
  // content width follows the screen: full width on phones, a comfortable reading width on tablets and
  // a wide canvas on laptops and desktops (pages with grids add columns as it grows)
  const maxW = maxWProp ?? contentWidth(screenW);
  const area = areaFor(usePathname());
  const showFoot = wide && siteFooter && area !== 'none';
  const inner = [{ width: '100%' as const, maxWidth: maxW, alignSelf: 'center' as const }, pad && { paddingHorizontal: space.margin }];
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: insets.top }}>
      {header ? <View style={[{ width: '100%', maxWidth: maxW, alignSelf: 'center' }]}>{header}</View> : null}
      {scroll ? (
        showFoot ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
            <View style={[inner, { paddingBottom: 32, flexGrow: 1 }, contentStyle]}>{children}</View>
            <SiteFooter area={area as 'shopper' | 'boutique'} />
          </ScrollView>
        ) : (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={[inner, { paddingBottom: 32 }, contentStyle]} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        )
      ) : (
        <View style={[{ flex: 1 }, inner, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={{ width: '100%', maxWidth: Math.min(maxW, 760), alignSelf: 'center' }}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

export function BackHeader({ title, sub, right, onBack, center }: { title: string; sub?: string; right?: React.ReactNode; onBack?: () => void; center?: boolean }) {
  const path = usePathname();
  return (
    <View style={s.header}>
      <IconBtn name="arrow_back_ios_new" size={16} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} />
      <View style={{ flex: 1, alignItems: center ? 'center' : 'flex-start', minWidth: 0 }}>
        <T v="headlineSmSerif" numberOfLines={1}>{title}</T>
        {sub ? <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={1}>{sub}</T> : null}
      </View>
      <Row gap={4}>
        {right}
        <IconBtn name="home" size={18} onPress={() => router.navigate(homeFor(path) as never)} />
      </Row>
    </View>
  );
}

/* ------------------------------------------------------------------ Inputs */
export function Field({ label, icon, right, style, ...p }: TextInputProps & { label?: string; icon?: string; right?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={style}>
      {label ? <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginBottom: 6 }}>{label}</T> : null}
      <View style={[s.field, focus && { borderColor: colors.primary, borderWidth: 1.5 }]}>
        {icon ? <Icon name={icon} size={20} color={colors.outline} /> : null}
        <TextInput
          placeholderTextColor={colors.outline}
          {...p}
          onFocus={(e) => { setFocus(true); p.onFocus?.(e); }}
          onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
          style={[type.bodyLg, { flex: 1, color: colors.onSurface, paddingVertical: 10, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) }]}
        />
        {right}
      </View>
    </View>
  );
}

export function Check({ checked, onPress, label, children }: { checked: boolean; onPress: () => void; label?: string; children?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={[s.check, checked && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
        {checked ? <Icon name="check" size={14} color="#fff" /> : null}
      </View>
      <View style={{ flex: 1 }}>{label ? <T v="bodySm" color={colors.onSurfaceVariant}>{label}</T> : children}</View>
    </Pressable>
  );
}

export const Radio = ({ on }: { on: boolean }) => (
  <View style={[s.radio, on && { borderColor: colors.primary }]}>{on ? <View style={s.radioDot} /> : null}</View>
);

/* ------------------------------------------------------------------ Segmented */
export function Segmented<K extends string>({ items, value, onChange, style, small }: { items: { key: K; label: string; icon?: string }[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle>; small?: boolean }) {
  return (
    <View style={[s.seg, style]}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable key={it.key} onPress={() => onChange(it.key)} style={[s.segItem, small && { paddingVertical: 6 }, on && { backgroundColor: colors.primary }]}>
            {it.icon ? <Icon name={it.icon} size={16} color={on ? colors.ivory : colors.onSurfaceVariant} /> : null}
            <Text numberOfLines={1} style={[type.labelMd, { color: on ? colors.ivory : colors.onSurfaceVariant, fontFamily: on ? fonts.bodySemi : fonts.bodyMedium }]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ Slider (pure JS, works on web + native) */
export function Slider({ value, min, max, step = 1, onChange, color = colors.primary, onDone }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; color?: string; onDone?: (v: number) => void }) {
  const [w, setW] = useState(1);
  const wRef = useRef(1);
  const last = useRef(value);
  const startX = useRef(0);
  const pct = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const toVal = (x: number) => {
    const p = Math.max(0, Math.min(1, x / wRef.current));
    const raw = min + p * (max - min);
    const v = Math.round(raw / step) * step;
    return Math.round(v * 1000) / 1000;
  };
  const pr = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        const v = toVal(startX.current);
        last.current = v;
        onChangeRef.current(v);
      },
      onPanResponderMove: (_e, g) => {
        const v = toVal(startX.current + g.dx);
        if (v !== last.current) { last.current = v; onChangeRef.current(v); }
      },
      onPanResponderRelease: () => onDoneRef.current?.(last.current),
    })
  ).current;
  const onChangeRef = useRef(onChange);
  const onDoneRef = useRef(onDone);
  onChangeRef.current = onChange;
  onDoneRef.current = onDone;
  return (
    <View
      style={{ height: 32, justifyContent: 'center' }}
      onLayout={(e: LayoutChangeEvent) => { wRef.current = e.nativeEvent.layout.width; setW(e.nativeEvent.layout.width); }}
      {...pr.panHandlers}
    >
      <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: colors.surfaceHighest }}>
        <View style={{ height: 4, borderRadius: 2, width: pct * w, backgroundColor: color }} />
      </View>
      <View pointerEvents="none" style={[s.thumb, { left: pct * w - 10, borderColor: color }]} />
    </View>
  );
}

export function LabeledSlider({ label, value, display, min, max, step, onChange, hint, minLabel, maxLabel, color }: { label: string; value: number; display?: string; min: number; max: number; step?: number; onChange: (v: number) => void; hint?: string; minLabel?: string; maxLabel?: string; color?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="labelLg" style={{ flex: 1 }}>{label}</T>
        <Num v="labelLg" color={color ?? colors.primary}>{display ?? value}</Num>
      </Row>
      <Slider value={value} min={min} max={max} step={step} onChange={onChange} color={color} />
      {minLabel || maxLabel ? (
        <Row style={{ justifyContent: 'space-between', marginTop: -4 }}>
          <T v="labelSm" color={colors.outline}>{minLabel}</T>
          <T v="labelSm" color={colors.outline}>{maxLabel}</T>
        </Row>
      ) : null}
      {hint ? <T v="bodySm" color={colors.onSurfaceVariant}>{hint}</T> : null}
    </View>
  );
}

/* ------------------------------------------------------------------ Steps */
export function StepBar({ step, steps }: { step: number; steps: string[] }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 4, marginVertical: 12 }}>
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const on = n === step;
        return (
          <React.Fragment key={label}>
            <View style={{ alignItems: 'center', width: 70 }}>
              <View style={[s.stepDot, (done || on) && { backgroundColor: colors.primary }, on && { borderWidth: 4, borderColor: colors.primarySoft }]}>
                {done ? <Icon name="check" size={16} color="#fff" /> : <Text style={[type.labelLg, { color: on ? '#fff' : colors.onSurfaceVariant }]}>{n}</Text>}
              </View>
              <T v="labelMd" color={on ? colors.onSurface : colors.onSurfaceVariant} style={{ marginTop: 4, fontFamily: on ? fonts.bodyBold : fonts.bodyMedium }}>{`${n}. ${label}`}</T>
            </View>
            {i < steps.length - 1 ? <View style={[s.stepLine, done && { backgroundColor: colors.primary }]} /> : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ Progress ring */
export function ProgressRing({ pct, size = 180, stroke = 12, children }: { pct: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.inputBorder} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r - stroke - 4} stroke={colors.goldSoft} strokeWidth={4} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - pct / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ Toast */
let toastSetter: ((m: string | null) => void) | null = null;
export const toast = (m: string) => toastSetter?.(m);
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    toastSetter = setMsg;
    return () => { toastSetter = null; };
  }, []);
  useEffect(() => {
    if (!msg) return;
    Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
    const t = setTimeout(() => {
      Animated.timing(op, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start(() => setMsg(null));
    }, 2200);
    return () => clearTimeout(t);
  }, [msg, op]);
  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" style={[s.toast, { opacity: op }]}>
      <Icon name="auto_awesome" size={18} color={colors.onPrimaryContainer} />
      <Text style={[type.labelLg, { color: '#fff' }]}>{msg}</Text>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ Info banner */
export function Notice({ icon = 'verified_user', title, text, tone = 'green', style }: { icon?: string; title?: string; text: string; tone?: 'green' | 'gold' | 'maroon' | 'grey'; style?: StyleProp<ViewStyle> }) {
  const t = {
    green: { bg: colors.primarySoft, fg: colors.primary },
    gold: { bg: colors.goldSoft, fg: colors.secondary },
    maroon: { bg: colors.maroonSoft, fg: colors.maroon },
    grey: { bg: colors.surfaceLow, fg: colors.onSurfaceVariant },
  }[tone];
  return (
    <View style={[s.notice, { backgroundColor: t.bg }, style]}>
      <View style={[s.noticeIcon, { backgroundColor: t.fg }]}>
        <Icon name={icon} size={16} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        {title ? <T v="titleSm" color={colors.onSurface}>{title}</T> : null}
        <T v="bodySm" color={colors.onSurfaceVariant}>{text}</T>
      </View>
    </View>
  );
}

export const s = StyleSheet.create({
  btn: { minHeight: 50, borderRadius: radius.full, borderWidth: BW, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnLift: GENZ ? sticker(3) : Platform.select({ web: { boxShadow: '0 8px 20px rgba(0,0,0,0.18)' } as object, default: { shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 } }) as ViewStyle,
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  iconRing: { backgroundColor: colors.surfaceLowest, borderWidth: BW, borderColor: GENZ ? EDGE : colors.hairline },
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.maroon, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontFamily: fonts.bodyBold },
  card: { backgroundColor: colors.surfaceLowest, borderRadius: radius.xl, borderWidth: BW, borderColor: GENZ ? EDGE : colors.hairline, padding: space.md, ...shadow },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 15, borderRadius: radius.full, borderWidth: GENZ ? 1.5 : 1, borderColor: GENZ ? EDGE : colors.outlineVariant, backgroundColor: colors.surfaceLowest },
  chipCount: { backgroundColor: colors.surfaceContainer, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full, alignSelf: 'flex-start' },
  sectionH: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 26, marginBottom: 12 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 11, borderRadius: radius.full, backgroundColor: colors.primarySoft },
  footer: { backgroundColor: '#FFFFFF', paddingTop: 10, paddingHorizontal: 12, borderTopLeftRadius: 22, borderTopRightRadius: 22, ...(Platform.OS === 'web' ? ({ boxShadow: '0 -6px 20px rgba(0,0,0,0.08)' } as object) : { elevation: 12, shadowColor: '#000000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: -4 } }) },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.surface, borderBottomWidth: BW, borderBottomColor: GENZ ? EDGE : colors.hairline },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, borderRadius: radius.lg, borderWidth: GENZ ? 2 : 1, borderColor: colors.inputBorder, backgroundColor: colors.surfaceLowest, paddingHorizontal: 16 },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: colors.outline, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.outlineVariant, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  seg: { flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: radius.full, padding: 4, gap: 2 },
  segItem: { flex: 1, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 6, borderRadius: radius.full },
  thumb: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', borderWidth: 4 },
  stepDot: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  stepLine: { flex: 1, height: 2, backgroundColor: colors.surfaceHigh, marginTop: 18, borderRadius: 2 },
  toast: { position: 'absolute', bottom: 110, alignSelf: 'center', flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.night, paddingHorizontal: 18, paddingVertical: 12, borderRadius: radius.full, borderWidth: 1, borderColor: 'rgba(235,203,158,0.35)' },
  notice: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.lg, alignItems: 'flex-start' },
  noticeIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
