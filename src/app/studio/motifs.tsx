import React, { useMemo, useRef, useState } from 'react';
import { Image, LayoutChangeEvent, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius, shadow } from '@/theme';
import { BackHeader, Button, Chip, IconBtn, LabeledSlider, Num, Row, Screen, Segmented, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import Viewport3D from '@/studio/Viewport3D';
import PatternCanvas from '@/studio/PatternCanvas';
import { useApp } from '@/store/useApp';
import { MOTIF_LIBRARY, MotifShape, TECHNIQUES, Technique, ZONES, Zone, motifCostEstimate, motifCount, motifName } from '@/studio/motifs';
import { StudioNav } from '@/studio/StudioChrome';
import { MotifIcon } from '@/studio/MotifIcon';
import { PartKey } from '@/studio/model';
import { PREMIUM_FREE, rupee } from '@/config/pricing';

const COLORS = ['#E2C178', '#F3D68A', '#D9D9D9', '#FFFFFF', '#C2185B', '#0B5D3F', '#9E1B32', '#1F2F5C'];
const PART_OF: Record<Zone, PartKey> = {
  'skirt-allover': 'skirt', 'skirt-border': 'skirt', 'blouse-front': 'front', 'blouse-back': 'back', 'blouse-sleeve': 'sleeve', 'dupatta-allover': 'dupatta', 'dupatta-border': 'dupatta',
};

/** Add small designs (buttis / motifs) to the active design — synced to 2D pattern and 3D. */
export default function MotifStudio() {
  const d = useApp((s) => s.activeDesign());
  const addMotif = useApp((s) => s.addMotif);
  const removeMotif = useApp((s) => s.removeMotif);
  const update = useApp((s) => s.updateDesign);
  const startTryOn = useApp((s) => s.startTryOn);
  const designPrice = useApp((s) => s.prices.design.price);
  const plan = useApp((s) => s.plan);
  const [shape, setShape] = useState<MotifShape>('paisley');
  const [zone, setZone] = useState<Zone>('skirt-allover');
  const [tech, setTech] = useState<Technique>('zari');
  const [size, setSize] = useState(4);
  const [spacing, setSpacing] = useState(12);
  const [color, setColor] = useState(COLORS[0]);
  const [view, setView] = useState<'3d' | '2d'>('3d');
  const [mode, setMode] = useState<'repeat' | 'single'>('repeat');
  const [at, setAt] = useState({ u: 0, v: 0.5 });

  const zones = ZONES.filter((z) => !(d.type === 'blouse' && z.zone.startsWith('skirt')));
  const single = mode === 'single';
  const draft = { uid: 'draft', shape, zone, technique: tech, sizeCm: size, spacingCm: Math.max(spacing, size + 1), color, ...(single ? { at } : {}) };
  const count = motifCount(d, draft);
  const total = useMemo(() => d.motifs.reduce((s, m) => s + motifCostEstimate(d, m), 0), [d]);

  const add = () => {
    if (count > 3000) return toast('Too many motifs — increase spacing');
    if (!addMotif({ shape, zone, technique: tech, sizeCm: size, spacingCm: Math.max(spacing, size + 1), color, ...(single ? { at } : {}) })) {
      toast('Free plan: up to 3 motif layers — upgrade to add more');
      router.push('/wallet');
      return;
    }
    toast(`${count} ${MOTIF_LIBRARY.find((m) => m.shape === shape)!.name} added`);
  };

  return (
    <Screen
      pad={false}
      header={<BackHeader title="Small Designs (Motifs)" sub={d.name} right={<Tag label={`${d.motifs.length} layers`} icon="layers" color={colors.primary} bg={colors.primarySoft} />} />}
      footer={
        <View style={{ gap: 8, marginHorizontal: -16 }}>
          <Row gap={10} style={{ paddingHorizontal: 16 }}>
            <Button title={`Try On (${rupee(designPrice)})`} icon="auto_awesome" kind="tonal" style={{ flex: 1 }} onPress={() => { startTryOn({ mode: 'design', designId: d.id }); router.push('/tryon/upload'); }} />
            <Button title="Get Quotes" icon="gavel" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/custom/request', params: { designId: d.id } })} />
          </Row>
          <StudioNav />
        </View>
      }
    >
      <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
        <Segmented value={view} onChange={setView} items={[{ key: '3d', label: '3D Preview', icon: 'view_in_ar' }, { key: '2d', label: 'On Pattern', icon: 'straighten' }]} />
      </View>
      <View style={[st.stage, shadow]}>
        {view === '3d' ? (
          <View style={{ height: 400 }}>
            <Viewport3D style={{ flex: 1 }} design={d} motion="drape" playing view={zone === 'blouse-back' ? 'back' : 'front'} wind={0.6} />
          </View>
        ) : (
          <PatternCanvas part={PART_OF[zone]} tool="select" zoom={1} layers={{ pattern: true, stitching: true, measurements: false, fabric: true }} height={400} />
        )}
      </View>

      <View style={{ paddingHorizontal: 16 }}>
        <T v="titleSm" style={{ marginTop: 16, marginBottom: 8 }}>1. Choose a motif</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {MOTIF_LIBRARY.map((m) => (
            <Pressable key={m.shape} onPress={() => setShape(m.shape)} style={[st.motif, shape === m.shape && { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.primarySoft }]}>
              <MotifIcon shape={m.shape} size={36} color={shape === m.shape ? colors.primary : colors.secondary} />
              <T v="labelSm" style={{ marginTop: 4, textAlign: 'center' }}>{m.name}</T>
            </Pressable>
          ))}
        </ScrollView>
        <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
          <Button title="Heritage borders & patterns" icon="layers" kind="outline" small onPress={() => router.push('/studio/heritage')} />
          <Button title="Upload your own design" icon="add_photo_alternate" kind="outline" small onPress={() => router.push({ pathname: '/studio/heritage', params: { upload: '1' } })} />
        </Row>

        <T v="titleSm" style={{ marginTop: 16, marginBottom: 8 }}>2. Where on the dress</T>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {zones.map((z) => <Chip key={z.zone} label={z.name} active={zone === z.zone} onPress={() => setZone(z.zone)} />)}
        </Row>

        <T v="titleSm" style={{ marginTop: 16, marginBottom: 8 }}>3. Work type</T>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {TECHNIQUES.map((t) => <Chip key={t.t} label={t.name} icon={t.metallic ? 'auto_awesome' : undefined} active={tech === t.t} onPress={() => setTech(t.t)} />)}
        </Row>

        <T v="titleSm" style={{ marginTop: 16, marginBottom: 8 }}>4. Placement</T>
        <Segmented value={mode} onChange={setMode} items={[{ key: 'repeat', label: 'Repeat pattern', icon: 'grid_on' }, { key: 'single', label: 'Place one (drag)', icon: 'pan_tool' }]} />
        {single && (
          <PlacementPad
            part={PART_OF[zone] === 'front' || PART_OF[zone] === 'back' ? 'blouse' : PART_OF[zone] === 'sleeve' ? 'sleeve' : (PART_OF[zone] as 'skirt' | 'dupatta')}
            fabric={PART_OF[zone] === 'dupatta' ? d.fabrics.dupatta.color : PART_OF[zone] === 'skirt' ? d.fabrics.skirt.color : d.fabrics.blouse.color}
            at={at}
            onMove={setAt}
            placed={d.motifs.filter((m) => m.at && m.zone === zone).map((m) => ({ ...m.at!, color: m.color }))}
            color={color}
          />
        )}

        <View style={st.box}>
          <LabeledSlider label="Motif size" value={size} display={`${size.toFixed(1)} cm`} min={1.5} max={15} step={0.5} onChange={setSize} />
          {!single && <LabeledSlider label={zone.endsWith('border') ? 'Gap between motifs' : 'Spacing (grid)'} value={spacing} display={`${spacing} cm`} min={3} max={40} step={1} onChange={setSpacing} />}
          <T v="labelMd" color={colors.onSurfaceVariant} style={{ marginBottom: 6 }}>Colour</T>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {COLORS.map((c) => (
              <Pressable key={c} onPress={() => setColor(c)} style={[st.sw, { backgroundColor: c }, color === c && { borderColor: colors.primary, borderWidth: 3 }]} />
            ))}
          </Row>
          <Row style={st.estimate}>
            <View style={{ flex: 1 }}>
              <Num v="titleSm">{count} motifs</Num>
              <T v="bodySm" color={colors.onSurfaceVariant}>≈ {rupee(motifCostEstimate(d, draft))} handwork (estimate)</T>
            </View>
            <Button title="Add to dress" icon="add" onPress={add} />
          </Row>
        </View>

        <Row style={{ justifyContent: 'space-between', marginTop: 18 }}>
          <T v="headlineSm">On this design</T>
          {plan === 'free' && !PREMIUM_FREE ? <Tag label={`${d.motifs.length}/3 free`} /> : null}
        </Row>
        {d.motifs.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>No small designs yet — add one above.</T> : null}
        <View style={{ gap: 8, marginTop: 10 }}>
          {d.motifs.map((m) => (
            <Row key={m.uid} gap={10} style={st.layer}>
              <View style={[st.mIcon, { backgroundColor: d.fabrics.skirt.color }]}>{m.tile ? <Image source={{ uri: `data:image/jpeg;base64,${m.tile.jpg}` }} style={{ width: 26, height: 26 }} resizeMode="contain" /> : <MotifIcon shape={m.shape} size={26} color={m.color} />}</View>
              <View style={{ flex: 1 }}>
                <T v="titleSm" numberOfLines={1}>{motifName(m)} • {TECHNIQUES.find((x) => x.t === m.technique)!.name}</T>
                <Num v="bodySm" color={colors.onSurfaceVariant}>{ZONES.find((z) => z.zone === m.zone)!.name} • {m.at ? `${m.sizeCm} cm, placed by hand` : `${m.sizeCm} cm every ${m.spacingCm} cm • ${motifCount(d, m)} pcs`}</Num>
              </View>
              <Num v="labelLg">{rupee(motifCostEstimate(d, m))}</Num>
              <IconBtn name="delete_outline" size={20} color={colors.maroon} onPress={() => removeMotif(m.uid)} />
            </Row>
          ))}
        </View>
        {d.motifs.length ? (
          <View style={st.total}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="titleSm">Estimated handwork</T>
              <Num v="titleLg" color={colors.secondary}>{rupee(total)}</Num>
            </Row>
            <T v="bodySm" color={colors.onSurfaceVariant}>Indicative only — boutiques quote the final price. Stitching is quoted separately.</T>
            <Button title="Clear all motifs" icon="layers_clear" small kind="ghost" style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} onPress={() => update((x) => { x.motifs = []; })} />
          </View>
        ) : null}
        <View style={{ height: 16 }} />
      </View>
    </Screen>
  );
}

