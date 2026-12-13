import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Line, Path } from 'react-native-svg';
import { colors, fonts, radius } from '@/theme';
import { AtelierHero, AtelierSection, HeroBtn, ToolTile, atelierGrid } from '@/components/atelier';
import { GROUPS } from '@/studio/toolCatalog';
import { Button, Field, Row, Screen, Segmented, T, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { TopBar } from '@/components/shop';
import { TEMPLATES } from '@/data/mock';
import { useApp } from '@/store/useApp';
import { Design, GarmentType } from '@/studio/model';
import { PLANS, rupee, STUDIO_UNLOCK_PRICE } from '@/config/pricing';
import { SketchHome } from '@/sketch/SketchHome';
import { DrawHome } from '@/sketch/DrawHome';

const ago = (t: number) => {
  const h = (Date.now() - t) / 3600e3;
  if (h < 1) return 'just now';
  if (h < 24) return `${Math.round(h)}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : d < 7 ? `${d}d ago` : `${Math.round(d / 7)}w ago`;
};

/** Small swatch preview of a design (colour blocks of skirt / blouse / dupatta). */
function DesignThumb({ d }: { d: Design }) {
  return (
    <View style={{ height: 150, backgroundColor: colors.surfaceLow, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10 }}>
      <View style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: d.fabrics.blouse.color, marginBottom: 2 }} />
      {d.type !== 'blouse' ? (
        <View style={{ width: 0, height: 0, borderLeftWidth: 44 + d.pattern.flare * 20, borderRightWidth: 44 + d.pattern.flare * 20, borderBottomWidth: 80, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: d.fabrics.skirt.color }} />
      ) : null}
      <View style={{ position: 'absolute', right: 26, top: 30, width: 18, height: 96, borderRadius: 6, backgroundColor: d.fabrics.dupatta.color, opacity: 0.55, transform: [{ rotate: '8deg' }] }} />
    </View>
  );
}

export default function DesignHome() {
  const designs = useApp((s) => s.designs);
  const createDesign = useApp((s) => s.createDesign);
  const setActive = useApp((s) => s.setActiveDesign);
  const startTryOn = useApp((s) => s.startTryOn);
  const price = useApp((s) => s.prices.design.price);
  const plan = useApp((s) => s.plan);
  const [tab, setTab] = useState<'2d' | 'draw' | '3d' | 'ai'>('2d');
  const [prompt, setPrompt] = useState('');

  const openNew = (type: GarmentType, name: string) => {
    if (plan === 'free' && designs.length >= 3 + 4) return toast('Free plan: upgrade to save more designs');
    createDesign(type, name);
    router.push(tab === '3d' ? '/studio/drape' : '/studio/pattern');
  };
  const edit = (d: Design) => {
    setActive(d.id);
    router.push(d.type === 'saree' || d.type === 'blouse' ? '/studio/pattern' : '/studio/drape');
  };
  const tryOn = (d: Design) => {
    setActive(d.id);
    startTryOn({ mode: 'design', designId: d.id });
    router.push('/tryon/upload');
  };

  const count = GROUPS.reduce((n, g) => n + g.tools.length, 0);
  const startPrimary = () => (tab === '2d' ? router.push({ pathname: '/studio/sketch', params: { template: 'lehenga', t: Date.now() } }) : tab === 'draw' ? router.push({ pathname: '/studio/sketch', params: { template: 'custom', figure: 'female', draw: '1', t: Date.now() } }) : openNew('lehenga', 'Untitled Lehenga'));

  return (
    <Screen header={<TopBar title="Studio" />}>
      <AtelierHero
        eyebrow="The Dressmate atelier"
        title="Design Studio"
        sub="Sketch it, cut the pattern, drape real cloth on a real body and hand a tailor a finished tech pack, all from one garment."
        stats={[{ v: `${count}`, l: 'Pro tools' }, { v: '20', l: 'Fabrics' }, { v: '3D', l: 'Live cloth' }]}
      >
        <Row gap={10} style={{ marginTop: 18, flexWrap: 'wrap' }}>
          <HeroBtn title="Open 3D studio" icon="view_in_ar" onPress={() => openNew('lehenga', 'Untitled Lehenga')} style={{ flexGrow: 1 }} />
          <HeroBtn title="Sketch in 2D" icon="draw" ghost onPress={() => router.push({ pathname: '/studio/sketch', params: { template: 'lehenga', t: Date.now() } })} style={{ flexGrow: 1 }} />
        </Row>
      </AtelierHero>

      <AtelierSection eyebrow="Begin" title="Start a new piece" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
        {TEMPLATES.map((t) => (
          <Pressable key={t.id} style={({ pressed }) => [st.tpl, { transform: [{ scale: pressed ? 0.98 : 1 }] }]} onPress={() => openNew(t.id as GarmentType, `New ${t.name}`)} accessibilityRole="button" accessibilityLabel={`New ${t.name}`}>
            <View style={st.tplImg}>
              <Silhouette kind={t.id} />
              {t.threeD ? <T style={st.tplMark}>3D</T> : null}
            </View>
            <T style={{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 22, marginTop: 10, color: colors.onSurface }}>{t.name}</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>{t.meta}</T>
          </Pressable>
        ))}
      </ScrollView>

      <AtelierSection eyebrow="Workspace" title="How do you want to work?" />
      <Segmented
        value={tab}
        onChange={setTab}
        items={[
          { key: '2d', label: '2D' },
          { key: 'draw', label: 'Draw' },
          { key: '3d', label: '3D' },
          { key: 'ai', label: 'AI' },
        ]}
      />
      <View style={st.modeCard}>
        <T v="titleLg">{tab === 'ai' ? 'Describe it, AI drafts it' : tab === 'draw' ? 'A blank board on a real figure' : tab === '2d' ? 'Sketch and style every part' : 'Pattern pieces on a 3D body'}</T>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>
          {tab === 'ai' ? 'Write what you want. Dressmate drafts the 2D pattern and the 3D drape for you to refine.' : tab === 'draw' ? 'Draw freehand on a woman or man model, then turn it into a pattern.' : tab === '2d' ? 'Draw it, choose necklines, sleeves and borders, then make it real.' : 'Live cloth physics, fit heatmap and motion, like a pro 3D studio.'}
        </T>
        {tab === 'ai' ? (
          <View style={{ marginTop: 14, gap: 10 }}>
            <Field placeholder="e.g. Rani pink lehenga, 10 kali, sweetheart blouse" value={prompt} onChangeText={setPrompt} icon="auto_awesome" />
            <Button
              title="Generate draft"
              iconRight="arrow_forward"
              onPress={() => {
                const p = prompt.toLowerCase();
                const type: GarmentType = p.includes('saree') ? 'saree' : p.includes('gown') ? 'gown' : p.includes('blouse') ? 'blouse' : 'lehenga';
                createDesign(type, prompt.trim() ? prompt.trim().slice(0, 40) : 'AI Draft');
                const kali = p.match(/(\d+)\s*kali/);
                useApp.getState().updateDesign((d) => {
                  if (kali) d.pattern.kaliCount = Math.min(24, Math.max(4, +kali[1]));
                  if (p.includes('pink')) d.fabrics.skirt.color = '#C2185B';
                  if (p.includes('red') || p.includes('crimson')) d.fabrics.skirt.color = '#9E1B32';
                  if (p.includes('green') || p.includes('emerald')) d.fabrics.skirt.color = '#0B5D3F';
                  if (p.includes('blue') || p.includes('peacock')) d.fabrics.skirt.color = '#0F5E6B';
                  if (p.includes('flare')) d.pattern.flare = 0.9;
                }, false);
                router.push('/studio/drape');
              }}
            />
          </View>
        ) : (
          <Button title={tab === 'draw' ? 'Start drawing' : tab === '3d' ? 'Open 3D studio' : 'Start designing'} iconRight="arrow_forward" style={{ alignSelf: 'flex-start', marginTop: 14 }} onPress={startPrimary} />
        )}
      </View>

      {tab === 'draw' ? <DrawHome /> : tab === '2d' ? <SketchHome /> : null}

      <AtelierSection eyebrow="Professional" title="The pro toolkit" action={`All ${count}`} onAction={() => router.push('/studio/pro')} />
      <View style={atelierGrid}>
        {FEATURED.map((f, i) => (
          <ToolTile key={f.href} icon={f.icon} title={f.title} sub={f.sub} badge={f.badge} dark={i === 0} onPress={() => router.push(f.href as never)} />
        ))}
      </View>

      {designs.length ? (
        <>
          <AtelierSection eyebrow={`${designs.length} ${designs.length === 1 ? 'piece' : 'pieces'}`} title="Your designs" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {designs.map((d) => (
              <View key={d.id} style={st.draft}>
                <View>
                  <DesignThumb d={d} />
                  <T style={st.draftMark}>{d.type === 'saree' || d.type === 'blouse' ? '2D' : '3D'}</T>
                </View>
                <View style={{ padding: 12 }}>
                  <T style={{ fontFamily: fonts.serif, fontSize: 18, lineHeight: 21, color: colors.onSurface }} numberOfLines={1}>{d.name}</T>
                  <T v="bodySm" color={colors.onSurfaceVariant}>Edited {ago(d.updatedAt)}</T>
                  <Row gap={6} style={{ marginTop: 10 }}>
                    <Button title="Edit" kind="outline" small style={{ flex: 1 }} onPress={() => edit(d)} />
                    <Button title="Try on" kind="primary" small style={{ flex: 1 }} onPress={() => tryOn(d)} />
                  </Row>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Pressable onPress={() => router.push('/wallet')} style={st.planCard}>
        <Icon name="workspace_premium" size={24} color={colors.onSurface} />
        <View style={{ flex: 1 }}>
          <T v="titleSm">Plan: {PLANS.find((p) => p.id === plan)?.name}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>2D studio is free. Pay per realistic render or try-on. Advanced 3D tools {rupee(STUDIO_UNLOCK_PRICE)} once.</T>
        </View>
        <Icon name="chevron_right" color={colors.onSurface} />
      </Pressable>
    </Screen>
  );
}

/** Featured studio tools on the home page (the full list lives in Pro Studio). */
const FEATURED: { icon: string; title: string; sub: string; href: string; badge?: string }[] = [
  { icon: 'view_in_ar', title: '3D drape studio', sub: 'Live cloth, motion, layers', href: '/studio/drape' },
  { icon: 'polyline', title: 'Pattern CAD', sub: 'Points, curves, notches, sewing', href: '/studio/cad' },
  { icon: 'accessibility_new', title: 'Avatar', sub: 'Real body, skin, hair, size', href: '/studio/avatar' },
  { icon: 'auto_awesome', title: 'Stylist notes', sub: 'A stylist’s read, one-tap fixes', href: '/studio/stylist', badge: 'New' },
  { icon: 'layers', title: 'Layer a look', sub: 'Mix pieces, drape in 3D', href: '/studio/layers', badge: 'New' },
  { icon: 'checkroom', title: 'Outfit fit check', sub: 'Pieces together on one body', href: '/studio/outfit', badge: 'New' },
  { icon: 'dashboard', title: 'Mood board', sub: 'Photos, colour story, notes', href: '/studio/moodboard', badge: 'New' },
  { icon: 'compare', title: 'Compare versions', sub: 'Side by side, cost and fit', href: '/studio/compare', badge: 'New' },
  { icon: 'eco', title: 'Impact report', sub: 'Carbon, water, greener swaps', href: '/studio/impact', badge: 'New' },
  { icon: 'view_module', title: 'Collection planner', sub: 'Line sheet and buy plan', href: '/studio/collection', badge: 'New' },
  { icon: 'assignment', title: 'Tech pack', sub: 'Measures, BOM, cost, PDF', href: '/studio/techpack' },
];

/** Fine line drawing of each garment for the template cards. */
function Silhouette({ kind }: { kind: string }) {
  const c = colors.onSurface;
  const d =
    kind === 'saree'
      ? 'M50 14 C44 14 42 20 42 24 L38 44 C36 60 34 80 30 112 L70 112 C68 86 66 62 62 44 L58 24 C58 20 56 14 50 14 Z M58 24 C66 30 72 44 74 60 L70 112'
      : kind === 'blouse'
      ? 'M38 22 C42 30 58 30 62 22 L76 28 L80 50 L70 52 L68 74 L32 74 L30 52 L20 50 L24 28 Z'
      : kind === 'gown'
      ? 'M42 16 C44 26 56 26 58 16 L62 18 L60 44 C60 50 58 52 58 54 C66 74 74 94 80 114 L20 114 C26 94 34 74 42 54 C42 52 40 50 40 44 L38 18 Z'
      : 'M40 16 C43 24 57 24 60 16 L64 18 L62 40 L38 40 L36 18 Z M38 46 L62 46 C70 70 78 92 84 114 L16 114 C22 92 30 70 38 46 Z';
  return (
    <Svg width={84} height={112} viewBox="0 0 100 124">
      <Path d={d} fill="none" stroke={c} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
      <Line x1={50} y1={4} x2={50} y2={10} stroke={c} strokeWidth={1} />
    </Svg>
  );
}

const st = StyleSheet.create({
  tpl: { width: 136 },
  tplImg: { height: 172, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceLow, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.outlineVariant },
  tplMark: { position: 'absolute', top: 10, right: 10, fontFamily: fonts.bodySemi, fontSize: 9, letterSpacing: 1.4, color: colors.onSurface, borderWidth: 1, borderColor: colors.onSurface, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 },
  modeCard: { marginTop: 12, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: colors.surfaceLowest },
  draft: { width: '48%', flexGrow: 1, minWidth: 150, backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, overflow: 'hidden' },
  draftMark: { position: 'absolute', top: 8, left: 8, fontFamily: fonts.bodySemi, fontSize: 9, letterSpacing: 1.4, color: '#fff', backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  planCard: { marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.outlineVariant },
});
