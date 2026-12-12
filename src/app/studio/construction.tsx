import React, { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { colors } from '@/theme';
import { BackHeader, Check, Chip, LabeledSlider, Notice, Row, Screen, T } from '@/components/ui';
import Viewport3D from '@/studio/Viewport3D';
import { useApp } from '@/store/useApp';
import type { View3D } from '@/studio/Garment3D';
import { Construction, constructionOf, Opening, ZipKind } from '@/studio/construction';
import { bom } from '@/studio/techpack';

const THREADS = ['#E9D8A6', '#C9A227', '#FFFFFF', '#1B1B1B', '#7A1530', '#0B6B48', '#0F5E7A', '#D11E6B'];
const ZIPS: { id: ZipKind; label: string }[] = [
  { id: 'hooks', label: 'Hooks & eyes' }, { id: 'invisible', label: 'Invisible zip' }, { id: 'metal', label: 'Metal zip' }, { id: 'none', label: 'No opening' },
];
const WHERE: { id: Opening; label: string }[] = [{ id: 'back', label: 'Centre back' }, { id: 'front', label: 'Centre front' }, { id: 'side', label: 'Side seam' }];

function Swatches({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return (
    <Row gap={8} style={{ flexWrap: 'wrap' }}>
      {THREADS.map((c) => (
        <Pressable key={c} onPress={() => onPick(c)} accessibilityLabel={`Colour ${c}`} style={[st.sw, { backgroundColor: c }, value.toUpperCase() === c && st.swOn]} />
      ))}
    </Row>
  );
}

/** Construction — topstitching, piping and the blouse opening, seen on the 3D garment and costed in the tech pack. */
export default function ConstructionScreen() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const { width } = useWindowDimensions();
  const [view, setView] = useState<View3D>('front');
  const [close, setClose] = useState(true);
  const c = constructionOf(d);
  const set = <K extends keyof Construction>(k: K, patch: Partial<Construction[K]>) =>
    update((x) => { const cur = constructionOf(x); x.construction = { ...cur, [k]: { ...cur[k], ...patch } }; });
  const notions = bom(d).filter((l) => l.section === 'Notion' && !/Polyester thread|Can-can|Drawstring/.test(l.item));

  return (
    <Screen pad={false} header={<BackHeader title="Construction" sub="Topstitch, piping, zips and hooks" />}>
      <View style={{ height: Math.min(440, Math.max(320, width * 0.8)), backgroundColor: '#EDEBE6' }}>
        <Viewport3D design={d} motion="drape" playing view={view} render={close ? { zoom: 1.8, fov: 22, height: 0.38 } : undefined} style={{ flex: 1 }} />
      </View>
      <View style={{ padding: 16, gap: 12 }}>
        <Row gap={6}>
          {(['front', 'back', 'side'] as View3D[]).map((v) => <Chip key={v} label={v[0].toUpperCase() + v.slice(1)} active={view === v} onPress={() => setView(v)} />)}
          <Chip label={close ? 'Close-up' : 'Full figure'} icon={close ? 'zoom_in' : 'zoom_out'} active={close} onPress={() => setClose(!close)} />
        </Row>

        <T v="titleLg">Topstitching</T>
        <Check checked={c.topstitch.on} onPress={() => set('topstitch', { on: !c.topstitch.on })} label="Show topstitching" />
        {c.topstitch.on ? (
          <View style={{ gap: 10 }}>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              <Chip label="Neckline" active={c.topstitch.neck} onPress={() => set('topstitch', { neck: !c.topstitch.neck })} />
              <Chip label="Blouse hem" active={c.topstitch.hem} onPress={() => set('topstitch', { hem: !c.topstitch.hem })} />
              <Chip label="Sleeve hems" active={c.topstitch.sleeve} onPress={() => set('topstitch', { sleeve: !c.topstitch.sleeve })} />
              <Chip label="Single row" active={c.topstitch.rows === 1} onPress={() => set('topstitch', { rows: 1 })} />
              <Chip label="Twin needle" active={c.topstitch.rows === 2} onPress={() => set('topstitch', { rows: 2 })} />
            </Row>
            <Swatches value={c.topstitch.color} onPick={(color) => set('topstitch', { color })} />
            <LabeledSlider label="Distance from edge" value={c.topstitch.offsetCm} display={`${c.topstitch.offsetCm.toFixed(1)} cm`} min={0.2} max={2} step={0.1} onChange={(offsetCm) => set('topstitch', { offsetCm })} />
            <LabeledSlider label="Stitch length" value={c.topstitch.stitchMm} display={`${c.topstitch.stitchMm.toFixed(1)} mm`} min={2} max={6} step={0.5} onChange={(stitchMm) => set('topstitch', { stitchMm })} />
          </View>
        ) : null}

        <T v="titleLg">Piping</T>
        <Check checked={c.piping.on} onPress={() => set('piping', { on: !c.piping.on })} label="Add piping cord" />
        {c.piping.on ? (
          <View style={{ gap: 10 }}>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              <Chip label="Neckline" active={c.piping.neck} onPress={() => set('piping', { neck: !c.piping.neck })} />
              <Chip label="Blouse hem" active={c.piping.hem} onPress={() => set('piping', { hem: !c.piping.hem })} />
              <Chip label="Sleeve hems" active={c.piping.sleeve} onPress={() => set('piping', { sleeve: !c.piping.sleeve })} />
            </Row>
            <Swatches value={c.piping.color} onPick={(color) => set('piping', { color })} />
            <LabeledSlider label="Cord thickness" value={c.piping.sizeMm} display={`${c.piping.sizeMm} mm`} min={2} max={8} step={1} onChange={(sizeMm) => set('piping', { sizeMm })} />
          </View>
        ) : null}

        <T v="titleLg">Blouse opening</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {ZIPS.map((z) => <Chip key={z.id} label={z.label} active={c.zip.kind === z.id} onPress={() => set('zip', { kind: z.id })} />)}
        </Row>
        {c.zip.kind !== 'none' ? (
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {WHERE.map((w) => <Chip key={w.id} label={w.label} active={c.zip.where === w.id} onPress={() => { set('zip', { where: w.id }); setView(w.id === 'side' ? 'side' : w.id); }} />)}
          </Row>
        ) : null}

        <Notice tone="gold" icon="assignment" text="These go into the tech pack bill of materials with lengths from the real pattern." />
        {notions.map((n) => (
          <Row key={n.item} style={st.line}>
            <View style={{ flex: 1 }}><T v="titleSm">{n.item}</T><T v="bodySm" color={colors.onSurfaceVariant}>{n.spec}{n.placement ? ` · ${n.placement}` : ''}</T></View>
            <T v="titleSm">{n.qty} {n.unit}</T>
          </Row>
        ))}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  sw: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  swOn: { borderWidth: 3, borderColor: colors.primary },
  line: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.outline, alignItems: 'center', gap: 8 },
});
