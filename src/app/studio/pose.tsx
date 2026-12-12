import React, { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, LabeledSlider, Notice, Row, Screen, T, toast } from '@/components/ui';
import Viewport3D from '@/studio/Viewport3D';
import { useApp } from '@/store/useApp';
import { POSE_PRESETS, PoseKey, PoseValues, STAND } from '@/studio/physics/rig';

const deg = (r: number) => Math.round((r * 180) / Math.PI);
const rad = (d: number) => (d * Math.PI) / 180;
const MAX_KEYS = 12;

/** Pose studio — ready poses and a keyframe timeline for the legs, knees, body turn, hip sway and sitting. */
export default function PoseStudio() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const { width } = useWindowDimensions();
  const [v, setV] = useState<PoseValues>(d.poseKeys?.[0] ?? POSE_PRESETS[1].v);
  const [keys, setKeys] = useState<PoseKey[]>(d.poseKeys ?? []);
  const [sel, setSel] = useState<number | null>(null);
  const [mode, setMode] = useState<'edit' | 'play'>('edit');
  const [gap, setGap] = useState(1.5);

  // while editing, the figure holds the slider pose; Play runs the timeline
  const shown = useMemo<PoseKey[]>(() => (mode === 'play' && keys.length > 1 ? keys : [{ t: 0, ...v }]), [mode, keys, v]);
  const change = (patch: Partial<PoseValues>) => {
    const next = { ...v, ...patch };
    setV(next);
    if (sel !== null) setKeys((ks) => ks.map((k, i) => (i === sel ? { ...k, ...next } : k)));
  };
  const leg = (i: 0 | 1, val: number) => change({ legs: (i === 0 ? [rad(val), v.legs[1]] : [v.legs[0], rad(val)]) as [number, number] });
  const arm = (i: 0 | 1, val: number) => { const a = v.arms ?? [0, 0]; change({ arms: (i === 0 ? [rad(val), a[1]] : [a[0], rad(val)]) as [number, number] }); };
  const fwd = (i: 0 | 1, val: number) => { const a = v.armsFwd ?? [0, 0]; change({ armsFwd: (i === 0 ? [rad(val), a[1]] : [a[0], rad(val)]) as [number, number] }); };
  const knee = (i: 0 | 1, val: number) => change({ knees: (i === 0 ? [rad(val), v.knees[1]] : [v.knees[0], rad(val)]) as [number, number] });

  const addKey = () => {
    if (keys.length >= MAX_KEYS) return toast(`Up to ${MAX_KEYS} keyframes`);
    const t = keys.length ? Math.round((keys[keys.length - 1].t + gap) * 10) / 10 : 0;
    setKeys([...keys, { t, ...v }]);
    setSel(keys.length);
  };
  const removeKey = (i: number) => { setKeys(keys.filter((_, j) => j !== i).map((k, j) => (j === 0 ? { ...k, t: 0 } : k))); setSel(null); };
  const save = () => {
    const out = keys.length ? keys : [{ t: 0, ...v }];
    update((x) => { x.poseKeys = out; });
    toast(out.length > 1 ? `Timeline saved (${out.length} keys, ${out[out.length - 1].t + 1} s loop)` : 'Pose saved for stills');
  };

  return (
    <Screen pad={false} header={<BackHeader title="Pose studio" sub="Pose library and keyframes for legs, arms and body" />}>
      <View style={{ height: Math.min(460, Math.max(340, width * 0.85)), backgroundColor: '#EDEBE6' }}>
        <Viewport3D design={d} motion="drape" playing view="front" poseKeys={shown} style={{ flex: 1 }} />
      </View>
      <View style={{ padding: 16, gap: 12 }}>
        <T v="eyebrow" color={colors.onSurfaceVariant}>Pose library</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {POSE_PRESETS.map((p) => <Chip key={p.id} label={p.label} onPress={() => { setMode('edit'); change(p.v); }} />)}
        </Row>

        <T v="eyebrow" color={colors.onSurfaceVariant}>{sel !== null ? `Editing keyframe ${sel + 1}` : 'Joints'}</T>
        <LabeledSlider label="Body turn" value={v.spin} display={`${Math.round(v.spin)}°`} min={-180} max={180} step={5} onChange={(spin) => change({ spin })} />
        <LabeledSlider label="Hip sway" value={v.sway * 100} display={`${(v.sway * 100).toFixed(1)} cm`} min={-4} max={4} step={0.5} onChange={(s) => change({ sway: s / 100 })} />
        <Row gap={12}>
          <View style={{ flex: 1 }}><LabeledSlider label="Left leg" value={deg(v.legs[0])} display={`${deg(v.legs[0])}°`} min={-30} max={90} step={1} onChange={(x) => leg(0, x)} /></View>
          <View style={{ flex: 1 }}><LabeledSlider label="Right leg" value={deg(v.legs[1])} display={`${deg(v.legs[1])}°`} min={-30} max={90} step={1} onChange={(x) => leg(1, x)} /></View>
        </Row>
        <Row gap={12}>
          <View style={{ flex: 1 }}><LabeledSlider label="Left knee" value={deg(v.knees[0])} display={`${deg(v.knees[0])}°`} min={0} max={100} step={1} onChange={(x) => knee(0, x)} /></View>
          <View style={{ flex: 1 }}><LabeledSlider label="Right knee" value={deg(v.knees[1])} display={`${deg(v.knees[1])}°`} min={0} max={100} step={1} onChange={(x) => knee(1, x)} /></View>
        </Row>
        <Row gap={12}>
          <View style={{ flex: 1 }}><LabeledSlider label="Left arm out" value={deg(v.arms?.[0] ?? 0)} display={`${deg(v.arms?.[0] ?? 0)}°`} min={-30} max={80} step={1} onChange={(x) => arm(0, x)} /></View>
          <View style={{ flex: 1 }}><LabeledSlider label="Right arm out" value={deg(v.arms?.[1] ?? 0)} display={`${deg(v.arms?.[1] ?? 0)}°`} min={-30} max={80} step={1} onChange={(x) => arm(1, x)} /></View>
        </Row>
        <Row gap={12}>
          <View style={{ flex: 1 }}><LabeledSlider label="Left arm forward" value={deg(v.armsFwd?.[0] ?? 0)} display={`${deg(v.armsFwd?.[0] ?? 0)}°`} min={-45} max={90} step={1} onChange={(x) => fwd(0, x)} /></View>
          <View style={{ flex: 1 }}><LabeledSlider label="Right arm forward" value={deg(v.armsFwd?.[1] ?? 0)} display={`${deg(v.armsFwd?.[1] ?? 0)}°`} min={-45} max={90} step={1} onChange={(x) => fwd(1, x)} /></View>
        </Row>
        <LabeledSlider label="Sit" value={v.sit * 100} display={`${Math.round(v.sit * 100)}%`} min={0} max={100} step={5} onChange={(s) => change({ sit: s / 100 })} hint="Bend the legs to 90° for a full seated pose" />

        <T v="eyebrow" color={colors.onSurfaceVariant}>Keyframe timeline</T>
        <LabeledSlider label="Time to next keyframe" value={gap} display={`${gap.toFixed(1)} s`} min={0.5} max={4} step={0.5} onChange={setGap} />
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {keys.map((k, i) => (
            <Chip key={i} label={`${i + 1} · ${k.t.toFixed(1)} s`} active={sel === i} onPress={() => { setMode('edit'); setSel(sel === i ? null : i); setV(k); }} />
          ))}
          <Chip label="Add keyframe" icon="add" onPress={addKey} />
        </Row>
        {sel !== null ? <Button title={`Delete keyframe ${sel + 1}`} small kind="outline" icon="delete" onPress={() => removeKey(sel)} /> : null}
        <Row gap={8}>
          <Button title={mode === 'play' ? 'Stop' : 'Play timeline'} icon={mode === 'play' ? 'stop' : 'play_arrow'} kind="outline" style={{ flex: 1 }} disabled={keys.length < 2} onPress={() => { setSel(null); setMode(mode === 'play' ? 'edit' : 'play'); }} />
          <Button title="Save to design" icon="save" style={{ flex: 1 }} onPress={save} />
        </Row>
        <Button title="Reset to standing" small kind="outline" onPress={() => { setKeys([]); setSel(null); setMode('edit'); setV(STAND); }} />
        <View style={st.note}>
          <Notice tone="gold" icon="animation" text="The timeline loops and eases back to the first keyframe. Save it, then pick My pose in the Render studio for stills and turntables. Sleeves move with the arms." />
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({ note: { borderRadius: radius.lg } });
