import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'jpeg-js';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Check, Chip, LabeledSlider, Notice, Row, Screen, T, Tag, toast } from '@/components/ui';
import { useApp } from '@/store/useApp';
import { jpegBytes } from '@/studio/tilePicker';
import { bytesToB64 } from '@/studio/tiles';
import { bodyFromPhoto, BodyEstimate, patternFromPhoto, PatternRead, segment, type Mask, type Rgba } from '@/studio/photoAI';
import { NECK, SIL, SLEEVE } from '@/studio/designAssistant';
import { visionPattern, type VisionRead } from '@/services/integrations';
import type { Body, Design } from '@/studio/model';

type Mode = 'body' | 'pattern';
interface Shot { uri: string; img: Rgba; mask: Mask; jpeg: Uint8Array }

async function choose(camera: boolean): Promise<Shot | null> {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) { toast('Camera permission needed'); return null; }
  }
  const fn = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const r = await fn({ mediaTypes: ['images'], quality: 0.85, exif: false });
  if (r.canceled || !r.assets[0]) return null;
  const jpeg = await jpegBytes(r.assets[0].uri);
  const dec = decode(jpeg, { useTArray: true, formatAsRGBA: true, maxResolutionInMP: 40 });
  const img = { w: dec.width, h: dec.height, data: dec.data };
  return { uri: r.assets[0].uri, img, mask: segment(img), jpeg };
}

const BODY_ROWS: { k: keyof Body; label: string }[] = [
  { k: 'bust', label: 'Bust' }, { k: 'underbust', label: 'Underbust' }, { k: 'waist', label: 'Waist' }, { k: 'hip', label: 'Hip' }, { k: 'shoulder', label: 'Shoulder' }, { k: 'height', label: 'Height' },
];

/** Photo tools — body measurements from photos, and a dress photo read into the pattern. Runs on the phone. */
export default function PhotoTools() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'pattern' ? 'pattern' : 'body');
  return (
    <Screen header={<BackHeader title="Photo tools" sub="Measurements and patterns from photos" />}>
      <Row gap={8} style={{ marginTop: 4 }}>
        <Chip label="Body from photo" icon="accessibility_new" active={mode === 'body'} onPress={() => setMode('body')} />
        <Chip label="Photo to pattern" icon="checkroom" active={mode === 'pattern'} onPress={() => setMode('pattern')} />
      </Row>
      {mode === 'body' ? <BodyTool /> : <PatternTool />}
    </Screen>
  );
}

function PhotoBox({ shot, hint, onCamera, onGallery, busy }: { shot: Shot | null; hint: string; onCamera: () => void; onGallery: () => void; busy: boolean }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={st.drop}>
        {shot ? <Image source={{ uri: shot.uri }} style={st.img} resizeMode="contain" /> : <T v="bodySm" color={colors.onSurfaceVariant} style={{ textAlign: 'center' }}>{hint}</T>}
      </View>
      <Row gap={8}>
        <Button title="Camera" icon="photo_camera" small style={{ flex: 1 }} loading={busy} onPress={onCamera} />
        <Button title="Gallery" icon="photo_library" small kind="outline" style={{ flex: 1 }} onPress={onGallery} />
      </Row>
    </View>
  );
}

