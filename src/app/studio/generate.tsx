/**
 * PHASE 2 — Realistic garment generation from the user's own 2D drawing.
 * The exported drawing is the conditioning image (structure-preserving image-to-image), with a prompt built
 * from the chosen components, so the result keeps the silhouette, colours and details of the drawing.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, Notice, Row, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { ReportAiResult } from '@/components/ReportAiResult';
import { PayChoice } from '@/components/PayChoice';
import { rupee } from '@/config/pricing';
import { DEMO } from '@/services/api';
import { assetsApi, DEMO_PRICES, uploadAsset } from '@/services/backend';
import { saveSketch } from '@/services/designSync';
import { startPaidJob, useJob } from '@/services/paidJobs';
import { newIdempotencyKey } from '@/services/security';
import { describe } from '@/sketch/garment';
import { downloadUri, exportPng } from '@/sketch/exportImage';
import { ExportHost } from '@/sketch/ExportHost';
import { SketchArt } from '@/sketch/SketchArt';
import { useLibrary } from '@/sketch/store';
import { SketchDoc } from '@/sketch/types';

type ViewKey = 'front' | 'back';
const REGIONS = ['neckline', 'sleeves', 'bodice', 'skirt', 'border', 'embroidery', 'colour', 'dupatta'] as const;

export default function Generate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const doc = useLibrary((s) => s.sketches.find((x) => x.id === id));
  const upsert = useLibrary((s) => s.upsert);
  const [views, setViews] = useState<ViewKey[]>(['front']);
  const [pay, setPay] = useState<'wallet' | 'razorpay'>('wallet');
  const [busy, setBusy] = useState(false);
  const [jobIds, setJobIds] = useState<Partial<Record<ViewKey, string>>>({});
  const [compare, setCompare] = useState<ViewKey | null>(null);
  const [region, setRegion] = useState<(typeof REGIONS)[number] | null>(null);
  const [instruction, setInstruction] = useState('');
  const [editJob, setEditJob] = useState<string | null>(null);
  const [editView, setEditView] = useState<ViewKey>('front');
  const press = useRef<string | null>(null); // one idempotency key per press, reused on retry

  const front = useJob(jobIds.front ?? null);
  const back = useJob(jobIds.back ?? null);
  const edit = useJob(editJob);
  const genPrice = DEMO_PRICES.jobs.generate.price;
  const editPrice = DEMO_PRICES.jobs.regenerate.price;
  const total = genPrice * views.length;

  // store finished renders on the design (once per job)
  const recorded = useRef(new Set<string>());
  const record = (d: SketchDoc, view: ViewKey, j: ReturnType<typeof useJob>['job']) => {
    if (!j || j.status !== 'succeeded' || recorded.current.has(j.id) || !j.output_url) return;
    recorded.current.add(j.id);
    upsert({ ...d, renders: [{ view, assetId: j.output_asset_id, uri: j.output_url, at: Date.now() }, ...d.renders].slice(0, 20) });
  };
  useEffect(() => {
    const d = useLibrary.getState().sketches.find((x) => x.id === id);
    if (!d) return;
    for (const [v, j] of [['front', front.job], ['back', back.job], [editView, edit.job]] as const) {
      const cur = useLibrary.getState().sketches.find((x) => x.id === id)!;
      record(cur, v, j);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front.job?.status, back.job?.status, edit.job?.status]);

  const latest = useMemo(() => ({
    front: doc?.renders.find((r) => r.view === 'front'),
    back: doc?.renders.find((r) => r.view === 'back'),
  }), [doc]);

  if (!doc) {
    return (
      <Screen header={<BackHeader title="Make it Real" />}>
        <Notice tone="grey" text="Design not found on this device. Open it from Design Studio first." />
      </Screen>
    );
  }

  const running = [front, back].some((x) => x.job && ['queued', 'running', 'awaiting_payment'].includes(x.job.status));

  const generate = async () => {
    if (!views.length) return toast('Choose front, back or both');
    setBusy(true);
    press.current = press.current ?? newIdempotencyKey();
    try {
      const saved = await saveSketch(doc); // design must exist (privately) on the server first
      const ids: Partial<Record<ViewKey, string>> = {};
      for (const v of views) {
        const b64 = await exportPng(v, 2);
        const sketchAsset = await uploadAsset('sketch', { base64: b64 }, saved.serverId);
        const job = await startPaidJob(
          { kind: 'generate', design_id: saved.serverId, view: v, fabric: doc.views[v].garment.fabric, sketch_asset_id: sketchAsset },
          { label: `Realistic garment (${v})`, price: genPrice, pay, idemKey: `${press.current}-${v}` },
        );
        ids[v] = job.id;
      }
      setJobIds(ids);
      press.current = null;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start');
    } finally {
      setBusy(false);
    }
  };

  const regenerate = async () => {
    const src = latest[editView];
    if (!src?.assetId) return toast('Generate this view first');
    if (!region || instruction.trim().length < 3) return toast('Choose an area and describe the change');
    setBusy(true);
    try {
      const j = await startPaidJob(
        { kind: 'regenerate', source_asset_id: src.assetId, region, instruction: instruction.trim().slice(0, 300) },
        { label: `Regenerate ${region}`, price: editPrice, pay, idemKey: newIdempotencyKey() },
      );
      setEditJob(j.id);
      setInstruction('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start');
    } finally {
      setBusy(false);
    }
  };

  const saveRender = async (v: ViewKey) => {
    const r = latest[v];
    if (!r) return;
    try {
      if (r.assetId && !DEMO) await assetsApi.save(r.assetId);
      upsert({ ...doc, renders: doc.renders.map((x) => (x === r ? { ...x, saved: true } : x)) });
      toast('Saved to your private designs');
    } catch {
      toast('Could not save');
    }
  };

  const progressCard = (v: ViewKey, j: ReturnType<typeof useJob>) => (j.job ? (
    <View key={v} style={st.progress}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="titleSm">{v === 'front' ? 'Front' : 'Back'} view</T>
        <T v="labelMd" color={j.job.status === 'failed' ? colors.error : colors.onSurfaceVariant}>
          {j.job.status === 'succeeded' ? 'Ready' : j.job.status === 'failed' ? 'Failed — refunded' : j.job.status === 'cancelled' ? 'Cancelled — refunded' : j.job.status === 'queued' ? 'In queue' : `About ${j.remaining}s left`}
        </T>
      </Row>
      <View style={st.bar}><View style={[st.barFill, { width: `${j.pct}%`, backgroundColor: j.job.status === 'failed' ? colors.error : colors.charcoal }]} /></View>
      {j.job.status === 'failed' && j.job.error ? <T v="bodySm" color={colors.error}>{j.job.error}</T> : null}
      {j.job.status === 'queued' ? <Pressable onPress={j.cancel}><T v="labelMd" color={colors.maroon}>Cancel & refund</T></Pressable> : null}
    </View>
  ) : null);

  const result = (v: ViewKey) => {
    const r = latest[v];
    if (!r) return null;
    const showDrawing = compare === v;
    return (
      <View key={v} style={st.resultCard}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <T v="eyebrow" color={colors.onSurfaceVariant}>{v} view {r.saved ? '• saved' : ''}</T>
          <Pressable onPress={() => setCompare(showDrawing ? null : v)}><T v="labelMd" color={colors.primary}>{showDrawing ? 'Show result' : 'Compare with drawing'}</T></Pressable>
        </Row>
        <View style={st.resultImg}>
          {showDrawing ? <SketchArt view={doc.views[v]} uid={`cmp-${v}`} showGuide={false} /> : <Image source={{ uri: r.uri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />}
          {DEMO && !showDrawing ? <View style={st.demoTag}><T v="labelSm" color={colors.white}>DEMO — connect the API for a photo-real render</T></View> : null}
        </View>
        <Row gap={8} style={{ marginTop: 10 }}>
          <Button title={r.saved ? 'Saved' : 'Save'} icon="bookmark_border" kind="outline" small style={{ flex: 1 }} onPress={() => saveRender(v)} disabled={r.saved} />
          <Button title="Download" icon="file_download" kind="outline" small style={{ flex: 1 }} onPress={() => downloadUri(r.uri, `${doc.name}-${v}-render`).catch(() => toast('Download failed'))} />
        </Row>
        <ReportAiResult jobId={jobIds[v]} screen="studio/generate" />
      </View>
    );
  };

  return (
    <Screen
      header={<BackHeader title="Make it Real" sub={doc.name} />}
      footer={
        latest.front || latest.back ? (
          <Row gap={10}>
            <Button title="Try it on" icon="person" kind="outline" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/studio/wear', params: { id: doc.id } })} />
            <Button title="Create My Real Dress" kind="dark" style={{ flex: 1.3 }} onPress={() => router.push({ pathname: '/studio/realdress', params: { id: doc.id } })} />
          </Row>
        ) : (
          <Button title={busy ? 'Preparing…' : `Pay ${rupee(total)} & Generate`} kind="dark" loading={busy} disabled={busy || running || !views.length} onPress={generate} />
        )
      }
    >
      <T v="eyebrow" color={colors.secondary} style={{ marginTop: 8 }}>Phase two</T>
      <T v="headlineLg" style={{ marginTop: 2 }}>From sketch to realistic garment</T>
      <T v="bodyMd" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>
        Your drawing is sent as the guide image to an outside AI service (fal.ai), so the result keeps its silhouette, colours, borders and motifs. Describe: {describe(doc.views.front.garment)}.
      </T>

      <Row gap={10} style={{ marginTop: 16 }}>
        {(['front', 'back'] as const).map((v) => {
          const on = views.includes(v);
          return (
            <Pressable key={v} style={[st.viewCard, on && st.viewOn]} onPress={() => setViews((x) => (on ? x.filter((y) => y !== v) : [...x, v]))} testID={`gen-view-${v}`}>
              <View style={{ height: 180 }}><SketchArt view={doc.views[v]} uid={`gen-${v}`} showGuide={false} /></View>
              <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                <T v="titleSm">{v === 'front' ? 'Front' : 'Back'}</T>
                <Icon name={on ? 'check_circle' : 'radio_button_unchecked'} size={20} color={on ? colors.charcoal : colors.outlineVariant} />
              </Row>
              <T v="bodySm" color={colors.onSurfaceVariant}>{rupee(genPrice)} per view</T>
            </Pressable>
          );
        })}
      </Row>

      {!latest.front && !latest.back ? (
        <View style={{ marginTop: 16 }}>
          <PayChoice price={total} value={pay} onChange={setPay} note={`${views.length || 0} view${views.length === 1 ? '' : 's'} × ${rupee(genPrice)} • about ${DEMO_PRICES.jobs.generate.eta_seconds}s each`} />
        </View>
      ) : null}

      <View style={{ marginTop: 14, gap: 10 }}>
        {progressCard('front', front)}
        {progressCard('back', back)}
        {editJob ? progressCard(editView, edit) : null}
      </View>

      <View style={{ marginTop: 6, gap: 14 }}>
        {result('front')}
        {result('back')}
      </View>

      {latest.front || latest.back ? (
        <View style={st.regen}>
          <T v="titleLg">Regenerate one detail</T>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 2 }}>Only the chosen area changes; the rest of the garment is kept. {rupee(editPrice)} per change.</T>
          <Row gap={6} style={{ marginTop: 10, flexWrap: 'wrap' }}>
            {(['front', 'back'] as const).filter((v) => latest[v]).map((v) => <Chip key={v} label={`${v} view`} active={editView === v} onPress={() => setEditView(v)} />)}
          </Row>
          <Row gap={6} style={{ marginTop: 8, flexWrap: 'wrap' }}>
            {REGIONS.map((r) => <Chip key={r} label={r} active={region === r} onPress={() => setRegion(r)} />)}
          </Row>
          <TextInput value={instruction} onChangeText={setInstruction} maxLength={300} placeholder="e.g. make the neckline a deeper V with gold piping" placeholderTextColor={colors.outline} style={st.input} multiline />
          <View style={{ marginTop: 10 }}><PayChoice price={editPrice} value={pay} onChange={setPay} /></View>
          <Button title={`Pay ${rupee(editPrice)} & Regenerate`} kind="dark" style={{ marginTop: 10 }} loading={busy} disabled={busy} onPress={regenerate} />
          <Pressable style={{ marginTop: 12 }} onPress={() => router.push({ pathname: '/studio/sketch', params: { id: doc.id } })}>
            <T v="labelLg" color={colors.primary}>Or go back to the editor and change the drawing</T>
          </Pressable>
        </View>
      ) : null}

      <Notice
        tone="gold"
        icon="info"
        style={{ marginTop: 16 }}
        title="A visualization, not a sewing pattern"
        text="This image shows how the garment could look. It is not a manufacturing-ready pattern and does not guarantee fit. A boutique reviews and confirms feasibility and price before anything is stitched."
      />
      <ExportHost doc={doc} />
    </Screen>
  );
}

const st = StyleSheet.create({
  viewCard: { flex: 1, padding: 10, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLowest },
  viewOn: { borderColor: colors.charcoal, borderWidth: 2 },
  progress: { padding: 12, borderRadius: radius.md, backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline, gap: 6 },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceContainer, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  resultCard: { padding: 12, borderRadius: radius.lg, backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline },
  resultImg: { height: 380, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  demoTag: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(26,26,26,0.75)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.base },
  regen: { marginTop: 18, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline },
  input: { marginTop: 10, minHeight: 70, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.md, padding: 10, color: colors.onSurface, textAlignVertical: 'top' },
});
