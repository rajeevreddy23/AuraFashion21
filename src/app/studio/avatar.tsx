import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, shadow } from '@/theme';
import { Button, LabeledSlider, Num, Row, Screen, Segmented, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import Viewport3D from '@/studio/Viewport3D';
import type { Motion, View3D } from '@/studio/Garment3D';
import { useApp } from '@/store/useApp';
import { Body, BODY_ARCHETYPES } from '@/studio/model';
import { guard, PlanBanner, StudioNav, StudioTopBar } from '@/studio/StudioChrome';

const POSES: { k: string; l: string; s: string; i: string; motion: Motion }[] = [
  { k: 'a', l: 'Standard A-Pose', s: 'Pattern Alignment', i: 'accessibility', motion: 'drape' },
  { k: 'stance', l: 'Bridal Stance', s: 'Symmetrical Drape', i: 'self_improvement', motion: 'drape' },
  { k: 'spin', l: 'Sangeet Spin', s: 'Flare Volume Test', i: 'sports_gymnastics', motion: 'twirl' },
  { k: 'walk', l: 'Bridal Walk', s: 'Hem & Stride Check', i: 'directions_walk', motion: 'walk' },
];

export default function AvatarRig() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const setM = useApp((s) => s.setMeasurements);
  const [unit, setUnit] = useState<'cm' | 'in'>('cm');
  const [arch, setArch] = useState('hourglass');
  const [pose, setPose] = useState('a');
  const [view, setView] = useState<View3D>('front');
  const [showGarment, setShowGarment] = useState(true);
  const b = d.body;
  const u = (v: number) => (unit === 'cm' ? `${v.toFixed(1)} cm` : `${(v / 2.54).toFixed(1)} in`);
  const setB = (patch: Partial<Body>) => update((x) => { Object.assign(x.body, patch); }, false);
  const motion = POSES.find((p) => p.k === pose)!.motion;
  const waistToFloor = b.height * 0.62 + b.heel;

  return (
    <Screen
      pad={false}
      header={<StudioTopBar />}
      footer={
        <View style={{ gap: 8, marginHorizontal: -16 }}>
          <Row gap={10} style={{ paddingHorizontal: 16 }}>
            <Button title="Lock Fit" icon="lock_reset" kind="tonal" style={{ flex: 1 }} onPress={() => { if (guard('pro')) { setM(b); toast('Measurements locked & synced to pattern'); } }} />
            <Button title="Drape" icon="auto_awesome" style={{ flex: 1 }} onPress={() => setShowGarment(true)} />
          </Row>
          <StudioNav />
        </View>
      }
    >
      <View style={{ paddingHorizontal: 16 }}>
        <Row gap={8} style={{ marginTop: 10 }}>
          <Icon name="accessibility_new" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <T v="labelMd" color={colors.secondary}>ANATOMICAL FIT RIG</T>
            <T v="headlineSm">3D Avatar Anatomy & Fit</T>
          </View>
          <Segmented small style={{ width: 100 }} value={unit} onChange={setUnit} items={[{ key: 'cm', label: 'CM' }, { key: 'in', label: 'IN' }]} />
        </Row>
        <T v="bodySm" color={colors.onSurfaceVariant}>Built from your saved measurements • v1.{d.version}</T>
        <PlanBanner need="pro" feature="Avatar fit rig" />

        <View style={[st.stage, shadow]}>
          <View style={{ height: 420 }}>
            <Viewport3D style={{ flex: 1 }} design={d} motion={motion} playing view={view} showGarment={showGarment} />
          </View>
          <Row gap={6} style={st.badge}>
            <Icon name="tune" size={14} color={colors.primary} />
            <T v="labelMd">Parametric Mesh</T>
            <Tag label="Live" icon="verified" color={colors.primary} bg={colors.primarySoft} />
          </Row>
          <View style={st.side}>
            {(['front', 'side', '360'] as View3D[]).map((v) => (
              <Pressable key={v} onPress={() => setView(v)} style={[st.sideBtn, view === v && { backgroundColor: colors.primarySoft }]}>
                <T v="labelMd" color={view === v ? colors.primary : colors.onSurface}>{v === '360' ? '360' : v[0].toUpperCase() + v.slice(1)}</T>
              </Pressable>
            ))}
            <Pressable onPress={() => setShowGarment(!showGarment)} style={[st.sideBtn, !showGarment && { backgroundColor: colors.primarySoft }]}>
              <Icon name="checkroom" size={18} color={!showGarment ? colors.primary : colors.onSurface} />
            </Pressable>
          </View>
          <View style={st.callouts}>
            {[['Bust', b.bust], ['Underbust', b.underbust], ['Waist', b.waist], ['Low Hip', b.hip]].map(([l, v]) => (
              <View key={l as string} style={st.callout}>
                <T v="labelSm" color={colors.onSurfaceVariant}>{l as string}</T>
                <Num v="labelLg">{u(v as number)}</Num>
              </View>
            ))}
          </View>
        </View>
        <Row gap={6} style={st.heelInfo}>
          <Icon name="straighten" size={16} color={colors.secondary} />
          <T v="labelMd">Waist-to-Floor + {(b.heel / 2.54).toFixed(1)}" Heels:</T>
          <Num v="labelLg" color={colors.secondary}>{u(waistToFloor)}</Num>
        </Row>

        <View style={st.box}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <T v="titleLg">Body Archetype</T>
            <Tag label="Bespoke Fit Active" icon="stars" color={colors.secondary} bg={colors.goldSoft} />
          </Row>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {BODY_ARCHETYPES.map((a) => (
              <Pressable key={a.id} onPress={() => { setArch(a.id); update((x) => Object.assign(x.body, a.body)); }} style={[st.arch, arch === a.id && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                <T v="labelMd" color={arch === a.id ? '#fff' : colors.onSurface}>{a.label}</T>
              </Pressable>
            ))}
          </Row>
        </View>

        <View style={st.box}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <Row gap={6}><Icon name="straighten" size={18} color={colors.primary} /><T v="titleLg">Parametric Morphology Rig</T></Row>
            <Button title="Reset" icon="restart_alt" small kind="ghost" onPress={() => update((x) => Object.assign(x.body, useApp.getState().measurements))} />
          </Row>
          <LabeledSlider label="Stature / Total Height" value={b.height} display={u(b.height)} min={148} max={185} step={0.5} minLabel="148 cm" maxLabel="185 cm" onChange={(v) => setB({ height: v })} />
          <LabeledSlider label="Bust Circumference (Apex)" value={b.bust} display={u(b.bust)} min={76} max={115} step={0.5} minLabel="76 cm (Petite)" maxLabel="115 cm (Plus)" onChange={(v) => setB({ bust: v })} />
          <LabeledSlider label="Natural Waist / Choli Band" value={b.waist} display={u(b.waist)} min={60} max={100} step={0.5} minLabel="60 cm" maxLabel="100 cm" onChange={(v) => setB({ waist: v })} />
          <LabeledSlider label="Low Hip" value={b.hip} display={u(b.hip)} min={80} max={125} step={0.5} minLabel="80 cm" maxLabel="125 cm" onChange={(v) => setB({ hip: v })} />
          <LabeledSlider label="Shoulder Width" value={b.shoulder} display={u(b.shoulder)} min={32} max={46} step={0.5} minLabel="32 cm" maxLabel="46 cm" onChange={(v) => setB({ shoulder: v })} />
          <LabeledSlider label="Arm Length / Bicep Girth" value={b.armLength} display={`${u(b.armLength)} / ${u(b.bicep)}`} min={36} max={52} step={0.5} minLabel="36 cm" maxLabel="52 cm" onChange={(v) => setB({ armLength: v })} />
          <LabeledSlider label="Bicep Girth" value={b.bicep} display={u(b.bicep)} min={20} max={40} step={0.5} onChange={(v) => setB({ bicep: v })} />
        </View>

        <View style={[st.box, { marginBottom: 16 }]}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <Row gap={6}><Icon name="transfer_within_a_station" size={18} color={colors.primary} /><T v="titleLg">Pose & Motion Presets</T></Row>
            <Tag label="Physics Rig Active" color={colors.primary} bg={colors.primarySoft} />
          </Row>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {POSES.map((p) => (
              <Pressable key={p.k} onPress={() => setPose(p.k)} style={[st.pose, pose === p.k && { borderColor: colors.primary, borderWidth: 1.5, backgroundColor: colors.primarySoft }]}>
                <Icon name={p.i} size={22} color={colors.primary} />
                <T v="labelLg">{p.l}</T>
                <T v="labelSm" color={colors.onSurfaceVariant}>{p.s}</T>
              </Pressable>
            ))}
          </Row>
          <View style={st.heel}>
            <Row gap={8}>
              <Icon name="footprint" size={20} color={colors.secondary} />
              <T v="titleSm" style={{ flex: 1 }}>Heel Compensation</T>
              <Num v="labelLg" color={colors.secondary}>{(b.heel / 2.54).toFixed(1)} in ({b.heel.toFixed(1)} cm)</Num>
            </Row>
            <LabeledSlider label="" value={b.heel} display=" " min={0} max={12} step={0.1} onChange={(v) => setB({ heel: v })} color={colors.secondary} />
            <T v="bodySm" color={colors.onSurfaceVariant}>Prevents lehenga hem dragging & calibrates flare height.</T>
          </View>
          <Row gap={6} style={{ marginTop: 12 }}>
            <Icon name="check_circle" size={16} color={colors.primary} />
            <T v="labelMd" color={colors.primary}>Measurements synced with Master Pattern v1.{d.version}</T>
          </Row>
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  stage: { marginTop: 12, backgroundColor: '#fff', borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.ghost },
  badge: { position: 'absolute', left: 10, top: 10, backgroundColor: 'rgba(255,255,255,0.94)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.base },
  side: { position: 'absolute', right: 10, top: 10, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: radius.md, padding: 3, gap: 2 },
  sideBtn: { width: 48, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: radius.base },
  callouts: { position: 'absolute', left: 10, top: 56, gap: 6 },
  callout: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: radius.base, paddingHorizontal: 8, paddingVertical: 4, borderLeftWidth: 3, borderLeftColor: colors.primary },
  heelInfo: { marginTop: 10, backgroundColor: colors.goldSoft, borderRadius: radius.base, paddingHorizontal: 12, paddingVertical: 8, alignSelf: 'flex-start' },
  box: { marginTop: 14, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  arch: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost },
  pose: { width: '48%', flexGrow: 1, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.ghost, gap: 2 },
  heel: { marginTop: 12, backgroundColor: colors.surfaceLow, borderRadius: radius.md, padding: 12 },
});