function BodyTool() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [front, setFront] = useState<Shot | null>(null);
  const [side, setSide] = useState<Shot | null>(null);
  const [height, setHeight] = useState(d.body.height);
  const [res, setRes] = useState<BodyEstimate | null>(null);
  const [busy, setBusy] = useState<'' | 'front' | 'side'>('');

  const get = async (which: 'front' | 'side', camera: boolean) => {
    try {
      setBusy(which);
      const s = await choose(camera);
      if (!s) return;
      if (which === 'front') setFront(s); else setSide(s);
      setRes(null);
    } catch {
      toast('Could not read this photo — try a JPG or PNG');
    } finally { setBusy(''); }
  };
  const run = () => {
    if (!front) return;
    const r = bodyFromPhoto(front.mask, height, side?.mask);
    if (!r) return toast('Could not find a whole person in the photo — use a plain wall behind you');
    setRes(r);
  };
  const apply = () => {
    if (!res) return;
    update((x) => { Object.assign(x.body, res.body); });
    toast('Avatar measurements updated');
  };

  return (
    <View style={{ gap: 14, marginTop: 14 }}>
      <Notice tone="gold" icon="photo_camera" text="Stand against a plain wall in fitted clothes, arms slightly away from the body, whole body in the frame. Photos stay on your phone." />
      <T v="eyebrow" color={colors.onSurfaceVariant}>Front photo</T>
      <PhotoBox shot={front} hint="Front, facing the camera, camera at waist height" busy={busy === 'front'} onCamera={() => get('front', true)} onGallery={() => get('front', false)} />
      <T v="eyebrow" color={colors.onSurfaceVariant}>Side photo (optional, more accurate)</T>
      <PhotoBox shot={side} hint="Turn 90° to the side, same distance" busy={busy === 'side'} onCamera={() => get('side', true)} onGallery={() => get('side', false)} />
      <LabeledSlider label="Your height" value={height} display={`${height} cm`} min={120} max={210} step={1} onChange={setHeight} hint="Height sets the scale of the photo" />
      <Button title="Measure from photo" icon="straighten" disabled={!front} onPress={run} />
      {res ? (
        <View style={{ gap: 10 }}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Tag label={res.confidence === 'good' ? 'Good read' : 'Rough read'} />
            <Tag label={side ? 'Front + side' : 'Front only'} />
          </Row>
          <View style={st.table}>
            <Row style={st.tr}><T v="labelMd" style={{ flex: 1 }}>Measure</T><T v="labelMd" style={st.num}>Now</T><T v="labelMd" style={st.num}>Photo</T></Row>
            {BODY_ROWS.map(({ k, label }) => (
              <Row key={k} style={st.tr}>
                <T v="bodyMd" style={{ flex: 1 }}>{label}</T>
                <T v="bodyMd" style={st.num}>{d.body[k]}</T>
                <T v="titleSm" style={st.num}>{res.body[k] ?? '—'}</T>
              </Row>
            ))}
          </View>
          {res.warnings.map((w) => <T key={w} v="bodySm" color={colors.onSurfaceVariant}>• {w}</T>)}
          <Button title="Use these on my avatar" kind="gold" iconRight="arrow_forward" onPress={apply} />
          <T v="bodySm" color={colors.onSurfaceVariant}>Photo measuring is an estimate (about ±3–5 cm). For stitching, check bust, waist and hip with a tape.</T>
        </View>
      ) : null}
    </View>
  );
}

interface Change { id: string; label: string; detail: string; apply: (x: Design) => void }

