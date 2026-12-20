/**
 * Fabric & Material Studio: a visual fabric library, your own fabric or print photos, fabric combinations,
 * print placement and texture. With a design open, a choice can be applied to its AI photo.
 */
import React, { useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import Svg, { Defs, Path, Pattern, Rect, Circle } from 'react-native-svg';
import { BackHeader, Screen, T, toast, useColumns } from '@/components/ui';
import { Photo } from '@/components/Photo';
import { rupee } from '@/config/pricing';
import { DEMO } from '@/services/api';
import { garmentsApi } from '@/services/backend';
import { pickPhoto } from '@/services/photo';
import { newIdempotencyKey } from '@/services/security';
import { Fabric, FABRICS, World } from '@/studio/ai/catalog';
import { setupNote, startStudioJob, STUDIO_PRICES, useStudioStatus } from '@/studio/ai/engine';
import { PendingRows } from '@/studio/ai/PendingRows';
import { specKey, useDesign, useStudio } from '@/studio/ai/store';
import { Btn, card, CostConfirm, Eyebrow, H, LOOKS, P, Pill, SetupNote } from '@/studio/ai/ui';
import { GENZ } from '@/theme';

/** Real Dressmate catalogue photos that show each fabric (labelled with the piece). */
const SEEN_IN: Record<string, { img: string; piece: string }> = {
  satin: { img: 'ruffle-champagne-front', piece: 'Champagne Rose Ruffle Saree' }, silk: { img: 'purple-silk-front', piece: 'Royal Purple Zari Silk Saree' },
  velvet: { img: 'emerald-bridal-lehenga', piece: 'Emerald Bridal Lehenga' }, organza: { img: 'blossom-aur-002', piece: 'Blush Blossom Organza Saree' },
  georgette: { img: 'emerald-zardozi-front', piece: 'Emerald Zardozi Georgette Saree' }, sequin: { img: 'black-sequin-front', piece: 'Black Silver Sequin Saree' },
  denim: { img: 'drop-095-front', piece: 'Oxblood Patent Corset & Studded Cargo' }, mesh: { img: 'drop-003-front', piece: 'Sun Halter, Bandana Wrap & Flare Cargo' },
};
const SWATCH: Record<string, string> = { cotton: '#E9E4DA', chiffon: '#F2C9C4', lace: '#F4EFE6', linen: '#D9CCB4' };

function Swatch({ f }: { f: Fabric }) {
  const c = SWATCH[f.id] ?? '#DDD';
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <Pattern id={`sw-${f.id}`} patternUnits="userSpaceOnUse" width="8" height="8">
          <Rect width="8" height="8" fill={c} />
          {f.id === 'lace' ? <Circle cx="4" cy="4" r="2.6" fill="none" stroke="#C9BFAE" strokeWidth="0.8" /> : f.id === 'chiffon' ? <Path d="M0 4 Q2 2 4 4 T8 4" stroke="#fff" strokeWidth="0.6" fill="none" opacity={0.7} />
            : <Path d="M0 2 H8 M0 6 H8 M2 0 V8 M6 0 V8" stroke="#000" strokeOpacity={0.08} strokeWidth="0.9" />}
        </Pattern>
      </Defs>
      <Rect width="100" height="100" fill={`url(#sw-${f.id})`} />
    </Svg>
  );
}

const PLACEMENT = ['All over', 'Border only', 'Bodice only', 'Skirt only', 'Sleeves only'];
const TEXTURE = ['Smoother', 'More textured', 'More sheen', 'Matte finish', 'Softer drape', 'Crisper, more structure'];

