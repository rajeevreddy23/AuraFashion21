/**
 * Virtual Try-On Studio: the finished design on the user's own photo (dedicated try-on engine) or on an AI model
 * (image engine), then front, back, side and three-quarter views made from that one result so the person, pose and
 * outfit stay the same. Shown as an AI preview, never as an exact fit.
 */
import React, { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHeader, Check, Screen, T, toast } from '@/components/ui';
import { rupee } from '@/config/pricing';
import { DEMO } from '@/services/api';
import { assetsApi } from '@/services/backend';
import { pickPhoto } from '@/services/photo';
import { newIdempotencyKey } from '@/services/security';
import { downloadUri } from '@/sketch/exportImage';
import { ALL_VIEWS, MODEL_CHOICES, SKIN_HEX, VIEW_LABEL, ViewKey } from '@/studio/ai/catalog';
import { setupNote, startStudioJob, STUDIO_PRICES, uploadAsset, useStudioStatus } from '@/studio/ai/engine';
import { PendingRows } from '@/studio/ai/PendingRows';
import { ModelLook, rid, specKey, TryOn, useDesign, useStudio } from '@/studio/ai/store';
import { Btn, card, CostConfirm, Eyebrow, H, LOOKS, P, Pill, SetupNote, Shot, ViewTabs, Zoom } from '@/studio/ai/ui';

