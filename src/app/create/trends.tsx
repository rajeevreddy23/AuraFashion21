/**
 * Gen Z Trend Discovery. No live trend numbers are shown: ideas are labelled as AI-generated inspiration, and photos
 * are real pieces from the Dressmate Gen-Z drop. Tap anything to start a design from it.
 */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { BackHeader, Screen, T, useColumns } from '@/components/ui';
import { Photo } from '@/components/Photo';
import { GENZ_DROP } from '@/data/genzDrop';
import { hexOf } from '@/studio/ai/catalog';
import { FlatPreview } from '@/studio/ai/FlatPreview';
import { DesignSpec } from '@/studio/ai/spec';
import { card, Eyebrow, H, LOOKS, P, Section } from '@/studio/ai/ui';

const look = LOOKS.genz;
const IDEAS: { title: string; text: string; spec: DesignSpec }[] = [
  { title: 'Chrome Y2K mini', text: 'Silver metallic Y2K mini dress with a halter neck, cut-outs at the waist and a layered mesh overskirt', spec: { world: 'genz', garment: 'Mini dress', neckline: 'Halter', sleeves: 'Sleeveless', silhouette: 'Layered', length: 'Mini', colour: 'silver', fabric: 'Satin', details: ['Cut-outs'] } },
  { title: 'Ribbon Korean co-ord', text: 'Powder blue Korean co-ord set with a cropped ribbon-tie blouse and a pleated mini skirt', spec: { world: 'genz', garment: 'Co-ord set', neckline: 'Square neck', sleeves: 'Puff sleeve', silhouette: 'Pleated', length: 'Mini', colour: 'baby blue', fabric: 'Cotton', details: ['Ribbons', 'Bows'] } },
  { title: 'Dark feminine corset midi', text: 'Wine velvet dark feminine corset midi dress with a sweetheart neckline, mesh sleeves and a lace-up back', spec: { world: 'genz', garment: 'Midi dress', neckline: 'Sweetheart', sleeves: 'Mesh sleeve', silhouette: 'Corset fit', length: 'Midi', colour: 'wine', fabric: 'Velvet', back: 'Lace-up back', details: ['Lace'] } },
  { title: 'Utility street dress', text: 'Olive streetwear utility dress, oversized, with cargo pockets, a front zip and silver chain details', spec: { world: 'genz', garment: 'Midi dress', neckline: 'High neck', sleeves: 'Cap sleeve', silhouette: 'Oversized', length: 'Above knee', colour: 'olive', fabric: 'Denim', details: ['Pockets', 'Zippers', 'Chains'] } },
  { title: 'Coquette lace babydoll', text: 'Blush pink coquette mini dress with lace trims, bow straps, puff sleeves and a frilled hem', spec: { world: 'genz', garment: 'Mini dress', neckline: 'Sweetheart', sleeves: 'Puff sleeve', silhouette: 'A-line', length: 'Mini', colour: 'blush pink', fabric: 'Chiffon', details: ['Lace', 'Bows', 'Frills'] } },
  { title: 'One-sleeve party', text: 'Black party dress with an asymmetric neckline, one long sleeve, a fitted waist, a short layered skirt and silver chains', spec: { world: 'genz', garment: 'Mini dress', neckline: 'Asymmetric', sleeves: 'One long sleeve', silhouette: 'Layered', length: 'Mini', colour: 'black', fabric: 'Satin', details: ['Chains'] } },
];
const COMBOS: [string, string, string][] = [
  ['butter yellow', 'chocolate', 'Butter and chocolate'], ['cherry red', 'black', 'Cherry and black'], ['lilac', 'silver', 'Lilac chrome'],
  ['sage', 'ivory', 'Sage and cream'], ['hot pink', 'olive', 'Pink and olive'], ['cobalt', 'white', 'Cobalt and white'],
];
const SHAPES = ['Bubble hem minis', 'Drop-waist dresses', 'Asymmetric one-shoulder', 'Sheer layered maxis', 'Corset over shirts', 'Balloon-sleeve tops'];
const SEASON = ['Winter party sparkle', 'New Year night-out', 'Festive fusion (on request)', 'Layered winter street'];

const start = (text: string) => router.push({ pathname: '/create/describe', params: { w: 'genz', text, src: 'trend' } });