export default function FabricStudio() {
  const p = useLocalSearchParams<{ w?: string; id?: string }>();
  const d = useDesign(p.id);
  const world: World = d?.world ?? (p.w === 'classic' || p.w === 'genz' ? p.w : GENZ ? 'genz' : 'classic');
  const look = LOOKS[world];
  const st8 = useStudio();
  const status = useStudioStatus();
  const all = useStudio((s) => s.designs);
  const designs = useMemo(() => all.filter((x) => x.world === world).slice(0, 8), [all, world]);
  const cols = useColumns(150, 4);
  const w = `${100 / cols - 2.5}%` as unknown as number;
  const [pick, setPick] = useState<Fabric | null>(null);
  const [second, setSecond] = useState<string>();
  const [place, setPlace] = useState<string>();
  const [tex, setTex] = useState<string>();
  const [own, setOwn] = useState<{ uri: string; assetId?: string; kind: 'fabric' | 'print' } | null>(null);
  const [pay, setPay] = useState<'wallet' | 'razorpay'>('wallet');
  const [busy, setBusy] = useState(false);
  const press = useRef<string | null>(null);
  const front = d?.renders.front;

  const instruction = () => {
    const bits: string[] = [];
    if (own) bits.push(own.kind === 'print' ? 'use exactly the print in this photo on the garment' : 'make the garment from exactly the fabric in this photo, same colour, weave and texture');
    if (pick) bits.push(second ? `make it in ${pick.name.toLowerCase()} combined with ${second.toLowerCase()}` : `change the fabric to ${pick.name.toLowerCase()} (${pick.look.toLowerCase()})`);
    if (place) bits.push(`place the print ${place.toLowerCase()}`);
    if (tex) bits.push(`make the fabric ${tex.toLowerCase()}`);
    return bits.join('; ');
  };
  const nextSpec = () => {
    if (!d) return null;
    const notes = [place && `print placement: ${place.toLowerCase()}`, tex && `texture: ${tex.toLowerCase()}`, own && (own.kind === 'print' ? 'custom uploaded print' : 'uses my own fabric photo')].filter(Boolean).join('; ');
    return { ...d.spec, fabric: pick?.name ?? d.spec.fabric, fabrics: pick && second ? [pick.name, second] : undefined, print: own?.kind === 'print' ? 'Custom uploaded print' : d.spec.print, notes: notes ? `${d.spec.notes ? d.spec.notes + '. ' : ''}${notes}`.slice(-160) : d.spec.notes } as typeof d.spec;
  };

  const upload = async (kind: 'fabric' | 'print') => {
    try {
      const u = await pickPhoto(false);
      if (!u) return;
      setOwn({ uri: u, kind });
      if (!DEMO) { setBusy(true); const r = await garmentsApi.uploadScreenshot(u); setOwn({ uri: u, assetId: r.assetId, kind }); }
    } catch (e) { toast((e as Error).message || 'Upload failed'); } finally { setBusy(false); }
  };

  const applyOnly = () => {
    const s = nextSpec();
    if (!d || !s) return;
    st8.setSpec(d.id, s);
    st8.say(d.id, { who: 'me', text: instruction() || 'Changed the fabric' });
    toast('Design updated. Open it to make new images.');
    router.back();
  };
  const applyToPhoto = () => {
    const s = nextSpec();
    if (!d || !s || busy) return;
    setBusy(true);
    press.current = press.current ?? newIdempotencyKey();
    (async () => {
      try {
        st8.setSpec(d.id, s);
        st8.say(d.id, { who: 'me', text: instruction() });
        // own fabric/print photo: that photo is the reference; otherwise edit the design's front photo
        const j = own?.assetId
          ? await startStudioJob('redesign', { source_asset_id: own.assetId, instruction: `This photo shows a ${own.kind}. ${instruction()}`, spec: s, design_id: d.serverId }, { pay, idemKey: press.current! })
          : await startStudioJob('design_edit', { source_asset_id: front!.assetId, instruction: instruction(), spec: s }, { pay, idemKey: press.current! });
        st8.addPending(d.id, { jobId: j.id, label: 'Front view with the new fabric', target: 'design', view: 'front', specKey: specKey(s), at: Date.now() });
        press.current = null;
        toast('Started. You can follow it here or in your design.');
      } catch (e) { toast((e as Error).message || 'Could not start'); } finally { setBusy(false); }
    })();
  };
  const kind = own?.assetId ? 'redesign' : 'design_edit';
  const can = own?.assetId ? !!status?.features.redesign : !!status?.features.edit;

  return (
    <Screen bg={look.bg} header={<BackHeader title="Fabric studio" sub={d ? `For ${d.name}` : 'Materials library'} />}>
      <Eyebrow look={look}>Fabric &amp; material</Eyebrow>
      <H look={look} style={{ marginTop: 4 }}>{d ? 'Change the fabric of your design' : 'Find the right fabric'}</H>
      {!d && designs.length ? (
        <View style={[st.row, { marginTop: 10 }]}>
          <P look={look} style={{ fontSize: 13 }}>Apply to:</P>
          {designs.map((x) => <Pill key={x.id} look={look} label={x.name} onPress={() => router.setParams({ id: x.id })} />)}
        </View>
      ) : null}

      <View style={[st.grid, { marginTop: 14 }]}>
        {FABRICS.map((f) => {
          const seen = SEEN_IN[f.id];
          const on = pick?.id === f.id;
          return (
            <Pressable key={f.id} onPress={() => setPick(on ? null : f)} style={[st.fab, { width: w, borderRadius: look.r, borderColor: on ? look.accent : look.line, borderWidth: on ? 2 : 1, backgroundColor: look.card }]}>
              <View style={[st.img, { borderRadius: look.rSm }]}>
                {seen ? <Photo src={seen.img} style={[StyleSheet.absoluteFill, { transform: [{ scale: 2.2 }] }]} /> : <Swatch f={f} />}
              </View>
              <T style={{ fontFamily: look.bodySemi, fontSize: 15, color: look.ink, marginTop: 8 }}>{f.name}</T>
              <P look={look} style={{ fontSize: 12 }}>{f.texture}. {f.look}.</P>
              <P look={look} style={{ fontSize: 11, marginTop: 4 }}>Colours: {f.colours.join(', ')}</P>
              <P look={look} style={{ fontSize: 11 }}>Good for: {f.suits.join(', ')}</P>
              {f.metres ? <P look={look} style={{ fontSize: 11 }}>About {f.metres}</P> : null}
              <P look={look} style={{ fontSize: 10, marginTop: 4, fontStyle: 'italic' }}>{seen ? `Close-up of ${seen.piece}` : 'Swatch illustration'}</P>
            </Pressable>
          );
        })}
      </View>

      <View style={[card(look), { marginTop: 16 }]}>
        <Eyebrow look={look}>Your own fabric</Eyebrow>
        <P look={look} style={{ marginTop: 4 }}>Upload a photo of a fabric or a print. The AI uses it on your design.</P>
        <View style={[st.row, { marginTop: 8 }]}>
          <Btn look={look} small icon="texture" title="Upload fabric photo" onPress={() => upload('fabric')} />
          <Btn look={look} small kind="line" icon="palette" title="Upload a print" onPress={() => upload('print')} />
        </View>
        {own ? <View style={[st.own, { borderRadius: look.rSm }]}><Image source={{ uri: own.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" /></View> : null}
      </View>

      <View style={[card(look), { marginTop: 14 }]}>
        <Eyebrow look={look}>Combine and adjust</Eyebrow>
        <T style={st.label}>Second fabric (combination)</T>
        <View style={st.row}><Pill look={look} label="None" on={!second} onPress={() => setSecond(undefined)} />{FABRICS.filter((f) => f.id !== pick?.id).map((f) => <Pill key={f.id} look={look} label={f.name} on={second === f.name} onPress={() => setSecond(f.name)} />)}</View>
        <T style={st.label}>Print placement</T>
        <View style={st.row}>{PLACEMENT.map((x) => <Pill key={x} look={look} label={x} on={place === x} onPress={() => setPlace(place === x ? undefined : x)} />)}</View>
        <T style={st.label}>Texture</T>
        <View style={st.row}>{TEXTURE.map((x) => <Pill key={x} look={look} label={x} on={tex === x} onPress={() => setTex(tex === x ? undefined : x)} />)}</View>
      </View>

      {d ? (
        <View style={[card(look), { marginTop: 14 }]}>
          <P look={look} sub={false}>{instruction() ? `Change: ${instruction()}.` : 'Pick a fabric, a photo or an adjustment above.'}</P>
          <Btn look={look} kind="line" small title="Update the design only (free)" style={{ marginTop: 10, alignSelf: 'flex-start' }} disabled={!instruction()} onPress={applyOnly} />
          {front || own?.assetId ? (
            <>
              <SetupNote look={look} text={setupNote(status, own?.assetId ? 'redesign' : 'edit')} />
              <CostConfirm look={look} price={STUDIO_PRICES[kind]} what="New front image" pay={pay} setPay={setPay} disabled={!can} />
              <Btn look={look} style={{ marginTop: 10 }} title={can ? `Apply to the photo · ${rupee(STUDIO_PRICES[kind])}` : 'Needs configuration'} disabled={!can || busy || !instruction()} onPress={applyToPhoto} />
            </>
          ) : <P look={look} style={{ fontSize: 12, marginTop: 8 }}>Make the design's AI photo first to see the fabric on it.</P>}
          <PendingRows d={d} look={look} target="design" />
        </View>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  fab: { minWidth: 150, flexGrow: 1, padding: 10 },
  img: { aspectRatio: 1.3, overflow: 'hidden', backgroundColor: '#EEE' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  own: { marginTop: 10, width: 140, height: 140, overflow: 'hidden' },
  label: { fontSize: 13, marginTop: 12, marginBottom: 6, fontFamily: 'DMSans_600SemiBold' },
});
