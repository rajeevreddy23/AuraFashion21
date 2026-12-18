import React, { useEffect, useRef, useState } from 'react';
import { Monogram } from '@/components/Monogram';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { router } from 'expo-router';
import { colors, fonts, GENZ } from '@/theme';
import { Field, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { FadeInUp, PressScale } from '@/components/anim';
import { useApp, Role } from '@/store/useApp';
import { auth, setAuthToken } from '@/services/api';
import { isEmail, isIndianMobile, loginGuard, waitText } from '@/services/security';
import * as fb from '@/services/firebase';

/* ---- Dressmate login, classic and simple: a plain dark band with the wordmark, then a white sheet. Gen-Z keeps its own colours. ---- */
const NIGHT = GENZ ? colors.night : '#000000';
const EMERALD = colors.primary; // (name kept) main ink: black in Classic
const IVORY = colors.surface;
const GOLD = GENZ ? colors.goldLight : '#C9CDD4'; // (name kept) accent: silver in Classic
const GOLD_SOFT = GENZ ? '#F6E7CF' : '#FFFFFF';

const ROLES: { key: Role; label: string; icon: string; blurb: string }[] = [
  { key: 'shopper', label: 'Consumer', icon: 'person', blurb: 'Discover sarees, lehengas & instant AI virtual try-ons.' },
  { key: 'boutique', label: 'Boutique', icon: 'storefront', blurb: 'Verified boutiques: upload designs, win stitching bids, escrow payouts.' },
];
const RECAPTCHA_ID = 'dm-recaptcha';
/** With Firebase set up: real phone OTP (web), email + password and Google. Without it: the old demo sign-in. */
const LIVE = fb.FIREBASE_READY;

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
  const [otpMode, setOtpMode] = useState(!LIVE || (fb.WEB && fb.PHONE_OTP)); // OTP first, like most Indian shopping apps (web only with Firebase)
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mfaStep, setMfaStep] = useState(false); // 2-step login: waiting for the authenticator-app code
  const [staff, setStaff] = useState(false);

  const finish = async (u: Parameters<typeof auth.firebase>[0], ident: string) => {
    const view: Role = staff ? 'admin' : role;
    const r = await auth.firebase(u, view);
    setAuthToken(r.token);
    login(r.user.name || u.displayName || 'Dressmate user', r.user.phone || r.user.email || ident, r.user.roles, view);
    if ((r.user as { studio_unlocked?: boolean }).studio_unlocked) useApp.getState().unlockStudio();
    await loginGuard.success();
    setMfaStep(false);
    if (r.user.mfa_required && !r.user.mfa) {
      toast('Boutique and staff accounts need 2-step login. Set it up to continue');
      return router.replace('/security');
    }
    const granted = useApp.getState().role;
    router.replace(granted === 'boutique' ? '/boutique' : granted === 'admin' ? '/admin' : '/(tabs)/home');
  };

  /** Lock check that survives reloads; returns true (and tells the user) when login is locked. */
  const locked = async () => {
    const sec = await loginGuard.secondsLeft();
    if (sec) toast(`Too many attempts — try again in ${waitText(sec)}`);
    return sec > 0;
  };

  const failed = async (e: unknown) => {
    if (LIVE && fb.needsSecondStep(e)) {
      setMfaStep(true);
      setPw('');
      return toast('Enter the 6-digit code from your authenticator app');
    }
    const lock = await loginGuard.fail();
    toast(lock ? `Too many attempts — login locked for ${waitText(lock)}` : LIVE ? fb.authErrorText(e) : 'Sign in failed');
  };

  /** Firebase sign-in: phone OTP (web) or email + password. */
  const submitLive = async (ident: string) => {
    setBusy(true);
    try {
      if (mfaStep) {
        if (!/^\d{6}$/.test(pw)) return toast('Enter the 6-digit code');
        return await finish(await fb.finishSecondStep(pw), ident);
      }
      if (otpMode) {
        if (!otpSent) {
          if (!isIndianMobile(ident)) return toast('OTP login needs a 10-digit mobile number');
          await fb.sendPhoneOtp(ident, RECAPTCHA_ID);
          setOtpSent(true);
          return toast('OTP sent');
        }
        if (!/^\d{6}$/.test(pw)) return toast('Enter the 6-digit OTP');
        await finish(await fb.confirmPhoneOtp(pw), ident);
      } else {
        if (!isEmail(ident)) return toast('Enter a valid email');
        if (!pw) return toast('Enter your password');
        if (signup) {
          if (name.trim().length < 2) return toast('Enter your name');
          const problem = fb.passwordProblem(pw, ident);
          if (problem) return toast(problem);
        }
        const u = signup ? await fb.emailSignUp(ident, pw, name) : await fb.emailSignIn(ident, pw);
        if (signup) toast('Account created. Check your email to verify it');
        await finish(u, ident);
      }
    } catch (e) {
      await failed(e);
    } finally {
      setBusy(false);
      if (!otpMode || otpSent) setPw('');
    }
  };

  const google = async () => {
    if (!LIVE) return submit();
    if (await locked()) return;
    setBusy(true);
    try {
      const u = await fb.googleSignIn();
      await finish(u, u.email ?? '');
    } catch (e) {
      await failed(e);
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!LIVE) return toast('Reset link sent');
    const ident = id.trim();
    if (!isEmail(ident)) return toast('Enter your email above first');
    try { await fb.resetPassword(ident); } catch { /* same answer either way: no account probing */ }
    toast('If this email has an account, a reset link is on its way');
  };

  const submit = async () => {
    if (LIVE && mfaStep) return submitLive(id.trim());
    const ident = otpMode || !LIVE ? id.trim().replace(/^\+91|\s/g, '') : id.trim();
    if (LIVE && !otpMode) { if (!isEmail(ident)) return toast('Enter a valid email'); }
    else if (!isIndianMobile(ident) && !isEmail(ident)) return toast(otpMode && LIVE ? 'Enter a valid 10-digit mobile' : 'Enter a valid 10-digit mobile or email');
    if (await locked()) return;
    if (LIVE) return submitLive(ident);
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
      if ((r.user as { studio_unlocked?: boolean }).studio_unlocked) useApp.getState().unlockStudio();
      await loginGuard.success();
      const granted = useApp.getState().role;
      router.replace(granted === 'boutique' ? '/boutique' : granted === 'admin' ? '/admin' : '/(tabs)/home');
    } catch (e) {
      await failed(e);
    } finally {
      setBusy(false);
      setPw('');
    }
  };

  const active = ROLES.find((r) => r.key === role)!;
  // the wordmark scales with the screen so it never breaks onto two lines
  const vw = Math.min(win.width, 600);
  const brandSize = Math.round(Math.min(46, (vw - 60) / (GENZ ? 5.4 : 5.2)));
  return (
    <Screen bg={NIGHT} pad={false} contentStyle={{ flexGrow: 1, paddingBottom: 0 }}>
      {/* ---- hero: plain dark band with the wordmark, a fine rule and the greeting ---- */}
      <View style={[st.hero, { backgroundColor: NIGHT }]}>
        <FadeInUp delay={60} style={{ alignItems: 'center' }}>
          <Monogram size={56} light />
          <T style={[st.brand, { fontSize: brandSize, lineHeight: brandSize + 6 }]} numberOfLines={1}>Dressmate</T>
          <View style={st.rule} />
          <T style={st.brandSub}>ATELIER  ·  TRY  ·  TAILOR</T>
        </FadeInUp>
        <FadeInUp delay={180} style={{ alignItems: 'center' }}>
          <T style={st.title}>{role === 'boutique' ? 'Boutique login' : signup ? 'Create your account' : 'Welcome back'}</T>
          <T style={st.sub} numberOfLines={2}>{role === 'boutique' ? 'Manage orders, quotes, models and payouts' : 'Your orders, wishlist, designs and try-ons'}</T>
        </FadeInUp>
      </View>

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

        {signup && !otpMode ? (
          <Field style={{ marginTop: 16 }} placeholder="Your name" icon="badge" value={name} onChangeText={setName} autoCapitalize="words" maxLength={80} />
        ) : null}
        <Field
          style={{ marginTop: signup && !otpMode ? 12 : 16 }}
          placeholder={!LIVE ? 'Enter Mobile number / Email' : otpMode ? 'Enter Mobile number' : 'Enter Email'}
          icon="person"
          value={id}
          onChangeText={setId}
          autoCapitalize="none"
          keyboardType={LIVE && otpMode ? 'phone-pad' : 'email-address'}
          maxLength={LIVE && otpMode ? 13 : 254}
          right={/^\d/.test(id) ? <T v="labelMd" color={colors.outline}>+91</T> : undefined}
        />
        {mfaStep ? (
          <>
            <Field style={{ marginTop: 12 }} placeholder="6-digit code from authenticator app" icon="verified_user" value={pw} onChangeText={setPw} keyboardType="number-pad" maxLength={6} autoFocus />
            <Pressable onPress={() => { setMfaStep(false); setPw(''); }} style={{ alignSelf: 'flex-end', marginTop: 8 }}>
              <T v="labelLg" color={EMERALD}>Cancel 2-step login</T>
            </Pressable>
          </>
        ) : otpMode ? (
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
            {signup ? (
              <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>8+ characters with at least one letter and one number</T>
            ) : null}
            {!signup ? (
              <Pressable onPress={forgot} style={{ alignSelf: 'flex-end', marginTop: 8 }}>
                <T v="labelLg" color={EMERALD}>Forgot password?</T>
              </Pressable>
            ) : null}
          </>
        )}

        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 14 }}>
          By continuing, you agree to Dressmate's <T v="bodySm" color={EMERALD} style={{ textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => router.push('/terms' as never)}>Terms of Use</T> and <T v="bodySm" color={EMERALD} style={{ textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => router.push('/privacy' as never)}>Privacy Policy</T>.
        </T>
        <View style={{ marginTop: 14 }}>
          <Cta title={mfaStep ? 'Verify code' : otpMode ? (otpSent ? 'Verify & Continue' : 'Request OTP') : signup ? 'Create account' : 'Login'} onPress={submit} loading={busy} />
        </View>
        {!LIVE || (fb.WEB && fb.PHONE_OTP) ? (
          <Pressable onPress={() => { setOtpMode(!otpMode); setOtpSent(false); setPw(''); setId(''); }} style={{ alignSelf: 'center', marginTop: 14 }}>
            <T v="labelLg" color={EMERALD}>{otpMode ? (LIVE ? 'Use email & password instead' : 'Use password instead') : 'Use mobile OTP instead'}</T>
          </Pressable>
        ) : null}
        {/* invisible reCAPTCHA for Firebase phone OTP (web) */}
        {LIVE && fb.WEB && fb.PHONE_OTP ? <View nativeID={RECAPTCHA_ID} /> : null}

        <Row style={{ marginVertical: 14 }} gap={10}>
          <View style={st.line} />
          <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={GENZ ? colors.gold : '#9AA0A9'} /></Svg>
          <View style={st.line} />
        </Row>
        {!LIVE || fb.WEB ? <Cta title="Continue with Google" icon="account_circle" outline onPress={google} loading={busy} /> : null}

        <Pressable
          onPress={() => {
            if (!LIVE) return toast('Sign up uses the same form — enter your phone to get an OTP');
            if (!signup) { setOtpMode(false); setOtpSent(false); }
            setSignup(!signup); setPw('');
          }}
          style={st.create}
        >
          <T v="labelLg" color={EMERALD}>{signup ? 'Already have an account? Log in' : 'New to Dressmate? Create an account'}</T>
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
  hero: { paddingHorizontal: 24, paddingTop: 44, paddingBottom: 58, alignItems: 'center' },
  brand: { fontFamily: fonts.serif, color: '#FFFFFF', letterSpacing: GENZ ? 0 : 1.5 },
  rule: { width: 56, height: 1, backgroundColor: GOLD, opacity: 0.8, marginTop: 10, marginBottom: 10 },
  brandSub: { fontFamily: fonts.bodySemi, fontSize: 9, letterSpacing: 2.6, color: GOLD },
  title: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 30, color: '#FFFFFF', marginTop: 30, textAlign: 'center' },
  sub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.7)', marginTop: 6, textAlign: 'center' },
  sheet: { flexGrow: 1, backgroundColor: IVORY, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 30, marginTop: -24, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  seg: { flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: 999, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 11, borderRadius: 999 },
  segOn: { backgroundColor: EMERALD },
  line: { flex: 1, height: 1, backgroundColor: colors.outlineVariant },
  cta: { minHeight: 52, borderRadius: 999, justifyContent: 'center', paddingHorizontal: 18, overflow: 'hidden' },
  ctaSolid: { backgroundColor: GENZ ? EMERALD : '#111111' },
  ctaOutline: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.outlineVariant },
  create: { alignSelf: 'center', marginTop: 18, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 999, backgroundColor: colors.primarySoft },
});
