/**
 * PHASE 3 — Virtual try-on of the user's OWN generated design (separate from the shop's standard try-on,
 * so it can use a different engine and price). Optional: nobody is forced to try on every design.
 */
import React, { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Check, Notice, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { PayChoice } from '@/components/PayChoice';
import { rupee } from '@/config/pricing';
import { DEMO } from '@/services/api';
import { assetsApi, DEMO_PRICES, uploadAsset } from '@/services/backend';
import { startPaidJob, useJob } from '@/services/paidJobs';
import { pickPhoto } from '@/services/photo';
import { newIdempotencyKey } from '@/services/security';
import { downloadUri } from '@/sketch/exportImage';
import { useLibrary } from '@/sketch/store';

type Mode = 'tryon_design' | 'tryon_hd';

export default function WearDesign() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const doc = useLibrary((s) => s.sketches.find((x) => x.id === id));
  const renders = (doc?.renders ?? []).filter((r) => r.assetId);
  const [pick, setPick] = useState(0);
  const [photo, setPhoto] = useState<string>();
  const [consent, setConsent] = useState({ self: false, terms: false });
  const [mode, setMode] = useState<Mode>('tryon_design');
  const [pay, setPay] = useState<'wallet' | 'razorpay'>('wallet');
  const [busy, setBusy] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const press = useRef<string | null>(null);
  const { job, pct, remaining, cancel } = useJob(jobId);
  const price = DEMO_PRICES.jobs[mode].price;

  if (!doc) return <Screen header={<BackHeader title="Try On My Design" />}><Notice tone="grey" text="Design not found on this device." /></Screen>;
  if (!renders.length) {
    return (
      <Screen header={<BackHeader title="Try On My Design" sub={doc.name} />}>
        <Notice tone="gold" icon="info" text="Generate a realistic garment from your drawing first — try-on uses that image." style={{ marginTop: 12 }} />
        <Button title="Make it Real" kind="dark" style={{ marginTop: 12 }} onPress={() => router.replace({ pathname: '/studio/generate', params: { id: doc.id } })} />
      </Screen>
    );
  }
  const garment = renders[Math.min(pick, renders.length - 1)];
  const ready = !!photo && consent.self && consent.terms && !busy;

  const choose = async (camera: boolean) => {
    try { const uri = await pickPhoto(camera); if (uri) setPhoto(uri); } catch (e) { toast((e as Error).message); }
  };

  const start = async () => {
    setBusy(true);
    press.current = press.current ?? newIdempotencyKey();
    try {
      const person = await uploadAsset('photo', { uri: photo });
      const j = await startPaidJob(
        { kind: mode, person_asset_id: person, garment_asset_id: garment.assetId, category: 'one-pieces' },
        { label: mode === 'tryon_hd' ? 'Advanced HD try-on' : 'Design try-on', price, pay, idemKey: press.current },
      );
      setJobId(j.id);
      press.current = null;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start');
    } finally {
      setBusy(false);
    }
  };

  const done = job?.status === 'succeeded' && job.output_url;

  return (
    <Screen
      header={<BackHeader title="Try On My Design" sub={doc.name} />}
      footer={done ? (
        <Row gap={10}>
          <Button title="Edit design" kind="outline" icon="edit" style={{ flex: 1 }} onPress={() => router.push({ pathname: doc.kind ? '/studio/design2d' : '/studio/sketch', params: { id: doc.id } })} />
          <Button title="Create My Real Dress" kind="dark" style={{ flex: 1.3 }} onPress={() => router.push({ pathname: '/studio/realdress', params: { id: doc.id } })} />
        </Row>
      ) : (
        <Button title={`Pay ${rupee(price)} & Try On`} kind="dark" loading={busy} disabled={!ready || !!(job && !['failed', 'cancelled'].includes(job.status))} onPress={start} />
      )}
    >
      {!job ? (
        <>
          <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 10 }}>1 • Your garment</T>
          <Row gap={8} style={{ marginTop: 8, flexWrap: 'wrap' }}>
            {renders.slice(0, 6).map((r, i) => (
              <Pressable key={`${r.uri}-${i}`} onPress={() => setPick(i)} style={[st.thumb, pick === i && st.thumbOn]}>
                <Image source={{ uri: r.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                <View style={st.thumbTag}><T v="labelSm" color={colors.white}>{r.view}</T></View>
              </Pressable>
            ))}
          </Row>

          <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 18 }}>2 • Your photo</T>
          <View style={st.photoBox}>
            {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : (
              <View style={{ alignItems: 'center', gap: 6 }}>
                <Icon name="person" size={40} color={colors.outlineVariant} />
                <T v="bodySm" color={colors.onSurfaceVariant}>Full-length, front-facing, good light</T>
              </View>
            )}
          </View>
          <Row gap={10} style={{ marginTop: 10 }}>
            <Button title="Gallery" icon="photo_library" kind="outline" style={{ flex: 1 }} onPress={() => choose(false)} />
            <Button title="Camera" icon="photo_camera" kind="outline" style={{ flex: 1 }} onPress={() => choose(true)} />
          </Row>
          <View style={{ marginTop: 10, gap: 6 }}>
            <Check checked={consent.self} onPress={() => setConsent((c) => ({ ...c, self: !c.self }))} label="This photo is of me (or I have the person's consent) and they are 18+." />
            <Check checked={consent.terms} onPress={() => setConsent((c) => ({ ...c, terms: !c.terms }))} label="I agree to the virtual try-on terms. My photo is deleted after processing." />
          </View>

          <T v="eyebrow" color={colors.onSurfaceVariant} style={{ marginTop: 18 }}>3 • Try-on engine</T>
          <View style={{ gap: 8, marginTop: 8 }}>
            {(['tryon_design', 'tryon_hd'] as const).map((m) => (
              <Pressable key={m} onPress={() => setMode(m)} style={[st.mode, mode === m && st.modeOn]}>
                <View style={{ flex: 1 }}>
                  <T v="titleSm">{DEMO_PRICES.jobs[m].label}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>{m === 'tryon_hd' ? 'Highest detail for heavy embroidery and zari' : 'Keeps your colours, pattern and silhouette'}</T>
                </View>
                <T v="titleLg">{rupee(DEMO_PRICES.jobs[m].price)}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ marginTop: 12 }}><PayChoice price={price} value={pay} onChange={setPay} /></View>
        </>
      ) : (
        <View style={{ marginTop: 12 }}>
          {!done ? (
            <View style={st.card}>
              <T v="titleLg">{job.status === 'failed' ? 'Try-on failed' : job.status === 'cancelled' ? 'Cancelled' : 'Creating your try-on'}</T>
              <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>
                {job.status === 'failed' ? `${job.error ?? 'The engine could not process this photo'}. You were refunded.` : job.status === 'cancelled' ? 'You were refunded.' : job.status === 'queued' ? 'Waiting for a free engine…' : `About ${remaining}s left`}
              </T>
              <View style={st.bar}><View style={[st.barFill, { width: `${pct}%` }]} /></View>
              {job.status === 'queued' ? <Pressable onPress={cancel}><T v="labelMd" color={colors.maroon}>Cancel & refund</T></Pressable> : null}
              {['failed', 'cancelled'].includes(job.status) ? <Button title="Try again" kind="outline" style={{ marginTop: 10 }} onPress={() => setJobId(null)} /> : null}
            </View>
          ) : (
            <View style={st.card}>
              <View style={st.result}>
                <Image source={{ uri: job.output_url }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                {DEMO ? <View style={st.thumbTag}><T v="labelSm" color={colors.white}>DEMO — connect the API for a real try-on</T></View> : null}
              </View>
              <Row gap={8} style={{ marginTop: 10 }}>
                <Button title={saved ? 'Saved' : 'Save'} icon="bookmark_border" kind="outline" small style={{ flex: 1 }} disabled={saved}
                  onPress={async () => { try { if (job.output_asset_id) await assetsApi.save(job.output_asset_id); setSaved(true); toast('Saved privately'); } catch { toast('Could not save'); } }} />
                <Button title="Download" icon="file_download" kind="outline" small style={{ flex: 1 }} onPress={() => downloadUri(job.output_url!, `${doc.name}-tryon`).catch(() => toast('Download failed'))} />
              </Row>
              <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 8 }}>AI preview — actual fit may vary. Unsaved results are deleted after 24 hours.</T>
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  thumb: { width: 92, height: 120, borderRadius: radius.md, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surfaceLow },
  thumbOn: { borderColor: colors.charcoal },
  thumbTag: { position: 'absolute', left: 6, bottom: 6, backgroundColor: 'rgba(26,26,26,0.7)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.base },
  photoBox: { marginTop: 8, height: 260, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outlineVariant, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: colors.surfaceLowest },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  modeOn: { borderColor: colors.charcoal, borderWidth: 2 },
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceContainer, overflow: 'hidden', marginVertical: 10 },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.charcoal },
  result: { height: 440, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceLow },
});
