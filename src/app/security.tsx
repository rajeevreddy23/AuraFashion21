import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Field, Row, Screen, SectionHeader, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { auth, DEMO, setAuthToken } from '@/services/api';
import * as fb from '@/services/firebase';

/** Login & security: email verification, change password, sign out other devices, 2-step login. */
export default function Security() {
  const roles = useApp((s) => s.roles);
  const role = useApp((s) => s.role);
  const logout = useApp((s) => s.logout);
  const [u, setU] = useState(fb.currentFirebaseUser());
  const [loaded, setLoaded] = useState(!!u);
  const [verified, setVerified] = useState(!!u && (u.emailVerified || !!u.phoneNumber));
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [totp, setTotp] = useState<{ key: string; url: string } | null>(null);
  const [code, setCode] = useState('');
  const [twoStep, setTwoStep] = useState(fb.hasSecondStep());
  useEffect(() => fb.watchUser((x) => {
    setU(x); setLoaded(true);
    setVerified(!!x && (x.emailVerified || !!x.phoneNumber));
    setTwoStep(fb.hasSecondStep());
  }), []);
  const staff = roles.includes('boutique') || roles.includes('admin');

  /** New server session after a security change (the old ones were ended). */
  const freshSession = async () => {
    const fu = fb.currentFirebaseUser();
    if (DEMO || !fu) return;
    setAuthToken((await auth.firebase(fu, role)).token);
  };

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try { await fn(); } catch (e) { toast(fb.authErrorText(e)); } finally { setBusy(null); }
  };

  if (!loaded) return <Screen header={<BackHeader title="Login & security" />}><T v="bodyMd" style={{ marginTop: 16 }}>Loading…</T></Screen>;
  if (!u) {
    return (
      <Screen header={<BackHeader title="Login & security" />}>
        <Card style={{ marginTop: 12 }}>
          <T v="bodyLg">Log in with your email or Google account to manage your password and 2-step login.</T>
          <Button title="Go to login" style={{ marginTop: 14 }} onPress={() => { logout(); router.replace('/login'); }} />
        </Card>
      </Screen>
    );
  }

  const isEmailAccount = u.providerData.some((p) => p.providerId === 'password');

  return (
    <Screen header={<BackHeader title="Login & security" />}>
      <SectionHeader title="Your account" />
      <Card>
        <Row gap={10}>
          <Icon name={verified ? 'verified_user' : 'mail'} color={verified ? colors.success : colors.maroon} />
          <View style={{ flex: 1 }}>
            <T v="bodyLg">{u.email || u.phoneNumber}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{verified ? 'Verified. You can pay and place orders.' : 'Not verified yet. Verify to pay or place orders.'}</T>
          </View>
          {verified ? <Tag label="Verified" /> : null}
        </Row>
        {!verified ? (
          <Row gap={10} style={{ marginTop: 12 }}>
            <Button small kind="outline" title="Resend link" loading={busy === 'resend'} onPress={() => run('resend', async () => { await fb.resendVerification(); toast('Verification link sent. Check your inbox and spam'); })} />
            <Button small title="I've verified" loading={busy === 'check'} onPress={() => run('check', async () => {
              const ok = await fb.isVerified();
              setVerified(ok);
              if (ok) { await freshSession(); toast('Email verified'); } else toast('Not verified yet. Open the link in your email first');
            })} />
          </Row>
        ) : null}
      </Card>

      {isEmailAccount ? (
        <>
          <SectionHeader title="Change password" sub="Signs you out on every other device" />
          <Card>
            <Field placeholder="Current password" icon="lock" secureTextEntry value={cur} onChangeText={setCur} />
            <Field style={{ marginTop: 10 }} placeholder="New password" icon="lock" secureTextEntry value={next} onChangeText={setNext} />
            <Field style={{ marginTop: 10 }} placeholder="Repeat new password" icon="lock" secureTextEntry value={again} onChangeText={setAgain} />
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>8+ characters with at least one letter and one number</T>
            <Button title="Change password" style={{ marginTop: 12 }} loading={busy === 'pw'} onPress={() => {
              if (!cur) return toast('Enter your current password');
              if (next !== again) return toast("New passwords don't match");
              const problem = fb.passwordProblem(next, u.email ?? '');
              if (problem) return toast(problem);
              run('pw', async () => {
                await fb.changePassword(cur, next);
                await auth.logoutAll().catch(() => {});
                await freshSession();
                setCur(''); setNext(''); setAgain('');
                toast('Password changed. Other devices are signed out');
              });
            }} />
          </Card>
        </>
      ) : null}

      <SectionHeader title="Devices" />
      <Card>
        <T v="bodyMd" color={colors.onSurfaceVariant}>Lost a phone or logged in somewhere public? End every session except this one.</T>
        <Button kind="outline" title="Sign out all other devices" icon="logout" style={{ marginTop: 12 }} loading={busy === 'all'} onPress={() => run('all', async () => {
          await auth.logoutAll();
          await freshSession();
          toast('All other devices are signed out');
        })} />
      </Card>

      {fb.MFA ? (
        <>
          <SectionHeader title="2-step login" sub={staff ? 'Required for boutique and staff accounts' : 'Extra protection with an authenticator app'} />
          <Card>
            {twoStep ? (
              <Row gap={10}><Icon name="verified_user" color={colors.success} /><T v="bodyLg">On. Login asks for a code from your authenticator app.</T></Row>
            ) : totp ? (
              <>
                <T v="bodyMd">1. Open Google Authenticator (or any authenticator app) and add this key:</T>
                <Pressable onPress={() => { Clipboard.setStringAsync(totp.key); toast('Key copied'); }}>
                  <T v="titleLg" style={{ marginTop: 8, letterSpacing: 2 }} selectable>{totp.key.replace(/(.{4})/g, '$1 ').trim()}</T>
                </Pressable>
                <Button small kind="outline" title="Open in authenticator app" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => Linking.openURL(totp.url).catch(() => toast('Copy the key into your app instead'))} />
                <T v="bodyMd" style={{ marginTop: 12 }}>2. Enter the 6-digit code it shows:</T>
                <Field style={{ marginTop: 8 }} placeholder="6-digit code" icon="verified_user" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
                <Button title="Turn on 2-step login" style={{ marginTop: 12 }} loading={busy === 'totp2'} onPress={() => {
                  if (!/^\d{6}$/.test(code)) return toast('Enter the 6-digit code');
                  run('totp2', async () => {
                    await fb.finishTotpEnroll(code);
                    await freshSession();
                    setTwoStep(true); setTotp(null); setCode('');
                    toast('2-step login is on');
                  });
                }} />
              </>
            ) : (
              <>
                <T v="bodyMd" color={colors.onSurfaceVariant}>After your password, login will also ask for a code from an app on your phone. Someone who steals your password still can't get in.</T>
                <Button title="Set up 2-step login" icon="verified_user" style={{ marginTop: 12 }} loading={busy === 'totp1'} onPress={() => {
                  if (!verified) return toast('Verify your email first');
                  run('totp1', async () => setTotp(await fb.startTotpEnroll()));
                }} />
              </>
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
