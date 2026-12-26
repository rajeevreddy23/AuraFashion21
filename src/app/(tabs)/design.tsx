import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { BW, colors, EDGE, fonts, GENZ, radius, sticker } from '@/theme';
import { AtelierHero, AtelierSection, HeroBtn } from '@/components/atelier';
import { Row, Screen, Segmented, T, toast, useColumns } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { TopBar } from '@/components/shop';
import { useApp } from '@/store/useApp';
import { PLANS } from '@/config/pricing';
import { templateSpec } from '@/sketch/garment';
import { GridPaper } from '@/sketch/PartCanvas';
import { frameBox } from '@/sketch/pathBox';
import { Category, garmentBox, GARMENTS, garmentById, partsOf } from '@/sketch/partsPlan';
import { SketchArt } from '@/sketch/SketchArt';
import { rid, useLibrary } from '@/sketch/store';
import { SketchDoc, SketchView } from '@/sketch/types';

const ago = (t: number) => {
  const h = (Date.now() - t) / 3600e3;
  if (h < 1) return 'just now';
  if (h < 24) return `${Math.round(h)}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : d < 7 ? `${d}d ago` : `${Math.round(d / 7)}w ago`;
};

/** Flat CAD drawing of a garment on grid paper (no model figure). */
function FlatArt({ view, uid }: { view: SketchView; uid: string }) {
  const box = garmentBox(view.garment, 'front');
  const f = frameBox(box ?? { x: 120, y: 40, w: 360, h: 740 }, 0.8, 0.1);
  const vb = `${f.x} ${f.y} ${f.w} ${f.h}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <GridPaper frame={f} uid={`${uid}-gp`} />
      <View style={StyleSheet.absoluteFill}><SketchArt view={view} uid={uid} side="front" background="none" viewBox={vb} /></View>
    </View>
  );
}

const STEPS = [
  { n: '1', t: 'Pick a garment', s: 'Traditional or Gen-Z' },
  { n: '2', t: 'Draw each part', s: 'Blouse, sleeves, skirt, pallu…' },
  { n: '3', t: 'Combine', s: 'Parts join into the outfit' },
  { n: '4', t: 'See it real', s: 'AI photo, then try it on you' },
];

