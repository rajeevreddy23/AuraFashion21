/**
 * 2D parts studio (AURA Studios): a clean CAD workspace with no model figure.
 * 1. Parts: every part of the garment on its own grid sheet.
 * 2. Draw: one part at a time, framed to fill the board, with pen, brush, shapes, motif stamps, colour, print and fabric.
 * 3. Combine: the parts join into the whole outfit (front and back), then Make it Real and try it on your photo.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';
import { BW, colors, EDGE, fonts, GENZ, sticker } from '@/theme';
import { Icon } from '@/components/Icon';
import { T, toast } from '@/components/ui';
import { rupee } from '@/config/pricing';
import { DEMO_PRICES } from '@/services/backend';
import { motifPath } from '@/studio/motifs';
import { OPTIONS, pretty, TEMPLATES } from '@/sketch/garment';
import { lookOf } from '@/sketch/SketchArt';
import { CAD, CadTool, PartCanvas, PartThumb, STAMPS, ZOOM_MAX, ZOOM_MIN } from '@/sketch/PartCanvas';
import { COLOUR_BOOK, colourName, defaultsFor, FABRIC_INFO, isHex, measureFields, normHex, PRINT_SIZES, QUICK_LOOKS, QuickLook, SIZES } from '@/sketch/looks';
import { StudioBoundary } from '@/sketch/StudioBoundary';
import { HERO_CREDIT, HERO_PRINTS } from '@/sketch/heroPrints';
import { LIB_MOTIFS, MOTIF_CATS, MOTIF_SIZES, MotifCat, Placement, PLACEMENTS, placeMotifs } from '@/sketch/motifLib';
import { partBox } from '@/sketch/partsPlan';
import { garmentById, partName, partsOf } from '@/sketch/partsPlan';
import { rid } from '@/sketch/store';
import { STREET_CUTS, STREET_FITS, STYLE_PACKS, StylePack } from '@/sketch/street';
import { downloadPng, exportPng } from '@/sketch/exportImage';
import { ExportHost } from '@/sketch/ExportHost';
import { newSketch, useEditor, useLibrary } from '@/sketch/store';
import { DesignSpec, FabricTexture, GarmentSpec, PartKey, PartLook, PatternFill, SketchView } from '@/sketch/types';
import type { MotifShape } from '@/studio/motifs';

type Stage = 'parts' | 'draw' | 'combine';
type Tab = 'shape' | 'colour' | 'print' | 'designs' | 'fabric' | 'pen' | 'layers';

const UI = {
  bg: colors.surface,
  bar: colors.surfaceLowest,
  panel: colors.surfaceLowest,
  line: GENZ ? EDGE : colors.hairline,
  chip: colors.surfaceLow,
  text: colors.onSurface,
  muted: colors.onSurfaceVariant,
  on: colors.primary,
  onText: colors.onPrimary,
  blue: colors.primary,
  done: colors.success,
};

const TOOLS: { t: CadTool; icon: string; label: string }[] = [
  { t: 'select', icon: 'cursor-default-outline', label: 'Select and move (V)' },
  { t: 'pan', icon: 'hand-back-right-outline', label: 'Move the board (H)' },
  { t: 'pen', icon: 'pencil-outline', label: 'Pen' },
  { t: 'brush', icon: 'brush', label: 'Brush' },
  { t: 'line', icon: 'vector-line', label: 'Line' },
  { t: 'rect', icon: 'rectangle-outline', label: 'Rectangle' },
  { t: 'ellipse', icon: 'ellipse-outline', label: 'Ellipse' },
  { t: 'stamp', icon: 'flower-outline', label: 'Motif stamp' },
  { t: 'eraser', icon: 'eraser', label: 'Eraser' },
];
const WIDTHS = [1.5, 3, 5, 8];

/** Shape choices each part offers (garment geometry the engine redraws). */
function shapeOptions(g: GarmentSpec, k: PartKey): { key: keyof GarmentSpec; label: string; values: readonly string[] }[] {
  const t = TEMPLATES[g.template];
  if (t.street) {
    // Gen-Z garments: the main piece picks the cut and the fit; trims have no shape of their own
    const main: PartKey = g.template === 'cargo' || g.template === 'wide_jeans' || g.template === 'mini_skirt' ? 'bottom' : 'top';
    if (k !== main) return [];
    const o: { key: keyof GarmentSpec; label: string; values: readonly string[] }[] = [];
    if (STREET_CUTS[g.template]) o.push({ key: 'cut', label: 'Cut', values: STREET_CUTS[g.template]! });
    if (STREET_FITS[g.template]) o.push({ key: 'fit', label: 'Fit', values: STREET_FITS[g.template]! });
    return o;
  }
  if (k === 'top') {
    const o: { key: keyof GarmentSpec; label: string; values: readonly string[] }[] = [{ key: 'neckline', label: 'Neckline', values: OPTIONS.neckline }];
    if (!t.saree) o.push({ key: 'collar', label: 'Collar', values: OPTIONS.collar });
    if (t.skirt && !t.topToHem && !t.saree && !t.cropTop) o.push({ key: 'waistline', label: 'Waistline', values: OPTIONS.waistline });
    if (t.topToHem) o.push({ key: 'length', label: 'Length', values: ['crop', 'hip'] });
    return o;
  }
  if (k === 'sleeves') return [{ key: 'sleeve', label: 'Sleeve', values: OPTIONS.sleeve }];
  if (k === 'collar') return [{ key: 'collar', label: 'Collar', values: OPTIONS.collar }];
  if (k === 'bottom') {
    const o: { key: keyof GarmentSpec; label: string; values: readonly string[] }[] = [];
    if (t.skirt && !t.saree) o.push({ key: 'skirt', label: 'Silhouette', values: OPTIONS.skirt });
    if (t.skirt || g.template === 'trousers') o.push({ key: 'length', label: 'Length', values: t.skirt ? ['knee', 'midi', 'ankle', 'floor'] : ['knee', 'midi', 'ankle'] });
    if (t.pants) o.push({ key: 'pants', label: 'Pant style', values: OPTIONS.pants });
    if (t.skirt) o.push({ key: 'embroidery', label: 'Embroidery', values: OPTIONS.embroidery });
    return o;
  }
  if (k === 'border') return [{ key: 'border', label: 'Border style', values: OPTIONS.border }];
  return [];
}

