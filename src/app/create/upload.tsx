/** Upload & Transform: start from a Pinterest or Instagram screenshot, your own dress photo or a drawing. */
import React, { useState } from 'react';
import { Image, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, T, toast } from '@/components/ui';
import { GENZ } from '@/theme';
import { DEMO } from '@/services/api';
import { garmentsApi } from '@/services/backend';
import { pickPhoto } from '@/services/photo';
import { COLOURS, FABRICS, NECKLINES, SILHOUETTES, SLEEVES, World, WORLD_INFO } from '@/studio/ai/catalog';
import { mergeSpec, serverReadReference, useStudioStatus } from '@/studio/ai/engine';
import { DesignSpec, garmentsFor, SPEC_FIELDS } from '@/studio/ai/spec';
import { useStudio } from '@/studio/ai/store';
import { Btn, card, Eyebrow, H, LOOKS, P, Pill } from '@/studio/ai/ui';

type Action = 'recreate' | 'colour' | 'fabric' | 'sleeves' | 'neckline' | 'skirt' | 'details' | 'genz' | 'classic' | 'different';
const ACTIONS: { k: Action; label: string }[] = [
  { k: 'recreate', label: 'Recreate this design' }, { k: 'colour', label: 'Change its colour' }, { k: 'fabric', label: 'Change its fabric' },
  { k: 'sleeves', label: 'Change sleeves' }, { k: 'neckline', label: 'Change neckline' }, { k: 'skirt', label: 'Change skirt shape' },
  { k: 'details', label: 'Add or remove details' }, { k: 'genz', label: 'Convert to Gen Z style' }, { k: 'classic', label: 'Convert to Classic style' },
  { k: 'different', label: 'Create a completely different version' },
];

