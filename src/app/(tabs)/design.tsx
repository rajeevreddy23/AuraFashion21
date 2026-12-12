import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, fonts, radius, shadow, gradients } from '@/theme';
import { Button, Field, Row, Screen, SectionHeader, Segmented, T, Tag, toast } from '@/components/ui';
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

  return (
    <Screen header={<TopBar title="Studio" />}>
      <Segmented
        style={{ marginTop: 4 }}
        value={tab}
        onChange={setTab}
        items={[
          { key: '2d', label: '2D Design' },
          { key: 'draw', label: 'Draw' },
          { key: '3d', label: '3D Modeling' },
          { key: 'ai', label: 'AI Assistant' },
        ]}
      />

      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.hero}>
        <View style={st.heroPill}>
          <Icon name="auto_awesome" size={13} color={colors.secondaryContainer} />
          <T v="labelMd" color={colors.secondaryContainer}>Studio Workspace</T>
        </View>
        <T style={{ fontFamily: fonts.serif, fontSize: 32, lineHeight: 36, color: '#FFFFFF', marginTop: 10 }}>Create Your Own Design</T>
        <T v="bodyMd" color="rgba(255,255,255,0.8)" style={{ marginTop: 4 }}>
          {tab === 'ai' ? 'Describe it — AI drafts the 2D pattern & 3D drape for you' : tab === 'draw' ? 'Your own blank board — draw it freehand on a woman or man model' : tab === '2d' ? 'Draw it, style every component, then make it real' : 'Pattern pieces, drape physics and fit in 3D'}
        </T>
        {tab === 'ai' ? (
          <View style={{ marginTop: 14, gap: 10 }}>
            <Field placeholder="e.g. Rani pink lehenga, 10 kali, sweetheart blouse" value={prompt} onChangeText={setPrompt} icon="auto_awesome" />
            <Button
              title="Generate Draft"
              kind="gold"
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
            <T v="labelSm" color="rgba(255,255,255,0.7)">Connect the AI design API later in services/api.ts — this demo parses colour, kali count and garment type.</T>
          </View>
        ) : (
          <Button title={tab === 'draw' ? 'Start Drawing' : 'Start Designing'} kind="gold" iconRight="arrow_forward" style={{ alignSelf: 'flex-start', marginTop: 16 }} onPress={() => (tab === '2d' ? router.push({ pathname: '/studio/sketch', params: { template: 'lehenga', t: Date.now() } }) : tab === 'draw' ? router.push({ pathname: '/studio/sketch', params: { template: 'custom', figure: 'female', draw: '1', t: Date.now() } }) : openNew('lehenga', 'Untitled Lehenga'))} />
        )}
      </LinearGradient>

      {tab === 'draw' ? <DrawHome /> : tab === '2d' ? <SketchHome /> : (
        <>
      <SectionHeader title="Or Use Template" action="See All" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {TEMPLATES.map((t) => (
            <Pressable key={t.id} style={st.tpl} onPress={() => openNew(t.id as GarmentType, `New ${t.name}`)}>
              <View style={[st.tplImg, { backgroundColor: colors.surfaceLow }]}>
                <Icon name={t.id === 'blouse' ? 'styler' : 'checkroom'} size={40} color="rgba(138,106,53,0.45)" />
                {t.threeD ? <Tag label="3D Ready" color="#fff" bg={colors.primary} style={{ position: 'absolute', top: 8, left: 8 }} /> : null}
              </View>
              <T v="titleSm" style={{ marginTop: 8 }}>{t.name}</T>
              <T v="bodySm" color={colors.onSurfaceVariant}>{t.meta}</T>
            </Pressable>
          ))}
        </ScrollView>
  
        <SectionHeader title="Recent Designs" sub={`${designs.length} drafts`} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {designs.map((d) => (
            <View key={d.id} style={st.draft}>
              <View>
                <DesignThumb d={d} />
                <Tag label={d.type === 'saree' || d.type === 'blouse' ? '2D Pattern' : '3D Draft'} color="#fff" bg="rgba(0,0,0,0.55)" style={{ position: 'absolute', top: 8, left: 8 }} />
              </View>
              <View style={{ padding: 10 }}>
                <T v="titleSm" numberOfLines={1}>{d.name}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>Edited {ago(d.updatedAt)}</T>
                <Row gap={6} style={{ marginTop: 10 }}>
                  <Button title="Edit" kind="outline" small style={{ flex: 1 }} onPress={() => edit(d)} />
                  <Button title="Try On" kind="primary" small style={{ flex: 1 }} onPress={() => tryOn(d)} />
                </Row>
              </View>
            </View>
          ))}
        </View>
  
        </>
      )}

      <Pressable onPress={() => router.push('/studio/pro')} style={st.proCard} accessibilityRole="button">
        <View style={st.proIc}><Icon name="space_dashboard" size={22} color={colors.goldLight} /></View>
        <View style={{ flex: 1 }}>
          <T v="titleSm">Pro Studio</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>Render studio, colorways, size-run fit, tech pack, fabric scan and API connections</T>
        </View>
        <Icon name="chevron_right" color={colors.secondary} />
      </Pressable>

      <Pressable onPress={() => router.push('/wallet')} style={st.planCard}>
        <Icon name="workspace_premium" size={26} color={colors.secondary} />
        <View style={{ flex: 1 }}>
          <T v="titleSm">Plan: {PLANS.find((p) => p.id === plan)?.name}</T>
          <T v="bodySm" color={colors.onSurfaceVariant}>2D studio is free • pay per realistic render or try-on • Advanced 3D tools {rupee(STUDIO_UNLOCK_PRICE)} once</T>
        </View>
        <Icon name="chevron_right" color={colors.secondary} />
      </Pressable>
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { marginTop: 16, borderRadius: radius.xl, padding: 20, ...shadow },
  heroPill: { flexDirection: 'row', gap: 4, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.base },
  tpl: { width: 130 },
  tplImg: { height: 160, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  draft: { width: '48%', flexGrow: 1, backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, overflow: 'hidden' },
  proCard: { marginTop: 20, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  proIc: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  planCard: { marginTop: 20, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.goldSoft },
});
