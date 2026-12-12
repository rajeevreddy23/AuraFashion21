import React, { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, LabeledSlider, Notice, Num, Row, Screen, T } from '@/components/ui';
import Viewport3D from '@/studio/Viewport3D';
import { useApp } from '@/store/useApp';
import { bodyDims } from '@/studio/physics/rig';
import { liveMeshes } from '@/studio/export/live';
import { sliceGirth, verticalExtent } from '@/studio/measure3d';
import type { MeshData } from '@/studio/export/mesh';

interface Reading { label: string; height: number; garment: number | null; body: number | null }

/** 3D tape measure — girths of the draped garment and the avatar at any height, plus garment length. */
export default function Measure3D() {
  const d = useApp((s) => s.activeDesign());
  const { width } = useWindowDimensions();
  const dims = useMemo(() => bodyDims(d.body, d.sex === 'm'), [d.body, d.sex]);
  const presets = useMemo(() => [
    { label: 'Bust', y: dims.waistY + 0.27 * dims.k },
    { label: 'Underbust', y: dims.waistY + 0.17 * dims.k },
    { label: 'Waist', y: dims.waistY },
    { label: 'Hip', y: dims.waistY - 0.17 * dims.k },
    { label: 'Knee', y: 0.47 * dims.k },
    { label: 'Above hem', y: 0.08 * dims.k },
  ], [dims]);
  const [h, setH] = useState(Math.round(dims.waistY * 100));
  const [playing, setPlaying] = useState(true);
  const [rows, setRows] = useState<Reading[]>([]);
  const [len, setLen] = useState<{ top: number; bottom: number; length: number } | null>(null);
  const [err, setErr] = useState('');

  const meshes = (): { garment: MeshData[]; body: MeshData[] } => {
    const all = liveMeshes(true);
    return { garment: all.filter((m) => m.part === 'garment'), body: all.filter((m) => m.part === 'avatar') };
  };
  const take = (label: string, yM: number) => {
    try {
      setErr('');
      const { garment, body } = meshes();
      const g = sliceGirth(garment, yM), b = sliceGirth(body, yM);
      setRows((r) => [{ label, height: Math.round(yM * 1000) / 10, garment: g?.girth ?? null, body: b?.girth ?? null }, ...r.filter((x) => x.label !== label)].slice(0, 12));
      setLen(verticalExtent(garment));
    } catch (e) { setErr(e instanceof Error ? e.message : 'Open the 3D view first'); }
  };
  const all = () => { presets.forEach((p) => take(p.label, p.y)); };

  return (
    <Screen pad={false} header={<BackHeader title="3D Tape Measure" sub="Girths on the draped garment and the body" />}>
      <View style={{ height: Math.min(460, Math.max(340, width * 0.85)), backgroundColor: '#EDEBE6' }}>
        <Viewport3D design={d} motion="drape" playing={playing} view="front" style={{ flex: 1 }} />
        <View style={[st.tape, { bottom: `${Math.min(96, Math.max(2, (h / 100) / 1.95 * 100))}%` }]} pointerEvents="none" />
      </View>
      <View style={{ padding: 16, gap: 12 }}>
        <Notice tone="gold" icon="straighten" text="Let the cloth settle, then measure. The tape goes round the outside like a real tape, so it bridges folds and gathers." />
        <Row gap={8}>
          <Button title={playing ? 'Freeze cloth' : 'Resume'} icon={playing ? 'pause' : 'play_arrow'} kind="outline" style={{ flex: 1 }} onPress={() => setPlaying(!playing)} />
          <Button title="Measure all" icon="straighten" style={{ flex: 1 }} onPress={all} />
        </Row>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {presets.map((p) => <Chip key={p.label} label={p.label} onPress={() => { setH(Math.round(p.y * 100)); take(p.label, p.y); }} />)}
        </Row>
        <LabeledSlider label="Tape height from floor" value={h} display={`${h} cm`} min={5} max={170} step={1} onChange={setH} />
        <Button title={`Measure at ${h} cm`} kind="outline" onPress={() => take(`${h} cm`, h / 100)} />
        {err ? <Notice tone="maroon" icon="error_outline" text={err} /> : null}
        {len ? <T v="bodyMd">Garment runs from {len.top} cm down to {len.bottom} cm above the floor (length {len.length} cm).</T> : null}
        {rows.length ? (
          <View style={st.table}>
            <Row gap={0} style={st.head}>
              {['Point', 'Height', 'Garment', 'Body', 'Ease'].map((t) => <T key={t} v="labelLg" style={st.c}>{t}</T>)}
            </Row>
            {rows.map((r) => (
              <Row key={r.label} gap={0} style={st.row}>
                <T v="bodySm" style={st.c}>{r.label}</T>
                <Num v="bodySm" style={st.c}>{r.height}</Num>
                <Num v="bodySm" style={st.c}>{r.garment ?? '—'}</Num>
                <Num v="bodySm" style={st.c}>{r.body ?? '—'}</Num>
                <Num v="bodySm" style={[st.c, { color: r.garment != null && r.body != null && r.garment - r.body < 0 ? colors.error : colors.onSurface }]}>{r.garment != null && r.body != null ? `${r.garment - r.body > 0 ? '+' : ''}${(r.garment - r.body).toFixed(1)}` : '—'}</Num>
              </Row>
            ))}
          </View>
        ) : null}
        <T v="bodySm" color={colors.onSurfaceVariant}>All values in cm. Body girth is measured on the avatar's surface; compare with the design's measurements ({d.body.bust} / {d.body.waist} / {d.body.hip}).</T>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  tape: { position: 'absolute', left: '20%', right: '20%', height: 2, backgroundColor: '#E8A33D' },
  table: { borderRadius: radius.base, borderWidth: 1, borderColor: colors.ghost, overflow: 'hidden' },
  head: { backgroundColor: colors.surfaceLow },
  row: { borderTopWidth: 1, borderTopColor: colors.ghost },
  c: { flex: 1, paddingVertical: 8, paddingHorizontal: 6 },
});
