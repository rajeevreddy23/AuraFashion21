import React, { useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, IconBtn, LabeledSlider, Row, Screen, Segmented, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import Viewport3D from '@/studio/Viewport3D';
import type { Motion, View3D } from '@/studio/Garment3D';
import { useApp } from '@/store/useApp';
import { BACKDROPS, CAMERA_SHOTS, DEFAULT_RENDER, LIGHT_RIGS, RenderSettings, rigOf } from '@/studio/render';
import { livePathTrace, liveRecord, liveSnapshot, videoFormat } from '@/studio/export/live';
import { safeName, saveFile } from '@/studio/saveFile';
import { PayChoice } from '@/components/PayChoice';
import { DEMO_PRICES } from '@/services/backend';
import { useJob } from '@/services/paidJobs';
import { RenderLighting, startPhotorealRender } from '@/services/studioApi';
import { newIdempotencyKey } from '@/services/security';
import { guard, PlanBanner } from '@/studio/StudioChrome';

const LIGHTING_NAME: Record<string, RenderLighting> = {
  softbox: 'studio softbox', catalogue: 'e-commerce white', golden: 'golden hour', runway: 'runway spot', daylight: 'overcast daylight', rembrandt: 'editorial dramatic',
};

/** Render Studio — lighting rigs, camera shots, turntable and stills; optional photoreal render through the API. */
export default function RenderStudio() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const { width } = useWindowDimensions();
  const [r, setR] = useState<RenderSettings>(DEFAULT_RENDER);
  const [view, setView] = useState<View3D>('front');
  const [motion, setMotion] = useState<Motion>('drape');
  const [myPose, setMyPose] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [showAvatar, setShowAvatar] = useState(true);
  const [shots, setShots] = useState<{ id: string; b64: string; label: string }[]>([]);
  const [pay, setPay] = useState<'wallet' | 'razorpay'>('wallet');
  const [jobId, setJobId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const press = useRef<string | null>(null);
  const { job, pct, remaining, cancel } = useJob(jobId);
  const price = DEMO_PRICES.jobs.render_photoreal.price;
  const [trace, setTrace] = useState<{ pct: number; label: string } | null>(null);
  const [quality, setQuality] = useState<64 | 160 | 400>(160);
  const stopTrace = useRef(false);
  const web = Platform.OS === 'web';
  const canVideo = web && !!videoFormat();
  const set = (p: Partial<RenderSettings>) => setR((x) => ({ ...x, ...p }));
  const rig = rigOf(r.rig);
  const vpH = Math.min(560, Math.max(380, width * 0.95));

  const still = async () => {
    try {
      const b64 = await liveSnapshot('png');
      setShots((s) => [{ id: String(Date.now()), b64, label: `${rig.label} · ${view}` }, ...s].slice(0, 8));
      toast('Still captured');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not capture'); }
  };
  const download = (s: { b64: string; label: string }) => saveFile(`${safeName(d.name)}-${safeName(s.label)}.png`, { base64: s.b64 }, 'image/png').catch((e) => toast(e.message));
  const turntable = async () => {
    // front, side and back stills in one go (a contact sheet for listings)
    setPlaying(false);
    setView('front');
    const out: { id: string; b64: string; label: string }[] = [];
    const views: View3D[] = ['front', 'side', 'back'];
    for (const v of views) {
      setView(v);
      await new Promise((res) => setTimeout(res, 700));
      try { out.push({ id: `${Date.now()}-${v}`, b64: await liveSnapshot('png'), label: `${rig.label} · ${v}` }); } catch { /* view not ready */ }
    }
    setView('front');
    setPlaying(true);
    setShots((s) => [...out, ...s].slice(0, 12));
    toast(`${out.length} angles captured`);
  };
  const pathTrace = async () => {
    if (trace) return;
    const wasPlaying = playing;
    setPlaying(false);
    stopTrace.current = false;
    setTrace({ pct: 0, label: 'Tracing light' });
    await new Promise((res) => setTimeout(res, 120));
    try {
      const b64 = await livePathTrace(quality, (f) => setTrace({ pct: Math.round(f * 100), label: 'Tracing light' }), () => stopTrace.current);
      setShots((s) => [{ id: String(Date.now()), b64, label: `Photoreal · ${rig.label} · ${view}` }, ...s].slice(0, 12));
      toast('Photoreal still ready');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not trace this shot'); }
    finally { setTrace(null); setPlaying(wasPlaying); }
  };
  const record = async (kind: 'turntable' | 'walk' | 'runway') => {
    if (trace) return;
    const prev = { view, motion, turntable: r.turntable };
    const secs = kind === 'turntable' ? 10 : kind === 'walk' ? 6 : 12;
    if (kind === 'turntable') { setView('360'); set({ turntable: 6 }); setMotion('drape'); } else { setView('front'); setMotion(kind); }
    setMyPose(false);
    setPlaying(true);
    setTrace({ pct: 0, label: 'Recording video' });
    await new Promise((res) => setTimeout(res, 400));
    try {
      const v = await liveRecord(secs, (f) => setTrace({ pct: Math.round(f * 100), label: 'Recording video' }));
      await saveFile(`${safeName(d.name)}-${kind}.${v.ext}`, v.bytes, v.mime);
      toast(`${kind === 'turntable' ? 'Turntable' : kind === 'walk' ? 'Walk' : 'Runway'} video saved (${v.ext.toUpperCase()})`);
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not record'); }
    finally { setTrace(null); setView(prev.view); setMotion(prev.motion); set({ turntable: prev.turntable }); }
  };
  const photoreal = async () => {
    if (!guard('creator')) return;
    setBusy(true);
    press.current = press.current ?? newIdempotencyKey();
    try {
      const j = await startPhotorealRender(d, {
        lighting: LIGHTING_NAME[r.rig] ?? 'studio softbox', view: view === 'back' ? 'back' : 'front', price, pay, idemKey: press.current,
        onServer: (id, version) => update((x) => { x.serverId = id; x.serverVersion = version; }, false),
      });
      setJobId(j.id);
      press.current = null;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start the render');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      pad={false}
      header={<BackHeader title="Render Studio" sub={`${rig.label} · exposure ${r.exposure.toFixed(2)}`} right={<>
        <IconBtn name={playing ? 'pause' : 'play_arrow'} onPress={() => setPlaying(!playing)} />
        <IconBtn name="photo_camera" onPress={still} />
      </>} />}
    >
      <View style={{ height: vpH, backgroundColor: r.background ?? rig.background }}>
        <Viewport3D design={d} motion={motion} playing={playing} view={view} render={r} showAvatar={showAvatar} poseKeys={myPose ? d.poseKeys : undefined} style={{ flex: 1 }} />
        <View style={st.overlay}>
          <Tag label={view === '360' ? `Turntable ${r.turntable || 6} rpm` : view} color="#fff" bg="rgba(0,0,0,0.55)" />
        </View>
      </View>

      <View style={{ padding: 16, gap: 14 }}>
        <PlanBanner need="creator" feature="Photoreal render" />
        <Segmented small value={view} onChange={setView} items={[{ key: 'front', label: 'Front' }, { key: 'side', label: 'Side' }, { key: 'back', label: 'Back' }, { key: '360', label: 'Turntable' }]} />

        <T v="eyebrow" color={colors.onSurfaceVariant}>Lighting rig</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {LIGHT_RIGS.map((l) => (
            <Pressable key={l.id} onPress={() => set({ rig: l.id, background: undefined, floor: undefined })} style={[st.rig, r.rig === l.id && st.rigOn]}>
              <View style={[st.rigSw, { backgroundColor: l.background }]}>
                {l.lights.slice(0, 3).map((x, i) => <View key={i} style={[st.dot, { backgroundColor: x.color, opacity: Math.min(1, x.intensity / 1.6) }]} />)}
              </View>
              <T v="labelLg" numberOfLines={1}>{l.label}</T>
              <T v="bodySm" color={colors.onSurfaceVariant} numberOfLines={2}>{l.note}</T>
            </Pressable>
          ))}
        </ScrollView>
        <LabeledSlider label="Exposure" value={r.exposure} display={r.exposure.toFixed(2)} min={0.4} max={2} step={0.05} onChange={(v) => set({ exposure: v })} />
        <LabeledSlider label="Key light angle" value={r.keyAngle} display={`${Math.round(r.keyAngle)}°`} min={-180} max={180} step={5} onChange={(v) => set({ keyAngle: v })} />

        <T v="eyebrow" color={colors.onSurfaceVariant}>Camera</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {CAMERA_SHOTS.map((c) => <Chip key={c.id} label={c.label} active={r.zoom === c.zoom && r.height === c.height} onPress={() => set({ zoom: c.zoom, height: c.height, fov: c.fov })} />)}
        </Row>
        <LabeledSlider label="Zoom" value={r.zoom} display={`${r.zoom.toFixed(2)}×`} min={0.6} max={2.4} step={0.05} onChange={(v) => set({ zoom: v })} />
        <LabeledSlider label="Camera height" value={r.height} display={`${r.height >= 0 ? '+' : ''}${Math.round(r.height * 100)} cm`} min={-0.5} max={0.6} step={0.05} onChange={(v) => set({ height: v })} />
        <LabeledSlider label="Lens (field of view)" value={r.fov} display={`${Math.round(r.fov)}°`} min={18} max={60} step={1} onChange={(v) => set({ fov: v })} hint="Narrow = telephoto fashion look, wide = runway" />
        <LabeledSlider label="Turntable speed" value={r.turntable} display={r.turntable ? `${r.turntable} rpm` : 'default'} min={0} max={20} step={1} onChange={(v) => set({ turntable: v })} />

        <T v="eyebrow" color={colors.onSurfaceVariant}>Stage</T>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {BACKDROPS.map((c) => <Pressable key={c} onPress={() => set({ background: c })} style={[st.bd, { backgroundColor: c }, (r.background ?? rig.background) === c && st.bdOn]} accessibilityLabel={`Backdrop ${c}`} />)}
        </Row>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {(['grid', 'plain', 'none'] as const).map((f) => <Chip key={f} label={`Floor: ${f}`} active={(r.floor ?? rig.floor) === f} onPress={() => set({ floor: f })} />)}
          <Chip label={showAvatar ? 'Avatar on' : 'Ghost mannequin'} active={!showAvatar} icon="person" onPress={() => setShowAvatar(!showAvatar)} />
        </Row>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {(['drape', 'walk', 'twirl', 'turn', 'runway', 'sit'] as Motion[]).map((m) => <Chip key={m} label={m} active={!myPose && motion === m} onPress={() => { setMyPose(false); setMotion(m); }} />)}
          {d.poseKeys?.length ? <Chip label="My pose" icon="accessibility_new" active={myPose} onPress={() => setMyPose(true)} /> : null}
        </Row>

        <Row gap={8}>
          <Button title="Capture still" icon="photo_camera" kind="outline" style={{ flex: 1 }} onPress={still} />
          <Button title="3-angle sheet" icon="3d_rotation" kind="outline" style={{ flex: 1 }} onPress={turntable} />
        </Row>

        <View style={st.card}>
          <Row gap={8}><Icon name="wb_iridescent" size={20} color={colors.secondary} /><T v="titleSm" style={{ flex: 1 }}>Path-traced still</T><Tag label="Free" /></Row>
          <T v="bodySm" color={colors.onSurfaceVariant}>Traces real light through this exact scene on your device: soft shadows, light bouncing between folds, sheen on silk and shine on zari. The view pauses while it works.</T>
          {web ? (
            <>
              <Segmented small value={String(quality)} onChange={(v) => setQuality(Number(v) as 64 | 160 | 400)} items={[{ key: '64', label: 'Quick' }, { key: '160', label: 'Studio' }, { key: '400', label: 'Final' }]} />
              {trace ? (
                <Row gap={8}><T v="labelLg" style={{ flex: 1 }}>{trace.label}… {trace.pct}%</T>{trace.label === 'Tracing light' ? <Button title="Stop" small kind="outline" onPress={() => { stopTrace.current = true; }} /> : null}</Row>
              ) : <Button title="Trace photoreal still" icon="auto_awesome" kind="primary" onPress={pathTrace} />}
            </>
          ) : <T v="bodySm" color={colors.onSurfaceVariant}>Open Dressmate in a browser to trace photoreal stills.</T>}
        </View>

        <View style={st.card}>
          <Row gap={8}><Icon name="movie" size={20} color={colors.secondary} /><T v="titleSm" style={{ flex: 1 }}>Video</T></Row>
          <T v="bodySm" color={colors.onSurfaceVariant}>Records the live 3D view with your lights and camera, as {canVideo ? (videoFormat()?.ext === 'mp4' ? 'MP4' : 'WebM') : 'video'}.</T>
          {canVideo ? (
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              <Button title="Turntable 10s" icon="3d_rotation" kind="outline" small disabled={!!trace} onPress={() => record('turntable')} />
              <Button title="Walk 6s" icon="directions_walk" kind="outline" small disabled={!!trace} onPress={() => record('walk')} />
              <Button title="Runway 12s" icon="theater_comedy" kind="outline" small disabled={!!trace} onPress={() => record('runway')} />
            </Row>
          ) : <T v="bodySm" color={colors.onSurfaceVariant}>Video recording needs a browser that can record its canvas (Chrome, Edge, Firefox or Safari 14.1+).</T>}
        </View>

        {shots.length ? (
          <>
            <T v="eyebrow" color={colors.onSurfaceVariant}>Stills ({shots.length})</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {shots.map((s) => (
                <Pressable key={s.id} onPress={() => download(s)} style={st.shot}>
                  <Image source={{ uri: `data:image/png;base64,${s.b64}` }} style={{ width: 120, height: 160, borderRadius: radius.base }} resizeMode="cover" />
                  <Row gap={4} style={{ marginTop: 4 }}><Icon name="download" size={14} /><T v="labelSm" numberOfLines={1} style={{ flex: 1 }}>{s.label}</T></Row>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        <View style={st.card}>
          <Row gap={8}><Icon name="auto_fix_high" size={20} color={colors.secondary} /><T v="titleSm" style={{ flex: 1 }}>Photoreal render</T></Row>
          <T v="bodySm" color={colors.onSurfaceVariant}>Sends this exact 3D shot to the render engine, which keeps your cut, drape and colours and replaces the CG look with real fabric, stitching and {LIGHTING_NAME[r.rig] ?? 'studio'} light.</T>
          {job ? (
            <View style={{ gap: 8 }}>
              <T v="labelLg">{job.status === 'succeeded' ? 'Done' : job.status === 'failed' ? `Failed — refunded. ${job.error ?? ''}` : job.status === 'cancelled' ? 'Cancelled — refunded' : `Rendering… about ${remaining}s (${pct}%)`}</T>
              {job.status === 'succeeded' && job.output_url ? <Image source={{ uri: job.output_url }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: radius.lg }} resizeMode="cover" /> : null}
              {['queued', 'running'].includes(job.status) ? <Button title="Cancel" kind="outline" small onPress={cancel} /> : <Button title="Render again" small kind="outline" onPress={() => setJobId(null)} />}
            </View>
          ) : (
            <>
              <PayChoice price={price} value={pay} onChange={setPay} />
              <Button title={busy ? 'Starting…' : 'Make it photoreal'} kind="gold" iconRight="arrow_forward" disabled={busy} onPress={photoreal} />
            </>
          )}
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  overlay: { position: 'absolute', top: 10, left: 10 },
  rig: { width: 150, padding: 10, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest, gap: 4 },
  rigOn: { borderColor: colors.primary, borderWidth: 2 },
  rigSw: { height: 54, borderRadius: radius.base, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  bd: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  bdOn: { borderWidth: 3, borderColor: colors.primary },
  shot: { width: 120 },
  card: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceLow, gap: 10 },
});
