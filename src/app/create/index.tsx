/**
 * Create Your Dream Outfit — the AI Fashion Studio home.
 * Two separate worlds (Gen Z and Classic), four ways to start, trends, fabrics and the user's designs.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BackHeader, Screen, T, toast, useColumns } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { GENZ } from '@/theme';
import { recommendations } from '@/studio/ai/spec';
import { World, WORLD_INFO } from '@/studio/ai/catalog';
import { setupNote, useStudioStatus } from '@/studio/ai/engine';
import { FlatPreview } from '@/studio/ai/FlatPreview';
import { useStudio } from '@/studio/ai/store';
import { Eyebrow, H, LOOKS, P, Section, SetupNote, Shot } from '@/studio/ai/ui';

const MODES = [
  { key: 'describe', icon: 'chat', title: 'Describe my dress', sub: 'Type it the way you would say it' },
  { key: 'build', icon: 'dashboard_customize', title: 'Build my dress', sub: 'Pick neckline, sleeves, fabric and more' },
  { key: 'sketch', icon: 'draw', title: 'Sketch my dress', sub: 'Draw it, we turn it into a dress' },
  { key: 'upload', icon: 'add_photo_alternate', title: 'Upload and redesign', sub: 'Start from a photo or a screenshot' },
] as const;

export default function CreateHome() {
  const params = useLocalSearchParams<{ w?: string }>();
  const [world, setWorld] = useState<World>(params.w === 'classic' || params.w === 'genz' ? params.w : GENZ ? 'genz' : 'classic');
  const look = LOOKS[world];
  const status = useStudioStatus();
  const designs = useStudio((s) => s.designs);
  const remove = useStudio((s) => s.remove);
  const duplicate = useStudio((s) => s.duplicate);
  const mine = useMemo(() => designs.filter((d) => d.world === world), [designs, world]);
  const cols = useColumns(160, 4);
  const w = `${100 / cols - 2.5}%` as unknown as number;
  const info = WORLD_INFO[world];
  const go = (path: string, extra: Record<string, string> = {}) => router.push({ pathname: path as never, params: { w: world, ...extra } });

  return (
    <Screen bg={look.bg} header={<BackHeader title="Create Your Dream Outfit" sub="AI Fashion Studio" />}>
      {/* the two worlds */}
      <View style={[st.switch, { backgroundColor: look.panel, borderRadius: look.r === 6 ? 6 : 999 }]}>
        {(['genz', 'classic'] as const).map((k) => (
          <Pressable key={k} onPress={() => setWorld(k)} accessibilityRole="tab" accessibilityState={{ selected: world === k }}
            style={[st.switchItem, { borderRadius: look.r === 6 ? 4 : 999 }, world === k && { backgroundColor: LOOKS[k].ink }]} testID={`world-${k}`}>
            <T style={{ fontFamily: LOOKS[k].bodySemi, fontSize: 14, color: world === k ? LOOKS[k].bg : look.ink }}>{k === 'genz' ? 'Gen Z Fashion' : 'Classic Fashion'}</T>
          </Pressable>
        ))}
      </View>

      <View style={[st.hero, { backgroundColor: world === 'genz' ? look.accent : look.ink, borderRadius: look.r }]}>
        <Eyebrow look={look} color={world === 'genz' ? look.pop : look.accent2}>{info.name}</Eyebrow>
        <H look={look} size={world === 'genz' ? 34 : 38} style={{ color: '#FFFFFF', marginTop: 6 }}>
          {world === 'genz' ? 'Make the outfit nobody else has.' : 'Design something timeless.'}
        </H>
        <P look={look} style={{ color: 'rgba(255,255,255,0.82)', marginTop: 8 }}>{info.tagline} Describe it, build it, sketch it or start from a photo, then see it on you from every side.</P>
        <View style={[st.heroArt, { borderRadius: look.rSm }]} pointerEvents="none">
          <FlatPreview uid={`hero-${world}`} spec={world === 'genz'
            ? { world, garment: 'Mini dress', neckline: 'Asymmetric', sleeves: 'One long sleeve', silhouette: 'Layered', length: 'Mini', colour: 'black', colour2: 'silver', fabric: 'Satin', details: ['Chains'] }
            : { world, garment: 'Anarkali', neckline: 'Sweetheart', sleeves: 'Full sleeve', silhouette: 'Fit and flare', length: 'Floor length', colour: 'maroon', colour2: 'gold', fabric: 'Georgette', details: ['Embroidery'] }} />
        </View>
      </View>

      <SetupNote look={look} text={setupNote(status, 'describe')} />

      <Section look={look} eyebrow="Start" title="How do you want to create?">
        <View style={st.grid}>
          {MODES.map((m) => (
            <Pressable key={m.key} onPress={() => go(`/create/${m.key}`)} testID={`mode-${m.key}`}
              style={({ pressed }) => [st.mode, { width: w, backgroundColor: look.card, borderColor: look.line, borderRadius: look.r }, pressed && { opacity: 0.85 }]}>
              <View style={[st.modeIcon, { backgroundColor: world === 'genz' ? look.pop : look.pop, borderRadius: look.r === 6 ? 4 : 14 }]}><Icon name={m.icon} size={22} color={look.ink} /></View>
              <T style={{ fontFamily: look.head, fontSize: 16, color: look.ink, marginTop: 10 }}>{m.title}</T>
              <P look={look} style={{ fontSize: 13, marginTop: 2 }}>{m.sub}</P>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section look={look} eyebrow={world === 'genz' ? 'Aesthetics' : 'Collections'} title={world === 'genz' ? 'Pick a vibe' : 'Browse by category'}>
        <View style={st.chips}>
          {recommendations(world).map((a) => (
            <Pressable key={a.id} onPress={() => go('/create/build', { a: a.id })} style={[st.aes, { backgroundColor: look.panel, borderRadius: look.r === 6 ? 4 : 16 }]}>
              <T style={{ fontFamily: look.bodySemi, fontSize: 14, color: look.ink }}>{a.name}</T>
              <P look={look} style={{ fontSize: 12 }}>{a.subs.slice(0, 2).join(' · ')}</P>
            </Pressable>
          ))}
        </View>
      </Section>

      <View style={[st.grid, { marginTop: 18 }]}>
        {world === 'genz' ? (
          <Pressable onPress={() => go('/create/trends')} style={[st.wide, { backgroundColor: look.ink, borderRadius: look.r }]}>
            <Icon name="trending_up" color={look.pop} />
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: look.head, fontSize: 16, color: '#fff' }}>Trend discovery</T>
              <P look={look} style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>Outfit ideas, colour combos and new shapes. Tap one to make it yours.</P>
            </View>
            <Icon name="chevron_right" color="#fff" />
          </Pressable>
        ) : null}
        <Pressable onPress={() => go('/create/fabrics')} style={[st.wide, { backgroundColor: look.panel, borderRadius: look.r }]}>
          <Icon name="texture" color={look.accent} />
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: look.head, fontSize: 16, color: look.ink }}>Fabric studio</T>
            <P look={look} style={{ fontSize: 13 }}>Satin, silk, denim, organza and more, or upload your own fabric.</P>
          </View>
          <Icon name="chevron_right" color={look.ink} />
        </Pressable>
      </View>

      {mine.length ? (
        <Section look={look} eyebrow={`${mine.length} saved on this device`} title="My designs">
          <View style={st.grid}>
            {mine.map((d) => {
              const front = d.renders.front;
              return (
                <View key={d.id} style={[st.mine, { width: w, backgroundColor: look.card, borderColor: look.line, borderRadius: look.r }]}>
                  <Pressable onPress={() => router.push({ pathname: '/create/design', params: { id: d.id } })} style={[st.thumb, { backgroundColor: look.panel, borderRadius: look.rSm }]}>
                    {front ? <Shot uri={front.uri} assetId={front.assetId} fit="cover" style={StyleSheet.absoluteFill} /> : <FlatPreview spec={d.spec} uid={`mine-${d.id}`} />}
                  </Pressable>
                  <T style={{ fontFamily: look.bodySemi, fontSize: 14, color: look.ink, marginTop: 8 }} numberOfLines={1}>{d.name}</T>
                  <View style={st.row}>
                    <Pressable onPress={() => { const c = duplicate(d.id); if (c) toast('Copy made'); }}><T style={[st.link, { color: look.accent }]}>Duplicate</T></Pressable>
                    <Pressable onPress={() => { remove(d.id); toast('Deleted from this device'); }}><T style={[st.link, { color: look.sub }]}>Delete</T></Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        </Section>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  switch: { flexDirection: 'row', padding: 4, marginTop: 10, alignSelf: 'stretch' },
  switchItem: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  hero: { marginTop: 14, padding: 20, overflow: 'hidden', minHeight: 240, paddingRight: 150 },
  heroArt: { position: 'absolute', right: -6, top: 12, bottom: 12, width: 150, opacity: 0.95 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  mode: { minWidth: 150, flexGrow: 1, padding: 14, borderWidth: 1 },
  modeIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  aes: { paddingHorizontal: 12, paddingVertical: 10, minWidth: 140, flexGrow: 1, maxWidth: 260 },
  wide: { flexGrow: 1, flexBasis: 280, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  mine: { minWidth: 150, flexGrow: 0, padding: 10, borderWidth: 1 },
  thumb: { aspectRatio: 0.78, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: 14, marginTop: 6 },
  link: { fontSize: 13, fontFamily: 'DMSans_600SemiBold' },
});
