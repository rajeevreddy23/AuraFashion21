import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Chip, IconBtn, LabeledSlider, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import PatternCanvas, { Layers, Tool } from '@/studio/PatternCanvas';
import { useApp } from '@/store/useApp';
import { baseSize, buildPieces, GRADE_RULE, MEASUREMENT_PRESETS, PartKey } from '@/studio/model';
import { StudioNav } from '@/studio/StudioChrome';
import PrecisionField from '@/studio/PrecisionField';

const PARTS: { key: PartKey; label: string }[] = [
  { key: 'front', label: 'Front' },
  { key: 'back', label: 'Back' },
  { key: 'sleeve', label: 'Sleeve' },
  { key: 'skirt', label: 'Skirt' },
  { key: 'dupatta', label: 'Dupatta' },
];
const LAYER_TABS: { key: keyof Layers; label: string }[] = [
  { key: 'pattern', label: 'Pattern' },
  { key: 'stitching', label: 'Stitching Lines' },
  { key: 'measurements', label: 'Measurements' },
  { key: 'fabric', label: 'Fabric' },
  { key: 'grading', label: 'Graded sizes XS–XXL' },
];

export default function PatternEditor() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const undo = useApp((s) => s.undo);
  const redo = useApp((s) => s.redo);
  const canUndo = useApp((s) => s.undoStack.length > 0);
  const canRedo = useApp((s) => s.redoStack.length > 0);
  const [part, setPart] = useState<PartKey>('front');
  const [tool, setTool] = useState<Tool>('select');
  const [zoom, setZoom] = useState(1);
  const [layers, setLayers] = useState<Layers>({ pattern: true, stitching: true, measurements: true, fabric: false });
  const [preset, setPreset] = useState('bridal');
  const [partsOpen, setPartsOpen] = useState(true);
  const pieces = buildPieces(d);
  const piece = pieces.find((p) => p.key === part)!;
  const available = PARTS.filter((p) => !(d.type === 'blouse' && (p.key === 'skirt' || p.key === 'dupatta')));

  return (
    <Screen
      pad={false}
      header={
        <BackHeader
          title="2D Pattern Editor"
          sub={`${d.name} • v1.${d.version}`}
          right={
            <>
              <IconBtn name="sync" size={16} color={colors.success} />
              <IconBtn name="view_in_ar" size={18} onPress={() => router.push('/studio/drape')} />
            </>
          }
        />
      }
      footer={
        <View style={{ gap: 8, marginHorizontal: -16 }}>
          <View style={{ paddingHorizontal: 16 }}><Button title="Next: 3D Preview" iconRight="arrow_forward" onPress={() => router.push('/studio/drape')} /></View>
          <StudioNav />
        </View>
      }
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}>
        {LAYER_TABS.map((l) => (
          <Chip key={l.key} label={l.label} active={layers[l.key]} onPress={() => setLayers((x) => ({ ...x, [l.key]: !x[l.key] }))} />
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: 16 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={6}>
            <Icon name="straighten" size={18} color={colors.primary} />
            <T v="titleSm">{piece.label} • Cut {piece.cut}</T>
          </Row>
          <Pressable onPress={() => setPartsOpen(!partsOpen)} style={st.partsBtn}>
            <Icon name="layers" size={16} color={colors.onSurface} />
            <T v="labelMd">Parts</T>
            <Icon name={partsOpen ? 'expand_less' : 'expand_more'} size={16} />
          </Pressable>
        </Row>

        {partsOpen ? (
        <View style={st.parts}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <T v="labelMd" color={colors.onSurfaceVariant}>Garment Parts</T>
            <T v="labelMd" color={colors.primary}>{available.length}/{PARTS.length}</T>
          </Row>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {available.map((p) => <Chip key={p.key} label={p.label} active={part === p.key} onPress={() => setPart(p.key)} />)}
          </Row>
        </View>
        ) : null}

        <View style={[st.canvas, shadow]}>
          <PatternCanvas part={part} tool={tool} zoom={zoom} layers={layers} height={380} />
          <View style={st.zoom}>
            <IconBtn name="remove" size={18} onPress={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(1)))} />
            <Num v="labelLg">{Math.round(zoom * 100)}%</Num>
            <IconBtn name="add" size={18} onPress={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(1)))} />
          </View>
          <View style={st.legend}>
            <Row gap={6}><View style={{ width: 16, height: 2, backgroundColor: colors.charcoal }} /><T v="labelSm">Cut</T></Row>
            <Row gap={6}><View style={{ width: 16, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.primary }} /><T v="labelSm">Seam ({d.pattern.seam} cm)</T></Row>
          </View>
        </View>

        <Row style={st.toolbar}>
          {[
            { k: 'select', i: 'arrow_selector_tool', l: 'Select' },
            { k: 'curve', i: 'gesture', l: 'Curve' },
            { k: 'measure', i: 'straighten', l: 'Measure' },
          ].map((t) => (
            <Pressable key={t.k} onPress={() => setTool(t.k as Tool)} style={[st.tool, tool === t.k && { backgroundColor: colors.primary }]}>
              <Icon name={t.i} size={20} color={tool === t.k ? '#fff' : colors.onSurface} />
              <T v="labelSm" color={tool === t.k ? '#fff' : colors.onSurface}>{t.l}</T>
            </Pressable>
          ))}
          <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: colors.ghost }} />
          <Pressable onPress={undo} disabled={!canUndo} style={[st.tool, { opacity: canUndo ? 1 : 0.35 }]}>
            <Icon name="undo" size={20} /><T v="labelSm">Undo</T>
          </Pressable>
          <Pressable onPress={redo} disabled={!canRedo} style={[st.tool, { opacity: canRedo ? 1 : 0.35 }]}>
            <Icon name="redo" size={20} /><T v="labelSm">Redo</T>
          </Pressable>
        </Row>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ textAlign: 'center', marginTop: 6 }}>
          {tool === 'measure' ? 'Tap two points to measure.' : 'Drag the green handles to reshape — 3D updates automatically.'}
        </T>

        <Row style={{ justifyContent: 'space-between', marginTop: 18 }}>
          <T v="titleSm">Measurement Presets</T>
          <T v="labelMd" color={colors.onSurfaceVariant}>Unit: cm</T>
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 10 }}>
          {MEASUREMENT_PRESETS.map((m) => (
            <Chip
              key={m.id}
              label={m.label}
              active={preset === m.id}
              onPress={() => { setPreset(m.id); update((x) => Object.assign(x.body, m.body)); toast(`${m.label} applied`); }}
            />
          ))}
          <Chip label="My Measurements" icon="person" onPress={() => { update((x) => Object.assign(x.body, useApp.getState().measurements)); setPreset('mine'); toast('Your saved measurements applied'); }} active={preset === 'mine'} />
        </ScrollView>

        <View style={st.params}>
          <T v="titleSm">Precise measurements</T>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 6 }}>Type a value or nudge by 1 mm / 1 cm. The pattern, 3D and exports follow.</T>
          <PrecisionField label="Bust" value={d.body.bust} min={60} max={150} onChange={(v) => update((x) => { x.body.bust = v; })} />
          <PrecisionField label="Waist" value={d.body.waist} min={50} max={140} onChange={(v) => update((x) => { x.body.waist = v; })} />
          <PrecisionField label="Hip" value={d.body.hip} min={60} max={160} onChange={(v) => update((x) => { x.body.hip = v; })} />
          <PrecisionField label="Blouse length" value={d.pattern.blouseLength} min={28} max={60} onChange={(v) => update((x) => { x.pattern.blouseLength = v; })} />
          <PrecisionField label="Front neck depth" value={d.pattern.neckDepthFront} min={6} max={30} onChange={(v) => update((x) => { x.pattern.neckDepthFront = v; })} />
          <PrecisionField label="Sleeve length" value={d.pattern.sleeveLength} min={0} max={60} onChange={(v) => update((x) => { x.pattern.sleeveLength = v; })} />
          {d.type !== 'blouse' ? <PrecisionField label="Skirt length" value={d.pattern.skirtLength} min={60} max={120} onChange={(v) => update((x) => { x.pattern.skirtLength = v; })} /> : null}
        </View>

        <View style={st.params}>
          <T v="titleSm" style={{ marginBottom: 8 }}>Darts & pleats</T>
          <LabeledSlider label="Front waist dart intake" value={d.pattern.dartIntake ?? 2.4} display={(d.pattern.dartIntake ?? 2.4) === 0 ? 'No dart' : `${(d.pattern.dartIntake ?? 2.4).toFixed(1)} cm`} min={0} max={4} step={0.1} onChange={(v) => update((x) => { x.pattern.dartIntake = v; }, false)} />
          <LabeledSlider label="Dart length" value={d.pattern.dartLength ?? 9} display={`${(d.pattern.dartLength ?? 9).toFixed(1)} cm`} min={4} max={16} step={0.5} onChange={(v) => update((x) => { x.pattern.dartLength = v; }, false)} />
          {d.type !== 'blouse' ? (
            <>
              <LabeledSlider label="Box pleats per kali" value={d.pattern.pleats ?? 0} display={(d.pattern.pleats ?? 0) === 0 ? 'None' : `${d.pattern.pleats}`} min={0} max={4} step={1} onChange={(v) => update((x) => { x.pattern.pleats = v; }, false)} />
              <LabeledSlider label="Pleat depth" value={d.pattern.pleatDepth ?? 2} display={`${(d.pattern.pleatDepth ?? 2).toFixed(1)} cm`} min={0.5} max={6} step={0.5} onChange={(v) => update((x) => { x.pattern.pleatDepth = v; }, false)} />
            </>
          ) : null}
          <T v="bodySm" color={colors.onSurfaceVariant}>Darts show on the blouse front, pleat fold lines on the skirt panel (stitched 12 cm down from the waist).</T>
        </View>

        <View style={st.params}>
          <T v="titleSm">Grading</T>
          <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>
            This design is size {baseSize(d)}. Turn on “Graded sizes XS–XXL” above to see every size nested on the pattern; the Export sheet writes the graded nest as SVG or DXF. Rule per size: bust, waist and hip ±{GRADE_RULE.bust} cm, shoulder ±{GRADE_RULE.shoulder} cm, bicep ±{GRADE_RULE.bicep} cm, lengths ±{GRADE_RULE.blouseLength} cm.
          </T>
        </View>

        <View style={st.params}>
          <T v="titleSm" style={{ marginBottom: 8 }}>Pattern Parameters</T>
          <LabeledSlider label="Wearing Ease" value={d.pattern.ease} display={`+${d.pattern.ease.toFixed(1)} cm`} min={0} max={4} step={0.1} onChange={(v) => update((x) => { x.pattern.ease = v; }, false)} />
          <LabeledSlider label="Armhole Ease" value={d.pattern.armholeEase} display={`+${d.pattern.armholeEase.toFixed(1)} cm`} min={0} max={3} step={0.1} onChange={(v) => update((x) => { x.pattern.armholeEase = v; }, false)} />
          <LabeledSlider label="Seam Allowance" value={d.pattern.seam} display={`${d.pattern.seam.toFixed(1)} cm`} min={0.5} max={3} step={0.5} onChange={(v) => update((x) => { x.pattern.seam = v; }, false)} />
          {d.type !== 'blouse' ? (
            <>
              <LabeledSlider label="Kali Panels" value={d.pattern.kaliCount} display={`${d.pattern.kaliCount} kali`} min={4} max={24} step={2} onChange={(v) => update((x) => { x.pattern.kaliCount = v; }, false)} />
              <LabeledSlider label="Hem Flare" value={d.pattern.flare} display={`${Math.round(d.pattern.flare * 100)}%`} min={0.05} max={1} step={0.05} onChange={(v) => update((x) => { x.pattern.flare = v; }, false)} />
            </>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  partsBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  parts: { marginTop: 10, backgroundColor: '#fff', borderRadius: radius.lg, padding: 12, borderWidth: 1, borderColor: colors.ghost },
  canvas: { marginTop: 12, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.ghost },
  zoom: { position: 'absolute', right: 10, top: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost },
  legend: { position: 'absolute', left: 10, top: 10, gap: 4, backgroundColor: 'rgba(255,255,255,0.9)', padding: 8, borderRadius: radius.base },
  toolbar: { marginTop: 12, backgroundColor: '#fff', borderRadius: radius.lg, padding: 6, borderWidth: 1, borderColor: colors.ghost, justifyContent: 'space-between' },
  tool: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: radius.md, gap: 2 },
  params: { marginTop: 8, marginBottom: 16, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
});
