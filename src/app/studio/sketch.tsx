/**
 * PHASE 1 — Advanced 2D Fashion Design Studio (full-screen workspace).
 * Templates → independent garment components (front & back) → free drawing layers → save / export →
 * "Make it Real" (realistic garment generation).
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Icon } from '@/components/Icon';
import { LabeledSlider, Row, Slider, T, toast } from '@/components/ui';
import { Chip } from '@/studio/AtelierChip';
import { MOTIF_LIBRARY } from '@/studio/motifs';
import { MotifIcon } from '@/studio/MotifIcon';
import { OPTIONS, PALETTE, pretty, TEMPLATES } from '@/sketch/garment';
import { designById } from '@/sketch/designLibrary';
import { DEFAULT_SKIN, SKIN_TONES } from '@/sketch/figure';
import { SketchCanvas } from '@/sketch/SketchCanvas';
import { downloadPng, exportPng } from '@/sketch/exportImage';
import { canDownload } from '@/services/paidGate';
import { ExportHost } from '@/sketch/ExportHost';
import { activeLayer, newLayer, newSketch, useEditor, useLibrary } from '@/sketch/store';
import { saveSketch } from '@/services/designSync';
import Window3D from '@/studio/Window3D';
import { drawingSvg } from '@/studio/drawingTexture';
import PatternEditor from '@/studio/PatternEditor';
import PiecePanel from '@/studio/PiecePanel';
import { MALE_ARCHETYPES, BODY_ARCHETYPES, Body } from '@/studio/model';
import { defaultBodyFor } from '@/studio/fromSketch';
import { GarmentSpec, PartKey, PartLook, TemplateId, Tool } from '@/sketch/types';

const TOOLS: { t: Tool; icon: string; label: string }[] = [
  { t: 'select', icon: 'cursor-default-outline', label: 'Select / move' },
  { t: 'pen', icon: 'pen', label: 'Pen' },
  { t: 'brush', icon: 'brush', label: 'Brush' },
  { t: 'eraser', icon: 'eraser', label: 'Eraser' },
  { t: 'line', icon: 'vector-line', label: 'Line' },
  { t: 'curve', icon: 'vector-curve', label: 'Curve' },
  { t: 'rect', icon: 'rectangle-outline', label: 'Rectangle' },
  { t: 'ellipse', icon: 'ellipse-outline', label: 'Ellipse' },
  { t: 'pan', icon: 'hand-back-right-outline', label: 'Pan' },
];

type PanelKey = 'garment' | 'fabric' | 'decor' | 'layers' | 'stroke' | 'avatar' | 'pieces';
type Mode = '2d' | 'pattern' | 'split' | 'pat3d' | '3d';

export default function SketchStudio() {
  const { id, template, preset, figure, draw, t: stamp } = useLocalSearchParams<{ id?: string; template?: string; preset?: string; figure?: string; draw?: string; t?: string }>();
  const lib = useLibrary();
  const ed = useEditor();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= 900;
  const narrow = width < 440;
  const [panel, setPanel] = useState<PanelKey>('garment');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Mode>(() => (width >= 900 ? 'split' : '2d'));
  const [avBody, setAvBody] = useState<Partial<Body>>({});
  const [avStyle, setAvStyle] = useState<'mannequin' | 'human'>('human');
  const [pieceSel, setPieceSel] = useState<string | null>(null);
  const patternMode = mode === 'pattern' || mode === 'pat3d';
  const choosePiece = (id: string | null) => { setPieceSel(id); if (id) setPanel('pieces'); };
  const switchMode = (m: Mode) => { setMode(m); if (m === 'pattern' || m === 'pat3d') setPanel('pieces'); else if (panel === 'pieces') setPanel('garment'); };

  // open existing design or start from a template
  useEffect(() => {
    const existing = id ? lib.sketches.find((s) => s.id === id) : undefined;
    if (existing) ed.open(existing);
    else if (!ed.doc || template || preset) {
      const p = designById(preset);
      const fig = figure === 'male' || figure === 'none' ? figure : 'female';
      if (p) ed.open(newSketch(p.template, p.name, { figure: fig, patch: p.spec }));
      else {
        const t = (template && template in TEMPLATES ? template : 'lehenga') as TemplateId;
        ed.open(newSketch(t, t === 'custom' ? 'My drawing' : `${TEMPLATES[t].label} design`, { figure: fig }));
      }
      if (draw) ed.setTool('pen');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, template, preset, figure, stamp]);

  // keyboard shortcuts on web (Ctrl/Cmd+Z, Shift+Z / Y, Delete, Ctrl+D, V/P/B/E)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const st = useEditor.getState();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); st.redo(); }
      else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); st.duplicateSelected(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') st.deleteSelected();
      else if (!mod) {
        if (e.key === 'm') { st.set({ mirror: !st.mirror }); return; }
        const map: Record<string, Tool> = { v: 'select', p: 'pen', b: 'brush', e: 'eraser', l: 'line', c: 'curve', r: 'rect', o: 'ellipse', h: 'pan' };
        if (map[e.key]) st.setTool(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const doc = ed.doc;
  const inkFront = useMemo(() => drawingSvg(doc?.views.front), [doc?.views.front]);
  const inkBack = useMemo(() => drawingSvg(doc?.views.back), [doc?.views.back]);
  const drawing = useMemo(() => ({ front: inkFront || undefined, back: inkBack || undefined }), [inkFront, inkBack]);
  if (!doc) return null;
  const v = doc.views[ed.view];
  const g = v.garment;
  const layer = activeLayer(ed);
  const avSex: 'f' | 'm' = (v.figure ?? 'female') === 'male' ? 'm' : 'f';
  const avDefaults = { height: 165, bust: 88, waist: 72, hip: 98, shoulder: 38, ...defaultBodyFor(avSex) } as Record<string, number>;

  const save = async () => {
    setBusy(true);
    try {
      const saved = await saveSketch(doc);
      ed.open({ ...saved }); // keep server id + version
      useEditor.setState({ view: ed.view });
      toast('Design saved — private to you');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  };
  const doExport = async () => {
    if (!canDownload()) return;
    setBusy(true);
    try {
      const b64 = await exportPng(ed.view, 4); // 2400 x 3200 px
      await downloadPng(b64, `${doc.name}-${ed.view}`);
      toast('High-resolution PNG exported');
    } catch {
      toast('Export failed');
    } finally {
      setBusy(false);
    }
  };
  const makeReal = async () => {
    await save();
    router.push({ pathname: '/studio/generate', params: { id: useEditor.getState().doc!.id } });
  };

  // on phones the workspace switches get their own row so nothing is cut off
  const compactTop = width < 640;
  const segBlock = (
    <>
      <View style={st.viewSeg}>
        {(['front', 'back'] as const).map((k) => (
          <Pressable key={k} onPress={() => ed.setView(k)} style={[st.viewSegItem, ed.view === k && st.viewSegOn]}>
            <T v="labelMd" color={ed.view === k ? colors.white : colors.onSurfaceVariant}>{narrow ? (k === 'front' ? 'F' : 'B') : k === 'front' ? 'Front' : 'Back'}</T>
          </Pressable>
        ))}
      </View>
      <View style={st.viewSeg}>
        {(wide ? (['2d', 'pattern', 'split', 'pat3d', '3d'] as const) : (['2d', 'pattern', '3d'] as const)).map((k) => (
          <Pressable key={k} onPress={() => switchMode(k)} style={[st.viewSegItem, mode === k && st.viewSegOn]} accessibilityLabel={`${k} workspace`}>
            <T v="labelMd" color={mode === k ? colors.white : colors.onSurfaceVariant}>{k === '2d' ? '2D' : k === '3d' ? '3D' : k === 'pattern' ? 'Pattern' : k === 'pat3d' ? 'Pattern+3D' : '2D+3D'}</T>
          </Pressable>
        ))}
      </View>
    </>
  );
  const topBar = (
    <View>
    <View style={[st.top, { paddingTop: insets.top + 6 }]}>
      <Pressable onPress={() => (ed.dirty ? save().then(() => router.back()) : router.back())} style={st.iconBtn} accessibilityLabel="Back">
        <Icon name="arrow_back_ios_new" size={18} />
      </Pressable>
      {wide ? null : (
        <Pressable onPress={() => router.navigate('/(tabs)/home' as never)} style={st.iconBtn} accessibilityLabel="Home">
          <Icon name="home" size={20} />
        </Pressable>
      )}
      <TextInput value={doc.name} onChangeText={(t) => ed.edit((d) => { d.name = t.slice(0, 80); })} style={st.name} maxLength={80} />
      <Pressable onPress={ed.undo} disabled={!ed.past.length} style={st.iconBtn} accessibilityLabel="Undo"><Icon name="undo" size={20} color={ed.past.length ? colors.onSurface : colors.outlineVariant} /></Pressable>
      <Pressable onPress={ed.redo} disabled={!ed.future.length} style={st.iconBtn} accessibilityLabel="Redo"><Icon name="redo" size={20} color={ed.future.length ? colors.onSurface : colors.outlineVariant} /></Pressable>
      {compactTop ? null : segBlock}
      <Pressable onPress={doExport} style={st.iconBtn} accessibilityLabel="Export"><Icon name="file_download" size={20} /></Pressable>
      {narrow ? (
        <Pressable onPress={save} style={[st.saveRound, busy && { opacity: 0.6 }]} disabled={busy} accessibilityLabel={ed.dirty ? 'Save' : 'Saved'}>
          <Icon name={ed.dirty ? 'save' : 'check'} size={18} color={colors.goldLight} />
        </Pressable>
      ) : (
        <Pressable onPress={save} style={[st.saveBtn, busy && { opacity: 0.6 }]} disabled={busy}>
          <T v="labelLg" color={colors.white}>{ed.dirty ? 'Save' : 'Saved'}</T>
        </Pressable>
      )}
    </View>
    {compactTop ? <View style={st.topRow2}>{segBlock}</View> : null}
    </View>
  );

  const toolbar = (
    <View style={st.tools}>
      {TOOLS.map((x) => (
        <Pressable key={x.t} onPress={() => ed.setTool(x.t)} style={[st.tool, ed.tool === x.t && st.toolOn]} accessibilityLabel={x.label} testID={`tool-${x.t}`}>
          <Icon name={x.icon} size={21} color={ed.tool === x.t ? colors.white : colors.onSurface} />
        </Pressable>
      ))}
      <Pressable onPress={() => { ed.set({ mirror: !ed.mirror }); toast(ed.mirror ? 'Mirror drawing off' : 'Mirror drawing on: both sides draw together'); }} style={[st.tool, ed.mirror && st.toolOn]} accessibilityLabel="Mirror drawing" testID="tool-mirror">
        <Icon name="flip" size={21} color={ed.mirror ? colors.white : colors.onSurface} />
      </Pressable>
      <View style={st.sep} />
      <Pressable onPress={() => ed.set({ zoom: Math.min(6, ed.zoom * 1.25) })} style={st.tool} accessibilityLabel="Zoom in"><Icon name="zoom_in" size={21} /></Pressable>
      <Pressable onPress={() => ed.set({ zoom: Math.max(0.5, ed.zoom / 1.25) })} style={st.tool} accessibilityLabel="Zoom out"><Icon name="zoom_out" size={21} /></Pressable>
      <Pressable onPress={() => ed.set({ zoom: 1, pan: { x: 0, y: 0 } })} style={st.tool} accessibilityLabel="Fit"><Icon name="fit_screen" size={21} /></Pressable>
      {ed.selected ? (
        <>
          <View style={st.sep} />
          <Pressable onPress={ed.duplicateSelected} style={st.tool} accessibilityLabel="Duplicate"><Icon name="content_copy" size={19} /></Pressable>
          <Pressable onPress={ed.deleteSelected} style={st.tool} accessibilityLabel="Delete"><Icon name="delete_outline" size={21} color={colors.error} /></Pressable>
        </>
      ) : null}
    </View>
  );

  const pick = <K extends keyof GarmentSpec>(key: K, label: string, opts: readonly string[]) => (
    <View style={{ marginBottom: 12 }}>
      <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>{label}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {opts.map((o) => <Chip key={o} label={pretty(o)} active={g[key] === o} onPress={() => ed.setGarment({ [key]: o } as Partial<GarmentSpec>)} />)}
      </ScrollView>
    </View>
  );
  const swatches = (value: string, onPick: (c: string) => void) => (
    <View style={st.swatches}>
      {PALETTE.map((c) => (
        <Pressable key={c} onPress={() => onPick(c)} style={[st.swatch, { backgroundColor: c }, value === c && st.swatchOn]} accessibilityLabel={`Colour ${c}`} />
      ))}
    </View>
  );
  const tmpl = TEMPLATES[g.template];

  const group: 'traditional' | 'modern' | 'free' = g.template === 'custom' ? 'free' : tmpl.modern ? 'modern' : 'traditional';
  const TRAD: TemplateId[] = ['saree', 'lehenga', 'kurti', 'salwar', 'anarkali', 'gown', 'skirt', 'trousers'];
  const MODERN: TemplateId[] = ['western', 'crop_top', 'coord', 'coord_pants', 'bodycon', 'jumpsuit', 'shirt'];
  const parts: { k: PartKey; label: string; icon: string }[] = [
    ...(tmpl.top ? [{ k: 'top' as PartKey, label: tmpl.saree ? 'Blouse' : tmpl.cropTop || g.template === 'crop_top' ? 'Top' : 'Bodice', icon: 'checkroom' }] : []),
    ...(tmpl.top ? [{ k: 'sleeves' as PartKey, label: 'Sleeves', icon: 'back_hand' }] : []),
    ...(tmpl.top ? [{ k: 'collar' as PartKey, label: 'Neck & collar', icon: 'face' }] : []),
    ...(tmpl.skirt || tmpl.pants ? [{ k: 'bottom' as PartKey, label: tmpl.saree ? 'Saree drape' : tmpl.pants && !tmpl.skirt ? 'Pants' : 'Skirt', icon: 'straighten' }] : []),
    ...(tmpl.saree || (tmpl.top && !tmpl.modern) ? [{ k: 'dupatta' as PartKey, label: tmpl.saree ? 'Pallu' : 'Dupatta', icon: 'waves' }] : []),
    ...(tmpl.skirt ? [{ k: 'border' as PartKey, label: 'Border', icon: 'horizontal_rule' }] : []),
  ];
  const sel: PartKey | null = ed.partSel && parts.some((x) => x.k === ed.partSel) ? ed.partSel : parts[0]?.k ?? null;
  const look = sel ? g.looks?.[sel] ?? {} : {};
  const lookChips = (label: string, opts: readonly string[], cur: string | undefined, onPick: (o: string) => void) => (
    <View style={{ marginBottom: 12 }}>
      <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>{label}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {opts.map((o) => <Chip key={o} label={pretty(o)} active={cur === o} onPress={() => onPick(o)} />)}
      </ScrollView>
    </View>
  );
  const partShapes: Record<PartKey, React.ReactNode> = {
    top: (
      <>
        {pick('neckline', 'Neckline', OPTIONS.neckline)}
        {tmpl.skirt && !tmpl.cropTop && !tmpl.saree && pick('waistline', 'Waistline', OPTIONS.waistline)}
        {tmpl.topToHem && pick('length', 'Top length', ['crop', 'hip'])}
        {pick('embroidery', 'Embroidery', OPTIONS.embroidery)}
      </>
    ),
    sleeves: pick('sleeve', 'Sleeve style', OPTIONS.sleeve),
    collar: <>{pick('neckline', 'Neckline', OPTIONS.neckline)}{pick('collar', 'Collar', OPTIONS.collar)}</>,
    bottom: (
      <>
        {tmpl.skirt && pick('skirt', 'Skirt shape', OPTIONS.skirt)}
        {(tmpl.skirt || g.template === 'trousers') && pick('length', 'Length', OPTIONS.length)}
        {tmpl.pants && pick('pants', 'Pant style', OPTIONS.pants)}
      </>
    ),
    dupatta: tmpl.saree ? null : (
      <Row style={st.switchRow}>
        <T color={colors.onSurface} v="bodyMd" style={{ flex: 1 }}>Show dupatta</T>
        <Switch value={g.dupatta} onValueChange={(x) => ed.setGarment({ dupatta: x })} trackColor={{ true: colors.primary }} />
      </Row>
    ),
    border: <>{pick('border', 'Border style', OPTIONS.border)}{pick('embroidery', 'Hem embroidery', OPTIONS.embroidery)}</>,
  };

  const panels: Record<PanelKey, React.ReactNode> = {
    pieces: <PiecePanel spec={g} sex={avSex} skin={v.skin ?? DEFAULT_SKIN} body={avBody} selected={pieceSel} onSelect={setPieceSel} />,
    garment: (
      <>
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Model</T>
        <Row gap={8} style={{ marginBottom: 8 }}>
          {([['female', 'Woman'], ['male', 'Man'], ['none', 'No model']] as const).map(([k, label]) => (
            <Chip key={k} label={label} active={(v.figure ?? 'female') === k} onPress={() => ed.edit((d) => { d.views.front.figure = k; d.views.back.figure = k; })} />
          ))}
        </Row>
        {(v.figure ?? 'female') !== 'none' ? (
          <View style={[st.swatches, { marginBottom: 14 }]}>
            {SKIN_TONES.map((c) => (
              <Pressable key={c} onPress={() => ed.edit((d) => { d.views.front.skin = c; d.views.back.skin = c; })} style={[st.swatch, { backgroundColor: c }, (v.skin ?? DEFAULT_SKIN) === c && st.swatchOn]} accessibilityLabel={`Skin tone ${c}`} />
            ))}
          </View>
        ) : null}
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>1 · Dress type</T>
        <View style={st.groupSeg}>
          {([['traditional', 'Traditional'], ['modern', 'Modern'], ['free', 'Free sketch']] as const).map(([k, label]) => (
            <Pressable key={k} onPress={() => {
              if (k === group) return;
              if (k === 'free') { ed.applyTemplate('custom'); ed.setTool('pen'); toast('Blank croquis — draw your own dress with the pen'); }
              else ed.applyTemplate(k === 'modern' ? 'crop_top' : 'lehenga');
            }} style={[st.groupItem, group === k && st.groupOn]}>
              <T v="labelLg" color={group === k ? colors.white : colors.onSurfaceVariant}>{label}</T>
            </Pressable>
          ))}
        </View>
        {group === 'free' ? (
          <View style={st.freeBox}>
            <T color={colors.onSurface} v="titleSm">Draw it your way</T>
            <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 4 }}>Sketch any modern silhouette freehand on the croquis. Pen for outlines, Brush for fills, Curve for clean seams, Eraser to fix. Add buttons, mirrors and motifs from Decor.</T>
            <Row gap={8} style={{ marginTop: 10, flexWrap: 'wrap' }}>
              {(['pen', 'brush', 'curve', 'eraser'] as Tool[]).map((x) => <Chip key={x} label={pretty(x)} active={ed.tool === x} onPress={() => ed.setTool(x)} />)}
            </Row>
            <T v="labelMd" color={colors.onSurfaceVariant} style={[st.label, { marginTop: 12 }]}>Or start from a modern base</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {MODERN.map((t) => <Chip key={t} label={TEMPLATES[t].label} onPress={() => ed.applyTemplate(t)} />)}
            </ScrollView>
          </View>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 10, marginBottom: 14 }}>
              {(group === 'modern' ? MODERN : TRAD).map((t) => <Chip key={t} label={TEMPLATES[t].label} active={g.template === t} onPress={() => ed.applyTemplate(t)} />)}
            </ScrollView>

            <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>2 · Pick a part to design</T>
            <View style={st.partGrid}>
              {parts.map((x) => {
                const on = x.k === sel;
                const has = !!g.looks?.[x.k] && Object.values(g.looks[x.k]!).some(Boolean);
                return (
                  <Pressable key={x.k} onPress={() => ed.set({ partSel: x.k })} style={[st.partBtn, on && st.partOn]} accessibilityLabel={`Design ${x.label}`}>
                    <Icon name={x.icon} size={18} color={on ? colors.white : colors.primary} />
                    <T v="labelMd" color={on ? colors.white : colors.onSurface} numberOfLines={1}>{x.label}</T>
                    {has ? <View style={st.partDot} /> : null}
                  </Pressable>
                );
              })}
            </View>

            {sel ? (
              <View style={st.partCard}>
                <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                  <T color={colors.onSurface} v="titleSm">{parts.find((x) => x.k === sel)?.label} · shape</T>
                  <T v="labelSm" color={colors.onSurfaceVariant}>{ed.view} view</T>
                </Row>
                {partShapes[sel]}
                <T color={colors.onSurface} v="titleSm" style={{ marginTop: 4, marginBottom: 8 }}>{parts.find((x) => x.k === sel)?.label} · colour & fabric</T>
                <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Colour</T>
                {swatches(look.colour ?? '', (c) => ed.setLook(sel, { colour: c }))}
                {lookChips('Print', OPTIONS.pattern, look.pattern, (o) => ed.setLook(sel, { pattern: o as PartLook['pattern'] }))}
                {look.pattern && look.pattern !== 'solid' ? (
                  <>
                    <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Print colour</T>
                    {swatches(look.accent ?? '', (c) => ed.setLook(sel, { accent: c }))}
                  </>
                ) : null}
                {lookChips('Fabric', OPTIONS.fabric, look.fabric, (o) => ed.setLook(sel, { fabric: o as PartLook['fabric'] }))}
                {g.looks?.[sel] ? (
                  <Pressable style={st.linkBtn} onPress={() => ed.setLook(sel, null)}>
                    <Icon name="restart_alt" size={16} color={colors.primary} />
                    <T v="labelLg" color={colors.primary}>Reset this part to the whole-dress look</T>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </>
        )}

        <Row style={st.switchRow}>
          <T color={colors.onSurface} v="bodyMd" style={{ flex: 1 }}>Show garment base</T>
          <Switch value={v.showGarment} onValueChange={(x) => ed.edit((_d, vv) => { vv.showGarment = x; })} trackColor={{ true: colors.primary }} />
        </Row>
        <Pressable style={st.linkBtn} onPress={() => ed.edit((d) => {
          const from = d.views[ed.view].garment, to = ed.view === 'front' ? 'back' : 'front';
          d.views[to].garment = { ...from, neckline: d.views[to].garment.neckline };
          toast(`Copied to ${to} (neckline kept)`);
        })}>
          <Icon name="content_copy" size={16} color={colors.primary} />
          <T v="labelLg" color={colors.primary}>Copy style to {ed.view === 'front' ? 'back' : 'front'} view</T>
        </Pressable>
      </>
    ),
    fabric: (
      <>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 10 }}>Whole-dress look. Parts you styled separately in Parts keep their own look.</T>
        {pick('fabric', 'Fabric texture', OPTIONS.fabric)}
        {pick('pattern', 'Print pattern', OPTIONS.pattern)}
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Main colour</T>
        {swatches(g.colour, (c) => ed.setGarment({ colour: c }))}
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>{tmpl.saree ? 'Blouse & border colour' : tmpl.pants ? 'Border & bottom colour' : 'Border colour'}</T>
        {swatches(g.colour2, (c) => ed.setGarment({ colour2: c }))}
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Embroidery & print colour</T>
        {swatches(g.accent, (c) => ed.setGarment({ accent: c }))}
      </>
    ),
    decor: (
      <>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 8 }}>Tap to place on the active layer, then use Select to move, resize, rotate or duplicate.</T>
        <View style={st.decorGrid}>
          {MOTIF_LIBRARY.map((m) => (
            <Pressable key={m.shape} style={st.decor} onPress={() => {
              const id2 = ed.addShape({ kind: 'stamp', stamp: m.shape, box: { x: 280, y: 380, w: 40, h: 40 }, stroke: g.accent, width: 0, fill: g.accent, opacity: 1 });
              if (!id2) return toast('Unlock or show the active layer first');
              ed.set({ selected: id2 }); ed.setTool('select');
            }}>
              <MotifIcon shape={m.shape} size={30} color={g.accent} />
              <T color={colors.onSurface} v="labelSm">{m.name}</T>
            </Pressable>
          ))}
          {[{ k: 'button', label: 'Button', w: 14 }, { k: 'mirror', label: 'Mirror', w: 18 }, { k: 'tassel', label: 'Tassel', w: 10 }].map((x) => (
            <Pressable key={x.k} style={st.decor} onPress={() => {
              const id2 = x.k === 'tassel'
                ? ed.addShape({ kind: 'path', d: 'M 300 380 L 300 410 M 294 410 L 300 440 L 306 410 Z', box: { x: 294, y: 380, w: 12, h: 60 }, stroke: g.accent, width: 3, fill: g.accent, opacity: 1 })
                : ed.addShape({ kind: 'ellipse', box: { x: 300 - x.w / 2, y: 400 - x.w / 2, w: x.w, h: x.w }, stroke: x.k === 'mirror' ? '#9AA3A8' : '#00000066', width: 1.5, fill: x.k === 'mirror' ? '#E8EEF0' : g.accent, opacity: 1 });
              if (!id2) return toast('Unlock or show the active layer first');
              ed.set({ selected: id2 }); ed.setTool('select');
            }}>
              <View style={{ width: 24, height: x.k === 'tassel' ? 28 : 24, borderRadius: 12, backgroundColor: x.k === 'mirror' ? '#E8EEF0' : g.accent, borderWidth: 1, borderColor: '#00000033' }} />
              <T color={colors.onSurface} v="labelSm">{x.label}</T>
            </Pressable>
          ))}
        </View>
      </>
    ),
    layers: (
      <>
        {[...v.layers].reverse().map((l) => {
          const idx = v.layers.findIndex((x) => x.id === l.id);
          const on = l.id === ed.layerId;
          return (
            <View key={l.id} style={[st.layer, on && st.layerOn]}>
              <Pressable style={{ flex: 1 }} onPress={() => ed.set({ layerId: l.id })}>
                <TextInput value={l.name} onFocus={() => ed.set({ layerId: l.id })} onChangeText={(t) => ed.edit((_d, vv) => { vv.layers[idx].name = t.slice(0, 40); })} style={st.layerName} maxLength={40} />
                <T v="labelSm" color={colors.onSurfaceVariant}>{l.shapes.length} items{l.erase.length ? ` • ${l.erase.length} erased` : ''}</T>
              </Pressable>
              <Pressable onPress={() => ed.edit((_d, vv) => { vv.layers[idx].visible = !l.visible; })} style={st.mini} accessibilityLabel="Toggle visibility"><Icon name={l.visible ? 'visibility' : 'visibility_off'} size={18} /></Pressable>
              <Pressable onPress={() => ed.edit((_d, vv) => { vv.layers[idx].locked = !l.locked; })} style={st.mini} accessibilityLabel="Toggle lock"><Icon name={l.locked ? 'lock' : 'lock_open'} size={18} /></Pressable>
              <Pressable disabled={idx === v.layers.length - 1} onPress={() => ed.edit((_d, vv) => { [vv.layers[idx], vv.layers[idx + 1]] = [vv.layers[idx + 1], vv.layers[idx]]; })} style={st.mini} accessibilityLabel="Move up"><Icon name="arrow_upward" size={18} /></Pressable>
              <Pressable disabled={idx === 0} onPress={() => ed.edit((_d, vv) => { [vv.layers[idx], vv.layers[idx - 1]] = [vv.layers[idx - 1], vv.layers[idx]]; })} style={st.mini} accessibilityLabel="Move down"><Icon name="arrow_downward" size={18} /></Pressable>
              <Pressable disabled={v.layers.length <= 1} onPress={() => { ed.edit((_d, vv) => { vv.layers.splice(idx, 1); }); ed.set({ layerId: useEditor.getState().doc!.views[ed.view].layers.at(-1)!.id }); }} style={st.mini} accessibilityLabel="Delete layer"><Icon name="delete_outline" size={18} color={v.layers.length > 1 ? colors.error : colors.outlineVariant} /></Pressable>
            </View>
          );
        })}
        {layer ? (
          <View style={{ marginTop: 10 }}>
            <T v="labelMd" color={colors.onSurfaceVariant}>Layer opacity {Math.round(layer.opacity * 100)}%</T>
            <Slider value={layer.opacity} min={0.1} max={1} step={0.05} onChange={(x) => useEditor.setState((s) => {
              const d = JSON.parse(JSON.stringify(s.doc));
              d.views[s.view].layers.find((l: { id: string }) => l.id === layer.id).opacity = x;
              return { doc: d, dirty: true };
            })} />
          </View>
        ) : null}
        <Pressable style={st.linkBtn} disabled={v.layers.length >= 20} onPress={() => {
          const nl = newLayer(`Layer ${v.layers.length + 1}`);
          ed.edit((_d, vv) => { vv.layers.push(nl); });
          ed.set({ layerId: nl.id });
        }}>
          <Icon name="add" size={18} color={colors.primary} />
          <T v="labelLg" color={colors.primary}>Add layer</T>
        </Pressable>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginTop: 6 }}>The garment base sits under every layer. The eraser only cuts the active layer.</T>
      </>
    ),
    avatar: (
      <>
        <T v="bodySm" color={colors.onSurfaceVariant} style={{ marginBottom: 10 }}>Avatar used in the 3D window and as the 2D model. Change measurements to see the garment re-fit live.</T>
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Body type</T>
        <Row gap={8} style={{ marginBottom: 12 }}>
          {([['female', 'Woman'], ['male', 'Man']] as const).map(([k, label]) => (
            <Chip key={k} label={label} active={(v.figure ?? 'female') === k} onPress={() => { setAvBody({}); ed.edit((d) => { d.views.front.figure = k; d.views.back.figure = k; }); }} />
          ))}
        </Row>
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>3D avatar style</T>
        <Row gap={8} style={{ marginBottom: 12 }}>
          {([['mannequin', 'Mannequin'], ['human', 'Realistic']] as const).map(([k, label]) => (
            <Chip key={k} label={label} active={avStyle === k} onPress={() => setAvStyle(k)} />
          ))}
        </Row>
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Skin tone (2D model{avStyle === 'human' ? ' and realistic 3D' : ''})</T>
        <View style={st.swatches}>
          {SKIN_TONES.map((c) => (
            <Pressable key={c} onPress={() => ed.edit((d) => { d.views.front.skin = c; d.views.back.skin = c; })} style={[st.swatch, { backgroundColor: c }, (v.skin ?? DEFAULT_SKIN) === c && st.swatchOn]} accessibilityLabel={`Skin ${c}`} />
          ))}
        </View>
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Size presets</T>
        <View style={st.partGrid}>
          {(avSex === 'm' ? MALE_ARCHETYPES : BODY_ARCHETYPES).map((a) => (
            <Chip key={a.id} label={a.label} active={false} onPress={() => setAvBody({ ...defaultBodyFor(avSex), ...a.body })} />
          ))}
        </View>
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Measurements (cm)</T>
        {([['height', 'Height', 140, 195], ['bust', avSex === 'm' ? 'Chest' : 'Bust', 76, 120], ['waist', 'Waist', 58, 110], ['hip', 'Hip', 80, 125], ['shoulder', 'Shoulder', 34, 54]] as const).map(([key, label, min, max]) => {
          const cur = (avBody[key] ?? (avDefaults[key] as number)) as number;
          return <LabeledSlider key={key} label={label} value={cur} display={`${Math.round(cur)} cm`} min={min} max={max} step={1} onChange={(n) => setAvBody((b) => ({ ...b, [key]: n }))} />;
        })}
        <Pressable onPress={() => setAvBody({})} style={st.linkBtn}><Icon name="restart_alt" size={18} color={colors.primary} /><T v="labelLg" color={colors.primary}>Reset measurements</T></Pressable>
      </>
    ),
    stroke: (
      <>
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Stroke colour</T>
        {swatches(ed.stroke, (c) => { ed.set({ stroke: c }); if (ed.selected) ed.updateShape(ed.selected, { stroke: c }); })}
        <T v="labelMd" color={colors.onSurfaceVariant} style={st.label}>Width {ed.width}px</T>
        <Slider value={ed.width} min={1} max={24} step={1} onChange={(x) => ed.set({ width: x })} onDone={(x) => ed.selected && ed.updateShape(ed.selected, { width: x })} />
        <T v="labelMd" color={colors.onSurfaceVariant} style={[st.label, { marginTop: 10 }]}>Shape fill</T>
        <View style={st.swatches}>
          <Pressable onPress={() => { ed.set({ fill: 'none' }); if (ed.selected) ed.updateShape(ed.selected, { fill: 'none' }); }} style={[st.swatch, st.noFill, ed.fill === 'none' && st.swatchOn]}><Icon name="block" size={18} color={colors.outline} /></Pressable>
          {PALETTE.slice(0, 11).map((c) => (
            <Pressable key={c} onPress={() => { ed.set({ fill: c }); if (ed.selected) ed.updateShape(ed.selected, { fill: c }); }} style={[st.swatch, { backgroundColor: c }, ed.fill === c && st.swatchOn]} />
          ))}
        </View>
      </>
    ),
  };

  const panelTabs = (
    <View style={st.tabs}>
      {(patternMode ? ([['pieces', 'Pieces', 'content_cut'], ['garment', 'Parts', 'checkroom'], ['stroke', 'Pen', 'edit'], ['avatar', 'Avatar', 'person']] as const) : ([['garment', 'Parts', 'checkroom'], ['fabric', 'Fabric', 'texture'], ['decor', 'Decor', 'auto_awesome'], ['layers', 'Layers', 'layers'], ['stroke', 'Pen', 'edit'], ['avatar', 'Avatar', 'person']] as const)).map(([k, label, icon]) => (
        <Pressable key={k} onPress={() => setPanel(k)} style={[st.tab, panel === k && st.tabOn]} testID={`panel-${k}`}>
          <Icon name={icon} size={18} color={panel === k ? colors.primary : colors.onSurfaceVariant} />
          <T v="labelSm" color={panel === k ? colors.primary : colors.onSurfaceVariant}>{label}</T>
        </Pressable>
      ))}
    </View>
  );

  const side = (
    <View style={[st.panel, wide ? st.panelWide : st.panelNarrow]}>
      {panelTabs}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        {panels[panel]}
      </ScrollView>
      <Pressable onPress={makeReal} style={[st.realBtn, { marginBottom: wide ? 14 : Math.max(insets.bottom, 10) }]} testID="make-real">
        <Icon name="auto_awesome" size={18} color={colors.secondaryContainer} />
        <T v="labelLg" color={colors.white}>Make it Real — realistic garment</T>
      </Pressable>
    </View>
  );

  return (
    <View style={st.root}>
      {topBar}
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
        {(mode === '2d' || mode === 'split') && (
          <View style={{ flex: mode === 'split' ? 1.15 : 1, flexDirection: 'row' }}>
            {toolbar}
            <View style={{ flex: 1 }}>
              <SketchCanvas />
              <View style={st.status} pointerEvents="none">
                <T v="labelSm" color={colors.onSurfaceVariant}>{TOOLS.find((x) => x.t === ed.tool)?.label} • {layer ? layer.name : 'No layer'}{layer?.locked ? ' (locked)' : ''} • {Math.round(ed.zoom * 100)}%{ed.mirror ? ' • Mirror on' : ''}</T>
              </View>
            </View>
          </View>
        )}
        {patternMode && (
          <View style={{ flex: mode === 'pat3d' ? 1.15 : 1 }}>
            <PatternEditor spec={g} sex={avSex} skin={v.skin ?? DEFAULT_SKIN} body={avBody} selected={pieceSel} onSelect={choosePiece} />
          </View>
        )}
        {(mode === 'split' || mode === '3d' || mode === 'pat3d') && (
          <View style={{ flex: 1, borderLeftWidth: wide && mode !== '3d' ? 1 : 0, borderLeftColor: colors.ghost }}>
            <Window3D spec={g} sex={avSex} skin={v.skin ?? DEFAULT_SKIN} body={avBody} name={doc.name} avatarStyle={avStyle} drawing={drawing} side={ed.view} />
          </View>
        )}
        {side}
      </View>
      <ExportHost />
    </View>
  );
}

const st = StyleSheet.create({
  topRow2: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingHorizontal: 10, paddingBottom: 6, backgroundColor: colors.surfaceLowest, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  root: { flex: 1, backgroundColor: colors.surface },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingBottom: 8, backgroundColor: colors.surfaceLowest, borderBottomWidth: 1, borderBottomColor: colors.ghost },
  iconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full },
  name: { flex: 1, fontFamily: fonts.display, fontSize: 19, color: colors.onSurface, paddingVertical: 4, minWidth: 60 },
  viewSeg: { flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: radius.base, padding: 2 },
  viewSegItem: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.base },
  viewSegOn: { backgroundColor: colors.charcoal },
  saveRound: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginLeft: 2 },
  saveBtn: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.base, marginLeft: 2 },
  tools: { width: 48, backgroundColor: colors.surfaceLowest, borderRightWidth: 1, borderRightColor: colors.ghost, alignItems: 'center', paddingVertical: 6, gap: 2 },
  tool: { width: 40, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  toolOn: { backgroundColor: colors.charcoal },
  sep: { width: 24, height: 1, backgroundColor: colors.ghost, marginVertical: 4 },
  status: { position: 'absolute', left: 8, bottom: 6, backgroundColor: 'rgba(251,249,246,0.9)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.base },
  panel: { backgroundColor: colors.surfaceLowest },
  panelWide: { width: 360, borderLeftWidth: 1, borderLeftColor: colors.ghost },
  panelNarrow: { height: 330, borderTopWidth: 1, borderTopColor: colors.ghost },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.ghost },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 },
  tabOn: { borderBottomWidth: 2, borderBottomColor: colors.primary },
  label: { marginBottom: 6, letterSpacing: 0.6, textTransform: 'uppercase', fontSize: 10.5 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#00000022' },
  swatchOn: { borderWidth: 3, borderColor: colors.charcoal },
  noFill: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceLowest },
  switchRow: { paddingVertical: 6 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10 },
  decorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  decor: { width: 74, height: 70, borderRadius: radius.md, borderWidth: 1, borderColor: colors.inputBorder, alignItems: 'center', justifyContent: 'center', gap: 4 },
  layer: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.inputBorder, marginBottom: 6 },
  layerOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  layerName: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.onSurface, padding: 0 },
  mini: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  groupSeg: { flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: radius.full, padding: 4, gap: 2 },
  groupItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radius.full },
  groupOn: { backgroundColor: colors.primary },
  freeBox: { marginTop: 12, padding: 14, borderRadius: radius.lg, backgroundColor: colors.primarySoft, marginBottom: 10 },
  partGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  partBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 12, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLowest },
  partOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  partDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.maroon },
  partCard: { padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.surfaceLow, marginBottom: 10 },
  realBtn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.charcoal, marginHorizontal: 14, paddingVertical: 13, borderRadius: radius.base },
});
