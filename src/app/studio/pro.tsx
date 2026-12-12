/**
 * Pro Studio — one workspace for the whole design-to-production flow: seam check, fit map and sizing,
 * marker making, colorways, tech pack and the AI lab, plus links to the sketch, pattern, avatar, fabric,
 * 3D drape and embellishment studios. Wide screens get a tool rail; phones get a scrolling tab strip.
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, radius } from '@/theme';
import { BackHeader, Chip, IconBtn, Row, Screen, T } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import { PlanBanner, StudioNav } from '@/studio/StudioChrome';
import { AILabPanel, ColorwayPanel, FitPanel, MarkerPanel, SeamPanel, TechPackPanel, WorkflowPanel } from '@/studio/pro/ProPanels';

const PANELS = [
  { k: 'flow', l: 'Workflow', i: 'dashboard_customize' },
  { k: 'seams', l: 'Seam check', i: 'straighten' },
  { k: 'fit', l: 'Fit & size', i: 'thermostat' },
  { k: 'marker', l: 'Marker', i: 'content_cut' },
  { k: 'colors', l: 'Colorways', i: 'palette' },
  { k: 'techpack', l: 'Tech pack', i: 'description' },
  { k: 'ai', l: 'AI lab', i: 'auto_awesome' },
] as const;
type PanelKey = (typeof PANELS)[number]['k'];

export default function ProStudio() {
  const params = useLocalSearchParams<{ panel?: string }>();
  const initial = (PANELS.find((p) => p.k === params.panel)?.k ?? 'flow') as PanelKey;
  const [panel, setPanel] = useState<PanelKey>(initial);
  const d = useApp((s) => s.activeDesign());
  const undo = useApp((s) => s.undo);
  const redo = useApp((s) => s.redo);
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const open = (k: string) => setPanel((PANELS.find((p) => p.k === k)?.k ?? 'flow') as PanelKey);

  const body = (
    <>
      {panel === 'flow' && <WorkflowPanel open={open} />}
      {panel === 'seams' && <SeamPanel />}
      {panel === 'fit' && <FitPanel />}
      {panel === 'marker' && <MarkerPanel />}
      {panel === 'colors' && <ColorwayPanel />}
      {panel === 'techpack' && <TechPackPanel />}
      {panel === 'ai' && <AILabPanel />}
    </>
  );

  return (
    <Screen
      pad={false}
      maxW={wide ? 1280 : undefined}
      header={
        <BackHeader
          title="Pro Studio"
          sub={d.name}
          right={
            <>
              <IconBtn name="undo" onPress={undo} accessibilityLabel="Undo" />
              <IconBtn name="redo" onPress={redo} accessibilityLabel="Redo" />
              <IconBtn name="view_in_ar" onPress={() => router.push('/studio/drape')} accessibilityLabel="Open 3D studio" />
            </>
          }
        />
      }
      footer={<StudioNav bare={false} />}
    >
      {wide ? (
        <Row gap={0} style={{ alignItems: 'flex-start' }}>
          <View style={st.rail}>
            <T v="eyebrow" color={colors.secondary} style={{ marginBottom: 8, marginLeft: 8 }}>Tools</T>
            {PANELS.map((p) => (
              <Pressable key={p.k} onPress={() => setPanel(p.k)} style={[st.railItem, panel === p.k && st.railOn]} accessibilityRole="tab" accessibilityState={{ selected: panel === p.k }}>
                <Icon name={p.i} size={18} color={panel === p.k ? colors.goldLight : colors.onSurfaceVariant} />
                <T v="labelLg" color={panel === p.k ? colors.onPrimary : colors.onSurface}>{p.l}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ flex: 1, padding: 20, gap: 12 }}>
            <PlanBanner need="pro" feature="Pro Studio" />
            {body}
          </View>
        </Row>
      ) : (
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16, paddingVertical: 10 }}>
            {PANELS.map((p) => <Chip key={p.k} label={p.l} icon={p.i} active={panel === p.k} onPress={() => setPanel(p.k)} />)}
          </ScrollView>
          <View style={{ paddingHorizontal: 16, paddingBottom: 24, gap: 12 }}>
            <PlanBanner need="pro" feature="Pro Studio" />
            {body}
          </View>
        </View>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  rail: { width: 220, padding: 12, borderRightWidth: 1, borderRightColor: colors.hairline, gap: 2, minHeight: 600 },
  railItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 10, borderRadius: radius.base },
  railOn: { backgroundColor: colors.primary },
});
