import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, DimensionValue, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Line, LinearGradient as SvgGrad, Path, Pattern, Rect, Stop } from 'react-native-svg';
import { router } from 'expo-router';
import { colors, fonts, gradients, GENZ } from '@/theme';
import { Field, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, Glow, PressScale, Sheen } from '@/components/anim';
import { useApp, Role } from '@/store/useApp';
import { auth, setAuthToken } from '@/services/api';
import { isEmail, isIndianMobile } from '@/services/security';

/* ---- Dressmate login. Classic: midnight black, white sheet, brushed silver. Gen-Z keeps its own palette. ---- */
const NIGHT = GENZ ? colors.night : '#000000';
const EMERALD = colors.primary; // (name kept) main ink: black in Classic
const IVORY = colors.surface;
const GOLD = GENZ ? colors.goldLight : '#C9CDD4'; // (name kept) accent: silver in Classic
const GOLD_SOFT = GENZ ? '#F6E7CF' : '#FFFFFF';
const HERO: readonly [string, string, ...string[]] = GENZ ? gradients.hero : ['#000000', '#0E0F11', '#1E2024'];
const GLINT = GENZ ? 'rgba(235,203,158,0.28)' : 'rgba(210,214,222,0.16)';
const GLINT2 = GENZ ? 'rgba(192,70,111,0.38)' : 'rgba(150,156,168,0.14)';
const ND = Platform.OS !== 'web';

const ROLES: { key: Role; label: string; icon: string; blurb: string }[] = [
  { key: 'shopper', label: 'Consumer', icon: 'person', blurb: 'Discover sarees, lehengas & instant AI virtual try-ons.' },
  { key: 'boutique', label: 'Boutique', icon: 'storefront', blurb: 'Verified boutiques: upload designs, win stitching bids, escrow payouts.' },
];
const MAX_TRIES = 5;

/** A small woven-diamond glint that fades and swells, like zari catching light. */
function Twinkle({ left, top, size, delay = 0 }: { left: DimensionValue; top: DimensionValue; size: number; delay?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
        Animated.timing(v, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v, delay]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.12, 1] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.15] }) }],
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={GOLD} />
      </Svg>
    </Animated.View>
  );
}

/** Faint woven-diamond texture across the hero, like brocade. */
function Brocade() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <Pattern id="lg-brocade" x={0} y={0} width={26} height={26} patternUnits="userSpaceOnUse">
          {GENZ ? (
            <>
              <Path d="M0 13 H8 M12 13 H20" stroke={GOLD} strokeWidth={0.8} strokeLinecap="round" opacity={0.16} />
              <Path d="M13 0 V5 M13 9 V17 M13 21 V26" stroke={GOLD} strokeWidth={0.6} strokeLinecap="round" opacity={0.1} />
            </>
          ) : (
            <Path d="M0 26 L26 0" stroke={GOLD} strokeWidth={0.5} opacity={0.09} />
          )}
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill="url(#lg-brocade)" />
    </Svg>
  );
}

