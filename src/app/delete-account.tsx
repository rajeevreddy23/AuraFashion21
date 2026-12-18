import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '@/theme';
import { BackHeader, Button, Card, Field, Notice, Screen, T, toast } from '@/components/ui';
import { DEMO, DeletionCheck, account } from '@/services/api';
import { deleteFirebaseUser } from '@/services/firebase';
import { useApp } from '@/store/useApp';
import { useLibrary } from '@/sketch/store';

/**
 * Account deletion (Google Play and App Store requirement). Also a public web page, so the store listing can link to it:
 * signed-out visitors see what happens and are asked to sign in first.
 * The server does the deletion; this screen shows what will go, anything to finish first, and asks the user to type DELETE.
 */
export default function DeleteAccount() {
  const user = useApp((s) => s.user);
  const logout = useApp((s) => s.logout);
  const [check, setCheck] = useState<DeletionCheck | null>(null);
  const [error, setError] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || DEMO) return;
    account.deletionCheck().then(setCheck).catch((e) => setError((e as Error).message));
  }, [user]);

  const wipeThisDevice = async () => {
    // designs and sketches kept on this device for offline use
    useLibrary.getState().clearAll();
    await Promise.all(['dm.designs.v1', 'dm.versions.v1'].map((k) => AsyncStorage.removeItem(k).catch(() => {})));
  };

  const remove = async () => {
    setBusy(true);
    try {
      await account.deleteMe(typed.trim());
      const fb = await deleteFirebaseUser();
      await wipeThisDevice();
      logout();
      toast(fb === 'needs_recent_login'
        ? 'Your account and data are deleted. To also remove your sign-in record, sign in once more and delete again.'
        : 'Your account and data are deleted');
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.replace('/login');
      else router.replace('/login');
    } catch (e) {
      toast((e as Error).message);
      account.deletionCheck().then(setCheck).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const removes = check?.will_remove;
  return (
    <Screen header={<BackHeader title="Delete account" sub="Dressmate account and data" />}
      footer={user && check?.can_delete ? (
        <Button title="Delete my account" icon="delete_forever" kind="danger" loading={busy}
          disabled={typed.trim() !== 'DELETE' || busy} onPress={remove} />
      ) : undefined}>
      <Card style={{ marginTop: 12 }}>
        <T v="titleSm">What gets deleted</T>
        <View style={{ gap: 6, marginTop: 8 }}>
          {[
            'Your photos, saved models, sketches and AI results, including the stored files',
            'Your designs, measurements and group request details',
            'Your messages to us',
            'Your phone number, email and sign-in link. You are signed out on every device.',
          ].map((x) => <T key={x} v="bodyMd" color={colors.onSurfaceVariant}>• {x}</T>)}
        </View>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>
          Payment and wallet records are kept for tax and accounting, without your name, phone number or email. This can't be undone.
        </T>
      </Card>

      {!user ? (
        <Card style={{ marginTop: 12 }}>
          <T v="bodyMd">Sign in to the account you want to delete, then come back to this page or open Profile, then "Delete my account and data".</T>
          <Button title="Sign in" icon="login" kind="primary" style={{ marginTop: 12 }} onPress={() => router.push('/login')} />
        </Card>
      ) : DEMO ? (
        <Notice tone="grey" icon="cloud_off" style={{ marginTop: 12 }} title="NOT CONNECTED"
          text="This build has no Dressmate server, so nothing about you is stored on a server to delete. Your designs on this device are removed when you clear the app's data." />
      ) : error ? (
        <Notice tone="maroon" icon="error" style={{ marginTop: 12 }} title="Couldn't check your account" text={error} />
      ) : !check ? (
        <T v="bodyMd" style={{ marginTop: 12 }}>Checking your account…</T>
      ) : !check.can_delete ? (
        <Card style={{ marginTop: 12 }}>
          <T v="titleSm">Finish these first</T>
          <View style={{ gap: 8, marginTop: 8 }}>
            {check.blockers.map((b) => <T key={b} v="bodyMd" color={colors.maroon}>• {b}</T>)}
          </View>
          <Button title="Report a problem" icon="support_agent" kind="outline" style={{ marginTop: 12 }} onPress={() => router.push('/feedback' as never)} />
        </Card>
      ) : (
        <Card style={{ marginTop: 12 }}>
          {removes ? (
            <T v="bodyMd">
              This removes {removes.images} images, {removes.designs} designs, {removes.custom_orders} custom order records and {removes.group_requests} group requests.
            </T>
          ) : null}
          <Field label="Type DELETE to confirm" autoCapitalize="characters" autoCorrect={false} value={typed} onChangeText={setTyped}
            style={{ marginTop: 12 }} />
        </Card>
      )}
      <Button title="Read the privacy policy" kind="ghost" style={{ marginTop: 12, marginBottom: 24 }} onPress={() => router.push('/privacy' as never)} />
    </Screen>
  );
}
