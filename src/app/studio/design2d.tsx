/**
 * 2D parts studio (AURA Studios): a clean CAD workspace with no model figure.
 * 1. Parts: every part of the garment on its own grid sheet.
 * 2. Draw: one part at a time, framed to fill the board, with pen, brush, shapes, motif stamps, colour, print and fabric.
 * 3. Combine: the parts join into the whole outfit (front and back), then Make it Real and try it on your photo.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { BW, colors, EDGE, fonts, GENZ, sticker } from '@/theme';
import { Icon } from '@/components/Icon';
import { T, toast } from '@/components/ui';
import { rupee } from '@/config/pricing';
import { DEMO_PRICES } from '@/services/backend';
import { motifPath } from '@/studio/motifs';
import { OPTIONS, PALETTE, pretty, TEMPLATES } from '@/sketch/garment';
import { CAD, CadTool, PartCanvas, PartThumb, STAMPS } from '@/sketch/PartCanvas';
import { garmentById, partName, partsOf } from '@/sketch/partsPlan';
import { STREET_CUTS, STREET_FITS, STYLE_PACKS, StylePack } from '@/sketch/street';
import { downloadPng, exportPng } from '@/sketch/exportImage';
import { ExportHost } from '@/sketch/ExportHost';
import { newSketch, useEditor, useLibrary } from '@/sketch/store';
import { FabricTexture, GarmentSpec, PartKey, PartLook, PatternFill, SketchView } from '@/sketch/types';
import type { MotifShape } from '@/studio/motifs';

type Stage = 'parts' | 'draw' | 'combine';
type Tab = 'shape' | 'colour' | 'print' | 'fabric' | 'pen';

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
  { t: 'pen', icon: 'pencil-outline', label: 'Pen' },
  { t: 'brush', icon: 'brush', label: 'Brush' },
  { t: 'line', icon: 'vector-line', label: 'Line' },
  { t: 'rect', icon: 'rectangle-outline', label: 'Rectangle' },
  { t: 'ellipse', icon: 'ellipse-outline', label: 'Ellipse' },
  { t: 'stamp', icon: 'flower-outline', label: 'Motif stamp' },
  { t: 'eraser', icon: 'eraser', label: 'Eraser' },
];
const INKS = ['#1E2530', '#FFFFFF', '#C9A24D', '#8B0000', '#0B5D3F', '#1F4E79', '#C0466F', '#5B2A86', '#D2691E', '#708090'];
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
  const { width } = useWindowDimensions();
  const wide = width >= 900;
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
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const st = useEditor.getState();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); st.redo(); }
      else if (!mod) {
        const map: Record<string, CadTool> = { p: 'pen', b: 'brush', l: 'line', r: 'rect', o: 'ellipse', s: 'stamp', e: 'eraser' };
        if (map[e.key]) setTool(map[e.key]);
        if (e.key === 'm') st.set({ mirror: !st.mirror });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const side = ed.view;
  const view = doc?.views[side];
  const parts = useMemo(() => (view ? partsOf(view.garment, side) : []), [view, side]);
  useEffect(() => { if (parts.length && !parts.includes(part)) setPart(parts[0]); }, [parts, part]);

  if (!doc || !view) return <View style={[st.root, { paddingTop: insets.top }]} />;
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
  const packOn = (p: StylePack) => g.colour === p.colour && g.colour2 === p.colour2 && g.pattern === p.pattern && !Object.keys(g.looks ?? {}).length;
  const packRow = street ? (
    <View style={{ gap: 8, marginBottom: 14 }}>
      <T style={st.label}>Style pack</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {STYLE_PACKS.map((p) => (
          <Pressable key={p.id} onPress={() => applyPack(p)} style={[st.pack, packOn(p) && st.chipOn]} accessibilityLabel={`${p.name} style pack`}>
            <View style={{ flexDirection: 'row' }}>
              {[p.colour, p.colour2, p.accent].map((c, i) => <View key={i} style={[st.packDot, { backgroundColor: c, marginLeft: i ? -6 : 0 }]} />)}
            </View>
            <T style={[st.chipText, packOn(p) && { color: UI.onText }]}>{p.name}</T>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  ) : null;
  const clearPart = (k: PartKey) => ed.edit((_d, v) => v.layers.forEach((l) => { l.shapes = l.shapes.filter((s) => s.part !== k); }));

  const openPart = (k: PartKey) => { setPart(k); setStage('draw'); };
  const nextPart = () => {
    const i = parts.indexOf(part);
    if (i < parts.length - 1) setPart(parts[i + 1]);
    else setStage('combine');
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
      {wide ? <Steps stage={stage} onGo={(s) => setStage(s)} /> : null}
      <Pressable onPress={ed.undo} disabled={!ed.past.length} style={[st.iconBtn, !ed.past.length && { opacity: 0.35 }]} accessibilityLabel="Undo"><Icon name="undo" size={20} color={UI.text} /></Pressable>
      <Pressable onPress={ed.redo} disabled={!ed.future.length} style={[st.iconBtn, !ed.future.length && { opacity: 0.35 }]} accessibilityLabel="Redo"><Icon name="redo" size={20} color={UI.text} /></Pressable>
      <View style={st.seg}>
        {(['front', 'back'] as const).map((k) => (
          <Pressable key={k} onPress={() => ed.setView(k)} style={[st.segItem, side === k && st.segOn]} accessibilityLabel={`${k} view`}>
            <T style={[st.segText, side === k && { color: UI.onText }]}>{k === 'front' ? 'Front' : 'Back'}</T>
          </Pressable>
        ))}
      </View>
      {wide ? <T style={st.saved}>{saved ? 'Saved' : 'Saving…'}</T> : null}
    </View>
  );

  /* ------------------------------------------------------------------ stage 1: parts */
  const cols = wide ? 4 : width >= 600 ? 3 : 2;
  const partsStage = (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      {!wide ? <Steps stage={stage} onGo={(s) => setStage(s)} /> : null}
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
    <View style={[st.rail, !wide && st.railPhone]}>
      {TOOLS.map((x) => (
        <Pressable key={x.t} onPress={() => { setTool(x.t); if (x.t === 'stamp' || x.t === 'pen' || x.t === 'brush') setTab('pen'); }} style={[st.tool, tool === x.t && st.toolOn]} accessibilityLabel={x.label}>
          <Icon name={x.icon} size={20} color={tool === x.t ? UI.onText : UI.text} />
        </Pressable>
      ))}
      <View style={st.railSep} />
      <Pressable onPress={() => ed.set({ mirror: !ed.mirror })} style={[st.tool, ed.mirror && st.toolOn]} accessibilityLabel="Mirror drawing">
        <Icon name="flip-horizontal" size={20} color={ed.mirror ? UI.onText : UI.text} />
      </Pressable>
      <Pressable onPress={() => marks(part) && clearPart(part)} style={st.tool} accessibilityLabel="Clear this part">
        <Icon name="delete-outline" size={20} color={UI.text} />
      </Pressable>
    </View>
  );

  const chip = (label: string, on: boolean, onPress: () => void, key?: string) => (
    <Pressable key={key ?? label} onPress={onPress} style={[st.chip, on && st.chipOn]}>
      <T style={[st.chipText, on && { color: UI.onText }]}>{label}</T>
    </Pressable>
  );
  const swatches = (list: string[], cur: string | undefined, onPick: (c: string) => void) => (
    <View style={st.swRow}>
      {list.map((c) => (
        <Pressable key={c} onPress={() => onPick(c)} style={[st.sw, { backgroundColor: c }, cur?.toLowerCase() === c.toLowerCase() && st.swOn]} accessibilityLabel={`Colour ${c}`} />
      ))}
    </View>
  );

  const shapeOpts = shapeOptions(g, part);
  const tabs: { k: Tab; label: string }[] = [
    ...(shapeOpts.length || (part === 'dupatta' && !TEMPLATES[g.template].saree) ? [{ k: 'shape' as Tab, label: 'Shape' }] : []),
    { k: 'colour', label: 'Colour' },
    { k: 'print', label: 'Print' },
    { k: 'fabric', label: 'Fabric' },
    { k: 'pen', label: 'Pen' },
  ];
  const curTab = tabs.some((x) => x.k === tab) ? tab : tabs[0].k;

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
          {swatches(PALETTE, baseColour(part), (c) => setLook(part, { colour: c }))}
          <T style={st.label}>Print and motif colour</T>
          {swatches(PALETTE, look(part).accent ?? g.accent, (c) => setLook(part, { accent: c }))}
        </>
      ) : curTab === 'print' ? (
        <>
          <T style={st.label}>Print on the {name(part).toLowerCase()}</T>
          <View style={st.wrap}>{OPTIONS.pattern.map((p) => chip(pretty(p), (look(part).pattern ?? g.pattern) === p, () => setLook(part, { pattern: p as PatternFill }), `pat-${p}`))}</View>
        </>
      ) : curTab === 'fabric' ? (
        <>
          <T style={st.label}>Fabric</T>
          <View style={st.wrap}>{OPTIONS.fabric.map((f) => chip(pretty(f), (look(part).fabric ?? g.fabric) === f, () => setLook(part, { fabric: f as FabricTexture }), `fab-${f}`))}</View>
        </>
      ) : (
        <>
          <T style={st.label}>Ink</T>
          {swatches(INKS, ed.stroke, (c) => ed.set({ stroke: c }))}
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
    <View style={[st.panel, wide ? st.panelWide : st.panelPhone]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.tabs} style={{ flexGrow: 0, flexShrink: 0, height: 44 }}>
        {tabs.map((x) => (
          <Pressable key={x.k} onPress={() => setTab(x.k)} style={[st.tab, curTab === x.k && st.tabOn]}>
            <T style={[st.tabText, curTab === x.k && { color: colors.surfaceLowest }]}>{x.label}</T>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 24 }}>{panelBody}</ScrollView>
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

  const drawStage = (
    <View style={{ flex: 1 }}>
      {partStrip}
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
        <View style={[st.canvasCard, !wide && st.canvasCardPhone]}>
          <PartCanvas part={part} tool={tool} stamp={stamp} inset={wide ? 70 : 60} />
          {toolRail}
          <View style={st.canvasTag} pointerEvents="none"><T style={st.canvasTagText}>{name(part)} · {side === 'front' ? 'Front' : 'Back'}{ed.mirror ? ' · Mirror on' : ''}</T></View>
        </View>
        {panel}
      </View>
    </View>
  );

  /* ------------------------------------------------------------------ stage 3: combine */
  const rendered = doc.renders.length > 0;
  const combineSide = (k: 'front' | 'back', big: boolean) => (
    <View key={k} style={[st.sheet, big ? { flex: 1 } : { flex: 1 }]}>
      <PartThumb part={null} side={k} uid={`cmb-${k}`} />
      <View style={st.sheetTag}><T style={st.canvasTagText}>{k === 'front' ? 'Front' : 'Back'}</T></View>
    </View>
  );
  const combineStage = (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }}>
      {!wide ? <Steps stage={stage} onGo={(s) => setStage(s)} /> : null}
      <T style={st.h1}>Combined outfit</T>
      {packRow}
      <T style={st.sub}>Your {parts.length} parts joined into one garment. Tap a part below to change it.</T>
      <View style={[st.combineRow, { height: wide ? 620 : 520 }]}>
        {wide ? (<>{combineSide('front', true)}{combineSide('back', true)}</>) : combineSide(side, true)}
      </View>
      <View style={[st.wrap, { marginTop: 12 }]}>
        {parts.map((k) => (
          <Pressable key={k} onPress={() => openPart(k)} style={st.partPill}>
            <View style={[st.swatchSm, { backgroundColor: baseColour(k) }]} />
            <T style={st.chipText}>{name(k)}</T>
            <Icon name="pencil-outline" size={14} color={UI.muted} />
          </Pressable>
        ))}
      </View>
      <View style={[st.actions, wide && { flexDirection: 'row' }]}>
        <Pressable onPress={makeReal} style={[st.primary, wide && { flex: 1.4 }]} accessibilityLabel="Make it real">
          <Icon name="image-filter-hdr" size={20} color={UI.onText} />
          <T style={st.primaryText}>Make it real · {rupee(genPrice)} a view</T>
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
        {rendered ? 'Your realistic image is ready. Try it on your own photo; your face and pose stay as they are.' : 'Make it real turns this drawing into a realistic garment photo. After that you can try it on your own photo.'}
      </T>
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
      <ExportHost />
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
  rail: { position: 'absolute', left: 10, top: 10, backgroundColor: colors.surfaceLowest, borderRadius: 18, padding: 5, gap: 2, alignItems: 'center', borderWidth: BW, borderColor: UI.line, ...softLift },
  railPhone: { left: 8, top: 8, padding: 4 },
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
  footPrimary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: UI.on, borderRadius: 999, paddingVertical: 14 },
});
