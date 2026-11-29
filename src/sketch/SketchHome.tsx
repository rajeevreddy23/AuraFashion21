/** Design tab — 2D section: garment templates and the user's saved (private) sketches. */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { Row, SectionHeader, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { templateSpec, TEMPLATES } from './garment';
import { SketchArt } from './SketchArt';
import { useLibrary } from './store';
import { TemplateId } from './types';

const ago = (t: number) => {
  const h = (Date.now() - t) / 3600e3;
  if (h < 1) return 'just now';
  if (h < 24) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
};

export function SketchHome() {
  const sketches = useLibrary((s) => s.sketches);
  const remove = useLibrary((s) => s.remove);
  return (
    <>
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
  tpl: { width: 112 },
  tplArt: { height: 150, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceLowest, borderWidth: 1, borderColor: colors.hairline },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '48%', flexGrow: 1, backgroundColor: colors.surfaceLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, overflow: 'hidden' },
  thumb: { height: 190, backgroundColor: colors.ivory },
  act: { alignItems: 'center', gap: 2, paddingVertical: 4, flex: 1 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.outlineVariant },
});
