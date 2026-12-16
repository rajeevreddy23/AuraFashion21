/**
 * CLO3D-style 2D pattern window.
 * Real flat pattern pieces on a fabric-width cutting sheet. Tap a piece to select and edit it,
 * drag to move, rotate, draw internal design lines / topstitching / fold lines on any piece,
 * zoom and pan. Every edit is saved in the design (undoable) and the 3D window follows.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { radius } from '@/theme';
import { colors } from '@/studio/atelier';
import { Icon } from '@/components/Icon';
import { T } from '@/components/ui';
import { FabricOverlay, FillDefs } from '@/sketch/Fills';
import { useEditor } from '@/sketch/store';
import type { GarmentSpec, PartLook, PatternLine, PatternLineKind, PiecePlace } from '@/sketch/types';
import type { Body, Design } from './model';
import { designFromSketch } from './fromSketch';
import { buildPieces, layoutPieces, PatternPiece, Placed, placeTf, toLocal, U } from './patternPieces';

export type PatternTool = 'select' | PatternLineKind | 'erase';
const M = 8; // sheet margin, cm

/** Edit the garment of both views (front and back share one set of pattern pieces). */
export function editPattern(fn: (g: GarmentSpec) => void) {
  useEditor.getState().edit((d) => {
    fn(d.views.front.garment);
    fn(d.views.back.garment);
  });
}

/** Resolved look of one piece: piece override → part look → garment default. */
export function pieceLook(spec: GarmentSpec, d: Design, p: PatternPiece): Required<Pick<PartLook, 'colour' | 'pattern' | 'accent' | 'fabric'>> {
  const own = spec.pieceLooks?.[p.id] ?? {};
  const part = spec.looks?.[p.part] ?? {};
  const top = spec.looks?.top ?? {};
  const base =
    p.part === 'dupatta' ? d.fabrics.dupatta.color
      : p.part === 'bottom' ? (p.kind === 'pants' || p.id === 'pant-waistband' ? d.pantsColor ?? d.fabrics.skirt.color : d.fabrics.skirt.color)
        : p.part === 'sleeves' || p.part === 'collar' ? top.colour ?? d.fabrics.blouse.color
          : d.fabrics.blouse.color;
  const mainPart = p.part === 'top' || p.part === 'bottom' || p.part === 'sleeves';
  return {
    colour: own.colour ?? part.colour ?? base,
    pattern: own.pattern ?? part.pattern ?? (mainPart ? spec.pattern : 'solid'),
    accent: own.accent ?? part.accent ?? spec.accent,
    fabric: own.fabric ?? part.fabric ?? (p.part === 'dupatta' ? 'georgette' : spec.fabric),
  };
}

export function usePatternModel(spec: GarmentSpec, sex: 'f' | 'm', skin: string, body: Partial<Body>) {
  const design = useMemo(() => designFromSketch(spec, { sex, skin, body }), [spec, sex, skin, body]);
  const pieces = useMemo(() => buildPieces(spec, design), [spec, design]);
  const width = spec.fabricWidth ?? 150;
  const layout = useMemo(() => layoutPieces(pieces, width, spec.piecePlace), [pieces, width, spec.piecePlace]);
  return { design, pieces, width, ...layout };
}

/** Freeze the current auto layout so moving one piece doesn't reflow the others. */
function frozen(placed: Placed[]): Record<string, PiecePlace> {
  const out: Record<string, PiecePlace> = {};
  for (const p of placed) out[p.piece.id] = { x: p.x, y: p.y, r: p.r };
  return out;
}

const lineStyle = (l: PatternLine | { kind: PatternLineKind; colour: string }) =>
  l.kind === 'stitch' ? { stroke: l.colour, dash: '5 3', w: 1.4 } : l.kind === 'fold' ? { stroke: '#5B3FD6', dash: '12 4 2 4', w: 1.3 } : { stroke: l.colour, dash: undefined, w: 1.8 };