/** Brushed-silver monogram inside the arch: concentric rings, a needle line and the letter D. */
function Monogram({ w }: { w: number }) {
  const h = w * 1.72 - 12;
  const cx = (w - 12) / 2;
  const cy = h * 0.46;
  return (
    <View style={{ width: '100%', height: '100%' }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${w - 12} ${h}`} pointerEvents="none">
        <Defs>
          <SvgGrad id="lg-metal" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.9} />
            <Stop offset="0.5" stopColor={GOLD} stopOpacity={0.55} />
            <Stop offset="1" stopColor="#6E737C" stopOpacity={0.5} />
          </SvgGrad>
        </Defs>
        {[0.42, 0.33, 0.24].map((k, i) => (
          <Circle key={i} cx={cx} cy={cy} r={(w - 12) * k} fill="none" stroke="url(#lg-metal)" strokeWidth={i === 0 ? 1 : 0.6} opacity={0.75 - i * 0.18} />
        ))}
        <Line x1={cx} y1={cy + (w - 12) * 0.46} x2={cx} y2={h - 14} stroke="url(#lg-metal)" strokeWidth={0.8} />
        <Circle cx={cx} cy={h - 14} r={2} fill={GOLD} />
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: cy - w * 0.26, alignItems: 'center' }}>
        <T style={{ fontFamily: fonts.serif, fontSize: Math.round(w * 0.42), lineHeight: Math.round(w * 0.5), color: GOLD_SOFT }}>D</T>
      </View>
    </View>
  );
}

/** Rounded action button in the Dressmate palette. */
function Cta({ title, onPress, loading, outline, icon }: { title: string; onPress: () => void; loading?: boolean; outline?: boolean; icon?: string }) {
  return (
    <PressScale onPress={onPress} disabled={loading} accessibilityRole="button" accessibilityLabel={title} style={[st.cta, outline ? st.ctaOutline : st.ctaSolid]}>
      {loading ? (
        <ActivityIndicator color={outline ? EMERALD : GOLD_SOFT} />
      ) : (
        <Row gap={8} style={{ justifyContent: 'center' }}>
          {icon ? <Icon name={icon} size={20} color={outline ? EMERALD : GOLD_SOFT} /> : null}
          <T style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: outline ? EMERALD : GOLD_SOFT }}>{title}</T>
          {outline ? null : <Sheen width={320} />}
        </Row>
      )}
    </PressScale>
  );
}

export default function Login() {
  const win = useWindowDimensions();
  const login = useApp((s) => s.login);
  const [role, setRole] = useState<Role>('shopper');
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [otpMode, setOtpMode] = useState(true); // OTP first, like most Indian shopping apps
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const [staff, setStaff] = useState(false);

  const submit = async () => {
    const ident = id.trim().replace(/^\+91|\s/g, '');
    if (!isIndianMobile(ident) && !isEmail(ident)) return toast('Enter a valid 10-digit mobile or email');
    if (Date.now() < lockUntil) return toast(`Too many attempts — wait ${Math.ceil((lockUntil - Date.now()) / 1000)}s`);
    if (otpMode && !otpSent) {
      if (!isIndianMobile(ident)) return toast('OTP login needs a mobile number');
      setBusy(true);
      await auth.sendOtp(ident);
      setBusy(false);
      setOtpSent(true);
      return toast('OTP sent');
    }
    if (otpMode ? !/^\d{6}$/.test(pw) : pw.length < 8) return toast(otpMode ? 'Enter the 6-digit OTP' : 'Password must be at least 8 characters');
    setBusy(true);
    try {
      const view: Role = staff ? 'admin' : role;
      const r = await auth.login(ident, pw, view);
      setAuthToken(r.token);
      login(r.user.name, ident, r.user.roles, view);
      setTries(0);
      const granted = useApp.getState().role;
      router.replace(granted === 'boutique' ? '/boutique' : granted === 'admin' ? '/admin' : '/(tabs)');
    } catch {
      const n = tries + 1;
      setTries(n);
      if (n >= MAX_TRIES) { setLockUntil(Date.now() + 60_000); setTries(0); }
      toast('Sign in failed');
    } finally {
      setBusy(false);
      setPw('');
    }
  };

  const active = ROLES.find((r) => r.key === role)!;
  // sizes follow the screen so the brand never breaks onto two lines
  const vw = Math.min(win.width, 600);
  const archW = Math.round(Math.min(150, Math.max(104, vw * 0.32)));
  const textW = vw - 44 - archW - 12;
  const brandSize = Math.round(Math.min(44, textW / (GENZ ? 5.7 : 4.6)));
  const titleSize = Math.round(Math.min(36, textW / (GENZ ? 4.4 : 3.6)));
  return (
    <Screen bg={NIGHT} pad={false} contentStyle={{ flexGrow: 1, paddingBottom: 0 }}>
      {/* ---- hero: emerald night with brocade, twinkling zari and an arched window ---- */}
      <LinearGradient colors={HERO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.hero}>
        <Brocade />
        <Glow size={200} color={GLINT} style={{ right: -50, top: -40 }} />
        <Glow size={150} color={GLINT2} style={{ left: -40, bottom: -60 }} duration={6200} dx={-16} />
        <Twinkle left="8%" top={26} size={14} delay={0} />
        <Twinkle left="44%" top={14} size={10} delay={500} />
        <Twinkle left="30%" top={118} size={12} delay={900} />
        <Twinkle left="86%" top={22} size={12} delay={300} />
        <Twinkle left="12%" top={196} size={9} delay={1300} />

        <View style={st.heroText}>
          <FadeInUp delay={60}>
            <T style={[st.brand, { fontSize: brandSize, lineHeight: brandSize + 4 }]} numberOfLines={1}>Dressmate</T>
            <T style={st.brandSub}>ATELIER  ·  TRY  ·  TAILOR</T>
          </FadeInUp>
          <FadeInUp delay={200}>
            <T style={[st.title, { fontSize: titleSize, lineHeight: titleSize + 4 }]}>{role === 'boutique' ? 'Boutique\nlogin' : 'Welcome\nback'}</T>
            <T style={[st.sub, { maxWidth: textW }]} numberOfLines={2}>{role === 'boutique' ? 'Manage orders, quotes, models and payouts' : 'Your orders, wishlist, designs and try-ons'}</T>
          </FadeInUp>
        </View>

        <FadeInUp delay={320} style={[st.archWrap, { width: archW }]}>
          <View style={[st.archOuter, { width: archW, height: archW * 1.72, borderTopLeftRadius: archW / 2, borderTopRightRadius: archW / 2 }]}>
            <View style={[st.archInner, { borderTopLeftRadius: archW / 2 - 5, borderTopRightRadius: archW / 2 - 5 }]}>
              <Monogram w={archW} />
            </View>
          </View>
        </FadeInUp>
      </LinearGradient>


      {/* ---- ivory sheet ---- */}
      <FadeInUp delay={140} style={st.sheet}>
        <View style={st.seg}>
          {ROLES.map((r) => {
            const on = role === r.key;
            return (
              <Pressable key={r.key} onPress={() => setRole(r.key)} style={[st.segBtn, on && st.segOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Row gap={6} style={{ justifyContent: 'center' }}>
                  <Icon name={r.icon} size={18} color={on ? GOLD_SOFT : EMERALD} />
                  <T v="labelLg" color={on ? GOLD_SOFT : EMERALD}>{r.label}</T>
                </Row>
              </Pressable>
            );
          })}
        </View>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 10, textAlign: 'center' }}>{active.blurb}</T>

        <Field
          style={{ marginTop: 16 }}
          placeholder="Enter Mobile number / Email"
          icon="person"
          value={id}
          onChangeText={setId}
          autoCapitalize="none"
          keyboardType="email-address"
          right={/^\d/.test(id) ? <T v="labelMd" color={colors.outline}>+91</T> : undefined}
        />
        {otpMode ? (
          otpSent ? (
            <Field style={{ marginTop: 12 }} placeholder="6-digit OTP" icon="sms" value={pw} onChangeText={setPw} keyboardType="number-pad" maxLength={6} />
          ) : null
        ) : (
          <>
            <Field
              style={{ marginTop: 12 }}
              placeholder="Password"
              icon="lock"
              value={pw}
              onChangeText={setPw}
              secureTextEntry={!show}
              right={<Pressable onPress={() => setShow(!show)} accessibilityLabel={show ? 'Hide password' : 'Show password'}><Icon name={show ? 'visibility' : 'visibility_off'} size={20} color={colors.outline} /></Pressable>}
            />
            <Pressable onPress={() => toast('Reset link sent')} style={{ alignSelf: 'flex-end', marginTop: 8 }}>
              <T v="labelLg" color={EMERALD}>Forgot password?</T>
            </Pressable>
          </>
        )}

        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 14 }}>
          By continuing, you agree to Dressmate's <T v="bodySm" color={EMERALD}>Terms of Use</T> and <T v="bodySm" color={EMERALD}>Privacy Policy</T>.
        </T>
        <View style={{ marginTop: 14 }}>
          <Cta title={otpMode ? (otpSent ? 'Verify & Continue' : 'Request OTP') : 'Login'} onPress={submit} loading={busy} />
        </View>
        <Pressable onPress={() => { setOtpMode(!otpMode); setOtpSent(false); setPw(''); }} style={{ alignSelf: 'center', marginTop: 14 }}>
          <T v="labelLg" color={EMERALD}>{otpMode ? 'Use password instead' : 'Use OTP instead'}</T>
        </Pressable>

        <Row style={{ marginVertical: 14 }} gap={10}>
          <View style={st.line} />
          <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={GENZ ? colors.gold : '#9AA0A9'} /></Svg>
          <View style={st.line} />
        </Row>
        <Cta title="Continue with Google" icon="account_circle" outline onPress={submit} />

        <Pressable onPress={() => toast('Sign up uses the same form — enter your phone to get an OTP')} style={st.create}>
          <T v="labelLg" color={EMERALD}>New to Dressmate? Create an account</T>
        </Pressable>
        <Pressable onPress={() => setStaff(!staff)} style={{ alignSelf: 'center', marginTop: 14 }}>
          <T v="labelMd" color={staff ? colors.maroon : colors.outline}>{staff ? 'Staff sign-in ON (admin accounts only)' : 'Staff sign-in'}</T>
        </Pressable>
        <Row style={{ justifyContent: 'center', marginTop: 10 }} gap={6}>
          <Icon name="verified_user" size={14} color={colors.success} />
          <T v="labelMd" color={colors.onSurfaceVariant}>Secure, encrypted login</T>
        </Row>
      </FadeInUp>
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { height: 318, paddingHorizontal: 22, paddingTop: 20, flexDirection: 'row', overflow: 'hidden' },
  heroText: { flex: 1, paddingTop: 4 },
  brand: { fontFamily: fonts.serif, fontSize: 44, lineHeight: 46, color: '#FFFFFF' },
  brandSub: { fontFamily: fonts.bodySemi, fontSize: 8.5, letterSpacing: 2.4, color: GOLD, marginTop: 2 },
  title: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 39, color: '#FFFFFF', marginTop: 20 },
  sub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.78)', marginTop: 8, maxWidth: 170 },
  archWrap: { width: 150, marginTop: 18 },
  archOuter: { width: 150, height: 262, borderTopLeftRadius: 75, borderTopRightRadius: 75, borderWidth: 1.5, borderColor: GOLD, borderStyle: GENZ ? 'dashed' : 'solid', padding: 5, backgroundColor: GENZ ? 'rgba(235,203,158,0.06)' : 'rgba(255,255,255,0.03)' },
  archInner: { flex: 1, borderTopLeftRadius: 70, borderTopRightRadius: 70, borderWidth: 1, borderColor: GENZ ? 'rgba(235,203,158,0.45)' : 'rgba(201,205,212,0.35)', overflow: 'hidden', alignItems: 'center', backgroundColor: GENZ ? 'rgba(255,255,255,0.06)' : '#08090A' },
  sheet: { flexGrow: 1, backgroundColor: IVORY, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 30, marginTop: -26, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  seg: { flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: 999, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 11, borderRadius: 999 },
  segOn: { backgroundColor: EMERALD },
  line: { flex: 1, height: 1, backgroundColor: colors.outlineVariant },
  cta: { minHeight: 52, borderRadius: 999, justifyContent: 'center', paddingHorizontal: 18, overflow: 'hidden' },
  ctaSolid: { backgroundColor: NIGHT, borderWidth: 1, borderColor: GENZ ? 'rgba(235,203,158,0.5)' : 'rgba(201,205,212,0.55)' },
  ctaOutline: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.outlineVariant },
  create: { alignSelf: 'center', marginTop: 18, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 999, backgroundColor: colors.primarySoft },
});
