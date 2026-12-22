import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius } from '@/theme';
import { BackHeader, Button, Notice, ProgressRing, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { useGarment } from '@/components/tryon/GarmentSummary';
import { useApp } from '@/store/useApp';
import { tryOn, JobStatus } from '@/services/api';

const STAGES: { key: JobStatus; title: string; sub: string }[] = [
  { key: 'pose', title: 'Analyzing uploaded pose & body geometry', sub: 'Detecting landmarks & keypoints' },
  { key: 'segment', title: 'Segmenting fabric folds & silhouette', sub: 'Pleat alignment' },
  { key: 'drape', title: 'Diffusion fabric draping & texture blending', sub: 'Adjusting embroidery reflections & lighting' },
  { key: 'render', title: 'Final high-res render & privacy wipe', sub: 'HD enhancement, input photo deleted' },
];
const ORDER: JobStatus[] = ['queued', 'pose', 'segment', 'drape', 'render', 'done'];
const TIMEOUT_S = 60;
const FREE_TIMEOUT_S = 80; // free try-on: the website's own route allows 60 s plus photo upload

export default function Progress() {
  const t = useApp((s) => s.tryOn);
  const settle = useApp((s) => s.settle);
  const patch = useApp((s) => s.patchTryOn);
  const g = useGarment();
  const [pct, setPct] = useState(0);
  const [status, setStatus] = useState<JobStatus>('queued');
  const [times, setTimes] = useState<Record<string, number>>({});
  const started = useRef(Date.now());
  const done = useRef(false);

  useEffect(() => {
    if (!t.jobId) { router.replace('/tryon/upload'); return; }
    const iv = setInterval(async () => {
      if (done.current) return;
      const j = await tryOn.status(t.jobId!);
      setPct(j.progress);
      setStatus((prev) => {
        if (prev !== j.status) setTimes((tm) => ({ ...tm, [prev]: (Date.now() - started.current) / 1000 }));
        return j.status;
      });
      const elapsed = (Date.now() - started.current) / 1000;
      if (j.status === 'done') {
        done.current = true;
        clearInterval(iv);
        settle(t.txnId!, true);
        patch({ resultUri: j.resultUrl, resultAt: Date.now() });
        setTimeout(() => router.replace('/tryon/result'), 400);
      } else if (j.status === 'failed' || elapsed > (t.jobId!.startsWith('free_') ? FREE_TIMEOUT_S : TIMEOUT_S)) {
        done.current = true;
        clearInterval(iv);
        settle(t.txnId!, false);
        toast(t.jobId!.startsWith('free_') ? (j.error || 'The try-on could not be made. Nothing was charged.') : 'Generation failed — amount refunded to wallet');
        router.replace('/tryon/upload');
      }
    }, 500);
    return () => clearInterval(iv);
  }, [t.jobId, t.txnId, settle, patch]);

  const cancel = async () => {
    done.current = true;
    if (t.jobId) await tryOn.cancel(t.jobId);
    if (t.txnId) settle(t.txnId, false);
    toast(t.jobId?.startsWith('free_') ? 'Cancelled' : 'Cancelled — refunded to wallet');
    router.back();
  };

  const idx = ORDER.indexOf(status);
  const stageNo = Math.max(1, Math.min(4, idx));
  return (
    <Screen header={<BackHeader title="AI Virtual Try-On" onBack={cancel} right={<Icon name="auto_awesome" color={colors.gold} />} />}>
      <View style={{ alignItems: 'center', marginTop: 20 }}>
        <ProgressRing pct={pct} size={190}>
          <Icon name="auto_awesome" size={20} color={colors.gold} />
          <T v="headlineLg" style={{ fontSize: 40, lineHeight: 46 }}>{pct}%</T>
          <T v="labelMd" color={colors.primary}>{status === 'done' ? 'Complete' : 'Simulating'}</T>
        </ProgressRing>
        <T v="eyebrow" color={colors.outline} style={{ marginTop: 20 }}>In the fitting room</T>
        <T style={{ fontFamily: fonts.serif, fontSize: 30, lineHeight: 34, marginTop: 4, textAlign: 'center', color: colors.onSurface }}>Draping your look</T>
        <View style={{ width: 40, height: 1, backgroundColor: colors.onSurface, marginTop: 10, marginBottom: 6 }} />
        <T v="bodyMd" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 4 }}>
          Simulating fabric drape & embroidery alignment. Estimated time: <T v="labelLg">{t.mode === 'design' ? '10–20' : '8–12'} seconds</T>.
        </T>
      </View>

      <View style={st.card}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="titleSm">What goes in</T>
          <Tag label={t.mode === 'design' ? 'High-Quality Engine' : 'Fast Neural Engine'} icon="bolt" color={colors.secondary} bg={colors.goldSoft} />
        </Row>
        <Row gap={6} style={{ marginTop: 12, justifyContent: 'center' }}>
          <View style={{ alignItems: 'center' }}>
            <Photo src={t.photo?.sample ? t.photo.uri : t.photo?.uri} label="" icon="person" rounded={radius.md} style={st.ing} />
            <T v="labelSm" color={colors.onSurfaceVariant}>{t.mode === 'dual' ? 'Your Photo(s)' : 'Your Photo'}</T>
          </View>
          <Icon name="add" size={20} color={colors.outline} />
          <View style={{ alignItems: 'center' }}>
            <Photo src={g.image} label="" rounded={radius.md} style={st.ing} />
            <T v="labelSm" color={colors.onSurfaceVariant} numberOfLines={1} style={{ width: 80, textAlign: 'center' }}>{g.title}</T>
          </View>
          <Icon name="arrow_forward" size={20} color={colors.outline} />
          <View style={{ alignItems: 'center' }}>
            <View style={[st.ing, { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md }]}>
              <Icon name="magic_button" size={28} color={colors.primary} />
            </View>
            <T v="labelSm" color={colors.primary}>Synthesizing</T>
          </View>
        </Row>
        <Row gap={6} style={st.dpa}>
          <Icon name="shield" size={14} color={colors.primary} />
          <T v="labelMd" color={colors.primary}>Images removed after render</T>
        </Row>
      </View>

      <View style={st.card}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
          <T v="titleSm">Render stages</T>
          <T v="labelMd" color={colors.onSurfaceVariant}>Stage {stageNo} of 4</T>
        </Row>
        {STAGES.map((s) => {
          const sIdx = ORDER.indexOf(s.key);
          const state = idx > sIdx ? 'done' : idx === sIdx ? 'active' : 'pending';
          return (
            <Row key={s.key} gap={12} style={{ paddingVertical: 9, alignItems: 'flex-start' }}>
              <View style={[st.bullet, state === 'done' && { backgroundColor: colors.primary }, state === 'active' && { backgroundColor: colors.goldSoft, borderColor: colors.gold, borderWidth: 1.5 }]}>
                <Icon name={state === 'done' ? 'check' : state === 'active' ? 'sync' : 'more_horiz'} size={15} color={state === 'done' ? '#fff' : state === 'active' ? colors.secondary : colors.outline} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="labelLg" color={state === 'pending' ? colors.outline : colors.onSurface}>{s.title}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{s.sub}</T>
              </View>
              <T v="labelMd" color={state === 'active' ? colors.secondary : colors.onSurfaceVariant}>
                {state === 'done' ? `${(times[s.key] ?? 0).toFixed(1)}s` : state === 'active' ? 'Active' : 'Pending'}
              </T>
            </Row>
          );
        })}
      </View>

      <Notice tone="gold" icon="lightbulb" title="Dressmate Styling Tip" text="Download your HD try-on, share it with your tailor, or request custom stitching with your saved measurements." style={{ marginTop: 14 }} />
      <Notice icon="verified_user" text="Auto-refund protected: if generation takes longer than 60s, the amount goes back to your wallet." style={{ marginTop: 10 }} />
      <Button title="Cancel Generation" icon="close" kind="ghost" style={{ marginTop: 10 }} onPress={cancel} />
    </Screen>
  );
}

const st = StyleSheet.create({
  card: { marginTop: 16, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  ing: { width: 76, height: 96, marginBottom: 4 },
  dpa: { marginTop: 12, alignSelf: 'center', backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.base },
  bullet: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' },
});
