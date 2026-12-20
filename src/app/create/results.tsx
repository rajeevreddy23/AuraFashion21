/** Design results: every view, close-up, fabric and colour, the changes made, try-ons, and all export options. */
import React, { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, T, toast, useColumns } from '@/components/ui';
import { fabricById, hexOf, VIEW_LABEL, ViewKey, WORLD_INFO } from '@/studio/ai/catalog';
import { constructionNotes, designSheet, downloadAll, downloadView, shareDesign } from '@/studio/ai/exporter';
import { FlatPreview } from '@/studio/ai/FlatPreview';
import { describeSpec, SPEC_FIELDS } from '@/studio/ai/spec';
import { useDesign, useStudio } from '@/studio/ai/store';
import { Btn, card, Eyebrow, H, LOOKS, P, Section, Shot, Zoom } from '@/studio/ai/ui';

const ORDER: ViewKey[] = ['front', 'back', 'left', 'right', 'three_quarter_front', 'three_quarter_back', 'closeup'];

export default function Results() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDesign(id);
  const patch = useStudio((s) => s.patch);
  const [zoom, setZoom] = useState<string | null>(null);
  const [boutique, setBoutique] = useState(false);
  const cols = useColumns(170, 4);
  if (!d) return <Screen header={<BackHeader title="Results" />}><T style={{ marginTop: 20 }}>This design is not on this device.</T></Screen>;
  const look = LOOKS[d.world];
  const views = ORDER.filter((v) => d.renders[v]);
  const fab = fabricById(d.spec.fabric);
  const w = `${100 / cols - 2.5}%` as unknown as number;
  const run = (f: () => Promise<unknown>) => f().catch((e) => toast((e as Error).message || 'Could not export'));
  const size = d.size ?? {};
  const setSize = (k: 'bust' | 'waist' | 'hips' | 'length' | 'notes', v: string) => patch(d.id, { size: { ...size, [k]: v.slice(0, k === 'notes' ? 200 : 20) } });

  return (
    <Screen bg={look.bg} header={<BackHeader title="Design results" sub={d.name} />}>
      <Eyebrow look={look}>{WORLD_INFO[d.world].name}</Eyebrow>
      <H look={look} style={{ marginTop: 4 }}>{d.name}</H>
      <P look={look} style={{ marginTop: 6 }}>{describeSpec(d.spec)}.</P>

      <View style={[st.grid, { marginTop: 14 }]}>
        {views.length ? views.map((v) => (
          <View key={v} style={{ width: w, minWidth: 150, flexGrow: 1 }}>
            <View style={[st.tile, { backgroundColor: look.panel, borderRadius: look.rSm }]}><Shot uri={d.renders[v]!.uri} assetId={d.renders[v]!.assetId} style={StyleSheet.absoluteFill} onZoom={setZoom} /></View>
            <T style={{ fontFamily: look.bodySemi, fontSize: 13, color: look.ink, marginTop: 6 }}>{VIEW_LABEL[v]}</T>
          </View>
        )) : (
          <View style={[card(look), { flex: 1, flexDirection: 'row', gap: 12 }]}>
            <View style={{ width: 120, aspectRatio: 0.75, backgroundColor: look.panel, borderRadius: look.rSm, overflow: 'hidden' }}><FlatPreview spec={d.spec} uid={`res-${d.id}`} /></View>
            <View style={{ flex: 1 }}><P look={look}>No AI images yet. Make the front view in your design to fill this page.</P>
              <Btn look={look} small title="Open design" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/create/design', params: { id: d.id } })} /></View>
          </View>
        )}
      </View>

      <Section look={look} eyebrow="Details" title="Fabric and colour">
        <View style={card(look)}>
          <View style={st.row}>
            {[d.spec.colour, d.spec.colour2].filter(Boolean).map((c) => <View key={c} style={st.row}><View style={[st.sw, { backgroundColor: hexOf(c) }]} /><T style={{ color: look.ink }}>{c}</T></View>)}
          </View>
          {fab ? <P look={look} style={{ marginTop: 8 }}>{fab.name}: {fab.texture.toLowerCase()}, {fab.look.toLowerCase()}. Drape: {fab.drape}.</P> : d.spec.fabric ? <P look={look} style={{ marginTop: 8 }}>{d.spec.fabric}</P> : null}
          <View style={{ marginTop: 10, gap: 3 }}>
            {SPEC_FIELDS.filter((f) => d.spec[f.key] && (!Array.isArray(d.spec[f.key]) || (d.spec[f.key] as string[]).length)).map((f) => (
              <T key={f.key} style={{ fontSize: 13, color: look.sub }}><T style={{ fontSize: 13, color: look.ink, fontFamily: look.bodySemi }}>{f.label}: </T>{Array.isArray(d.spec[f.key]) ? (d.spec[f.key] as string[]).join(', ') : String(d.spec[f.key])}</T>
            ))}
          </View>
        </View>
      </Section>

      {d.chat.some((c) => c.who === 'me') ? (
        <Section look={look} eyebrow="History" title="Your changes">
          <View style={[card(look), { gap: 4 }]}>{d.chat.filter((c) => c.who === 'me').slice(-10).map((c, i) => <P key={i} look={look} sub={false} style={{ fontSize: 13 }}>• {c.text}</P>)}</View>
        </Section>
      ) : null}

      {d.tryons.some((t) => Object.keys(t.views).length) ? (
        <Section look={look} eyebrow="Try-on" title="On a model">
          <View style={st.grid}>
            {d.tryons.flatMap((t) => (Object.keys(t.views) as ViewKey[]).map((v) => (
              <View key={`${t.id}-${v}`} style={{ width: w, minWidth: 150, flexGrow: 1 }}>
                <View style={[st.tile, { backgroundColor: look.panel, borderRadius: look.rSm }]}><Shot uri={t.views[v]!.uri} assetId={t.views[v]!.assetId} style={StyleSheet.absoluteFill} onZoom={setZoom} /></View>
                <T style={{ fontSize: 12, color: look.sub, marginTop: 4 }}>{VIEW_LABEL[v]} · {t.label}</T>
              </View>
            )))}
          </View>
        </Section>
      ) : null}

      <Section look={look} eyebrow="Export" title="Save, download and share">
        <View style={[st.row, { flexWrap: 'wrap' }]}>
          <Btn look={look} small icon="file_download" title="Front preview" disabled={!d.renders.front} onPress={() => run(() => downloadView(d, 'front'))} />
          <Btn look={look} small icon="file_download" title="Back preview" disabled={!d.renders.back} onPress={() => run(() => downloadView(d, 'back'))} />
          <Btn look={look} small icon="collections" title="All angles" disabled={!views.length} onPress={() => run(() => downloadAll(d))} />
          <Btn look={look} small icon="description" title="Design sheet" onPress={() => run(() => designSheet(d))} />
          <Btn look={look} small kind="line" icon="share" title="Share" onPress={() => run(async () => { const r = await shareDesign(d); toast(r === 'copied' ? 'Description copied to share' : r ? 'Shared' : 'Sharing is not available here'); })} />
          <Btn look={look} small kind="soft" icon="checkroom" title="Open in My Designs" onPress={() => router.push({ pathname: '/create', params: { w: d.world } })} />
        </View>
      </Section>

      <Section look={look} eyebrow="For boutiques" title="Boutique reference sheet">
        <View style={card(look)}>
          <P look={look}>Add the measurements you know. They go on the sheet exactly as you type them. Nothing is calculated or guessed.</P>
          {!boutique ? <Btn look={look} small kind="line" title="Add measurements and notes" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={() => setBoutique(true)} /> : (
            <>
              <View style={[st.row, { flexWrap: 'wrap', marginTop: 10 }]}>
                {(['bust', 'waist', 'hips', 'length'] as const).map((k) => (
                  <View key={k} style={{ width: 120 }}>
                    <T style={{ fontSize: 12, color: look.sub }}>{k[0].toUpperCase() + k.slice(1)}</T>
                    <TextInput value={size[k] ?? ''} onChangeText={(v) => setSize(k, v)} placeholder="e.g. 34 in" placeholderTextColor={look.sub} style={[st.input, { borderColor: look.line, color: look.ink }]} />
                  </View>
                ))}
              </View>
              <TextInput value={size.notes ?? ''} onChangeText={(v) => setSize('notes', v)} multiline placeholder="Notes for the tailor" placeholderTextColor={look.sub} style={[st.input, { borderColor: look.line, color: look.ink, minHeight: 60, marginTop: 8 }]} />
            </>
          )}
          <T style={{ fontFamily: look.bodySemi, fontSize: 13, color: look.ink, marginTop: 12 }}>Construction notes</T>
          {constructionNotes(d).map((n) => <P key={n} look={look} style={{ fontSize: 13 }}>• {n}</P>)}
          {fab?.metres ? <P look={look} style={{ fontSize: 13, marginTop: 4 }}>Typical fabric: {fab.metres}. An estimate; the boutique confirms.</P> : null}
          <Btn look={look} small icon="description" title="Export boutique sheet" style={{ marginTop: 12, alignSelf: 'flex-start' }} onPress={() => run(() => designSheet(d, { boutique: true }))} />
          <Btn look={look} small kind="soft" icon="storefront" title="Ask a boutique to stitch it" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => router.push('/custom/request' as never)} />
        </View>
        <P look={look} style={{ fontSize: 12, marginTop: 10 }}>This sheet is a reference for a conversation with a tailor. An AI image is not a production-ready sewing pattern.</P>
      </Section>
      <Zoom uri={zoom} onClose={() => setZoom(null)} />
    </Screen>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { aspectRatio: 0.75, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sw: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  input: { borderWidth: 1, borderRadius: 8, padding: 8, marginTop: 4, fontSize: 14 },
});