export default function UploadTransform() {
  const p = useLocalSearchParams<{ w?: string }>();
  const [world, setWorld] = useState<World>(p.w === 'classic' || p.w === 'genz' ? p.w : GENZ ? 'genz' : 'classic');
  const look = LOOKS[world];
  const status = useStudioStatus();
  const create = useStudio((s) => s.create);
  const [uri, setUri] = useState<string>();
  const [assetId, setAssetId] = useState<string>();
  const [seen, setSeen] = useState<Partial<DesignSpec> | null>(null);
  const [colours, setColours] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [garment, setGarment] = useState<string>();
  const [acts, setActs] = useState<Action[]>(['recreate']);
  const [to, setTo] = useState<{ colour?: string; fabric?: string; sleeves?: string; neckline?: string; skirt?: string; details?: string }>({});
  const [keep, setKeep] = useState(true);

  const pick = async (camera: boolean) => {
    try {
      const u = await pickPhoto(camera);
      if (!u) return;
      setUri(u); setSeen(null); setAssetId(undefined); setColours([]);
      if (DEMO) return;
      setBusy(true);
      const r = await garmentsApi.uploadScreenshot(u);
      setAssetId(r.assetId);
      setColours((r.analysis?.colours ?? []).slice(0, 4).map((c) => c.hex));
      if (r.assetId && status?.features.assistant) setSeen(await serverReadReference(r.assetId, world));
    } catch (e) { toast((e as Error).message || 'Could not read that photo'); } finally { setBusy(false); }
  };
  const toggle = (a: Action) => setActs((x) => {
    if (a === 'recreate' || a === 'different') return [a];
    const rest = x.filter((y) => y !== 'recreate' && y !== 'different' && !(a === 'genz' && y === 'classic') && !(a === 'classic' && y === 'genz'));
    return rest.includes(a) ? rest.filter((y) => y !== a) : [...rest, a];
  });

  const instruction = () => {
    const parts: string[] = [];
    for (const a of acts) {
      if (a === 'recreate') parts.push('Recreate this exact design as a clean studio photo');
      if (a === 'different') parts.push('Create a completely different, original design inspired by this one');
      if (a === 'colour' && to.colour) parts.push(`change the main colour to ${to.colour}`);
      if (a === 'fabric' && to.fabric) parts.push(`make it in ${to.fabric.toLowerCase()}`);
      if (a === 'sleeves' && to.sleeves) parts.push(`change the sleeves to ${to.sleeves.toLowerCase()}`);
      if (a === 'neckline' && to.neckline) parts.push(`change the neckline to ${to.neckline.toLowerCase()}`);
      if (a === 'skirt' && to.skirt) parts.push(`change the skirt to a ${to.skirt.toLowerCase()} shape`);
      if (a === 'details' && to.details) parts.push(to.details);
      if (a === 'genz') parts.push('restyle it as contemporary Gen Z fashion');
      if (a === 'classic') parts.push('restyle it as elegant classic fashion');
    }
    if (keep && !acts.includes('different')) parts.push('keep everything else from the original');
    return parts.join('; ').slice(0, 300);
  };

  const go = () => {
    if (!uri) return toast('Add a photo first');
    if (!DEMO && !assetId) return toast('Still uploading — one moment');
    const target: World = acts.includes('genz') ? 'genz' : acts.includes('classic') ? 'classic' : world;
    let spec: DesignSpec = mergeSpec({ world: target, garment: garment ?? (seen?.garment as string | undefined) ?? (target === 'genz' ? 'Mini dress' : 'Anarkali') }, seen);
    spec = { ...spec, world: target, colour: to.colour ?? spec.colour, fabric: to.fabric ?? spec.fabric, sleeves: to.sleeves ?? spec.sleeves, neckline: to.neckline ?? spec.neckline, silhouette: to.skirt ?? spec.silhouette, notes: instruction().slice(0, 160) };
    if (garment) spec.garment = garment;
    const d = create(target, 'upload', spec, { reference: { uri, assetId, keep }, chat: [{ who: 'me', text: instruction(), at: Date.now() }] });
    router.replace({ pathname: '/create/design', params: { id: d.id, gen: '1' } });
  };

  const box = (k: keyof typeof to, opts: string[]) => (
    <View style={st.wrap}>{opts.map((o) => <Pill key={o} look={look} label={o} on={to[k] === o} onPress={() => setTo((x) => ({ ...x, [k]: o }))} />)}</View>
  );

  return (
    <Screen bg={look.bg} header={<BackHeader title="Upload and redesign" sub={WORLD_INFO[world].name} />}
      footer={<Btn look={look} title="Continue to my design" icon="arrow_forward" disabled={!uri || busy} onPress={go} testID="upload-go" />}>
      <Eyebrow look={look}>Upload &amp; Transform</Eyebrow>
      <H look={look} style={{ marginTop: 4 }}>Start from a photo</H>
      <P look={look} style={{ marginTop: 6 }}>A Pinterest pin, an Instagram screenshot, your own dress, a boutique piece or a drawing on paper. Use photos you are allowed to use.</P>

      <View style={[st.photo, { backgroundColor: look.panel, borderRadius: look.r }]}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" /> : <P look={look}>No photo yet</P>}
      </View>
      <View style={[st.wrap, { marginTop: 10 }]}>
        <Btn look={look} small icon="photo_library" title={uri ? 'Choose another' : 'Choose a photo'} onPress={() => pick(false)} testID="upload-pick" />
        <Btn look={look} small kind="line" icon="photo_camera" title="Camera" onPress={() => pick(true)} />
      </View>

      {uri ? (
        <View style={[card(look), { marginTop: 14 }]}>
          <Eyebrow look={look}>What we see</Eyebrow>
          {busy ? <P look={look} style={{ marginTop: 6 }}>Reading the photo…</P> : seen ? (
            <View style={{ marginTop: 6, gap: 3 }}>
              {SPEC_FIELDS.filter((f) => seen[f.key]).map((f) => (
                <T key={f.key} style={{ fontSize: 13, color: look.sub }}><T style={{ fontSize: 13, color: look.ink, fontFamily: look.bodySemi }}>{f.label}: </T>{Array.isArray(seen[f.key]) ? (seen[f.key] as string[]).join(', ') : String(seen[f.key])}</T>
              ))}
            </View>
          ) : (
            <P look={look} style={{ marginTop: 6, fontSize: 13 }}>Automatic reading of the garment needs the AI assistant on the server. Tell us what it is below and the image engine reads the rest from the photo.</P>
          )}
          {colours.length ? (
            <View style={[st.wrap, { marginTop: 8 }]}>{colours.map((c) => <View key={c} style={[st.sw, { backgroundColor: c }]} />)}<P look={look} style={{ fontSize: 12 }}>main colours in the photo</P></View>
          ) : null}
          <T style={[st.label, { color: look.ink, fontFamily: look.bodySemi }]}>It is a…</T>
          <View style={st.wrap}>{[...garmentsFor('genz'), ...garmentsFor('classic')].filter((g, i, a) => a.findIndex((x) => x.name === g.name) === i).map((g) => <Pill key={g.id} look={look} label={g.name} on={garment === g.name} onPress={() => setGarment(g.name)} />)}</View>
        </View>
      ) : null}

      <View style={[card(look), { marginTop: 14 }]}>
        <Eyebrow look={look}>What should change?</Eyebrow>
        <View style={[st.wrap, { marginTop: 8 }]}>{ACTIONS.map((a) => <Pill key={a.k} look={look} label={a.label} on={acts.includes(a.k)} onPress={() => { toggle(a.k); if (a.k === 'genz' || a.k === 'classic') setWorld(a.k); }} />)}</View>
        {acts.includes('colour') ? <><T style={[st.label, { color: look.ink }]}>New colour</T><View style={st.wrap}>{COLOURS.map((c) => <Pill key={c.name} look={look} label={c.name} swatch={c.hex} on={to.colour === c.name} onPress={() => setTo((x) => ({ ...x, colour: c.name }))} />)}</View></> : null}
        {acts.includes('fabric') ? <><T style={[st.label, { color: look.ink }]}>New fabric</T>{box('fabric', FABRICS.map((f) => f.name))}</> : null}
        {acts.includes('sleeves') ? <><T style={[st.label, { color: look.ink }]}>New sleeves</T>{box('sleeves', SLEEVES.map((x) => x.name))}</> : null}
        {acts.includes('neckline') ? <><T style={[st.label, { color: look.ink }]}>New neckline</T>{box('neckline', NECKLINES.map((x) => x.name))}</> : null}
        {acts.includes('skirt') ? <><T style={[st.label, { color: look.ink }]}>New skirt shape</T>{box('skirt', SILHOUETTES.map((x) => x.name))}</> : null}
        {acts.includes('details') ? (
          <TextInput value={to.details ?? ''} onChangeText={(t) => setTo((x) => ({ ...x, details: t }))} maxLength={160} placeholder="e.g. add a bow at the back, remove the ruffles"
            placeholderTextColor={look.sub} style={[st.input, { borderColor: look.line, color: look.ink, borderRadius: look.rSm }]} />
        ) : null}
        <View style={[st.wrap, { marginTop: 12 }]}>
          <Pill look={look} label="Keep the rest of the original" on={keep} onPress={() => setKeep(true)} />
          <Pill look={look} label="Make it a new variation" on={!keep} onPress={() => setKeep(false)} />
        </View>
        <P look={look} style={{ fontSize: 12, marginTop: 8 }}>Instruction: {instruction() || 'pick at least one change'}</P>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  photo: { marginTop: 14, aspectRatio: 0.8, maxHeight: 460, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  sw: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  label: { fontSize: 13, marginTop: 12, marginBottom: 6, fontFamily: 'DMSans_600SemiBold' },
  input: { borderWidth: 1, padding: 10, marginTop: 8, fontSize: 14 },
});