function PatternTool() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [shot, setShot] = useState<Shot | null>(null);
  const [full, setFull] = useState(true);
  const [read, setRead] = useState<PatternRead | null>(null);
  const [ai, setAi] = useState<VisionRead | null>(null);
  const [busy, setBusy] = useState(false);
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [askAi, setAskAi] = useState(false);

  const get = async (camera: boolean) => {
    try {
      setBusy(true);
      const s = await choose(camera);
      if (s) { setShot(s); setRead(null); setAi(null); }
    } catch { toast('Could not read this photo — try a JPG or PNG'); } finally { setBusy(false); }
  };
  const run = async () => {
    if (!shot) return;
    setBusy(true);
    try {
      const r = patternFromPhoto(shot.img, shot.mask, d, full);
      setRead(r);
      const v = askAi ? await visionPattern('data:image/jpeg;base64,' + bytesToB64(shot.jpeg)) : null;
      setAi(v);
      if (!r && !v) toast('Could not find the garment — use a plain background');
      setOff({});
    } finally { setBusy(false); }
  };

  const changes: Change[] = [];
  const type = ai?.type ?? read?.type;
  if (type) changes.push({ id: 'type', label: 'Garment', detail: type, apply: (x) => { x.type = type; } });
  const sil = ai?.silhouette ?? read?.silhouette;
  if (sil) {
    const kalis = ai?.kaliCount ?? SIL[sil].kalis;
    changes.push({ id: 'sil', label: 'Skirt shape', detail: `${sil}, ${kalis} panels`, apply: (x) => { x.pattern.flare = SIL[sil].flare; x.pattern.kaliCount = kalis; } });
  }
  const skirtLen = ai?.skirtLengthRatio && full ? Math.round(ai.skirtLengthRatio * d.body.height) : read?.pattern.skirtLength;
  if (skirtLen) changes.push({ id: 'len', label: 'Skirt length', detail: `${skirtLen} cm (now ${d.pattern.skirtLength})`, apply: (x) => { x.pattern.skirtLength = skirtLen; } });
  if (read?.pattern.blouseLength) { const bl = read.pattern.blouseLength; changes.push({ id: 'blen', label: 'Blouse length', detail: `${bl} cm (now ${d.pattern.blouseLength})`, apply: (x) => { x.pattern.blouseLength = bl; } }); }
  if (ai?.sleeve) { const sv = ai.sleeve; changes.push({ id: 'sleeve', label: 'Sleeve', detail: `${sv} (${SLEEVE[sv]} cm)`, apply: (x) => { x.pattern.sleeveLength = SLEEVE[sv]; } }); }
  if (ai?.neckline) { const nk = ai.neckline; changes.push({ id: 'neck', label: 'Neckline', detail: `${nk} (${NECK[nk][0]} cm front)`, apply: (x) => { [x.pattern.neckDepthFront, x.pattern.neckDepthBack] = NECK[nk]; } }); }
  const top = read?.colors.top ?? ai?.colour, bottom = read?.colors.bottom ?? ai?.colour;
  if (top && bottom) changes.push({ id: 'col', label: 'Colours', detail: `${top} / ${bottom}`, apply: (x) => { x.fabrics.blouse = { ...x.fabrics.blouse, color: top }; x.fabrics.skirt = { ...x.fabrics.skirt, color: bottom }; } });
  const border = read?.colors.border ?? ai?.accent;
  if (border) changes.push({ id: 'border', label: 'Border / zari', detail: border, apply: (x) => { x.fabrics.skirt = { ...x.fabrics.skirt, zari: border }; x.fabrics.blouse = { ...x.fabrics.blouse, zari: border }; } });

  const apply = () => {
    const on = changes.filter((c) => !off[c.id]);
    if (!on.length) return;
    update((x) => { on.forEach((c) => c.apply(x)); });
    toast(`${on.length} change${on.length > 1 ? 's' : ''} applied to the pattern`);
  };

  return (
    <View style={{ gap: 14, marginTop: 14 }}>
      <Notice tone="gold" icon="checkroom" text="Use a front photo of the dress on a model, mannequin or hanger, on a plain background. The shape is read on your phone; tick the AI reader for sleeve and neckline too." />
      <PhotoBox shot={shot} hint="Front view of the dress" busy={busy} onCamera={() => get(true)} onGallery={() => get(false)} />
      <Check checked={full} onPress={() => setFull(!full)} label="The photo shows a whole person or mannequin (head to feet)" />
      <Check checked={askAi} onPress={() => setAskAi(!askAi)} label="Also ask the AI vision reader for sleeve, neckline and work (₹6 from your wallet when AI is live; free on the phone otherwise)" />
      <Button title="Read the pattern" icon="auto_awesome" disabled={!shot} loading={busy} onPress={run} />
      {read || ai ? (
        <View style={{ gap: 10 }}>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {read ? <Tag label="Shape read on phone" /> : null}
            {ai ? <Tag label="AI vision read" /> : null}
          </Row>
          {changes.map((c) => (
            <Check key={c.id} checked={!off[c.id]} onPress={() => setOff({ ...off, [c.id]: !off[c.id] })}>
              <View style={{ flex: 1 }}>
                <T v="titleSm">{c.label}</T>
                <Row gap={6} style={{ alignItems: 'center' }}>
                  {/^#[0-9A-F]{6}/.test(c.detail) ? c.detail.split(' / ').map((h) => <View key={h} style={[st.sw, { backgroundColor: h }]} />) : null}
                  <T v="bodySm" color={colors.onSurfaceVariant}>{c.detail}</T>
                </Row>
              </View>
            </Check>
          ))}
          {[...(read?.notes ?? []), ...(ai?.notes ? [ai.notes] : [])].map((n) => <T key={n} v="bodySm" color={colors.onSurfaceVariant}>• {n}</T>)}
          <Button title="Apply to my pattern" kind="gold" iconRight="arrow_forward" onPress={apply} />
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  drop: { height: 220, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outline, alignItems: 'center', justifyContent: 'center', padding: 16, overflow: 'hidden', backgroundColor: colors.surfaceLow },
  img: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  table: { borderRadius: radius.lg, backgroundColor: colors.surfaceLow, padding: 8 },
  tr: { paddingVertical: 6, paddingHorizontal: 6, alignItems: 'center' },
  num: { width: 64, textAlign: 'right' },
  sw: { width: 16, height: 16, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
});
