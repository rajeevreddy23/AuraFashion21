import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Chip, IconBtn, LabeledSlider, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import Viewport3D from '@/studio/Viewport3D';
import type { Motion } from '@/studio/Garment3D';
import { useApp } from '@/store/useApp';
import { computeStrain, fitScore, strainColor } from '@/studio/model';
import { guard, PlanBanner, StudioNav } from '@/studio/StudioChrome';

type Scenario = 'static' | 'sangeet' | 'walk' | 'mandap';
const SCEN: { k: Scenario; l: string; i: string; m: Motion }[] = [
  { k: 'static', l: 'Static', i: 'man', m: 'drape' },
  { k: 'sangeet', l: 'Sangeet', i: 'celebration', m: 'twirl' },
  { k: 'walk', l: 'Walk', i: 'directions_walk', m: 'walk' },
  { k: 'mandap', l: 'Mandap', i: 'airline_seat_recline_normal', m: 'drape' },
];
type MapMode = 'strain' | 'pressure' | 'ease' | 'stretch';

export default function Strain() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const [sc, setSc] = useState<Scenario>('static');
  const [map, setMap] = useState<MapMode>('strain');
  const [playing, setPlaying] = useState(true);
  const [restart, setRestart] = useState(0);
  const [showAvatar, setShowAvatar] = useState(true);
  const [wire, setWire] = useState(false);
  const pts = useMemo(() => computeStrain(d, sc), [d, sc]);
  const score = fitScore(pts);
  const worst = pts.reduce((a, b) => (b.kpa > a.kpa ? b : a));
  const f = d.fabrics.blouse;
  const fmt = (kpa: number) => (map === 'stretch' ? `${Math.round(kpa / 4)}%` : map === 'ease' ? `${Math.max(0, 3 - kpa / 20).toFixed(1)} cm` : `${kpa} kPa`);

  const applyFix = () => {
    update((x) => {
      if (worst.id === 'armhole') x.pattern.armholeEase = +(x.pattern.armholeEase + worst.fixEase).toFixed(1);
      else x.pattern.ease = +(x.pattern.ease + worst.fixEase / 2).toFixed(1);
    });
    toast(`+${worst.fixEase} cm ease applied to ${worst.label}`);
  };

  return (
    <Screen
      pad={false}
      header={
        <BackHeader
          title="Fit & Strain"
          sub="Fit solver • 60 FPS"
          right={
            <>
              <IconBtn name="replay" onPress={() => setRestart((r) => r + 1)} />
              <IconBtn name={playing ? 'pause' : 'play_arrow'} onPress={() => setPlaying(!playing)} />
            </>
          }
        />
      }
      footer={
        <View style={{ gap: 8, marginHorizontal: -16 }}>
          <View style={{ paddingHorizontal: 16, gap: 8 }}>
            <Button title={worst.fixEase ? `Auto-Apply +${worst.fixEase} cm Ease Compensation` : 'Fit is optimal — no change needed'} icon="auto_fix_high" disabled={!worst.fixEase} onPress={applyFix} />
            <Row gap={8}>
              <Button title="Tech Pack" icon="description" kind="outline" small style={{ flex: 1 }} onPress={() => guard('pro') && router.push('/boutique/techpack')} />
              <Button title="Share" icon="share" kind="outline" small style={{ flex: 1 }} onPress={() => guard('pro') && toast('Shared with your boutique')} />
            </Row>
          </View>
          <StudioNav />
        </View>
      }
    >
      <View style={{ paddingHorizontal: 16 }}>
        <PlanBanner need="pro" feature="Strain inspection" />
        <View style={st.banner}>
          <Icon name="accessibility_new" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Row gap={6}><T v="titleSm">{d.name}</T><Tag label="Solver Active" color={colors.primary} bg={colors.primarySoft} /></Row>
            <Num v="bodySm" color={colors.onSurfaceVariant}>{`${d.body.height}cm • ${d.body.bust}-${d.body.waist}-${d.body.hip}`}</Num>
          </View>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 16, paddingBottom: 8 }}>
        {[
          { k: 'strain', l: 'Strain (kPa)', i: 'thermostat' },
          { k: 'pressure', l: 'Pressure Map', i: 'compress' },
          { k: 'ease', l: 'Ease Distribution', i: 'space_dashboard' },
          { k: 'stretch', l: 'Stretch %', i: 'straighten' },
        ].map((x) => <Chip key={x.k} label={x.l} icon={x.i} active={map === x.k} onPress={() => setMap(x.k as MapMode)} />)}
      </ScrollView>

      <View style={[st.stage, shadow]}>
        <View style={{ height: 440 }}>
          <Viewport3D style={{ flex: 1 }} design={d} motion={SCEN.find((s) => s.k === sc)!.m} playing={playing} view="front" heatmap={pts} restartKey={restart} showAvatar={showAvatar} wireframe={wire} background="#2A2E2C" />
        </View>
        <Row gap={6} style={st.layerToggles}>
          <Chip label="Dual" active={showAvatar} onPress={() => setShowAvatar(!showAvatar)} />
          <Chip label="Mesh" active={wire} onPress={() => setWire(!wire)} />
        </Row>
        <View style={st.hotspots}>
          {pts.map((p) => (
            <View key={p.id} style={[st.hot, { borderLeftColor: strainColor(p.kpa) }]}>
              <Row gap={6}>
                <T v="labelLg" color="#fff">{p.label}</T>
                <Num v="labelLg" color={strainColor(p.kpa)}>{fmt(p.kpa)}</Num>
              </Row>
              <T v="labelSm" color="rgba(255,255,255,0.75)">{p.fixEase ? `${p.note}: +${p.fixEase} cm` : p.note}</T>
            </View>
          ))}
        </View>
        <View style={st.legend}>
          <LinearGradient colors={[strainColor(0), strainColor(35), strainColor(70)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4 }} />
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
            <T v="labelSm" color="#fff">0 kPa (Relaxed)</T>
            <T v="labelSm" color="#fff">35 (Fitted)</T>
            <T v="labelSm" color="#fff">&gt;70 (Critical)</T>
          </Row>
        </View>
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <Row style={{ justifyContent: 'space-between', marginTop: 18 }}>
          <T v="titleLg">Movement Scenarios</T>
          <Button title="Bake 120 Frames" small kind="tonal" icon="animation" onPress={() => { setRestart((r) => r + 1); setPlaying(true); toast('Baking 120 frames…'); }} />
        </Row>
        <Row gap={8} style={{ marginTop: 10 }}>
          {SCEN.map((s) => (
            <Pressable key={s.k} onPress={() => setSc(s.k)} style={[st.scen, sc === s.k && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              <Icon name={s.i} size={22} color={sc === s.k ? '#fff' : colors.primary} />
              <T v="labelMd" color={sc === s.k ? '#fff' : colors.onSurface}>{s.l}</T>
            </Pressable>
          ))}
        </Row>

        <View style={st.box}>
          <Row gap={8} style={{ marginBottom: 10 }}>
            <Icon name="science" size={20} color={colors.primary} />
            <T v="titleLg" style={{ flex: 1 }}>Fabric Physics Coefficients</T>
            <T v="labelMd" color={colors.onSurfaceVariant}>{f.name.split(' ').slice(-2).join(' ')}</T>
          </Row>
          <LabeledSlider label="Bending Stiffness" value={f.bending} display={`${f.bending}%`} min={0} max={100} onChange={(v) => update((x) => { x.fabrics.blouse.bending = v; }, false)} />
          <LabeledSlider label="Particle Distance" value={f.particleDistance} display={`${f.particleDistance} mm`} min={2} max={20} step={0.5} onChange={(v) => update((x) => { x.fabrics.blouse.particleDistance = v; }, false)} />
          <LabeledSlider label="Can-Can Flare Tension" value={Math.round(d.pattern.flare * 100)} display={`${Math.round(d.pattern.flare * 100)}%`} min={5} max={100} onChange={(v) => update((x) => { x.pattern.flare = v / 100; }, false)} />
          <LabeledSlider label="Warp Stretch" value={f.warpStretch} display={`${f.warpStretch}%`} min={0} max={30} onChange={(v) => update((x) => { x.fabrics.blouse.warpStretch = v; }, false)} />
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            <Tag label="Gravity: -9.8 m/s²" icon="south" />
            <Tag label="Air Drag: 15%" icon="air" />
          </Row>
        </View>

        <View style={[st.box, { marginBottom: 16 }]}>
          <Row gap={12}>
            <View style={st.score}>
              <Num v="headlineLg" color={score > 85 ? colors.primary : score > 70 ? colors.warning : colors.maroon}>{score}</Num>
              <T v="labelSm" color={colors.onSurfaceVariant}>/100</T>
            </View>
            <View style={{ flex: 1 }}>
              <Row gap={6}><Icon name="auto_fix_high" size={18} color={colors.secondary} /><T v="titleSm">AI Master Tailor Verdict</T></Row>
              <T v="bodySm" color={colors.onSurfaceVariant}>Overall fit score • evaluated for {SCEN.find((s) => s.k === sc)!.l.toLowerCase()} movement</T>
            </View>
          </Row>
          {worst.fixEase ? (
            <View style={st.insight}>
              <Row gap={6}><Icon name="warning" size={18} color={colors.warning} /><T v="titleSm">{worst.label} Notice</T></Row>
              <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>
                During this movement the {worst.label.toLowerCase()} reaches {worst.kpa} kPa. Adding <T v="labelMd">+{worst.fixEase} cm ease</T> removes pulling without losing the structured silhouette.
              </T>
            </View>
          ) : null}
          <View style={{ gap: 8, marginTop: 12 }}>
            {pts.filter((p) => !p.fixEase).map((p) => (
              <Row key={p.id} gap={8}>
                <Icon name="check_circle" size={18} color={colors.primary} />
                <T v="labelLg" style={{ flex: 1 }}>{p.label}</T>
                <Num v="labelMd" color={colors.onSurfaceVariant}>{p.kpa} kPa • {p.note}</Num>
              </Row>
            ))}
          </View>
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  banner: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  stage: { marginHorizontal: 16, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#2A2E2C' },
  layerToggles: { position: 'absolute', right: 10, top: 10 },
  hotspots: { position: 'absolute', left: 10, top: 10, gap: 6, maxWidth: '62%' },
  hot: { backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.base, paddingHorizontal: 8, paddingVertical: 5, borderLeftWidth: 3 },
  legend: { position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.md, padding: 10 },
  scen: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  box: { marginTop: 14, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  score: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  insight: { marginTop: 12, backgroundColor: '#FFF6E5', borderRadius: radius.md, padding: 12 },
});