const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export default function TryOnStudio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDesign(id);
  const st8 = useStudio();
  const status = useStudioStatus();
  const [who, setWho] = useState<'model' | 'photo'>('model');
  const [m, setM] = useState<ModelLook>({ gender: 'female', body: 'average', skin: 'wheatish', hair: 'long wavy', pose: 'standing straight', background: 'clean studio' });
  const [photo, setPhoto] = useState<string>();
  const [consent, setConsent] = useState({ self: false, terms: false });
  const [hd, setHd] = useState(false);
  const [pay, setPay] = useState<'wallet' | 'razorpay'>('wallet');
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [view, setView] = useState<ViewKey>('front');
  const [want, setWant] = useState<ViewKey[]>(['back', 'left', 'three_quarter_front']);
  const [compare, setCompare] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const press = useRef<string | null>(null);

  if (!d) return <Screen header={<BackHeader title="Try on" />}><T style={{ marginTop: 20 }}>This design is not on this device.</T></Screen>;
  const look = LOOKS[d.world];
  const garment = d.renders.front;
  const key = specKey(d.spec);
  const t = d.tryons.find((x) => x.id === active) ?? d.tryons[0];
  const running = (d.pending ?? []).filter((p) => p.target === 'tryon');
  const firstKind = who === 'photo' ? (hd ? 'tryon_hd' : 'tryon_design') : 'model_shoot';
  const canFirst = who === 'photo' ? !!status?.features.tryon : !!status?.features.model;
  const canAngles = !!status?.features.tryon_angles;
  const missing = t ? want.filter((v) => !t.views[v] && !running.some((p) => p.tryId === t.id && p.view === v)) : [];
  const ready = who === 'model' || (!!photo && consent.self && consent.terms);
  const category = /skirt/i.test(d.spec.garment ?? '') ? 'bottoms' : /top|blouse|shirt|jacket/i.test(d.spec.garment ?? '') ? 'tops' : 'one-pieces';

  const begin = async (fn: (k: string) => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    press.current = press.current ?? newIdempotencyKey();
    try { await fn(press.current); press.current = null; } catch (e) { toast(e instanceof Error ? e.message : 'Could not start'); } finally { setBusy(false); }
  };

  const start = () => begin(async (k) => {
    if (!garment?.assetId) throw new Error('Make the AI photo of your design first');
    const entry: TryOn = { id: rid(), kind: who, model: who === 'model' ? m : undefined, label: who === 'model' ? `${cap(m.gender)} model · ${m.skin} · ${m.background}` : 'Your photo', views: {}, at: Date.now() };
    let jobId: string;
    if (who === 'photo') {
      const person = await uploadAsset('photo', { uri: photo });
      jobId = (await startStudioJob(firstKind, { person_asset_id: person, garment_asset_id: garment.assetId, category }, { pay, idemKey: k })).id;
    } else {
      jobId = (await startStudioJob('model_shoot', { source_asset_id: garment.assetId, view: 'front', spec: d.spec, model: m }, { pay, idemKey: k })).id;
    }
    st8.addTryOn(d.id, entry);
    st8.addPending(d.id, { jobId, label: `Try-on: ${entry.label}`, target: 'tryon', view: 'front', specKey: key, tryId: entry.id, at: Date.now() });
    setActive(entry.id);
    setView('front');
  });

  const angles = () => begin(async (k) => {
    const base = t?.views.front;
    if (!t || !base?.assetId) throw new Error('Wait for the front try-on first');
    for (const v of missing) {
      const j = await startStudioJob('tryon_angle', { source_asset_id: base.assetId, view: v, spec: d.spec }, { pay, idemKey: `${k}-${v}` });
      st8.addPending(d.id, { jobId: j.id, label: `Try-on ${VIEW_LABEL[v]}`, target: 'tryon', view: v, specKey: key, tryId: t.id, at: Date.now() });
    }
  });

  const save = async () => {
    if (!t) return;
    try {
      if (!DEMO) for (const r of Object.values(t.views)) if (r?.assetId) await assetsApi.save(r.assetId);
      toast('Try-on saved to My Designs');
    } catch { toast('Could not save'); }
  };
  const shown = t?.views[view];

  const options = (k: keyof typeof MODEL_CHOICES, label: string) => (
    <View style={{ marginTop: 10 }}>
      <T style={{ fontFamily: look.bodySemi, fontSize: 13, color: look.ink, marginBottom: 6 }}>{label}</T>
      <View style={st.wrap}>
        {MODEL_CHOICES[k].map((o) => <Pill key={o} look={look} label={cap(o)} swatch={k === 'skin' ? SKIN_HEX[o] : undefined} on={m[k as keyof ModelLook] === o} onPress={() => setM((x) => ({ ...x, [k]: o }))} />)}
      </View>
    </View>
  );

  return (
    <Screen bg={look.bg} header={<BackHeader title="Try on my design" sub={d.name} />}>
      {!garment ? (
        <View style={[card(look), { marginTop: 12 }]}>
          <H look={look} size={20}>Make the design photo first</H>
          <P look={look} style={{ marginTop: 4 }}>Try-on uses the AI photo of your design, so the person wears exactly what you designed.</P>
          <Btn look={look} title="Back to my design" style={{ marginTop: 12 }} onPress={() => router.replace({ pathname: '/create/design', params: { id: d.id } })} />
        </View>
      ) : (
        <>
          {/* result */}
          {t ? (
            <View style={{ marginTop: 8 }}>
              {d.tryons.length > 1 ? (
                <View style={[st.wrap, { marginBottom: 8 }]}>{d.tryons.map((x, i) => <Pill key={x.id} look={look} label={`Look ${d.tryons.length - i}`} on={t.id === x.id} onPress={() => setActive(x.id)} />)}</View>
              ) : null}
              <ViewTabs look={look} views={ALL_VIEWS} value={view} onChange={setView} have={t.views} />
              <View style={[st.stage, { backgroundColor: look.panel, borderRadius: look.r }]}>
                {compare ? <Shot uri={garment.uri} assetId={garment.assetId} style={StyleSheet.absoluteFill} onZoom={setZoom} />
                  : shown ? <Shot uri={shown.uri} assetId={shown.assetId} style={StyleSheet.absoluteFill} onZoom={setZoom} />
                    : <View style={st.empty}><P look={look}>{running.some((p) => p.tryId === t.id && p.view === view) ? 'Making this view…' : `${VIEW_LABEL[view]} not made yet`}</P></View>}
                <Pressable onPress={() => setCompare((x) => !x)} style={[st.cmp, { backgroundColor: look.card }]}>
                  <T style={{ fontSize: 12, fontFamily: look.bodySemi, color: look.ink }}>{compare ? 'Show try-on' : 'Compare with design'}</T>
                </Pressable>
                <View style={st.badge}><T style={{ color: '#fff', fontSize: 11 }}>{compare ? 'Your design' : `${t.label} · AI preview`}</T></View>
              </View>
              <PendingRows d={d} look={look} target="tryon" />
              <View style={[st.wrap, { marginTop: 10 }]}>
                <Btn look={look} small kind="soft" icon="bookmark_border" title="Save try-on" onPress={save} />
                <Btn look={look} small kind="soft" icon="file_download" title="Download" disabled={!shown} onPress={() => shown && downloadUri(shown.uri, `${d.name}-tryon-${view}`).catch(() => toast('Download failed'))} />
                <Btn look={look} small kind="soft" icon="zoom_in" title="Zoom" disabled={!shown} onPress={() => shown && setZoom(shown.uri)} />
              </View>

              <View style={[card(look), { marginTop: 14 }]}>
                <Eyebrow look={look}>Every angle</Eyebrow>
                <P look={look} style={{ marginTop: 4 }}>Made from this try-on, so it is the same person in the same outfit. The back follows your design's back.</P>
                <View style={[st.wrap, { marginTop: 8 }]}>
                  {ALL_VIEWS.filter((v) => v !== 'front').map((v) => <Pill key={v} look={look} label={`${VIEW_LABEL[v]}${t.views[v] ? ' ✓' : ''}`} on={want.includes(v)} onPress={() => setWant((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]))} />)}
                </View>
                <SetupNote look={look} text={setupNote(status, 'tryon_angles')} />
                {missing.length ? <CostConfirm look={look} price={STUDIO_PRICES.tryon_angle} count={missing.length} what="Try-on views" pay={pay} setPay={setPay} disabled={!canAngles} /> : null}
                <Btn look={look} style={{ marginTop: 10 }} disabled={!missing.length || !canAngles || busy || !t.views.front}
                  title={!t.views.front ? 'Waiting for the front try-on' : missing.length ? (canAngles ? `Make ${missing.length} view${missing.length > 1 ? 's' : ''} · ${rupee(STUDIO_PRICES.tryon_angle * missing.length)}` : 'Needs configuration') : 'Picked views are ready'} onPress={angles} />
              </View>
            </View>
          ) : null}

          {/* new try-on */}
          <View style={[card(look), { marginTop: 14 }]}>
            <Eyebrow look={look}>{t ? 'Try another look' : 'Who wears it?'}</Eyebrow>
            <H look={look} size={20} style={{ marginTop: 2 }}>{t ? 'Change model, pose or background' : 'Pick a model or use your photo'}</H>
            <View style={[st.wrap, { marginTop: 10 }]}>
              <Pill look={look} label="AI model" on={who === 'model'} onPress={() => setWho('model')} />
              <Pill look={look} label="My own photo" on={who === 'photo'} onPress={() => setWho('photo')} />
            </View>
            {who === 'model' ? (
              <>
                {options('gender', 'Model')}{options('body', 'Body shape')}{options('skin', 'Skin tone')}{options('hair', 'Hairstyle')}{options('pose', 'Pose')}{options('background', 'Background')}
              </>
            ) : (
              <>
                <View style={[st.photo, { backgroundColor: look.panel, borderRadius: look.rSm }]}>
                  {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="contain" /> : <P look={look}>Full-length, facing the camera, good light</P>}
                </View>
                <View style={[st.wrap, { marginTop: 8 }]}>
                  <Btn look={look} small icon="photo_library" title="Gallery" onPress={async () => { try { const u = await pickPhoto(false); if (u) setPhoto(u); } catch (e) { toast((e as Error).message); } }} />
                  <Btn look={look} small kind="line" icon="photo_camera" title="Camera" onPress={async () => { try { const u = await pickPhoto(true); if (u) setPhoto(u); } catch (e) { toast((e as Error).message); } }} />
                </View>
                <View style={{ marginTop: 10, gap: 6 }}>
                  <Check checked={consent.self} onPress={() => setConsent((c) => ({ ...c, self: !c.self }))} label="This photo is of me (or I have the person's consent) and they are 18+." />
                  <Check checked={consent.terms} onPress={() => setConsent((c) => ({ ...c, terms: !c.terms }))} label="I agree to the virtual try-on terms. My photo is deleted after processing." />
                </View>
                <View style={[st.wrap, { marginTop: 10 }]}>
                  <Pill look={look} label={`Standard · ${rupee(STUDIO_PRICES.tryon_design)}`} on={!hd} onPress={() => setHd(false)} />
                  <Pill look={look} label={`HD for heavy work · ${rupee(STUDIO_PRICES.tryon_hd)}`} on={hd} onPress={() => setHd(true)} />
                </View>
              </>
            )}
            <SetupNote look={look} text={setupNote(status, who === 'photo' ? 'tryon' : 'model')} />
            <CostConfirm look={look} price={STUDIO_PRICES[firstKind]} what={who === 'photo' ? 'Try-on on your photo' : 'Design on an AI model'} pay={pay} setPay={setPay} disabled={!canFirst} />
            <Btn look={look} kind={d.world === 'genz' ? 'pop' : 'solid'} style={{ marginTop: 12 }} icon="accessibility_new" testID="tryon-start"
              title={busy ? 'Starting…' : canFirst ? `TRY ON MY DESIGN · ${rupee(STUDIO_PRICES[firstKind])}` : 'Needs configuration'} disabled={!canFirst || !ready || busy} onPress={start} />
          </View>
          <P look={look} style={{ fontSize: 12, marginTop: 12 }}>Try-on images are AI previews of how the outfit could look. They are not an exact fit simulation; sizes are confirmed with real measurements.</P>
        </>
      )}
      <Zoom uri={zoom} onClose={() => setZoom(null)} />
    </Screen>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  stage: { marginTop: 10, aspectRatio: 0.75, overflow: 'hidden', maxHeight: 760 },
  empty: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  cmp: { position: 'absolute', right: 10, top: 10, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999 },
  badge: { position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(20,18,31,0.72)' },
  photo: { marginTop: 10, aspectRatio: 0.8, maxHeight: 360, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