export default function DesignHome() {
  const plan = useApp((s) => s.plan);
  const sketches = useLibrary((s) => s.sketches);
  const upsert = useLibrary((s) => s.upsert);
  const remove = useLibrary((s) => s.remove);
  const [cat, setCat] = useState<Category>('traditional');
  const cols = useColumns(150, 5);
  const list = GARMENTS.filter((g) => g.cat === cat && !g.hidden);
  const mine = useMemo(() => sketches.filter((d) => d.kind), [sketches]);
  const flats = useMemo(() => Object.fromEntries(GARMENTS.map((g) => [g.id, { garment: { ...templateSpec(g.template), ...g.patch, template: g.template }, showGarment: true, layers: [] } as SketchView])), []);

  const start = (gid: string) => router.push({ pathname: '/studio/design2d', params: { g: gid, t: Date.now() } });
  const open = (d: SketchDoc) => router.push({ pathname: '/studio/design2d', params: { id: d.id } });
  const duplicate = (d: SketchDoc) => {
    const copy: SketchDoc = { ...JSON.parse(JSON.stringify(d)), id: rid(), name: `${d.name} copy`, serverId: undefined, version: undefined, renders: [] };
    upsert(copy);
    toast('Copy saved to your designs');
  };
  const w = `${100 / cols - 2.2}%` as unknown as number;

  return (
    <Screen header={<TopBar title="Studio" />}>
      <AtelierHero
        eyebrow="AURA Studios"
        title="Design your own outfit"
        sub="Draw every part of a garment on its own sheet, combine the parts, then see it as a real photo and on your own picture."
      >
        <Row gap={10} style={{ marginTop: 18, flexWrap: 'wrap' }}>
          <HeroBtn title="Start a saree" icon="draw" onPress={() => start('saree')} style={{ flexGrow: 1 }} />
          <HeroBtn title="Start a hoodie" icon="draw" ghost onPress={() => start('hoodie')} style={{ flexGrow: 1 }} />
        </Row>
      </AtelierHero>

      <Pressable onPress={() => router.push('/create')} style={({ pressed }) => [st.ai, pressed && { opacity: 0.9 }]} accessibilityRole="button" testID="open-ai-studio">
        <View style={{ flex: 1 }}>
          <T style={st.aiEyebrow}>New · AI Fashion Studio</T>
          <T style={st.aiTitle}>Create Your Dream Outfit</T>
          <T style={st.aiSub}>Describe it, build it, sketch it or upload a photo. Then try it on from the front, back and sides.</T>
        </View>
        <Icon name="arrow_forward" size={22} color="#FFFFFF" />
      </Pressable>

      <View style={st.steps}>
        {STEPS.map((x) => (
          <View key={x.n} style={st.step}>
            <View style={st.stepNo}><T style={st.stepNoText}>{x.n}</T></View>
            <T style={st.stepT}>{x.t}</T>
            <T style={st.stepS}>{x.s}</T>
          </View>
        ))}
      </View>

      <AtelierSection eyebrow="Begin" title="Pick a garment" />
      <Segmented value={cat} onChange={setCat} items={[{ key: 'traditional', label: 'Traditional' }, { key: 'genz', label: 'Gen-Z' }]} />
      <View style={[st.grid, { marginTop: 12 }]}>
        {list.map((g) => (
          <Pressable key={g.id} onPress={() => start(g.id)} style={({ pressed }) => [st.card, { width: w }, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={`Design a ${g.name}`}>
            <View style={st.art}><FlatArt view={flats[g.id]} uid={`tpl-${g.id}`} /></View>
            <View style={{ padding: 10 }}>
              <T style={st.name} numberOfLines={1}>{g.name}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{partsOf(flats[g.id].garment, 'front').length} parts to draw</T>
            </View>
          </Pressable>
        ))}
      </View>

      {mine.length ? (
        <>
          <AtelierSection eyebrow={`${mine.length} ${mine.length === 1 ? 'design' : 'designs'}`} title="My designs" />
          <View style={st.grid}>
            {mine.map((d) => (
              <View key={d.id} style={[st.card, { width: w }]}>
                <Pressable onPress={() => open(d)} style={st.art} accessibilityLabel={`Open ${d.name}`}><FlatArt view={d.views.front} uid={`my-${d.id}`} /></Pressable>
                <View style={{ padding: 10 }}>
                  <T style={st.name} numberOfLines={1}>{d.name}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>{garmentById(d.kind)?.name ?? 'Design'} · {ago(d.updatedAt)}</T>
                  <View style={st.btns}>
                    <Pressable onPress={() => open(d)} style={st.btn}><T style={st.btnText}>Open</T></Pressable>
                    <Pressable onPress={() => duplicate(d)} style={st.btn}><T style={st.btnText}>Duplicate</T></Pressable>
                    <Pressable onPress={() => { remove(d.id); toast('Design deleted from this device'); }} style={st.btn}><T style={st.btnText}>Delete</T></Pressable>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Pressable onPress={() => router.push('/studio/pro')} style={st.planCard}>
        <Icon name="polyline" size={22} color={colors.onSurface} />
        <View style={{ flex: 1 }}>
          <T v="titleSm">Pro tools</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>Pattern CAD, tech pack, colourways and more.</T>
        </View>
        <Icon name="chevron_right" color={colors.onSurface} />
      </Pressable>
      <Pressable onPress={() => router.push('/wallet')} style={[st.planCard, { marginTop: 10 }]}>
        <Icon name="workspace_premium" size={22} color={colors.onSurface} />
        <View style={{ flex: 1 }}>
          <T v="titleSm">Plan: {PLANS.find((p) => p.id === plan)?.name}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>Drawing is free. You pay only for a realistic photo or a try-on.</T>
        </View>
        <Icon name="chevron_right" color={colors.onSurface} />
      </Pressable>
    </Screen>
  );
}

const st = StyleSheet.create({
  ai: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.xl, backgroundColor: GENZ ? '#5B2EFF' : '#6E1622', ...(GENZ ? null : { borderWidth: 1, borderColor: 'rgba(201,205,212,0.35)' }) },
  aiEyebrow: { fontFamily: fonts.bodySemi, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: GENZ ? '#C8F53B' : '#E2D6D8' },
  aiTitle: { fontFamily: GENZ ? fonts.head : fonts.serif, fontSize: GENZ ? 20 : 26, color: '#FFFFFF', marginTop: 4 },
  aiSub: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.85)', marginTop: 4 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  step: { flexGrow: 1, flexBasis: '45%', minWidth: 140, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
  stepNo: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.onSurface, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  stepNoText: { color: colors.surface, fontFamily: fonts.bodyBold, fontSize: 11 },
  stepT: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.onSurface },
  stepS: { fontFamily: fonts.body, fontSize: 12, color: colors.onSurfaceVariant, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { minWidth: 140, flexGrow: 0, backgroundColor: colors.surfaceLowest, borderRadius: radius.xl, borderWidth: BW, borderColor: GENZ ? EDGE : colors.hairline, overflow: 'hidden', ...sticker(3) },
  art: { aspectRatio: 0.8, backgroundColor: '#FBFAF8', margin: 8, marginBottom: 0, borderRadius: 14, overflow: 'hidden' },
  name: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.onSurface },
  btns: { flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' },
  btn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.outlineVariant },
  btnText: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.onSurface },
  planCard: { marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.outlineVariant },
});