const smooth = (pts: number[]) => {
  if (pts.length < 4) return '';
  let d = `M${pts[0] * U},${pts[1] * U}`;
  for (let i = 2; i < pts.length; i += 2) d += ` L${(pts[i] * U).toFixed(1)},${(pts[i + 1] * U).toFixed(1)}`;
  return d;
};

export default function PatternEditor({ spec, sex, skin, body, selected, onSelect }: {
  spec: GarmentSpec; sex: 'f' | 'm'; skin: string; body: Partial<Body>; selected: string | null; onSelect: (id: string | null) => void;
}) {
  const { design, placed, length, width } = usePatternModel(spec, sex, skin, body);
  const [tool, setTool] = useState<PatternTool>('select');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [live, setLive] = useState<{ id: string; x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<{ piece: string; pts: number[] } | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hostRef = useRef<any>(null);

  const vbW = (width + 2 * M) * U;
  const scale = size.w > 0 ? (size.w / vbW) * zoom : 1;

  // refs so the (once-created) responder sees fresh values
  const R = useRef({ placed, scale, pan, tool, spec, selected, zoom });
  R.current = { placed, scale, pan, tool, spec, selected, zoom };
  const drag = useRef<{ mode: 'move' | 'pan' | 'draw'; sx: number; sy: number; id?: string; ox?: number; oy?: number; px?: number; py?: number; pts?: number[]; placed?: Placed } | null>(null);

  const toSheet = (lx: number, ly: number) => {
    const { scale: s, pan: p } = R.current;
    return { x: (lx - p.x) / s / U - M, y: (ly - p.y) / s / U - M };
  };
  const hit = (x: number, y: number) => {
    const list = R.current.placed;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (x >= p.x && x <= p.x + p.bw && y >= p.y && y <= p.y + p.bh) return p;
    }
    return null;
  };

  const begin = (e: GestureResponderEvent) => {
    const lx = e.nativeEvent.locationX;
    const ly = e.nativeEvent.locationY;
    const pt = toSheet(lx, ly);
    const t = R.current.tool;
    const target = hit(pt.x, pt.y);
    if (t === 'select') {
      if (target) {
        onSelect(target.piece.id);
        drag.current = { mode: 'move', sx: lx, sy: ly, id: target.piece.id, ox: target.x, oy: target.y };
      } else {
        onSelect(null);
        drag.current = { mode: 'pan', sx: lx, sy: ly, px: R.current.pan.x, py: R.current.pan.y };
      }
      return;
    }
    if (t === 'erase') {
      if (!target) return;
      const [ux, uy] = toLocal(target, pt.x, pt.y);
      const lines = (R.current.spec.patternLines ?? []).filter((l) => l.piece === target.piece.id);
      let best: { id: string; d: number } | null = null;
      for (const l of lines) for (let i = 0; i < l.pts.length; i += 2) {
        const dd = Math.hypot(l.pts[i] - ux, l.pts[i + 1] - uy);
        if (!best || dd < best.d) best = { id: l.id, d: dd };
      }
      if (best && best.d < 4) editPattern((g) => { g.patternLines = (g.patternLines ?? []).filter((l) => l.id !== best!.id); });
      return;
    }
    // drawing tools
    if (!target) {
      drag.current = { mode: 'pan', sx: lx, sy: ly, px: R.current.pan.x, py: R.current.pan.y };
      return;
    }
    onSelect(target.piece.id);
    const [ux, uy] = toLocal(target, pt.x, pt.y);
    drag.current = { mode: 'draw', sx: lx, sy: ly, id: target.piece.id, pts: [ux, uy], placed: target };
    setDraft({ piece: target.piece.id, pts: [ux, uy] });
  };

  const move = (_e: GestureResponderEvent, g: { dx: number; dy: number }) => {
    const d = drag.current;
    if (!d) return;
    const s = R.current.scale;
    if (d.mode === 'pan') setPan({ x: (d.px ?? 0) + g.dx, y: (d.py ?? 0) + g.dy });
    else if (d.mode === 'move') setLive({ id: d.id!, x: Math.round((d.ox! + g.dx / s / U) * 2) / 2, y: Math.round((d.oy! + g.dy / s / U) * 2) / 2 });
    else if (d.mode === 'draw' && d.placed && d.pts) {
      const pt = toSheet(d.sx + g.dx, d.sy + g.dy);
      const [ux, uy] = toLocal(d.placed, pt.x, pt.y);
      const n = d.pts.length;
      if (Math.hypot(ux - d.pts[n - 2], uy - d.pts[n - 1]) < 0.7) return;
      d.pts = [...d.pts, Math.round(ux * 10) / 10, Math.round(uy * 10) / 10];
      setDraft({ piece: d.id!, pts: d.pts });
    }
  };

  const end = (_e: GestureResponderEvent, g: { dx: number; dy: number }) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.mode === 'move' && (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3)) {
      const s = R.current.scale;
      const nx = Math.round((d.ox! + g.dx / s / U) * 2) / 2;
      const ny = Math.max(0, Math.round((d.oy! + g.dy / s / U) * 2) / 2);
      const base = frozen(R.current.placed);
      editPattern((gm) => { gm.piecePlace = { ...base, [d.id!]: { ...base[d.id!], x: nx, y: ny } }; });
    }
    if (d.mode === 'draw' && d.pts && d.pts.length >= 4) {
      const t = R.current.tool as PatternLineKind;
      const colour = t === 'stitch' ? R.current.spec.accent : useEditor.getState().stroke;
      const ln: PatternLine = { id: 'pl' + Date.now().toString(36), piece: d.id!, pts: d.pts, colour, kind: t };
      editPattern((gm) => { gm.patternLines = [...(gm.patternLines ?? []), ln]; });
    }
    setLive(null);
    setDraft(null);
  };

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: begin,
    onPanResponderMove: move,
    onPanResponderRelease: end,
    onPanResponderTerminate: end,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  // wheel zoom on web
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = hostRef.current as unknown as HTMLElement | null;
    if (!node?.addEventListener) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      if (ev.ctrlKey || ev.metaKey) {
        setZoom((z) => Math.min(5, Math.max(0.4, z * (ev.deltaY < 0 ? 1.1 : 0.9))));
      } else setPan((p) => ({ x: p.x - ev.deltaX, y: p.y - ev.deltaY }));
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);

  const rotateSel = () => {
    if (!selected) return;
    const base = frozen(placed);
    const cur = base[selected];
    if (!cur) return;
    editPattern((g) => { g.piecePlace = { ...base, [selected]: { ...cur, r: (((cur.r + 90) % 360) as PiecePlace['r']) } }; });
  };
  const fit = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  // looks → shared defs (deduplicated)
  const looks = useMemo(() => {
    const map = new Map<string, { id: string; g: GarmentSpec }>();
    const per: Record<string, { key: string; colour: string; g: GarmentSpec }> = {};
    for (const p of placed) {
      const lk = pieceLook(spec, design, p.piece);
      const key = `${lk.colour}|${lk.pattern}|${lk.accent}|${lk.fabric}`;
      const g = { ...spec, colour: lk.colour, pattern: lk.pattern, accent: lk.accent, fabric: lk.fabric, embroidery: p.piece.part === 'top' || p.piece.part === 'bottom' ? spec.embroidery : 'none' } as GarmentSpec;
      if (!map.has(key)) map.set(key, { id: `pf${map.size}`, g });
      per[p.piece.id] = { key: map.get(key)!.id, colour: lk.colour, g };
    }
    return { defs: [...map.values()], per };
  }, [placed, spec, design]);

  const sheetH = length;
  const grid: React.ReactNode[] = [];
  for (let x = 0; x <= width; x += 10) grid.push(<Line key={'gx' + x} x1={x * U} y1={0} x2={x * U} y2={sheetH * U} stroke={x % 50 === 0 ? '#C5D0E6' : '#E1E7F3'} strokeWidth={x % 50 === 0 ? 0.9 : 0.6} />);
  for (let y = 0; y <= sheetH; y += 10) grid.push(<Line key={'gy' + y} x1={0} y1={y * U} x2={width * U} y2={y * U} stroke={y % 50 === 0 ? '#C5D0E6' : '#E1E7F3'} strokeWidth={y % 50 === 0 ? 0.9 : 0.6} />);
  const ruler: React.ReactNode[] = [];
  for (let y = 50; y <= sheetH; y += 50) ruler.push(<SvgText key={'r' + y} x={-4} y={y * U + 3} fontSize={9} fill="#7A8396" textAnchor="end">{(y / 100).toFixed(1)}m</SvgText>);

  const lines = spec.patternLines ?? [];
  const pieceCount = placed.length;

  return (
    <View style={{ flex: 1, backgroundColor: '#D5D8DE' }}>
      <View
        ref={hostRef}
        style={[StyleSheet.absoluteFill, Platform.OS === 'web' ? ({ touchAction: 'none', cursor: tool === 'select' ? 'default' : 'crosshair', userSelect: 'none' } as object) : null]}
        onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        {...responder.panHandlers}
        testID="pattern-canvas"
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {size.w > 0 && (
            <Svg width={size.w} height={size.h}>
              {looks.defs.map((x) => <FillDefs key={x.id} id={x.id} g={x.g} />)}
              <G transform={`translate(${pan.x} ${pan.y}) scale(${scale})`}>
                <G transform={`translate(${M * U} ${M * U})`}>
                  <Rect x={-3} y={-3} width={width * U + 6} height={sheetH * U + 6} fill="#00000012" rx={4} />
                  <Rect x={0} y={0} width={width * U} height={sheetH * U} fill="#F6F8FC" />
                  {grid}
                  {ruler}
                  <SvgText x={0} y={-8} fontSize={10} fill="#5E6678" fontFamily="DMSans_500Medium">Fabric {width} cm wide · {(sheetH / 100).toFixed(2)} m needed · {pieceCount} pieces</SvgText>
                  {placed.map((pl) => {
                    const p = live && live.id === pl.piece.id ? { ...pl, x: live.x, y: live.y } : pl;
                    const lk = looks.per[pl.piece.id];
                    const sel = selected === pl.piece.id;
                    const pc = pl.piece;
                    const myLines = lines.filter((l) => l.piece === pc.id);
                    return (
                      <G key={pc.id} transform={placeTf(p)}>
                        <Path d={pc.d} fill="none" stroke={sel ? '#9CC2FF' : '#D6CBF7'} strokeWidth={7.2} strokeLinejoin="round" />
                        <Path d={pc.d} fill={lk.colour} />
                        <FabricOverlay id={lk.key} g={lk.g} d={pc.d} />
                        <Path d={pc.d} fill="none" stroke={sel ? '#2E7BFF' : '#5B3FD6'} strokeWidth={sel ? 2 : 1.2} strokeLinejoin="round" />
                        {pc.inner.map((i, k) => <Path key={k} d={i.d} fill="none" stroke="#FFFFFFCC" strokeWidth={1} strokeDasharray={i.dash} />)}
                        {myLines.map((l) => { const st = lineStyle(l); return <Path key={l.id} d={smooth(l.pts)} fill="none" stroke={st.stroke} strokeWidth={st.w} strokeDasharray={st.dash} strokeLinecap="round" strokeLinejoin="round" />; })}
                        {draft && draft.piece === pc.id && (() => { const st = lineStyle({ kind: (tool === 'select' || tool === 'erase' ? 'line' : tool), colour: tool === 'stitch' ? spec.accent : useEditor.getState().stroke }); return <Path d={smooth(draft.pts)} fill="none" stroke={st.stroke} strokeWidth={st.w} strokeDasharray={st.dash} strokeLinecap="round" />; })()}
                        <SvgText x={(pc.w * U) / 2} y={(pc.h * U) / 2 - 2} fontSize={Math.min(11, pc.w * U * 0.09)} fill="#FFFFFFE6" fontWeight="700" fontFamily="DMSans_600SemiBold" textAnchor="middle">{pc.label}</SvgText>
                        <SvgText x={(pc.w * U) / 2} y={(pc.h * U) / 2 + 10} fontSize={Math.min(9, pc.w * U * 0.08)} fill="#FFFFFFB3" fontFamily="DMSans_400Regular" textAnchor="middle">{pc.cut}</SvgText>
                      </G>
                    );
                  })}
                  {(() => {
                    const pl = placed.find((x) => x.piece.id === selected);
                    if (!pl) return null;
                    const x = (live?.id === selected ? live.x : pl.x) * U;
                    const y = (live?.id === selected ? live.y : pl.y) * U;
                    return (
                      <G>
                        <Rect x={x - 6} y={y - 6} width={pl.bw * U + 12} height={pl.bh * U + 12} fill="none" stroke="#2E7BFF" strokeWidth={1.4 / Math.max(0.6, zoom)} strokeDasharray="6 4" />
                        {[[x - 6, y - 6], [x + pl.bw * U + 6, y - 6], [x - 6, y + pl.bh * U + 6], [x + pl.bw * U + 6, y + pl.bh * U + 6]].map(([cx, cy], i) => <Circle key={i} cx={cx} cy={cy} r={3.5} fill="#fff" stroke="#2E7BFF" strokeWidth={1.2} />)}
                      </G>
                    );
                  })()}
                </G>
              </G>
            </Svg>
          )}
        </View>
      </View>

      {/* tool bar */}
      <View style={st.bar}>
        {([
          ['select', 'open_with', 'Move / select'],
          ['line', 'edit', 'Design line'],
          ['stitch', 'more_horiz', 'Topstitch'],
          ['fold', 'straighten', 'Fold / pleat line'],
          ['erase', 'eraser', 'Erase line'],
        ] as const).map(([k, icon, label]) => (
          <Pressable key={k} onPress={() => setTool(k)} style={[st.btn, tool === k && st.btnOn]} accessibilityLabel={label}>
            <Icon name={icon} size={18} color={tool === k ? colors.white : colors.onSurface} />
          </Pressable>
        ))}
        <View style={st.sep} />
        <Pressable onPress={rotateSel} style={[st.btn, !selected && { opacity: 0.4 }]} disabled={!selected} accessibilityLabel="Rotate piece 90°"><Icon name="rotate_right" size={18} /></Pressable>
        <Pressable onPress={() => setZoom((z) => Math.min(5, z * 1.25))} style={st.btn} accessibilityLabel="Zoom in"><Icon name="zoom_in" size={18} /></Pressable>
        <Pressable onPress={() => setZoom((z) => Math.max(0.4, z / 1.25))} style={st.btn} accessibilityLabel="Zoom out"><Icon name="zoom_out" size={18} /></Pressable>
        <Pressable onPress={fit} style={st.btn} accessibilityLabel="Fit"><Icon name="fit_screen" size={18} /></Pressable>
      </View>
      <View style={st.hint} pointerEvents="none">
        <T v="labelSm" color={colors.onSurfaceVariant}>
          {tool === 'select' ? 'Tap a piece to edit • drag to move • drag empty space to pan' : tool === 'erase' ? 'Tap a line on a piece to erase it' : 'Draw on any piece'}
        </T>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: 'rgba(251,249,246,0.95)', borderRadius: radius.full, padding: 3, flexWrap: 'wrap', maxWidth: '96%' },
  btn: { width: 34, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  btnOn: { backgroundColor: colors.charcoal },
  sep: { width: 1, height: 20, backgroundColor: colors.ghost, marginHorizontal: 3 },
  hint: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(251,249,246,0.9)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.base },
});