export default function Design2D() {
  const { id, g: gid, t: stampParam } = useLocalSearchParams<{ id?: string; g?: string; t?: string }>();
  const lib = useLibrary();
  const ed = useEditor();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  /** side panel next to the board: desktops, tablets and phones held sideways */
  const wide = width >= 900 || (width > height && width >= 640);
  const roomy = width >= 900;
  const phonePanel = Math.round(Math.max(200, Math.min(320, height * 0.34)));
  const online = useOnline();
  const [stage, setStage] = useState<Stage>('parts');
  const [part, setPart] = useState<PartKey>('top');
  const [tool, setTool] = useState<CadTool>('pen');
  const [stamp, setStamp] = useState<MotifShape>('butti');
  const [tab, setTab] = useState<Tab>('shape');
  const [saved, setSaved] = useState(true);
  const [busy, setBusy] = useState(false);

  // open a saved design, or start a new one from the garment picked on the Design tab
  const created = useRef<string | null>(null);
  useEffect(() => {
    if (id && id === created.current) return;
    const existing = id ? useLibrary.getState().sketches.find((s) => s.id === id) : undefined;
    if (existing) { ed.open(existing); setStage(existing.views.front.layers.some((l) => l.shapes.length) ? 'combine' : 'parts'); return; }
    const choice = garmentById(gid) ?? garmentById('saree')!;
    const doc = newSketch(choice.template, choice.name, { figure: 'none', patch: choice.patch });
    doc.kind = choice.id;
    ed.open(doc);
    useLibrary.getState().upsert(doc);
    created.current = doc.id;
    router.setParams({ id: doc.id });
    setStage('parts');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, gid, stampParam]);

  // keep the design saved on this device as the user works
  const doc = ed.doc;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!doc || !ed.dirty) return;
    setSaved(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const d = useEditor.getState().doc;
      if (d) { useLibrary.getState().upsert(d); useEditor.getState().markSaved(); setSaved(true); }
    }, 600);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [doc, ed.dirty]);

  // keyboard: undo / redo and tool keys on web
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const st = useEditor.getState();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); st.redo(); }
      else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); st.duplicateSelected(); }
      else if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); st.set({ zoom: Math.min(ZOOM_MAX, st.zoom * 1.25) }); }
      else if (mod && e.key === '-') { e.preventDefault(); st.set({ zoom: Math.max(ZOOM_MIN, st.zoom / 1.25) }); }
      else if (mod && e.key === '0') { e.preventDefault(); st.set({ zoom: 1, pan: { x: 0, y: 0 } }); }
      else if (!mod) {
        const map: Record<string, CadTool> = { v: 'select', h: 'pan', p: 'pen', b: 'brush', l: 'line', r: 'rect', o: 'ellipse', s: 'stamp', e: 'eraser' };
        const k = e.key.toLowerCase();
        if (map[k]) setTool(map[k]);
        if (k === 'm') st.set({ mirror: !st.mirror });
        if (k === 'g') st.set({ grid: !st.grid });
        if ((e.key === 'Delete' || e.key === 'Backspace') && st.selected) { e.preventDefault(); st.deleteSelected(); }
        if (e.key === 'Escape') st.set({ selected: null });
        if (st.selected && e.key.startsWith('Arrow')) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 2;
          const sh = st.doc?.views[st.view].layers.flatMap((l) => l.shapes).find((x) => x.id === st.selected);
          if (sh) st.updateShape(sh.id, { xf: { ...sh.xf, tx: sh.xf.tx + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0), ty: sh.xf.ty + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0) } });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const side = ed.view;
  const view = doc?.views[side];
  const parts = useMemo(() => (view ? partsOf(view.garment, side) : []), [view, side]);
  useEffect(() => { if (parts.length && !parts.includes(part)) setPart(parts[0]); }, [parts, part]);

  if (!doc || !view) return (
    <View style={[st.root, { paddingTop: insets.top, alignItems: 'center', justifyContent: 'center', gap: 10 }]}>
      <ActivityIndicator color={UI.on} />
      <T style={st.sub}>Opening your design…</T>
    </View>
  );
  const g = view.garment;
  const kind = doc.kind;
  const name = (k: PartKey) => partName(g.template, k, kind, g.cut);
  const street = !!TEMPLATES[g.template].street;
  const marks = (k: PartKey, v: SketchView = view) => v.layers.reduce((n, l) => n + l.shapes.filter((s) => s.part === k).length, 0);
  const styled = (k: PartKey) => !!g.looks?.[k] && Object.values(g.looks[k]!).some(Boolean);
  const genPrice = DEMO_PRICES.jobs.generate.price;

  /** change both sides together (colour, print, fabric and most shapes match front and back) */
  const both = (fn: (v: SketchView, k: 'front' | 'back') => void) => ed.edit((d) => (['front', 'back'] as const).forEach((k) => fn(d.views[k], k)));
  const setLook = (k: PartKey, patch: Partial<PartLook>) => both((v) => { v.garment.looks = { ...(v.garment.looks ?? {}), [k]: { ...(v.garment.looks?.[k] ?? {}), ...patch } }; });
  const setShape = (key: keyof GarmentSpec, value: string) => {
    if (key === 'neckline') ed.edit((_d, v) => { (v.garment as unknown as Record<string, unknown>)[key] = value; });
    else both((v) => { (v.garment as unknown as Record<string, unknown>)[key] = value; });
  };
  const look = (k: PartKey): PartLook => g.looks?.[k] ?? {};
  const baseColour = (k: PartKey) => look(k).colour ?? (k === 'border' || (TEMPLATES[g.template].saree && (k === 'top' || k === 'sleeves')) || (k === 'dupatta' && !TEMPLATES[g.template].saree) ? g.colour2 : g.colour);
  /** a Gen-Z style pack sets the colours, print and fabric of every part, on both sides */
  const applyPack = (p: StylePack) => both((v) => {
    Object.assign(v.garment, { colour: p.colour, colour2: p.colour2, accent: p.accent, pattern: p.pattern, fabric: p.fabric, looks: {} });
  });
  const packOn = (p: StylePack | QuickLook) => g.colour === p.colour && g.colour2 === p.colour2 && g.pattern === p.pattern && !Object.keys(g.looks ?? {}).length;
  /** traditional garments: classic looks (Kanjivaram, Banarasi, Bandhani…) set colour, print, fabric and border in one tap */
  const applyLook = (p: QuickLook) => both((v) => {
    Object.assign(v.garment, { colour: p.colour, colour2: p.colour2, accent: p.accent, pattern: p.pattern, fabric: p.fabric, looks: {} });
    if (p.border && TEMPLATES[v.garment.template].skirt) v.garment.border = p.border;
  });
  const packs: (StylePack | QuickLook)[] = street ? STYLE_PACKS : QUICK_LOOKS;
  const packRow = (
    <View style={{ gap: 8, marginBottom: 14, marginTop: 14 }}>
      <T style={st.label}>{street ? 'Style pack' : 'Quick looks'}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {packs.map((p) => (
          <Pressable key={p.id} onPress={() => (street ? applyPack(p as StylePack) : applyLook(p as QuickLook))} style={[st.pack, packOn(p) && st.chipOn]} accessibilityLabel={`${p.name} look`}>
            <View style={{ flexDirection: 'row' }}>
              {[p.colour, p.colour2, p.accent].map((c, i) => <View key={i} style={[st.packDot, { backgroundColor: c, marginLeft: i ? -6 : 0 }]} />)}
            </View>
            <T style={[st.chipText, packOn(p) && { color: UI.onText }]}>{p.name}</T>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
  const clearPart = (k: PartKey) => ed.edit((_d, v) => v.layers.forEach((l) => { l.shapes = l.shapes.filter((s) => s.part !== k); }));

  const openPart = (k: PartKey) => { setPart(k); setStage('draw'); };
  const nextPart = () => {
    const i = parts.indexOf(part);
    if (i < parts.length - 1) setPart(parts[i + 1]);
    else setStage('combine');
  };

  /** hand the finished design to the boutique quote flow; measurements and notes come from the tailor's sheet */
  const getQuotes = () => {
    const d = useEditor.getState().doc ?? doc;
    useLibrary.getState().upsert(d);
    const need = measureFields(d.views.front.garment.template, d.views.front.garment).length;
    const have = Object.keys(d.spec?.measures ?? {}).length;
    if (have < Math.min(4, need)) toast('Tip: pick a size in the tailor\'s sheet so boutiques can price it');
    router.push({ pathname: '/studio/realdress', params: { id: d.id } });
  };
  const makeReal = () => {
    useLibrary.getState().upsert(doc);
    router.push({ pathname: '/studio/generate', params: { id: doc.id } });
  };
  const download = async () => {
    setBusy(true);
    try {
      const b64 = await exportPng(side, 4);
      await downloadPng(b64, `${doc.name}-${side}`);
    } catch {
      toast('Download failed');
    } finally {
      setBusy(false);
    }
  };

  /* ------------------------------------------------------------------ header */
  const header = (
    <View style={[st.bar, { paddingTop: insets.top + 6 }]}>
      <Pressable onPress={() => (stage === 'parts' ? router.back() : setStage(stage === 'draw' ? 'parts' : 'parts'))} style={st.iconBtn} accessibilityLabel="Back">
        <Icon name="arrow_back" size={20} color={UI.text} />
      </Pressable>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={st.eyebrow}>AURA STUDIOS · 2D</T>
        <TextInput value={doc.name} onChangeText={(t) => ed.edit((d) => { d.name = t.slice(0, 40); })} style={st.title} accessibilityLabel="Design name" />
      </View>
      {roomy ? <Steps stage={stage} onGo={(s) => setStage(s)} /> : null}
      {!online ? <View style={st.offline}><Icon name="cloud-off-outline" size={14} color={UI.muted} /><T style={st.offlineText}>{roomy ? 'Offline · saved on this device' : 'Offline'}</T></View> : null}
      <Pressable onPress={ed.undo} disabled={!ed.past.length} style={[st.iconBtn, !ed.past.length && { opacity: 0.35 }]} accessibilityLabel="Undo"><Icon name="undo" size={20} color={UI.text} /></Pressable>
      <Pressable onPress={ed.redo} disabled={!ed.future.length} style={[st.iconBtn, !ed.future.length && { opacity: 0.35 }]} accessibilityLabel="Redo"><Icon name="redo" size={20} color={UI.text} /></Pressable>
      <View style={st.seg}>
        {(['front', 'back'] as const).map((k) => (
          <Pressable key={k} onPress={() => ed.setView(k)} style={[st.segItem, side === k && st.segOn]} accessibilityLabel={`${k} view`}>
            <T style={[st.segText, side === k && { color: UI.onText }]}>{k === 'front' ? 'Front' : 'Back'}</T>
          </Pressable>
        ))}
      </View>
      {wide ? <T style={st.saved}>{saved ? 'Saved' : 'Saving…'}</T> : <View style={[st.savedDot, !saved && { backgroundColor: colors.warning ?? UI.muted }]} accessibilityLabel={saved ? 'Saved' : 'Saving'} />}
    </View>
  );

  /* ------------------------------------------------------------------ stage 1: parts */
  const cols = roomy ? (width >= 1280 ? 5 : 4) : width >= 600 ? 3 : 2;
  const partsStage = (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      {!roomy ? <Steps stage={stage} onGo={(s) => setStage(s)} /> : null}
      <T style={st.h1}>Draw each part</T>
      <T style={st.sub}>{garmentById(kind)?.name ?? TEMPLATES[g.template].label}: {parts.length} parts. Draw on each one, then combine them into the full outfit.</T>
      {packRow}
      <View style={st.grid}>
        {parts.map((k, i) => {
          const n = marks(k);
          const done = n > 0 || styled(k);
          return (
            <Pressable key={k} onPress={() => openPart(k)} style={({ pressed }) => [st.card, { width: `${100 / cols - 2.5}%` as unknown as number }, pressed && { opacity: 0.85 }]} accessibilityLabel={`Draw ${name(k)}`}>
              <View style={st.cardArt}>
                <PartThumb part={k} side={side} uid={`th-${side}-${k}`} />
                <View style={st.cardNo}><T style={st.cardNoText}>{i + 1}</T></View>
              </View>
              <View style={st.cardFoot}>
                <View style={[st.swatch, { backgroundColor: baseColour(k) }]} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T style={st.cardName} numberOfLines={1}>{name(k)}</T>
                  <T style={[st.cardMeta, done && { color: UI.done }]}>{done ? `Drawn${n ? ` · ${n} mark${n === 1 ? '' : 's'}` : ''}` : 'Not started'}</T>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );

  /* ------------------------------------------------------------------ stage 2: draw one part */
  const toolRail = (
    <ScrollView style={[st.rail, !wide && st.railPhone]} contentContainerStyle={{ gap: 2, alignItems: 'center', padding: wide ? 5 : 4 }} showsVerticalScrollIndicator={false}>
      {TOOLS.map((x) => (
        <Pressable key={x.t} onPress={() => { setTool(x.t); if (x.t === 'stamp' || x.t === 'pen' || x.t === 'brush') setTab('pen'); }} style={[st.tool, tool === x.t && st.toolOn]} accessibilityLabel={x.label} {...(Platform.OS === 'web' ? ({ title: x.label } as object) : {})}>
          <Icon name={x.icon} size={20} color={tool === x.t ? UI.onText : UI.text} />
        </Pressable>
      ))}
      <View style={st.railSep} />
      <Pressable onPress={() => ed.set({ mirror: !ed.mirror })} style={[st.tool, ed.mirror && st.toolOn]} accessibilityLabel="Mirror drawing (M)">
        <Icon name="flip-horizontal" size={20} color={ed.mirror ? UI.onText : UI.text} />
      </Pressable>
      <Pressable onPress={() => marks(part) && clearPart(part)} style={st.tool} accessibilityLabel="Clear this part">
        <Icon name="delete-outline" size={20} color={UI.text} />
      </Pressable>
    </ScrollView>
  );

  const chip = (label: string, on: boolean, onPress: () => void, key?: string) => (
    <Pressable key={key ?? label} onPress={onPress} style={[st.chip, on && st.chipOn]}>
      <T style={[st.chipText, on && { color: UI.onText }]}>{label}</T>
    </Pressable>
  );
  const swatches = (list: string[], cur: string | undefined, onPick: (c: string) => void) => (
    <View style={st.swRow}>
      {list.map((c) => (
        <Pressable key={c} onPress={() => onPick(c)} style={[st.sw, { backgroundColor: c }, cur?.toLowerCase() === c.toLowerCase() && st.swOn]} accessibilityLabel={`Colour ${colourName(c) ?? c}`} />
      ))}
    </View>
  );
  /** colour book swatches, the colours used lately and an exact hex code */
  const colourPicker = (cur: string | undefined, onPick: (c: string) => void, k: string) => (
    <View style={{ gap: 10 }}>
      {ed.recent.length ? (
        <View style={{ gap: 6 }}>
          <T style={st.mini}>Recent</T>
          {swatches(ed.recent, cur, onPick)}
        </View>
      ) : null}
      {swatches(COLOUR_BOOK.map((c) => c.hex), cur, onPick)}
      <View style={st.hexRow}>
        <View style={[st.hexDot, { backgroundColor: cur ?? '#FFFFFF' }]} />
        <T style={st.hexName} numberOfLines={1}>{colourName(cur) ?? 'Custom'}</T>
        <HexInput key={`${k}-${cur}`} value={cur ?? ''} onDone={onPick} />
      </View>
    </View>
  );
  const pickPart = (patch: Partial<PartLook>) => { setLook(part, patch); const c = patch.colour ?? patch.accent; if (c) ed.set({ recent: [c, ...ed.recent.filter((x) => x.toLowerCase() !== c.toLowerCase())].slice(0, 8) }); };

  const shapeOpts = shapeOptions(g, part);
  const tabs: { k: Tab; label: string }[] = [
    ...(shapeOpts.length || (part === 'dupatta' && !TEMPLATES[g.template].saree) ? [{ k: 'shape' as Tab, label: 'Shape' }] : []),
    { k: 'colour', label: 'Colour' },
    { k: 'print', label: 'Print' },
    { k: 'designs', label: 'Designs' },
    { k: 'fabric', label: 'Fabric' },
    { k: 'pen', label: 'Pen' },
    { k: 'layers', label: 'Layers' },
  ];
  const curTab = tabs.some((x) => x.k === tab) ? tab : tabs[0].k;
  const curFabric = (look(part).fabric ?? g.fabric) as FabricTexture;
  const curScale = look(part).printScale ?? g.printScale ?? 1;
  const fInfo = FABRIC_INFO[curFabric];

  const panelBody = (
    <View style={{ gap: 12 }}>
      {curTab === 'shape' ? (
        <>
          {shapeOpts.map((o) => (
            <View key={String(o.key)} style={{ gap: 6 }}>
              <T style={st.label}>{o.label}{o.key === 'neckline' ? ` (${side})` : ''}</T>
              <View style={st.wrap}>{o.values.map((val) => chip(pretty(val), String(g[o.key] ?? o.values[0]) === val, () => setShape(o.key, val), `${String(o.key)}-${val}`))}</View>
            </View>
          ))}
          {part === 'dupatta' && !TEMPLATES[g.template].saree ? (
            <View style={{ gap: 6 }}>
              <T style={st.label}>Dupatta</T>
              <View style={st.wrap}>{chip('Show', g.dupatta, () => both((v) => { v.garment.dupatta = true; }))}{chip('Hide', !g.dupatta, () => both((v) => { v.garment.dupatta = false; }))}</View>
            </View>
          ) : null}
        </>
      ) : curTab === 'colour' ? (
        <>
          <T style={st.label}>{name(part)} colour</T>
          {colourPicker(baseColour(part), (c) => pickPart({ colour: c }), 'base')}
          {look(part).colour ? <Pressable onPress={() => both((v) => { const l = { ...(v.garment.looks?.[part] ?? {}) }; delete l.colour; v.garment.looks = { ...(v.garment.looks ?? {}), [part]: l }; })} style={st.linkBtn}><T style={st.linkText}>Match the rest of the outfit</T></Pressable> : null}
        </>
      ) : curTab === 'print' ? (
        <>
          <T style={st.label}>Print on the {name(part).toLowerCase()}</T>
          <View style={st.wrap}>{OPTIONS.pattern.map((p) => chip(pretty(p), (look(part).pattern ?? g.pattern) === p, () => setLook(part, { pattern: p as PatternFill }), `pat-${p}`))}</View>
          <T style={st.label}>Print library ({HERO_PRINTS.length})</T>
          <View style={st.swRow}>
            {HERO_PRINTS.map((hp) => {
              const on = (look(part).pattern ?? g.pattern) === `hp:${hp.id}`;
              return (
                <Pressable key={hp.id} onPress={() => setLook(part, { pattern: `hp:${hp.id}` as PatternFill })} style={[st.printTile, on && st.printOn]} accessibilityLabel={`${hp.name} print`} {...(Platform.OS === 'web' ? ({ title: hp.name } as object) : {})}>
                  <Svg width={44} height={44} viewBox="0 0 44 44">
                    <Defs><Pattern id={`pt-${hp.id}`} width={hp.w} height={hp.h} patternUnits="userSpaceOnUse" patternTransform="scale(0.5)">{hp.d.map((d, i) => <Path key={i} d={d} fill={look(part).accent ?? g.accent} fillRule="evenodd" />)}</Pattern></Defs>
                    <Rect x={0} y={0} width={44} height={44} fill={baseColour(part)} />
                    <Rect x={0} y={0} width={44} height={44} fill={`url(#pt-${hp.id})`} opacity={0.75} />
                  </Svg>
                </Pressable>
              );
            })}
          </View>
          <T style={st.mini}>{HERO_CREDIT}</T>
          <T style={st.label}>Print size</T>
          <View style={st.wrap}>{PRINT_SIZES.map((x) => chip(x.label, Math.abs(curScale - x.k) < 0.05, () => setLook(part, { printScale: x.k }), `ps-${x.label}`))}</View>
          <T style={st.label}>Print and motif colour</T>
          {colourPicker(look(part).accent ?? g.accent, (c) => pickPart({ accent: c }), 'accent')}
        </>
      ) : curTab === 'designs' ? (
        <DesignsPanel key={part} part={part} partLabel={name(part)} onAdd={(id, pl, k) => {
          const b = partBox(g, side, part);
          if (!b) return toast('This part has no outline yet');
          const spots = placeMotifs(b, pl, k);
          const lid = ed.layerId;
          ed.edit((_d, v) => {
            const layer = v.layers.find((l) => l.id === lid) ?? v.layers[v.layers.length - 1];
            if (!layer || layer.locked) return;
            for (const sp of spots) layer.shapes.push({ id: rid(), kind: 'stamp', stamp: `lib:${id}`, box: { x: sp.x - sp.s / 2, y: sp.y - sp.s / 2, w: sp.s, h: sp.s }, stroke: ed.stroke, width: 0, fill: ed.stroke, opacity: 1, xf: { tx: 0, ty: 0, sx: 1, sy: 1, rot: 0 }, part });
          });
          toast(`Added ${spots.length} to the ${name(part).toLowerCase()}`);
        }} onClear={() => ed.edit((_d, v) => v.layers.forEach((l) => { if (!l.locked) l.shapes = l.shapes.filter((x) => !(x.part === part && x.stamp?.startsWith('lib:'))); }))}
          colour={colourPicker(ed.stroke, (c) => ed.pickColour(c), 'motif')} ink={ed.stroke} />
      ) : curTab === 'fabric' ? (
        <>
          <T style={st.label}>Fabric</T>
          <View style={st.wrap}>{OPTIONS.fabric.map((f) => chip(pretty(f), curFabric === f, () => setLook(part, { fabric: f as FabricTexture }), `fab-${f}`))}</View>
          {fInfo ? (
            <View style={st.infoCard}>
              <T style={st.infoTitle}>{pretty(curFabric)}</T>
              <View style={st.infoRow}>
                {([['Drape', fInfo.drape], ['Sheen', fInfo.sheen], ['Weight', fInfo.weight]] as const).map(([k, v]) => (
                  <View key={k} style={{ flex: 1, minWidth: 0 }}><T style={st.mini}>{k}</T><T style={st.infoVal} numberOfLines={2}>{v}</T></View>
                ))}
              </View>
              <T style={st.infoUse}>Good for {fInfo.use.toLowerCase()}</T>
            </View>
          ) : null}
        </>
      ) : curTab === 'layers' ? (
        <LayersPanel />
      ) : (
        <>
          <T style={st.label}>Ink{ed.selected ? ' (changes the selected drawing)' : ''}</T>
          {colourPicker(ed.stroke, (c) => ed.pickColour(c), 'ink')}
          <T style={st.label}>Line width</T>
          <View style={st.wrap}>{WIDTHS.map((w) => chip(`${w}`, ed.width === w, () => ed.set({ width: w }), `w-${w}`))}</View>
          <T style={st.label}>Shape fill</T>
          <View style={st.wrap}>{chip('Outline', ed.fill === 'none', () => ed.set({ fill: 'none' }))}{chip('Solid', ed.fill !== 'none', () => ed.set({ fill: ed.stroke }))}</View>
          <T style={st.label}>Motif stamps</T>
          <View style={st.swRow}>
            {STAMPS.map((m) => (
              <Pressable key={m} onPress={() => { setStamp(m); setTool('stamp'); }} style={[st.stampBtn, tool === 'stamp' && stamp === m && st.toolOn]} accessibilityLabel={`${m} stamp`}>
                <Svg width={26} height={26} viewBox="0 0 30 30"><Path d={motifPath(m, 15, 15, 12)} fill={tool === 'stamp' && stamp === m ? UI.onText : UI.text} /></Svg>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );

  const panel = (
    <View style={[st.panel, wide ? [st.panelWide, { width: roomy ? 340 : 300 }] : [st.panelPhone, { height: phonePanel }]]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.tabs} style={{ flexGrow: 0, flexShrink: 0, height: 44 }}>
        {tabs.map((x) => (
          <Pressable key={x.k} onPress={() => setTab(x.k)} style={[st.tab, curTab === x.k && st.tabOn]}>
            <T style={[st.tabText, curTab === x.k && { color: colors.surfaceLowest }]}>{x.label}</T>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">{panelBody}</ScrollView>
    </View>
  );

  const partStrip = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.strip} contentContainerStyle={{ gap: 6, paddingHorizontal: 12, alignItems: 'center' }}>
      {parts.map((k, i) => (
        <Pressable key={k} onPress={() => setPart(k)} style={[st.stripItem, part === k && st.chipOn]}>
          <T style={[st.chipText, part === k && { color: UI.onText }]}>{i + 1}. {name(k)}</T>
          {marks(k) || styled(k) ? <View style={st.dot} /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );

  /** floating actions for the drawing picked with the Select tool */
  const selShape = ed.selected ? view.layers.flatMap((l) => l.shapes).find((x) => x.id === ed.selected && x.part === part) : undefined;
  const xform = (fn: (x: { sx: number; sy: number; rot: number }) => Partial<{ sx: number; sy: number; rot: number }>) => {
    if (!selShape) return;
    ed.updateShape(selShape.id, { xf: { ...selShape.xf, ...fn(selShape.xf) } });
  };
  const selBar = selShape ? (
    <View style={[st.selBar, { left: wide ? 70 : 60 }]}>
      {([
        ['content-copy', 'Duplicate', () => ed.duplicateSelected()],
        ['minus-circle-outline', 'Smaller', () => xform((x) => ({ sx: x.sx * 0.85, sy: x.sy * 0.85 }))],
        ['plus-circle-outline', 'Bigger', () => xform((x) => ({ sx: x.sx * 1.15, sy: x.sy * 1.15 }))],
        ['rotate-right', 'Rotate 15°', () => xform((x) => ({ rot: (x.rot + 15) % 360 }))],
        ['flip-horizontal', 'Flip', () => xform((x) => ({ sx: -x.sx }))],
        ['arrange-send-backward', 'Send back', () => ed.orderSelected(-1)],
        ['arrange-bring-forward', 'Bring forward', () => ed.orderSelected(1)],
        ['delete-outline', 'Delete', () => ed.deleteSelected()],
      ] as const).map(([icon, label, fn]) => (
        <Pressable key={label} onPress={fn} style={st.selBtn} accessibilityLabel={label} {...(Platform.OS === 'web' ? ({ title: label } as object) : {})}>
          <Icon name={icon} size={18} color={label === 'Delete' ? colors.error : UI.text} />
        </Pressable>
      ))}
    </View>
  ) : null;

  const zoomBar = (
    <View style={st.zoomBar}>
      <Pressable onPress={() => ed.set({ zoom: Math.max(ZOOM_MIN, ed.zoom / 1.25) })} style={st.zBtn} accessibilityLabel="Zoom out"><Icon name="minus" size={18} color={UI.text} /></Pressable>
      <Pressable onPress={() => ed.set({ zoom: 1, pan: { x: 0, y: 0 } })} style={st.zPct} accessibilityLabel="Fit part to the board"><T style={st.zText}>{Math.round(ed.zoom * 100)}%</T></Pressable>
      <Pressable onPress={() => ed.set({ zoom: Math.min(ZOOM_MAX, ed.zoom * 1.25) })} style={st.zBtn} accessibilityLabel="Zoom in"><Icon name="plus" size={18} color={UI.text} /></Pressable>
      <View style={st.zSep} />
      <Pressable onPress={() => ed.set({ grid: !ed.grid })} style={[st.zBtn, ed.grid && st.zOn]} accessibilityLabel="Show grid (G)"><Icon name="grid" size={17} color={ed.grid ? UI.onText : UI.text} /></Pressable>
      <Pressable onPress={() => ed.set({ snap: !ed.snap })} style={[st.zBtn, ed.snap && st.zOn]} accessibilityLabel="Snap to 1 cm"><Icon name="magnet" size={17} color={ed.snap ? UI.onText : UI.text} /></Pressable>
      <Pressable onPress={() => ed.set({ look: ed.look === 'sketch' ? 'fabric' : 'sketch' })} style={[st.zBtn, ed.look === 'sketch' && st.zOn]} accessibilityLabel={ed.look === 'sketch' ? 'Show fabric colours' : 'Show as fashion sketch'}><Icon name="draw-pen" size={17} color={ed.look === 'sketch' ? UI.onText : UI.text} /></Pressable>
    </View>
  );

  const drawStage = (
    <View style={{ flex: 1 }}>
      {partStrip}
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
        <View style={[st.canvasCard, !wide && st.canvasCardPhone]}>
          <StudioBoundary key={`${part}-${side}`} label="This part could not be drawn" onReset={() => ed.set({ zoom: 1, pan: { x: 0, y: 0 }, selected: null })}>
            <PartCanvas part={part} tool={tool} stamp={stamp} inset={wide ? 70 : 60} insetTop={wide ? 0 : 46} />
          </StudioBoundary>
          {toolRail}
          {selBar}
          {zoomBar}
          <View style={st.canvasTag} pointerEvents="none"><T style={st.canvasTagText}>{name(part)} · {side === 'front' ? 'Front' : 'Back'}{ed.mirror ? ' · Mirror' : ''}{ed.snap ? ' · Snap' : ''}</T></View>
        </View>
        {panel}
      </View>
    </View>
  );

  /* ------------------------------------------------------------------ stage 3: combine */
  const rendered = doc.renders.length > 0;
  const spec: DesignSpec = doc.spec ?? {};
  const fields = measureFields(g.template, g);
  const setSpec = (patch: Partial<DesignSpec>) => ed.edit((d) => { d.spec = { ...(d.spec ?? {}), ...patch }; });
  const pickSize = (sz: string) => setSpec({ size: sz, measures: { ...defaultsFor(sz, g.template, g), ...(spec.size ? {} : spec.measures ?? {}) } });
  const filled = fields.filter((f) => spec.measures?.[f.k] != null).length;
  const combineSide = (k: 'front' | 'back') => (
    <View key={k} style={[st.sheet, { flex: 1 }]}>
      <StudioBoundary label="This view could not be drawn">
        <PartThumb part={null} side={k} uid={`cmb-${k}`} />
      </StudioBoundary>
      <View style={st.sheetTag}><T style={st.canvasTagText}>{k === 'front' ? 'Front' : 'Back'}</T></View>
    </View>
  );
  const specRows = parts.map((k) => {
    const lk = lookOf(g, k);
    const c = baseColour(k);
    return { k, colour: c, cname: colourName(c) ?? c.toUpperCase(), print: pretty(lk.pattern), fabric: pretty(lk.fabric), marks: marks(k) + marks(k, doc.views[side === 'front' ? 'back' : 'front']) };
  });
  const WORK = ['None', 'Zari', 'Aari', 'Mirror', 'Sequins', 'Thread'];
  const tailorSheet = (
    <View style={[st.sheetCard, wide && { flex: 1 }]}>
      <View style={st.sheetHead}>
        <Icon name="ruler" size={18} color={UI.on} />
        <T style={st.sheetTitle}>Tailor's sheet</T>
        <T style={st.mini}>{filled}/{fields.length} measured</T>
      </View>
      <T style={st.label}>Size</T>
      <View style={st.wrap}>{SIZES.map((sz) => chip(sz, spec.size === sz, () => pickSize(sz), `sz-${sz}`))}</View>
      <View style={st.mGrid}>
        {fields.map((f) => (
          <View key={f.k} style={[st.mCell, { width: wide ? '31%' : '47%' }]}>
            <T style={st.mini} numberOfLines={1}>{f.label}</T>
            <View style={st.mBox}>
              <NumInput value={spec.measures?.[f.k]} min={f.min} max={f.max} onDone={(n) => setSpec({ measures: { ...(spec.measures ?? {}), [f.k]: n } })} label={f.label} />
              <T style={st.mUnit}>cm</T>
            </View>
          </View>
        ))}
      </View>
      <T style={st.label}>Hand work</T>
      <View style={st.wrap}>{WORK.map((w) => chip(w, (spec.work ?? 'None') === w, () => setSpec({ work: w }), `wk-${w}`))}</View>
      <View style={[st.wrap, { alignItems: 'center' }]}>
        <T style={st.label}>Lining</T>
        {chip('Yes', !!spec.lining, () => setSpec({ lining: true }), 'ln-y')}
        {chip('No', !spec.lining, () => setSpec({ lining: false }), 'ln-n')}
      </View>
      <T style={st.label}>Notes for the boutique</T>
      <NotesInput key={doc.id} value={spec.notes ?? ''} onDone={(t) => setSpec({ notes: t })} />
    </View>
  );
  const partsSheet = (
    <View style={[st.sheetCard, wide && { flex: 1 }]}>
      <View style={st.sheetHead}>
        <Icon name="palette-swatch-outline" size={18} color={UI.on} />
        <T style={st.sheetTitle}>Parts, colours and fabric</T>
      </View>
      {specRows.map((r) => (
        <Pressable key={r.k} onPress={() => openPart(r.k)} style={st.specRow} accessibilityLabel={`Edit ${name(r.k)}`}>
          <View style={[st.swatch, { backgroundColor: r.colour }]} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={st.cardName} numberOfLines={1}>{name(r.k)}</T>
            <T style={st.cardMeta} numberOfLines={1}>{r.cname} · {r.fabric}{r.print !== 'Solid' ? ` · ${r.print} print` : ''}{r.marks ? ` · ${r.marks} drawn detail${r.marks === 1 ? '' : 's'}` : ''}</T>
          </View>
          <Icon name="pencil-outline" size={16} color={UI.muted} />
        </Pressable>
      ))}
    </View>
  );
  const combineStage = (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
      {!roomy ? <Steps stage={stage} onGo={(s) => setStage(s)} /> : null}
      <T style={st.h1}>Combined outfit</T>
      <T style={st.sub}>Your {parts.length} parts joined into one garment. Add the size, then send it to boutiques for a stitching quote.</T>
      {packRow}
      <View style={[st.wrap, { marginBottom: 4 }]}>
        {chip('Fabric view', ed.look !== 'sketch', () => ed.set({ look: 'fabric' }), 'lk-f')}
        {chip('Fashion sketch', ed.look === 'sketch', () => ed.set({ look: 'sketch' }), 'lk-s')}
      </View>
      <View style={[st.combineRow, { height: wide ? Math.min(640, Math.max(420, height * 0.62)) : Math.min(520, Math.max(360, height * 0.55)) }]}>
        {wide ? (<>{combineSide('front')}{combineSide('back')}</>) : combineSide(side)}
      </View>
      <View style={[st.actions, wide && { flexDirection: 'row' }]}>
        <Pressable onPress={getQuotes} style={[st.primary, wide && { flex: 1.4 }]} accessibilityLabel="Get boutique quotes">
          <Icon name="store-outline" size={20} color={UI.onText} />
          <T style={st.primaryText}>Get boutique quotes</T>
        </Pressable>
        <Pressable onPress={makeReal} style={[st.ghost, wide && { flex: 1.2 }]} accessibilityLabel="Make it real">
          <Icon name="image-filter-hdr" size={20} color={UI.text} />
          <T style={st.ghostText}>Make it real · {rupee(genPrice)} a view</T>
        </Pressable>
        <Pressable onPress={() => (rendered ? router.push({ pathname: '/studio/wear', params: { id: doc.id } }) : toast('Make it real first, then try it on your photo'))} style={[st.ghost, wide && { flex: 1 }, !rendered && { opacity: 0.55 }]} accessibilityLabel="Try on my photo">
          <Icon name="account-outline" size={20} color={UI.text} />
          <T style={st.ghostText}>Try on my photo</T>
        </Pressable>
        <Pressable onPress={download} disabled={busy} style={[st.ghost, wide && { flex: 1 }]} accessibilityLabel="Download PNG">
          <Icon name="download-outline" size={20} color={UI.text} />
          <T style={st.ghostText}>{busy ? 'Preparing…' : 'Download PNG'}</T>
        </Pressable>
      </View>
      <T style={[st.sub, { marginTop: 10 }]}>
        Boutiques see the drawing, the tailor's sheet and your notes, and answer with a price and a date. Nothing is charged until you accept a quote.
      </T>
      <View style={[{ gap: 14, marginTop: 18 }, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        {tailorSheet}
        {partsSheet}
      </View>
    </ScrollView>
  );

  /* ------------------------------------------------------------------ footer */
  const footer = stage === 'combine' ? null : (
    <View style={[st.footer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {stage === 'draw' ? (
        <>
          <Pressable onPress={() => setStage('parts')} style={st.footGhost}><T style={st.ghostText}>All parts</T></Pressable>
          <Pressable onPress={nextPart} style={st.footPrimary}>
            <T style={st.primaryText}>{parts.indexOf(part) < parts.length - 1 ? `Next: ${name(parts[parts.indexOf(part) + 1])}` : 'Combine parts'}</T>
            <Icon name="arrow_forward" size={18} color={UI.onText} />
          </Pressable>
        </>
      ) : (
        <Pressable onPress={() => setStage('combine')} style={[st.footPrimary, { flex: 1 }]} accessibilityLabel="Combine parts">
          <Icon name="vector-combine" size={18} color={UI.onText} />
          <T style={st.primaryText}>Combine parts</T>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={st.root}>
      {header}
      <View style={{ flex: 1 }}>{stage === 'parts' ? partsStage : stage === 'draw' ? drawStage : combineStage}</View>
      {footer}
      <ExportHost pencil={ed.look === 'sketch'} />
    </View>
  );
}

function Steps({ stage, onGo }: { stage: Stage; onGo: (s: Stage) => void }) {
  const items: { s: Stage; label: string }[] = [{ s: 'parts', label: 'Parts' }, { s: 'draw', label: 'Draw' }, { s: 'combine', label: 'Combine' }];
  const at = items.findIndex((x) => x.s === stage);
  return (
    <View style={st.steps}>
      {items.map((x, i) => (
        <Pressable key={x.s} onPress={() => (x.s === 'draw' ? null : onGo(x.s))} style={st.step}>
          <View style={[st.stepNo, i <= at && { backgroundColor: UI.on }]}><T style={[st.stepNoText, i <= at && { color: UI.onText }]}>{i + 1}</T></View>
          <T style={[st.stepText, i === at && { color: UI.text }]}>{x.label}</T>
          {i < items.length - 1 ? <View style={st.stepLine} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** Exact colour by hex code: applied when the code is complete and valid. */
function HexInput({ value, onDone }: { value: string; onDone: (c: string) => void }) {
  const [t, setT] = useState(value.replace('#', '').toUpperCase());
  const ok = isHex(t);
  return (
    <View style={[st.hexBox, !ok && t.length >= 6 && { borderColor: colors.error }]}>
      <T style={st.hexHash}>#</T>
      <TextInput value={t} onChangeText={(x) => { const v = x.replace(/[^0-9a-fA-F]/g, '').slice(0, 6).toUpperCase(); setT(v); if (isHex(v)) onDone(normHex(v)); }} style={st.hexText} maxLength={6} autoCapitalize="characters" autoCorrect={false} accessibilityLabel="Hex colour code" placeholder="C9A24D" placeholderTextColor={UI.muted} />
    </View>
  );
}

/** Number box in cm: keeps what you type, checks the range when you leave the box. */
function NumInput({ value, min, max, onDone, label }: { value?: number; min: number; max: number; onDone: (n: number) => void; label: string }) {
  const [t, setT] = useState(value != null ? String(value) : '');
  useEffect(() => { setT(value != null ? String(value) : ''); }, [value]);
  const commit = () => {
    if (!t.trim()) return;
    const n = Number(t.replace(',', '.'));
    if (!Number.isFinite(n) || n < min || n > max) { toast(`${label}: enter ${min} to ${max} cm`); setT(value != null ? String(value) : ''); return; }
    const r = Math.round(n * 10) / 10;
    if (r !== value) onDone(r);
  };
  return <TextInput value={t} onChangeText={(x) => setT(x.replace(/[^0-9.,]/g, '').slice(0, 5))} onBlur={commit} onSubmitEditing={commit} keyboardType="decimal-pad" style={st.mInput} accessibilityLabel={`${label} in cm`} placeholder="–" placeholderTextColor={UI.muted} />;
}

function NotesInput({ value, onDone }: { value: string; onDone: (t: string) => void }) {
  const [t, setT] = useState(value);
  return (
    <TextInput value={t} onChangeText={(x) => setT(x.slice(0, 600))} onBlur={() => t !== value && onDone(t.trim())} multiline placeholder="Example: padded blouse, hooks at the back, tassels on the pallu" placeholderTextColor={UI.muted} style={st.notes} accessibilityLabel="Notes for the boutique" />
  );
}

/** Drawing layers of the current side: pick where new marks go, hide, lock, fade, reorder. */
function LayersPanel() {
  const ed = useEditor();
  const v = ed.doc?.views[ed.view];
  if (!v) return null;
  const list = [...v.layers].reverse(); // top layer first, like every design tool
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={st.label}>Layers ({ed.view})</T>
        <Pressable onPress={ed.addLayer} style={st.chip} accessibilityLabel="Add a layer"><T style={st.chipText}>+ New layer</T></Pressable>
      </View>
      {list.map((l) => {
        const on = l.id === ed.layerId;
        const n = l.shapes.length;
        return (
          <Pressable key={l.id} onPress={() => ed.set({ layerId: l.id })} style={[st.layer, on && st.layerOn]} accessibilityLabel={`Draw on ${l.name}`}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T style={st.cardName} numberOfLines={1}>{l.name}</T>
              <T style={st.cardMeta}>{n} drawing{n === 1 ? '' : 's'}{on ? ' · drawing here' : ''}{l.opacity < 1 ? ` · ${Math.round(l.opacity * 100)}%` : ''}</T>
            </View>
            <Pressable onPress={() => ed.patchLayer(l.id, { opacity: l.opacity <= 0.3 ? 1 : Math.round((l.opacity - 0.25) * 100) / 100 })} style={st.layerBtn} accessibilityLabel="Change layer opacity"><Icon name="circle-opacity" size={17} color={UI.text} /></Pressable>
            <Pressable onPress={() => ed.patchLayer(l.id, { visible: !l.visible })} style={st.layerBtn} accessibilityLabel={l.visible ? 'Hide layer' : 'Show layer'}><Icon name={l.visible ? 'eye-outline' : 'eye-off-outline'} size={17} color={UI.text} /></Pressable>
            <Pressable onPress={() => ed.patchLayer(l.id, { locked: !l.locked })} style={st.layerBtn} accessibilityLabel={l.locked ? 'Unlock layer' : 'Lock layer'}><Icon name={l.locked ? 'lock-outline' : 'lock-open-variant-outline'} size={17} color={UI.text} /></Pressable>
            <Pressable onPress={() => ed.moveLayer(l.id, 1)} style={st.layerBtn} accessibilityLabel="Move layer up"><Icon name="chevron-up" size={18} color={UI.text} /></Pressable>
            <Pressable onPress={() => ed.moveLayer(l.id, -1)} style={st.layerBtn} accessibilityLabel="Move layer down"><Icon name="chevron-down" size={18} color={UI.text} /></Pressable>
            {v.layers.length > 1 ? <Pressable onPress={() => ed.removeLayer(l.id)} style={st.layerBtn} accessibilityLabel="Delete layer"><Icon name="trash-can-outline" size={17} color={colors.error} /></Pressable> : null}
          </Pressable>
        );
      })}
      <T style={st.mini}>New drawings go on the layer marked “drawing here”. Locked or hidden layers can't be changed.</T>
    </View>
  );
}

/** Design library: pick a motif, how it is placed and how big, then add it to the part in one tap. */
function DesignsPanel({ part, partLabel, onAdd, onClear, colour, ink }: { part: PartKey; partLabel: string; onAdd: (id: string, pl: Placement, k: number) => void; onClear: () => void; colour: React.ReactNode; ink: string }) {
  const [cat, setCat] = useState<MotifCat | 'all'>('all');
  const [pick, setPick] = useState(LIB_MOTIFS[0].id);
  const [pl, setPl] = useState<Placement>(part === 'bottom' || part === 'border' ? 'hem' : part === 'top' ? 'yoke' : 'allover');
  const [k, setK] = useState(1);
  const [shown, setShown] = useState(36);
  const list = LIB_MOTIFS.filter((m) => cat === 'all' || m.cat === cat);
  const cur = LIB_MOTIFS.find((m) => m.id === pick);
  return (
    <View style={{ gap: 10 }}>
      <T style={st.label}>Design library ({LIB_MOTIFS.length} motifs × {PLACEMENTS.length} placements)</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {MOTIF_CATS.map((c) => (
          <Pressable key={c.k} onPress={() => { setCat(c.k); setShown(36); }} style={[st.chip, cat === c.k && st.chipOn]}><T style={[st.chipText, cat === c.k && { color: UI.onText }]}>{c.label}</T></Pressable>
        ))}
      </ScrollView>
      <View style={st.swRow}>
        {list.slice(0, shown).map((m) => (
          <Pressable key={m.id} onPress={() => setPick(m.id)} style={[st.motifTile, pick === m.id && st.printOn]} accessibilityLabel={m.name} {...(Platform.OS === 'web' ? ({ title: m.name } as object) : {})}>
            <Svg width={34} height={34} viewBox="0 0 100 100"><Path d={m.d} fill={pick === m.id ? UI.on : UI.text} fillRule="evenodd" /></Svg>
          </Pressable>
        ))}
      </View>
      {list.length > shown ? <Pressable onPress={() => setShown((n) => n + 48)} style={st.linkBtn}><T style={st.linkText}>Show more ({list.length - shown} left)</T></Pressable> : null}
      <T style={st.mini} numberOfLines={1}>{cur?.name}</T>
      <T style={st.label}>Placement</T>
      <View style={st.wrap}>
        {PLACEMENTS.map((x) => (
          <Pressable key={x.k} onPress={() => setPl(x.k)} style={[st.chip, pl === x.k && st.chipOn]}><T style={[st.chipText, pl === x.k && { color: UI.onText }]}>{x.label}</T></Pressable>
        ))}
      </View>
      <T style={st.label}>Size</T>
      <View style={st.wrap}>
        {MOTIF_SIZES.map((x) => (
          <Pressable key={x.label} onPress={() => setK(x.k)} style={[st.chip, k === x.k && st.chipOn]}><T style={[st.chipText, k === x.k && { color: UI.onText }]}>{x.label}</T></Pressable>
        ))}
      </View>
      <T style={st.label}>Colour</T>
      {colour}
      <Pressable onPress={() => onAdd(pick, pl, k)} style={st.addBtn} accessibilityLabel={`Add to the ${partLabel}`}>
        <View style={[st.hexDot, { backgroundColor: ink, width: 18, height: 18, borderRadius: 9 }]} />
        <T style={st.primaryText}>Add to the {partLabel.toLowerCase()}</T>
      </Pressable>
      <Pressable onPress={onClear} style={st.linkBtn}><T style={st.linkText}>Remove library designs from this part</T></Pressable>
      <T style={st.mini}>Each design is a separate drawing, so you can move, resize or delete any one with the Select tool.</T>
    </View>
  );
}

/** Web only: knows when the connection drops, so the studio can say it keeps working on this device. */
function useOnline() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof navigator === 'undefined') return;
    const up = () => setOn(navigator.onLine !== false);
    up();
    window.addEventListener('online', up);
    window.addEventListener('offline', up);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', up); };
  }, []);
  return on;
}

const lift = sticker(3);
const softLift = GENZ ? sticker(2) : sticker(2);

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: UI.bg },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingBottom: 10, backgroundColor: UI.bar, borderBottomWidth: BW, borderBottomColor: UI.line },
  iconBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: UI.chip },
  eyebrow: { color: UI.on, fontFamily: fonts.bodyBold, fontSize: 10, letterSpacing: 1.6 },
  title: { color: UI.text, fontFamily: fonts.head, fontSize: 17, padding: 0, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  seg: { flexDirection: 'row', backgroundColor: UI.chip, borderRadius: 999, padding: 3, borderWidth: GENZ ? BW : 0, borderColor: UI.line },
  segItem: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  segOn: { backgroundColor: UI.on },
  segText: { color: UI.muted, fontFamily: fonts.bodySemi, fontSize: 12 },
  saved: { color: UI.muted, fontFamily: fonts.bodyMedium, fontSize: 12, marginLeft: 6 },
  steps: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginBottom: 16, backgroundColor: UI.chip, borderRadius: 999, padding: 4, gap: 2 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4 },
  stepNo: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surfaceLowest, alignItems: 'center', justifyContent: 'center' },
  stepNoText: { color: UI.muted, fontFamily: fonts.bodyBold, fontSize: 11 },
  stepText: { color: UI.muted, fontFamily: fonts.bodySemi, fontSize: 12 },
  stepLine: { width: 14, height: 2, borderRadius: 1, backgroundColor: colors.outlineVariant, marginHorizontal: 4 },
  h1: { color: UI.text, fontFamily: fonts.serif, fontSize: 28, lineHeight: 32 },
  sub: { color: UI.muted, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, marginTop: 6, maxWidth: 640 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 18 },
  pack: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, height: 40, borderRadius: 999, borderWidth: BW, borderColor: UI.line, backgroundColor: colors.surfaceLowest },
  packDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: '#00000022' },
  card: { backgroundColor: colors.surfaceLowest, borderRadius: 22, borderWidth: BW, borderColor: UI.line, overflow: 'hidden', minWidth: 140, padding: 8, ...lift },
  cardArt: { aspectRatio: 1, borderRadius: 16, overflow: 'hidden', backgroundColor: CAD.paper },
  cardNo: { position: 'absolute', left: 10, top: 10, minWidth: 26, height: 26, borderRadius: 13, backgroundColor: UI.on, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  cardNoText: { color: UI.onText, fontFamily: fonts.bodyBold, fontSize: 12 },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6, paddingTop: 10, paddingBottom: 4 },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.surfaceLowest, ...softLift },
  swatchSm: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: colors.outlineVariant },
  cardName: { color: UI.text, fontFamily: fonts.bodyBold, fontSize: 15 },
  cardMeta: { color: UI.muted, fontFamily: fonts.bodyMedium, fontSize: 12, marginTop: 1 },
  strip: { flexGrow: 0, flexShrink: 0, height: 54, backgroundColor: UI.bg },
  stripItem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surfaceLowest, borderWidth: BW, borderColor: UI.line },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: UI.done },
  canvasCard: { flex: 1, margin: 12, marginTop: 0, borderRadius: 24, overflow: 'hidden', borderWidth: BW, borderColor: UI.line, backgroundColor: CAD.paper, ...lift },
  canvasCardPhone: { marginHorizontal: 10, marginBottom: 10 },
  rail: { position: 'absolute', left: 10, top: 10, flexGrow: 0, maxHeight: '96%' as unknown as number, backgroundColor: colors.surfaceLowest, borderRadius: 18, borderWidth: BW, borderColor: UI.line, ...softLift },
  railPhone: { left: 8, top: 8 },
  railSep: { width: 22, height: 1, backgroundColor: colors.outlineVariant, marginVertical: 3 },
  tool: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  toolOn: { backgroundColor: UI.on },
  canvasTag: { position: 'absolute', right: 10, bottom: 10, backgroundColor: colors.surfaceLowest, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: BW, borderColor: UI.line },
  canvasTagText: { color: UI.text, fontFamily: fonts.bodySemi, fontSize: 11 },
  panel: { backgroundColor: UI.panel },
  panelWide: { width: 340, margin: 12, marginTop: 0, marginLeft: 0, borderRadius: 24, borderWidth: BW, borderColor: UI.line, overflow: 'hidden', ...lift },
  panelPhone: { height: 240, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: BW, borderBottomWidth: 0, borderColor: UI.line, overflow: 'hidden', ...lift },
  tabs: { paddingHorizontal: 10, paddingVertical: 8, gap: 6, alignItems: 'center' },
  tab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: UI.chip },
  tabOn: { backgroundColor: UI.text },
  tabText: { color: UI.muted, fontFamily: fonts.bodySemi, fontSize: 13 },
  label: { color: UI.muted, fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.8, textTransform: 'uppercase' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: UI.chip, borderWidth: GENZ ? BW : 1, borderColor: GENZ ? UI.line : 'transparent' },
  chipOn: { backgroundColor: UI.on, borderColor: UI.on },
  chipText: { color: UI.text, fontFamily: fonts.bodySemi, fontSize: 12.5 },
  swRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sw: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: colors.surfaceLowest, ...softLift },
  swOn: { borderWidth: 3, borderColor: UI.on },
  stampBtn: { width: 46, height: 46, borderRadius: 14, backgroundColor: UI.chip, alignItems: 'center', justifyContent: 'center' },
  combineRow: { flexDirection: 'row', gap: 14, marginTop: 18 },
  sheet: { borderRadius: 24, overflow: 'hidden', borderWidth: BW, borderColor: UI.line, backgroundColor: CAD.paper, ...lift },
  sheetTag: { position: 'absolute', left: 12, top: 12, backgroundColor: colors.surfaceLowest, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: BW, borderColor: UI.line },
  partPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surfaceLowest, borderWidth: BW, borderColor: UI.line },
  actions: { gap: 10, marginTop: 18 },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: UI.on, borderRadius: 999, paddingVertical: 15, ...lift },
  primaryText: { color: UI.onText, fontFamily: fonts.bodyBold, fontSize: 15 },
  ghost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, paddingVertical: 14, borderWidth: BW, borderColor: GENZ ? UI.line : colors.outlineVariant, backgroundColor: colors.surfaceLowest },
  ghostText: { color: UI.text, fontFamily: fonts.bodySemi, fontSize: 14 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingTop: 10, backgroundColor: UI.bar, borderTopWidth: BW, borderTopColor: UI.line },
  footGhost: { paddingHorizontal: 18, paddingVertical: 14, borderRadius: 999, borderWidth: BW, borderColor: GENZ ? UI.line : colors.outlineVariant, backgroundColor: colors.surfaceLowest, alignItems: 'center', justifyContent: 'center' },
  printTile: { width: 48, height: 48, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  printOn: { borderColor: UI.on },
  motifTile: { width: 46, height: 46, borderRadius: 12, backgroundColor: UI.chip, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: UI.on, borderRadius: 999, paddingVertical: 13, marginTop: 4 },
  offline: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: UI.chip },
  offlineText: { color: UI.muted, fontFamily: fonts.bodySemi, fontSize: 11 },
  savedDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: UI.done, marginLeft: 2 },
  mini: { color: UI.muted, fontFamily: fonts.bodyMedium, fontSize: 11.5 },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hexDot: { width: 28, height: 28, borderRadius: 8, borderWidth: 1, borderColor: colors.outlineVariant },
  hexName: { flex: 1, color: UI.text, fontFamily: fonts.bodySemi, fontSize: 13 },
  hexBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: 10, paddingHorizontal: 8, height: 36, backgroundColor: colors.surfaceLowest },
  hexHash: { color: UI.muted, fontFamily: fonts.bodySemi, fontSize: 13 },
  hexText: { width: 72, color: UI.text, fontFamily: fonts.bodySemi, fontSize: 13, padding: 0, marginLeft: 2, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  linkBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  linkText: { color: UI.on, fontFamily: fonts.bodySemi, fontSize: 13, textDecorationLine: 'underline' },
  infoCard: { borderRadius: 14, borderWidth: 1, borderColor: colors.outlineVariant, padding: 12, gap: 8, backgroundColor: colors.surfaceLow },
  infoTitle: { color: UI.text, fontFamily: fonts.bodyBold, fontSize: 14 },
  infoRow: { flexDirection: 'row', gap: 10 },
  infoVal: { color: UI.text, fontFamily: fonts.bodySemi, fontSize: 12.5, marginTop: 2 },
  infoUse: { color: UI.muted, fontFamily: fonts.body, fontSize: 12.5 },
  layer: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: colors.outlineVariant, backgroundColor: colors.surfaceLowest },
  layerOn: { borderColor: UI.on, borderWidth: 2 },
  layerBtn: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  selBar: { position: 'absolute', top: 56, flexDirection: 'row', flexWrap: 'wrap', gap: 2, padding: 4, borderRadius: 14, backgroundColor: colors.surfaceLowest, borderWidth: BW, borderColor: UI.line, ...sticker(2) },
  selBtn: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  zoomBar: { position: 'absolute', right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 2, padding: 4, borderRadius: 14, backgroundColor: colors.surfaceLowest, borderWidth: BW, borderColor: UI.line, ...sticker(2) },
  zBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  zOn: { backgroundColor: UI.on },
  zPct: { minWidth: 48, height: 32, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  zText: { color: UI.text, fontFamily: fonts.bodySemi, fontSize: 12 },
  zSep: { width: 1, height: 20, backgroundColor: colors.outlineVariant, marginHorizontal: 3 },
  sheetCard: { backgroundColor: colors.surfaceLowest, borderRadius: 22, borderWidth: BW, borderColor: UI.line, padding: 16, gap: 12, ...sticker(2) },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle: { flex: 1, color: UI.text, fontFamily: fonts.bodyBold, fontSize: 16 },
  mGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  mCell: { gap: 4 },
  mBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: 10, paddingHorizontal: 10, height: 40, backgroundColor: colors.surfaceLowest },
  mInput: { flex: 1, minWidth: 0, color: UI.text, fontFamily: fonts.bodySemi, fontSize: 14, padding: 0, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  mUnit: { color: UI.muted, fontFamily: fonts.bodyMedium, fontSize: 12 },
  notes: { minHeight: 76, borderWidth: 1, borderColor: colors.outlineVariant, borderRadius: 12, padding: 10, color: UI.text, fontFamily: fonts.body, fontSize: 14, textAlignVertical: 'top', ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) },
  specRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.outlineVariant },
  footPrimary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: UI.on, borderRadius: 999, paddingVertical: 14 },
});
