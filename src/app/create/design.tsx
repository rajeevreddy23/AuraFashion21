/**
 * Design workspace: the big preview, every angle, the AI design assistant, undo / redo, save, duplicate, download,
 * and the TRY ON MY DESIGN button. A view is only generated (and paid for) when the user asks for it, and a view
 * made for the current design is reused instead of being made again.
 */
import React, { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { rupee } from '@/config/pricing';
import { DEMO } from '@/services/api';
import { assetsApi } from '@/services/backend';
import { newIdempotencyKey } from '@/services/security';
import { ALL_VIEWS, VIEW_LABEL, ViewKey } from '@/studio/ai/catalog';
import { ensureServerDesign, mergeSpec, serverUnderstand, setupNote, startStudioJob, STUDIO_PRICES, StudioKind, uploadAsset, useStudioStatus } from '@/studio/ai/engine';
import { downloadView, svgHostToPng } from '@/studio/ai/exporter';
import { FlatPreview } from '@/studio/ai/FlatPreview';
import { applyEdit, describeSpec } from '@/studio/ai/spec';
import { specKey, useDesign, useStudio } from '@/studio/ai/store';
import { Btn, card, CostConfirm, Eyebrow, H, LOOKS, Look, P, Pill, SetupNote, Shot, ViewTabs, Zoom } from '@/studio/ai/ui';
import { PendingRows } from '@/studio/ai/PendingRows';
import { downloadPng, downloadUri } from '@/sketch/exportImage';

const QUICK = ['Make the skirt shorter', 'Change the sleeve design', 'Add a backless design', 'Make it more fashionable', 'Change the material to satin',
  'Add lace around the neckline', 'Make the waist tighter', 'Add silver accessories', 'Make it more unique', 'Create another version'];

export default function DesignWorkspace() {
  const { id, gen } = useLocalSearchParams<{ id: string; gen?: string }>();
  const d = useDesign(id);
  const st8 = useStudio();
  const status = useStudioStatus();
  const [view, setView] = useState<ViewKey>('front');
  const [pay, setPay] = useState<'wallet' | 'razorpay'>('wallet');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [extra, setExtra] = useState<ViewKey[]>(['back']);
  const [zoom, setZoom] = useState<string | null>(null);
  const [offer, setOffer] = useState<{ instruction: string; all?: boolean } | null>(null);
  const [showSketch, setShowSketch] = useState(false);
  const press = useRef<string | null>(null);
  const { width } = useWindowDimensions();
  const wide = width >= 960;

  const key = useMemo(() => (d ? specKey(d.spec) : ''), [d?.spec]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <Screen header={<BackHeader title="Design" />}><P look={LOOKS.genz} style={{ marginTop: 20 }}>This design is not on this device.</P></Screen>;
  const look = LOOKS[d.world];
  const firstKind: StudioKind = d.source === 'sketch' ? 'sketch_convert' : d.source === 'upload' ? 'redesign' : 'ai_design';
  const featureFor = (k: StudioKind) => (k === 'ai_design' ? 'describe' : k === 'sketch_convert' ? 'sketch' : k === 'redesign' ? 'redesign' : k === 'design_edit' ? 'edit' : 'angles') as 'describe';
  const front = d.renders.front;
  const current = d.renders[view];
  const fresh = (v: ViewKey) => d.renders[v]?.specKey === key;
  const runningFor = (v: ViewKey) => (d.pending ?? []).some((p) => p.target === 'design' && p.view === v);
  const canFirst = !!status?.features[featureFor(firstKind)];
  const canAngles = !!status?.features.angles;
  const canEdit = !!status?.features.edit;
  const toMake = extra.filter((v) => v !== 'front' && !(fresh(v)) && !runningFor(v));
  const viewCost = (v: ViewKey) => (v === 'back' && d.source === 'sketch' && d.reference?.backUri ? STUDIO_PRICES.sketch_convert : STUDIO_PRICES.design_angle);
  const viewsTotal = toMake.reduce((a, v) => a + viewCost(v), 0);

  const begin = async (fn: (k: string) => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    press.current = press.current ?? newIdempotencyKey();
    try { await fn(press.current); press.current = null; } catch (e) { toast(e instanceof Error ? e.message : 'Could not start'); } finally { setBusy(false); }
  };
  const addPending = (jobId: string, label: string, v: ViewKey) => st8.addPending(d.id, { jobId, label, target: 'design', view: v, specKey: key, at: Date.now() });

  /** First image of this design (front). */
  const generateFront = () => begin(async (k) => {
    const serverId = await ensureServerDesign(d);
    let req: Record<string, unknown> = { design_id: serverId, view: 'front', spec: d.spec };
    if (firstKind === 'sketch_convert') {
      if (!d.reference?.uri) throw new Error('Draw your sketch first');
      const b64 = d.reference.uri.split(',')[1];
      req = { ...req, sketch_asset_id: await uploadAsset('sketch', { base64: b64 }, serverId) };
    }
    if (firstKind === 'redesign') {
      if (!d.reference?.assetId) throw new Error('Upload the photo again — it is kept for 24 hours only');
      req = { ...req, source_asset_id: d.reference.assetId, instruction: d.chat.filter((c) => c.who === 'me').slice(-1)[0]?.text ?? '' };
    }
    const j = await startStudioJob(firstKind, req as never, { pay, idemKey: k });
    addPending(j.id, 'Front view', 'front');
    setView('front');
  });

  /** Only the angles the user picked, from the front image, so every view shows the same design. */
  const generateViews = () => begin(async (k) => {
    if (!front?.assetId) throw new Error('Make the front view first');
    for (const v of toMake) {
      if (v === 'back' && d.source === 'sketch' && d.reference?.backUri) {
        // the user drew the back too: follow that drawing for the back view
        const serverId = await ensureServerDesign(d);
        const sk = await uploadAsset('sketch', { base64: d.reference.backUri.split(',')[1] }, serverId);
        const jb = await startStudioJob('sketch_convert', { design_id: serverId, sketch_asset_id: sk, view: 'back', spec: d.spec }, { pay, idemKey: `${k}-${v}` });
        addPending(jb.id, 'Back view (from your back sketch)', v);
        continue;
      }
      const j = await startStudioJob('design_angle', { source_asset_id: front.assetId, view: v, spec: d.spec }, { pay, idemKey: `${k}-${v}` });
      addPending(j.id, `${VIEW_LABEL[v]} view`, v);
    }
  });

  const applyToPhoto = (instruction: string, all?: boolean) => begin(async (k) => {
    if (all || !front?.assetId) {
      const serverId = await ensureServerDesign(d);
      const kind: StudioKind = 'ai_design';
      const j = await startStudioJob(kind, { design_id: serverId, view: 'front', spec: d.spec }, { pay, idemKey: k });
      addPending(j.id, 'New version (front)', 'front');
    } else {
      const j = await startStudioJob('design_edit', { source_asset_id: front.assetId, instruction: instruction.slice(0, 300), spec: d.spec }, { pay, idemKey: k });
      addPending(j.id, 'Updated front view', 'front');
    }
    setOffer(null);
    setView('front');
  });

  const send = async (text: string) => {
    const t = text.trim();
    if (t.length < 3) return;
    setMsg('');
    st8.say(d.id, { who: 'me', text: t });
    let e = applyEdit(d.spec, t);
    if (status?.features.assistant) {
      const r = await serverUnderstand(t, d.world, d.spec);
      if (r?.changes && Object.keys(r.changes).length) e = { ...e, spec: mergeSpec(d.spec, r.changes), changed: Object.keys(r.changes), instruction: r.instruction || e.instruction, understood: true };
    }
    st8.setSpec(d.id, e.spec);
    const what = e.changed.filter((c) => c !== 'notes' && c !== 'variation').join(', ');
    st8.say(d.id, { who: 'ai', text: e.regenerateAll ? 'I will make a fresh version of the same idea.' : e.understood ? `Changed the ${what.replace(/, ([^,]*)$/, ' and $1') || 'design'} and kept everything else. ${describeSpec(e.spec)}.` : `Noted: “${t}”. I will follow it when the image is made.` });
    if (front) setOffer({ instruction: e.instruction, all: e.regenerateAll });
  };

  const save = async () => {
    try {
      const ids = [...Object.values(d.renders), ...d.tryons.flatMap((x) => Object.values(x.views))].map((r) => r?.assetId).filter(Boolean) as string[];
      if (!DEMO) for (const a of ids) await assetsApi.save(a);
      if (!DEMO && ids.length) await ensureServerDesign(d);
      st8.patch(d.id, { renders: Object.fromEntries(Object.entries(d.renders).map(([k, r]) => [k, { ...r!, saved: true }])) });
      toast(ids.length ? 'Saved to My Designs (kept after 24 hours)' : 'Design saved on this device');
    } catch { toast('Could not save — try again'); }
  };
  const sketchSide = view === 'back' || view === 'three_quarter_back' ? 'back' : 'front';
  const download = async () => {
    try {
      if (current && !showSketch) await downloadView(d, view);
      else if (d.source === 'sketch' && d.reference?.uri) await downloadUri(sketchSide === 'back' && d.reference.backUri ? d.reference.backUri : d.reference.uri, `${d.name}-my-sketch`);
      else await downloadPng(await svgHostToPng(`flat-${d.id}`, 900, 1200, look.bg), `${d.name}-${view === 'back' ? 'back' : 'front'}-sketch`);
    } catch (e) { toast((e as Error).message || 'Download failed'); }
  };

  const viewer = (
    <View>
      <ViewTabs look={look} views={[...ALL_VIEWS, 'closeup']} value={view} onChange={(v) => { setView(v); setShowSketch(false); }} have={d.renders} />
      <View style={[st.stage, { backgroundColor: look.panel, borderRadius: look.r }]}>
        {current && !showSketch ? <Shot uri={current.uri} assetId={current.assetId} style={StyleSheet.absoluteFill} onZoom={setZoom} /> : showSketch && d.source === 'upload' && d.reference?.uri ? (
          <Shot uri={d.reference.uri} style={StyleSheet.absoluteFill} onZoom={setZoom} />
        ) : d.source === 'sketch' && (sketchSide === 'front' ? d.reference?.uri : d.reference?.backUri) ? (
          <Shot uri={(sketchSide === 'front' ? d.reference!.uri : d.reference!.backUri)!} style={StyleSheet.absoluteFill} onZoom={setZoom} />
        ) : (
          <View nativeID={`flat-${d.id}`} style={StyleSheet.absoluteFill}><FlatPreview spec={d.spec} side={sketchSide} uid={`ws-${d.id}`} /></View>
        )}
        <View style={[st.badge, { backgroundColor: 'rgba(20,18,31,0.72)' }]}>
          <T style={{ color: '#fff', fontSize: 11, fontFamily: look.bodySemi }}>
            {current && !showSketch ? (fresh(view) ? 'AI image' : 'AI image of an earlier version') : current && d.source === 'upload' ? 'Your original photo' : d.source === 'sketch' && d.reference ? 'Your sketch' : current ? 'Design sketch' : `Design sketch${view !== 'front' && view !== 'back' ? ' (front shown)' : ''} — not generated yet`}
          </T>
        </View>
        {current ? (
          <Pressable onPress={() => setShowSketch((x) => !x)} style={[st.cmp, { backgroundColor: look.card, borderRadius: 999 }]}>
            <T style={{ fontSize: 12, fontFamily: look.bodySemi, color: look.ink }}>{showSketch ? 'Show AI image' : d.source === 'upload' ? 'Compare with original' : 'Compare with sketch'}</T>
          </Pressable>
        ) : null}
      </View>
      <View style={st.tools}>
        <Tool look={look} icon="undo" label="Undo" disabled={!d.past.length} onPress={() => st8.undo(d.id)} />
        <Tool look={look} icon="redo" label="Redo" disabled={!d.future.length} onPress={() => st8.redo(d.id)} />
        <Tool look={look} icon="bookmark_border" label="Save" onPress={save} />
        <Tool look={look} icon="content_copy" label="Duplicate" onPress={() => { const c = st8.duplicate(d.id); if (c) { toast('Copy made'); router.push({ pathname: '/create/design', params: { id: c.id } }); } }} />
        <Tool look={look} icon="file_download" label="Download" onPress={download} />
        <Tool look={look} icon="tune" label="Edit parts" onPress={() => router.push({ pathname: '/create/build', params: { w: d.world, id: d.id } })} />
      </View>
    </View>
  );

  return (
    <Screen bg={look.bg} header={<BackHeader title={d.name} sub={describeSpec(d.spec)} />}
      footer={(
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn look={look} title="Results" kind="line" icon="grid_view" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/create/results', params: { id: d.id } })} />
          <Btn look={look} title="TRY ON MY DESIGN" kind={d.world === 'genz' ? 'pop' : 'solid'} icon="accessibility_new" style={{ flex: 1.8 }}
            onPress={() => router.push({ pathname: '/create/tryon', params: { id: d.id } })} testID="tryon-open" />
        </View>
      )}>
      <View style={[{ gap: 16, marginTop: 8 }, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <View style={wide ? { flex: 1.1 } : null}>{viewer}</View>

        <View style={wide ? { flex: 1 } : null}>
          {/* 1. generate */}
          <View style={card(look)}>
            {!front ? (
              <>
                <Eyebrow look={look}>Step 1</Eyebrow>
                <H look={look} size={20} style={{ marginTop: 2 }}>Make the AI photo</H>
                <P look={look} style={{ marginTop: 4 }}>
                  {firstKind === 'sketch_convert' ? 'Your sketch is the guide, so the dress keeps your outline and details.' : firstKind === 'redesign' ? 'Your photo is the reference; the changes you asked for are applied to it.' : 'A realistic front view of this exact design.'}
                </P>
                <SetupNote look={look} text={setupNote(status, featureFor(firstKind))} />
                <CostConfirm look={look} price={STUDIO_PRICES[firstKind]} what="Front view" pay={pay} setPay={setPay} disabled={!canFirst} />
                <Btn look={look} title={busy ? 'Starting…' : canFirst ? `Generate design · ${rupee(STUDIO_PRICES[firstKind])}` : 'Needs configuration'} icon="photo_camera"
                  style={{ marginTop: 10 }} disabled={!canFirst || busy || runningFor('front')} onPress={generateFront} testID="gen-front" />
                {gen === '1' && !canFirst ? <P look={look} style={{ fontSize: 12, marginTop: 8 }}>Your design is saved. You can keep editing it, and make the photo once the engine is connected.</P> : null}
              </>
            ) : (
              <>
                <Eyebrow look={look}>More angles</Eyebrow>
                <H look={look} size={20} style={{ marginTop: 2 }}>See it from every side</H>
                <P look={look} style={{ marginTop: 4 }}>Each view is made from your front image with the same design, so colours, fabric and details stay the same. Pick only the ones you want.</P>
                <View style={st.wrap}>
                  {[...ALL_VIEWS.filter((v) => v !== 'front'), 'closeup' as ViewKey].map((v) => (
                    <Pill key={v} look={look} label={`${VIEW_LABEL[v]}${fresh(v) ? ' ✓' : runningFor(v) ? ' …' : ''}`} on={extra.includes(v)} onPress={() => setExtra((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]))} />
                  ))}
                </View>
                {!fresh('front') ? <P look={look} style={{ fontSize: 12, marginTop: 8, color: '#8A5A00' }}>You changed the design after the front image was made. Update the front first (chat below) so new angles match.</P> : null}
                <SetupNote look={look} text={setupNote(status, 'angles')} />
                {toMake.length ? <CostConfirm look={look} price={viewsTotal} what={`${toMake.length} extra view${toMake.length > 1 ? 's' : ''}`} pay={pay} setPay={setPay} disabled={!canAngles} /> : null}
                <Btn look={look} title={toMake.length ? (canAngles ? `Generate ${toMake.length} view${toMake.length > 1 ? 's' : ''} · ${rupee(viewsTotal)}` : 'Needs configuration') : 'Picked views are ready'}
                  style={{ marginTop: 10 }} disabled={!toMake.length || !canAngles || busy} onPress={generateViews} testID="gen-views" />
              </>
            )}
            <PendingRows d={d} look={look} target="design" />
          </View>

          {/* 2. assistant */}
          <View style={[card(look), { marginTop: 14 }]}>
            <Eyebrow look={look}>Design assistant</Eyebrow>
            <H look={look} size={20} style={{ marginTop: 2 }}>Change anything</H>
            <P look={look} style={{ marginTop: 4 }}>Only the part you name changes. Everything else stays as it is.</P>
            <ScrollView style={{ maxHeight: 260, marginTop: 10 }} contentContainerStyle={{ gap: 6 }}>
              {d.chat.slice(-12).map((l, i) => (
                <View key={i} style={[st.bubble, { alignSelf: l.who === 'me' ? 'flex-end' : 'flex-start', backgroundColor: l.who === 'me' ? look.ink : look.panel, borderRadius: look.r === 6 ? 6 : 16 }]}>
                  <T style={{ fontSize: 13, lineHeight: 18, color: l.who === 'me' ? look.bg : look.ink, fontFamily: look.body }}>{l.text}</T>
                </View>
              ))}
            </ScrollView>
            {offer ? (
              <View style={[st.offer, { borderColor: look.accent, borderRadius: look.rSm }]}>
                <P look={look} sub={false} style={{ fontSize: 13 }}>{offer.all ? `Make a new version of the photo? ${rupee(STUDIO_PRICES.ai_design)}` : `Apply this change to the front photo? ${rupee(STUDIO_PRICES.design_edit)}`} — taken only when it starts, refunded if it fails.</P>
                <SetupNote look={look} text={setupNote(status, offer.all ? 'describe' : 'edit')} />
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <Btn look={look} small kind="line" title="Not now" onPress={() => setOffer(null)} />
                  <Btn look={look} small title={offer.all ? 'Make new version' : 'Apply to photo'} disabled={busy || !(offer.all ? canFirst : canEdit)} onPress={() => applyToPhoto(offer.instruction, offer.all)} />
                </View>
              </View>
            ) : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 10 }}>
              {QUICK.map((q) => <Pill key={q} look={look} label={q} onPress={() => send(q)} />)}
            </ScrollView>
            <View style={[st.inputRow, { borderColor: look.line, borderRadius: look.r === 6 ? 6 : 999 }]}>
              <TextInput value={msg} onChangeText={setMsg} placeholder="e.g. add puff sleeves in mesh" placeholderTextColor={look.sub} maxLength={300}
                onSubmitEditing={() => send(msg)} style={[st.input, { color: look.ink, fontFamily: look.body }]} testID="assistant-input" />
              <Pressable onPress={() => send(msg)} style={[st.sendBtn, { backgroundColor: look.accent }]} accessibilityLabel="Send"><Icon name="arrow_upward" color="#fff" size={18} /></Pressable>
            </View>
          </View>

          <P look={look} style={{ fontSize: 12, marginTop: 14 }}>AI images show how the design could look. They are not a sewing pattern and do not show exact fit.</P>
        </View>
      </View>
      <Zoom uri={zoom} onClose={() => setZoom(null)} />
    </Screen>
  );
}

function Tool({ look, icon, label, onPress, disabled }: { look: Look; icon: string; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={[st.tool, { opacity: disabled ? 0.35 : 1 }]}>
      <View style={[st.toolIcon, { backgroundColor: look.panel, borderRadius: look.r === 6 ? 6 : 14 }]}><Icon name={icon} size={20} color={look.ink} /></View>
      <T style={{ fontSize: 11, color: look.ink, fontFamily: look.body, marginTop: 3 }}>{label}</T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  stage: { marginTop: 10, aspectRatio: 0.78, overflow: 'hidden', width: '100%', maxHeight: Platform.OS === 'web' ? 760 : undefined },
  badge: { position: 'absolute', left: 10, bottom: 10, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999 },
  cmp: { position: 'absolute', right: 10, top: 10, paddingHorizontal: 11, paddingVertical: 6 },
  tools: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  tool: { alignItems: 'center', flex: 1 },
  toolIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  bubble: { maxWidth: '88%', paddingHorizontal: 12, paddingVertical: 8 },
  offer: { borderWidth: 1.2, padding: 10, marginTop: 10 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, marginTop: 10, paddingLeft: 12, paddingRight: 4, paddingVertical: 4 },
  input: { flex: 1, fontSize: 14, paddingVertical: 8 },
  sendBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