export default function Trends() {
  const cols = useColumns(150, 5);
  const w = `${100 / cols - 2.5}%` as unknown as number;
  const drop = GENZ_DROP.filter((p) => !/saree|fusion/i.test(`${p.category} ${p.tags.join(' ')}`)).slice(0, 15);
  return (
    <Screen bg={look.bg} header={<BackHeader title="Trend discovery" sub="Gen Z Fashion Studio" />}>
      <Eyebrow look={look}>Inspiration</Eyebrow>
      <H look={look} style={{ marginTop: 4 }}>Find your next look</H>
      <View style={[st.note, { backgroundColor: look.panel, borderRadius: look.rSm }]}>
        <P look={look} style={{ fontSize: 12 }}>These are AI-generated inspiration ideas, not live trend data. Photos are real pieces from the Dressmate Gen-Z drop.</P>
      </View>

      <Section look={look} eyebrow="AI-generated inspiration" title="Outfit concepts">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {IDEAS.map((x, i) => (
            <Pressable key={x.title} onPress={() => start(x.text)} style={[card(look), { width: 200, padding: 10 }]}>
              <View style={{ height: 210, backgroundColor: look.panel, borderRadius: look.rSm, overflow: 'hidden' }} pointerEvents="none"><FlatPreview spec={x.spec} uid={`idea-${i}`} /></View>
              <T style={{ fontFamily: look.head, fontSize: 15, color: look.ink, marginTop: 8 }}>{x.title}</T>
              <P look={look} style={{ fontSize: 12 }} >{x.text}</P>
              <T style={{ fontFamily: look.bodySemi, fontSize: 12, color: look.accent, marginTop: 6 }}>Customise this</T>
            </Pressable>
          ))}
        </ScrollView>
      </Section>

      <Section look={look} eyebrow="Colour" title="Colour combinations">
        <View style={st.wrap}>
          {COMBOS.map(([a, b, n]) => (
            <Pressable key={n} onPress={() => start(`${a} and ${b} outfit`)} style={[st.combo, { borderColor: look.line, borderRadius: look.rSm }]}>
              <View style={{ flexDirection: 'row' }}><View style={[st.sw, { backgroundColor: hexOf(a) }]} /><View style={[st.sw, { backgroundColor: hexOf(b), marginLeft: -8 }]} /></View>
              <T style={{ fontSize: 13, color: look.ink, fontFamily: look.bodySemi }}>{n}</T>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section look={look} eyebrow="Shapes" title="New silhouette ideas">
        <View style={st.wrap}>{SHAPES.map((s) => <Pressable key={s} onPress={() => start(s)} style={[st.chip, { backgroundColor: look.panel }]}><T style={{ fontSize: 13, color: look.ink }}>{s}</T></Pressable>)}</View>
      </Section>
      <Section look={look} eyebrow="Season" title="December ideas">
        <View style={st.wrap}>{SEASON.map((s) => <Pressable key={s} onPress={() => start(s)} style={[st.chip, { backgroundColor: look.ink }]}><T style={{ fontSize: 13, color: '#fff' }}>{s}</T></Pressable>)}</View>
      </Section>

      <Section look={look} eyebrow="From the Gen-Z drop" title="Outfit combinations to remix">
        <View style={st.grid}>
          {drop.map((p) => (
            <Pressable key={p.id} onPress={() => start(`${p.title}. ${p.description ?? ''}`.slice(0, 300))} style={{ width: w, minWidth: 140, flexGrow: 1 }}>
              <Photo src={p.image} style={[st.photo, { borderRadius: look.rSm }]} />
              <T style={{ fontFamily: look.bodySemi, fontSize: 13, color: look.ink, marginTop: 6 }} numberOfLines={2}>{p.title}</T>
              <T style={{ fontSize: 12, color: look.accent, fontFamily: look.bodySemi }}>Remix it</T>
            </Pressable>
          ))}
        </View>
      </Section>
    </Screen>
  );
}

const st = StyleSheet.create({
  note: { padding: 10, marginTop: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  combo: { borderWidth: 1, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  sw: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#fff' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  photo: { aspectRatio: 0.75, overflow: 'hidden' },
});
