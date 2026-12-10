/** Design tab — 2D section: garment templates and the user's saved (private) sketches. */
import { styleSource } from '@/data/images';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, Image } from 'react-native';
import { router } from 'expo-router';
import { colors, GENZ, radius } from '@/theme';
import { Chip, Row, SectionHeader, T, Tag, toast, useColumns } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { templateSpec, TEMPLATES } from './garment';
import { SketchArt } from './SketchArt';
import { useLibrary } from './store';
import { TemplateId } from './types';
import { DESIGN_GROUPS, designsFor, DesignGroup } from './designLibrary';

const idx = (id: string) => { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h); };

const ago = (t: number) => {
  const h = (Date.now() - t) / 3600e3;
  if (h < 1) return 'just now';
  if (h < 24) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
};

/** 130+ ready-made designs: tap one to open it in the studio and restyle every part. */
export function DesignLibrary({ open = 'edit' }: { open?: 'edit' | 'draw' }) {
  const [group, setGroup] = useState<DesignGroup | 'All'>('All');
  const [all, setAll] = useState(false);
  // as many columns as the screen allows (3 on phones, up to 7 on a desktop)
  const cols = useColumns(112, 7);
  const cardW = `${100 / cols}%` as `${number}%`;
  const list = useMemo(() => designsFor(GENZ).filter((d) => group === 'All' || d.group === group), [group]);
  const shown = all ? list : list.slice(0, Math.max(14, cols * 3));
  return (
    <>
      <SectionHeader title="Design library" sub={`${list.length} ready-made designs — tap one, then change any part`} action={all ? 'Show less' : 'See all'} onAction={() => setAll(!all)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
        {(['All', ...DESIGN_GROUPS] as const).map((g) => <Chip key={g} label={g} active={group === g} onPress={() => setGroup(g)} />)}
      </ScrollView>
      <View style={st.libGrid}>
        {shown.map((d) => (
          <Pressable key={d.id} style={[st.libCard, { width: cardW }]} onPress={() => router.push({ pathname: '/studio/sketch', params: { preset: d.id, draw: open === 'draw' ? '1' : undefined, t: Date.now() } })} testID={`design-${d.id}`}>
            <View style={st.libArt}>
              <Image source={styleSource(d.template, idx(d.id))} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              <View style={st.libSwatch}>
                <View style={[st.libDot, { backgroundColor: d.spec.colour ?? '#999' }]} />
                {d.spec.colour2 ? <View style={[st.libDot, { backgroundColor: d.spec.colour2, marginLeft: -5 }]} /> : null}
              </View>
            </View>
            <T v="labelMd" numberOfLines={2} style={{ marginTop: 6 }}>{d.name}</T>
            <T v="labelSm" color={colors.onSurfaceVariant}>{d.group}</T>
          </Pressable>
        ))}
      </View>
      {!all && list.length > shown.length ? (
        <Pressable onPress={() => setAll(true)} style={st.more}><T v="labelLg" color={colors.primary}>Show all {list.length} designs</T></Pressable>
      ) : null}
    </>
  );
}

export function SketchHome() {
  const sketches = useLibrary((s) => s.sketches);
  const remove = useLibrary((s) => s.remove);
  return (
    <>
      <DesignLibrary />

      <SectionHeader title="Start from a template" sub="Or pick Custom to draw from scratch" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {(Object.keys(TEMPLATES) as TemplateId[]).map((t) => (
          <Pressable key={t} style={st.tpl} onPress={() => router.push({ pathname: '/studio/sketch', params: { template: t, t: Date.now() } })} testID={`tpl-${t}`}>
            <View style={st.tplArt}>
              <SketchArt uid={`tpl-${t}`} view={{ garment: templateSpec(t), showGarment: t !== 'custom', layers: [] }} showGuide />
            </View>
            <T v="titleSm" style={{ marginTop: 6 }} numberOfLines={1}>{TEMPLATES[t].label}</T>
          </Pressable>
        ))}
      </ScrollView>

      <SectionHeader title="My designs" sub={sketches.length ? `${sketches.length} private designs` : 'Saved designs appear here'} />
      {sketches.length ? (
        <View style={st.grid}>
          {sketches.map((d) => (
            <View key={d.id} style={st.card}>
              <Pressable onPress={() => router.push({ pathname: '/studio/sketch', params: { id: d.id } })} style={st.thumb}>
                <SketchArt uid={`lib-${d.id}`} view={d.views.front} showGuide={false} />
                {d.renders.length ? <Tag label="Realistic ready" color="#fff" bg="rgba(26,26,26,0.7)" style={{ position: 'absolute', top: 8, left: 8 }} /> : null}
              </Pressable>
              <View style={{ padding: 10 }}>
                <T v="titleSm" numberOfLines={1}>{d.name}</T>
                <T v="bodySm" color={colors.onSurfaceVariant}>{TEMPLATES[d.views.front.garment.template].label} • {ago(d.updatedAt)}</T>
                <Row gap={4} style={{ marginTop: 8, justifyContent: 'space-between' }}>
                  <Pressable onPress={() => router.push({ pathname: '/studio/sketch', params: { id: d.id } })} style={st.act}><Icon name="edit" size={18} /><T v="labelSm">Edit</T></Pressable>
                  <Pressable onPress={() => router.push({ pathname: '/studio/generate', params: { id: d.id } })} style={st.act}><Icon name="auto_awesome" size={18} /><T v="labelSm">Real</T></Pressable>
                  <Pressable onPress={() => router.push({ pathname: '/studio/wear', params: { id: d.id } })} style={st.act}><Icon name="person" size={18} /><T v="labelSm">Try on</T></Pressable>
                  <Pressable onPress={() => { remove(d.id); toast('Design deleted from this device'); }} style={st.act}><Icon name="delete_outline" size={18} color={colors.error} /><T v="labelSm">Delete</T></Pressable>
                </Row>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Pressable style={st.empty} onPress={() => router.push({ pathname: '/studio/sketch', params: { template: 'custom', t: Date.now() } })}>
          <Icon name="draw" size={26} color={colors.onSurfaceVariant} />
          <T v="bodyMd" color={colors.onSurfaceVariant}>Your designs are private to you. Tap to start a blank canvas.</T>
        </Pressable>
      )}
    </>
  );
}

const st = StyleSheet.create({
  libGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  libCard: { paddingHorizontal: 5, paddingBottom: 12 },
  libSwatch: { position: 'absolute', right: 6, bottom: 6, flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 12, padding: 3 },
  libDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: '#fff' },
  libArt: { aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline },
  more: { alignItems: 'center', paddingVertical: 12 },
  tpl: { width: 112 },
  tplArt: { height: 150, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '48%', flexGrow: 1, backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, overflow: 'hidden' },
  thumb: { height: 190, backgroundColor: colors.ivory },
  act: { alignItems: 'center', gap: 2, paddingVertical: 4, flex: 1 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outlineVariant },
});