/**
 * Drag-to-place pad for one motif. The skirt runs all the way round, so the pad is centred on the front
 * (u = 0) with the back seam at both edges.
 */
function PlacementPad({ part, fabric, at, onMove, placed, color }: { part: 'skirt' | 'dupatta' | 'blouse' | 'sleeve'; fabric: string; at: { u: number; v: number }; onMove: (p: { u: number; v: number }) => void; placed: { u: number; v: number; color: string }[]; color: string }) {
  const [size, setSize] = useState({ w: 1, h: 1 });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const wrap = part === 'skirt';
  const toX = (u: number) => (wrap ? ((u + 0.5) % 1) : u);
  const fromX = (x: number) => (wrap ? (x + 0.5) % 1 : x);
  const clamp = (v: number) => Math.min(0.98, Math.max(0.02, v));
  const set = (lx: number, ly: number) => onMove({ u: fromX(clamp(lx / sizeRef.current.w)), v: clamp(ly / sizeRef.current.h) });
  const pr = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => set(e.nativeEvent.locationX, e.nativeEvent.locationY),
      onPanResponderMove: (e) => set(e.nativeEvent.locationX, e.nativeEvent.locationY),
    })
  ).current;
  const h = part === 'dupatta' ? 260 : 180;
  return (
    <View style={{ marginTop: 10 }}>
      <View
        style={[st.pad, { height: h, backgroundColor: fabric }]}
        onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        {...pr.panHandlers}
        accessibilityLabel="Drag to place the motif"
      >
        {wrap && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <View style={[st.guide, { left: '50%' }]} />
            <T v="labelSm" color="#fff" style={[st.padLabel, { left: '50%', marginLeft: -16 }]}>FRONT</T>
            <T v="labelSm" color="#fff" style={[st.padLabel, { left: 6 }]}>BACK</T>
          </View>
        )}
        {placed.map((p, i) => (
          <View key={i} pointerEvents="none" style={[st.dotPlaced, { left: toX(p.u) * size.w - 6, top: p.v * size.h - 6, backgroundColor: p.color }]} />
        ))}
        <View pointerEvents="none" style={[st.marker, { left: toX(at.u) * size.w - 14, top: at.v * size.h - 14, borderColor: color }]}>
          <Icon name="add" size={18} color="#fff" />
        </View>
      </View>
      <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>Drag on the fabric to choose the spot, then tap “Add to dress”. The 3D preview shows it on the garment.</T>
    </View>
  );
}

const st = StyleSheet.create({
  pad: { borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.ghost },
  guide: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(255,255,255,0.5)' },
  padLabel: { position: 'absolute', top: 4, opacity: 0.85 },
  dotPlaced: { position: 'absolute', width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: '#fff' },
  marker: { position: 'absolute', width: 28, height: 28, borderRadius: 14, borderWidth: 3, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  stage: { marginHorizontal: 16, marginTop: 10, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#fff', borderWidth: 1, borderColor: colors.ghost },
  motif: { width: 88, alignItems: 'center', padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.ghost, backgroundColor: '#fff' },
  box: { marginTop: 16, backgroundColor: '#fff', borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.ghost },
  sw: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: colors.ghost },
  estimate: { marginTop: 14, backgroundColor: colors.goldSoft, borderRadius: radius.md, padding: 10, gap: 10 },
  layer: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 10, borderWidth: 1, borderColor: colors.ghost },
  mIcon: { width: 40, height: 40, borderRadius: radius.base, alignItems: 'center', justifyContent: 'center' },
  total: { marginTop: 12, backgroundColor: colors.goldSoft, borderRadius: radius.lg, padding: 12 },
});
