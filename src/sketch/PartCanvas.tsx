/**
 * CAD drawing board for ONE garment part (2D parts studio).
 * The part is shown alone on grid paper, framed to fill the board, with its size marked in cm.
 * Everything drawn here is stored in artboard units with `part` set, so the combined outfit shows it
 * clipped to the same part with no conversion.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, PanResponder, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, Path, Pattern, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { motifPath, MotifShape } from '@/studio/motifs';
import { SketchArt } from './SketchArt';
import { activeLayer, useEditor } from './store';
import { frameBox, Box } from './pathBox';
import { garmentBox, partBox } from './partsPlan';
import { ART_W, PartKey } from './types';

export type CadTool = 'select' | 'pan' | 'pen' | 'brush' | 'line' | 'rect' | 'ellipse' | 'stamp' | 'eraser';
type Pt = { x: number; y: number };

/** artboard units per cm: the croquis is about 800 units for 170 cm */
export const UNITS_PER_CM = 800 / 170;

export const CAD = {
  paper: '#FBFAF8',
  minor: '#E9E6E0',
  major: '#D9D4CC',
  ink: '#1E2530',
  dim: '#8A8F98',
};

function smooth(pts: Pt[]): string {
  if (!pts.length) return '';
  if (pts.length < 3) return `M ${pts[0].x} ${pts[0].y} ` + pts.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ');
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const l = pts[pts.length - 1];
  return d + ` L ${l.x.toFixed(1)} ${l.y.toFixed(1)}`;
}
const bounds = (pts: Pt[]) => {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(1, Math.max(...xs) - x), h: Math.max(1, Math.max(...ys) - y) };
};

/** Drawing paper: a soft warm sheet with a faint dot every 5 cm and a light pool in the middle. */
export function GridPaper({ frame, uid, dots = true }: { frame: Box; uid: string; dots?: boolean }) {
  const g = UNITS_PER_CM * 5;
  const r = Math.max(0.6, frame.w / 420);
  return (
    <Svg width="100%" height="100%" viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`} preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={`${uid}-glow`} cx="50%" cy="42%" r="70%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
          <Stop offset="1" stopColor="#EFEBE4" stopOpacity={1} />
        </RadialGradient>
        <Pattern id={`${uid}-dots`} x={0} y={0} width={g} height={g} patternUnits="userSpaceOnUse">
          <Circle cx={g / 2} cy={g / 2} r={r} fill="#CFC8BD" />
        </Pattern>
      </Defs>
      <Rect x={frame.x - frame.w} y={frame.y - frame.h} width={frame.w * 3} height={frame.h * 3} fill={`url(#${uid}-glow)`} />
      {dots ? <Rect x={frame.x - frame.w} y={frame.y - frame.h} width={frame.w * 3} height={frame.h * 3} fill={`url(#${uid}-dots)`} opacity={0.8} /> : null}
    </Svg>
  );
}

/** Dimension lines (width across the top, length down the side) in cm, CAD style. */
function Dimensions({ box, scale }: { box: Box; scale: number }) {
  const o = 14 / scale, t = 5 / scale, fs = 11 / scale, sw = 1 / scale;
  const wcm = Math.round(box.w / UNITS_PER_CM), hcm = Math.round(box.h / UNITS_PER_CM);
  const y = box.y - o, x = box.x - o;
  return (
    <G opacity={0.9}>
      <Line x1={box.x} y1={y} x2={box.x + box.w} y2={y} stroke={CAD.dim} strokeWidth={sw} />
      <Line x1={box.x} y1={y - t} x2={box.x} y2={y + t} stroke={CAD.dim} strokeWidth={sw} />
      <Line x1={box.x + box.w} y1={y - t} x2={box.x + box.w} y2={y + t} stroke={CAD.dim} strokeWidth={sw} />
      <Rect x={box.x + box.w / 2 - 22 / scale} y={y - 8 / scale} width={44 / scale} height={15 / scale} rx={3 / scale} fill={CAD.paper} />
      <SvgText x={box.x + box.w / 2} y={y + 4 / scale} fontSize={fs} fill={CAD.dim} textAnchor="middle" fontWeight="600" fontFamily="DMSans_600SemiBold, Arial, sans-serif">{`${wcm} cm`}</SvgText>
      <Line x1={x} y1={box.y} x2={x} y2={box.y + box.h} stroke={CAD.dim} strokeWidth={sw} />
      <Line x1={x - t} y1={box.y} x2={x + t} y2={box.y} stroke={CAD.dim} strokeWidth={sw} />
      <Line x1={x - t} y1={box.y + box.h} x2={x + t} y2={box.y + box.h} stroke={CAD.dim} strokeWidth={sw} />
      <G transform={`translate(${x} ${box.y + box.h / 2}) rotate(-90)`}>
        <Rect x={-22 / scale} y={-8 / scale} width={44 / scale} height={15 / scale} rx={3 / scale} fill={CAD.paper} />
        <SvgText x={0} y={4 / scale} fontSize={fs} fill={CAD.dim} textAnchor="middle" fontWeight="600" fontFamily="DMSans_600SemiBold, Arial, sans-serif">{`${hcm} cm`}</SvgText>
      </G>
    </G>
  );
}

/** Hit test: the topmost drawing of this part under a point (box based, generous for thin lines). */
export function hitShape(part: PartKey, p: Pt, pad: number) {
  const st = useEditor.getState();
  const v = st.doc?.views[st.view];
  if (!v) return null;
  for (const l of [...v.layers].reverse()) {
    if (l.locked || !l.visible) continue;
    const hit = [...l.shapes].reverse().find((s) => {
      if (s.part !== part) return false;
      const cx = s.box.x + s.box.w / 2 + s.xf.tx, cy = s.box.y + s.box.h / 2 + s.xf.ty;
      const hw = (s.box.w * Math.abs(s.xf.sx)) / 2 + pad + s.width, hh = (s.box.h * Math.abs(s.xf.sy)) / 2 + pad + s.width;
      return Math.abs(p.x - cx) <= hw && Math.abs(p.y - cy) <= hh;
    });
    if (hit) return hit;
  }
  return null;
}

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 8;
const clampZ = (z: number) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
const fmtCm = (u: number) => (u / UNITS_PER_CM).toFixed(1);

/** inset: pixels on the left kept clear for the floating tool dock */
export function PartCanvas({ part, tool, stamp, inset = 0, insetTop = 0 }: { part: PartKey; tool: CadTool; stamp: MotifShape; inset?: number; insetTop?: number }) {
  const doc = useEditor((s) => s.doc);
  const side = useEditor((s) => s.view);
  const mirror = useEditor((s) => s.mirror);
  const zoom = useEditor((s) => s.zoom);
  const pan = useEditor((s) => s.pan);
  const grid = useEditor((s) => s.grid);
  const selected = useEditor((s) => s.selected);
  const look = useEditor((s) => s.look);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const [live, setLive] = useState<{ pts: Pt[] } | null>(null);
  const drag = useRef<{ pts: Pt[] } | null>(null);
  /** what the current gesture does: draw, move a drawing, pan the board, or pinch-zoom */
  const mode = useRef<'draw' | 'move' | 'pan' | 'pinch' | null>(null);
  const gest = useRef<{ x: number; y: number; pan: { x: number; y: number }; zoom: number; dist: number; id?: string; xf?: { tx: number; ty: number }; pushed?: boolean }>({ x: 0, y: 0, pan: { x: 0, y: 0 }, zoom: 1, dist: 1 });
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const stampRef = useRef(stamp);
  stampRef.current = stamp;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hostRef = useRef<any>(null);

  const g = doc?.views[side].garment;
  const box = useMemo(() => (g ? partBox(g, side, part) : null), [g, side, part]);
  const base = useMemo(() => {
    const avail = Math.max(1, size.w - inset), availH = Math.max(1, size.h - insetTop);
    const f0 = frameBox(box ?? { x: 0, y: 0, w: ART_W, h: 800 }, Math.max(0.3, avail / availH), 0.12);
    const k = f0.w / avail; // artboard units per pixel
    return { x: f0.x - inset * k, y: f0.y - insetTop * k, w: f0.w + inset * k, h: f0.h + insetTop * k };
  }, [box, size, inset, insetTop]);
  const frame = useMemo(() => {
    const w = base.w / zoom, h = base.h / zoom;
    return { x: base.x + (base.w - w) / 2 + pan.x, y: base.y + (base.h - h) / 2 + pan.y, w, h };
  }, [base, zoom, pan]);
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const scale = size.w / frame.w;

  // a new part (or side) opens framed to fit, with nothing selected
  useEffect(() => { useEditor.getState().set({ zoom: 1, pan: { x: 0, y: 0 }, selected: null }); }, [part, side]);

  const toArt = (lx: number, ly: number): Pt => {
    const f = frameRef.current, { w, h } = sizeRef.current;
    const s = Math.min(w / f.w, h / f.h);
    const ox = (w - f.w * s) / 2, oy = (h - f.h * s) / 2;
    return { x: f.x + (lx - ox) / s, y: f.y + (ly - oy) / s };
  };
  const point = (e: GestureResponderEvent) => toArt(e.nativeEvent.locationX, e.nativeEvent.locationY);
  const snapPt = (p: Pt): Pt => {
    if (!useEditor.getState().snap) return p;
    const q = UNITS_PER_CM;
    return { x: Math.round(p.x / q) * q, y: Math.round(p.y / q) * q };
  };
  const unitsPerPx = () => frameRef.current.w / Math.max(1, sizeRef.current.w);

  const touches = (e: GestureResponderEvent) => (e.nativeEvent.touches ?? []) as unknown as { pageX: number; pageY: number }[];
  const startPinch = (e: GestureResponderEvent) => {
    const t = touches(e);
    const st = useEditor.getState();
    drag.current = null;
    setLive(null);
    mode.current = 'pinch';
    gest.current = { x: (t[0].pageX + t[1].pageX) / 2, y: (t[0].pageY + t[1].pageY) / 2, pan: st.pan, zoom: st.zoom, dist: Math.max(1, Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY)) };
  };

  const begin = (e: GestureResponderEvent) => {
    if (touches(e).length >= 2) return startPinch(e);
    const p = point(e);
    const t = toolRef.current;
    const st = useEditor.getState();
    const ne = e.nativeEvent as unknown as { pageX: number; pageY: number; button?: number };
    if (t === 'pan' || ne.button === 1) {
      mode.current = 'pan';
      gest.current = { ...gest.current, x: ne.pageX, y: ne.pageY, pan: st.pan };
      return;
    }
    if (t === 'select') {
      const hit = hitShape(part, p, 10 * unitsPerPx());
      if (!hit) { st.set({ selected: null }); mode.current = 'pan'; gest.current = { ...gest.current, x: ne.pageX, y: ne.pageY, pan: st.pan }; return; }
      st.set({ selected: hit.id });
      mode.current = 'move';
      gest.current = { ...gest.current, x: p.x, y: p.y, id: hit.id, xf: { tx: hit.xf.tx, ty: hit.xf.ty }, pushed: false };
      return;
    }
    mode.current = 'draw';
    if (t === 'stamp') {
      const r = 8 + st.width * 3;
      const q = snapPt(p);
      st.addShape({ kind: 'stamp', stamp: stampRef.current, box: { x: q.x - r, y: q.y - r, w: r * 2, h: r * 2 }, stroke: st.stroke, width: 0, fill: st.stroke, opacity: 1, part });
      mode.current = null;
      return;
    }
    if (t === 'eraser') { eraseAt(p); drag.current = { pts: [p] }; return; }
    const q = t === 'pen' || t === 'brush' ? p : snapPt(p);
    drag.current = { pts: [q] };
    setLive({ pts: [q] });
  };
  const move = (e: GestureResponderEvent) => {
    const t = touches(e);
    if (t.length >= 2 && mode.current !== 'pinch') return startPinch(e);
    const st = useEditor.getState();
    if (mode.current === 'pinch' && t.length >= 2) {
      const g0 = gest.current;
      const dist = Math.max(1, Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY));
      const z = clampZ(g0.zoom * (dist / g0.dist));
      const mx = (t[0].pageX + t[1].pageX) / 2, my = (t[0].pageY + t[1].pageY) / 2;
      const upp = base.w / z / Math.max(1, sizeRef.current.w);
      st.set({ zoom: z, pan: { x: g0.pan.x - (mx - g0.x) * upp, y: g0.pan.y - (my - g0.y) * upp } });
      return;
    }
    const ne = e.nativeEvent as unknown as { pageX: number; pageY: number };
    if (mode.current === 'pan') {
      const upp = unitsPerPx();
      st.set({ pan: { x: gest.current.pan.x - (ne.pageX - gest.current.x) * upp, y: gest.current.pan.y - (ne.pageY - gest.current.y) * upp } });
      return;
    }
    if (mode.current === 'move' && gest.current.id && gest.current.xf) {
      const p = point(e);
      let dx = p.x - gest.current.x, dy = p.y - gest.current.y;
      if (st.snap) { dx = Math.round(dx / UNITS_PER_CM) * UNITS_PER_CM; dy = Math.round(dy / UNITS_PER_CM) * UNITS_PER_CM; }
      if (!dx && !dy) return;
      if (!gest.current.pushed) { gest.current.pushed = true; st.edit(() => { /* one undo step for the whole move */ }); }
      const sh = useEditor.getState().doc?.views[st.view].layers.flatMap((l) => l.shapes).find((x) => x.id === gest.current.id);
      if (sh) st.updateShape(sh.id, { xf: { ...sh.xf, tx: gest.current.xf.tx + dx, ty: gest.current.xf.ty + dy } }, false);
      return;
    }
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    if (toolRef.current === 'eraser') { eraseAt(p); return; }
    if (toolRef.current === 'pen' || toolRef.current === 'brush') d.pts.push(p);
    else d.pts = [d.pts[0], snapPt(p)];
    setLive({ pts: [...d.pts] });
  };
  const end = () => {
    const m = mode.current;
    mode.current = null;
    if (m === 'move') return;
    if (m !== 'draw') return;
    const d = drag.current;
    drag.current = null;
    setLive(null);
    const t = toolRef.current;
    if (!d || t === 'eraser' || t === 'stamp') return;
    const st = useEditor.getState();
    const b = bounds(d.pts);
    if (t === 'pen' || t === 'brush') {
      if (d.pts.length < 2) return;
      st.addShape({ kind: 'path', d: smooth(d.pts), box: b, stroke: st.stroke, width: t === 'brush' ? st.width * 3 : st.width, fill: 'none', opacity: t === 'brush' ? 0.85 : 1, part });
    } else if (t === 'line') {
      const [a, c] = [d.pts[0], d.pts[d.pts.length - 1]];
      if (Math.hypot(a.x - c.x, a.y - c.y) < 2) return;
      st.addShape({ kind: 'line', d: `M ${a.x} ${a.y} L ${c.x} ${c.y}`, box: b, stroke: st.stroke, width: st.width, fill: 'none', opacity: 1, part });
    } else {
      if (b.w < 3 && b.h < 3) return;
      st.addShape({ kind: t === 'ellipse' ? 'ellipse' : 'rect', box: b, stroke: st.stroke, width: st.width, fill: st.fill, opacity: 1, part });
    }
  };

  /** object eraser: removes the topmost drawing of this part under the finger */
  const eraseAt = (p: Pt) => {
    const hit = hitShape(part, p, 8 * unitsPerPx());
    if (hit) useEditor.getState().edit((_d, vv) => vv.layers.forEach((ll) => { ll.shapes = ll.shapes.filter((s) => s.id !== hit.id); }));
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
  }), [part, base]);

  // web: ctrl / pinch-trackpad wheel zooms at the pointer, plain wheel or two-finger scroll pans (like Figma)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = hostRef.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const st = useEditor.getState();
      const r = el.getBoundingClientRect();
      if (ev.ctrlKey || ev.metaKey) {
        const lx = ev.clientX - r.left, ly = ev.clientY - r.top;
        const at = toArt(lx, ly);
        const z = clampZ(st.zoom * Math.exp(-ev.deltaY * 0.01));
        const w = base.w / z, h = base.h / z;
        const s = r.width / w;
        const x = at.x - lx / s, y = at.y - (ly - (r.height - h * s) / 2) / s;
        st.set({ zoom: z, pan: { x: x - (base.x + (base.w - w) / 2), y: y - (base.y + (base.h - h) / 2) } });
      } else {
        const upp = frameRef.current.w / Math.max(1, r.width);
        st.set({ pan: { x: st.pan.x + ev.deltaX * upp, y: st.pan.y + ev.deltaY * upp } });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base]);

  useEffect(() => {
    const st = useEditor.getState();
    const lv = st.doc?.views[side].layers;
    if (!activeLayer(st) && lv?.length) useEditor.setState({ layerId: lv[lv.length - 1].id });
  }, [side, doc]);

  if (!doc || !g) return null;
  const v = doc.views[side];
  const st = useEditor.getState();
  const vb = `${frame.x} ${frame.y} ${frame.w} ${frame.h}`;
  const fs = 11 / scale;

  let preview: React.ReactNode = null;
  let readout: React.ReactNode = null;
  if (live && live.pts.length) {
    const t = tool;
    const a = live.pts[0], c = live.pts[live.pts.length - 1];
    const b = bounds(live.pts);
    preview = t === 'pen' || t === 'brush'
      ? <Path d={smooth(live.pts)} stroke={st.stroke} strokeWidth={t === 'brush' ? st.width * 3 : st.width} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={t === 'brush' ? 0.85 : 1} />
      : t === 'line' ? <Line x1={a.x} y1={a.y} x2={c.x} y2={c.y} stroke={st.stroke} strokeWidth={st.width} />
        : t === 'ellipse' ? <Ellipse cx={b.x + b.w / 2} cy={b.y + b.h / 2} rx={b.w / 2} ry={b.h / 2} stroke={st.stroke} strokeWidth={st.width} fill={st.fill} />
          : <Rect x={b.x} y={b.y} width={b.w} height={b.h} stroke={st.stroke} strokeWidth={st.width} fill={st.fill} />;
    if (t === 'line' || t === 'rect' || t === 'ellipse') {
      const label = t === 'line' ? `${fmtCm(Math.hypot(c.x - a.x, c.y - a.y))} cm` : `${fmtCm(b.w)} × ${fmtCm(b.h)} cm`;
      const lw = (label.length * 6.4 + 14) / scale;
      readout = (
        <G>
          <Rect x={c.x + 10 / scale} y={c.y + 10 / scale} width={lw} height={20 / scale} rx={10 / scale} fill={CAD.ink} opacity={0.9} />
          <SvgText x={c.x + 10 / scale + lw / 2} y={c.y + 24 / scale} fontSize={fs} fill="#FFFFFF" textAnchor="middle" fontWeight="600" fontFamily="DMSans_600SemiBold, Arial, sans-serif">{label}</SvgText>
        </G>
      );
    }
  }
  const sel = selected ? v.layers.flatMap((l) => l.shapes).find((x) => x.id === selected && x.part === part) : undefined;
  const selBox = sel ? (() => {
    const pad = 6 / scale;
    const w = sel.box.w * Math.abs(sel.xf.sx) + pad * 2 + sel.width, h = sel.box.h * Math.abs(sel.xf.sy) + pad * 2 + sel.width;
    const cx = sel.box.x + sel.box.w / 2 + sel.xf.tx, cy = sel.box.y + sel.box.h / 2 + sel.xf.ty;
    const hs = 7 / scale;
    return (
      <G transform={`translate(${cx} ${cy}) rotate(${sel.xf.rot})`}>
        <Rect x={-w / 2} y={-h / 2} width={w} height={h} fill="none" stroke="#2F6FED" strokeWidth={1.4 / scale} strokeDasharray={`${5 / scale} ${4 / scale}`} />
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], i) => <Rect key={i} x={(sx * w) / 2 - hs / 2} y={(sy * h) / 2 - hs / 2} width={hs} height={hs} fill="#FFFFFF" stroke="#2F6FED" strokeWidth={1.4 / scale} />)}
      </G>
    );
  })() : null;

  const cursor = tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : 'crosshair';
  return (
    <View ref={hostRef} style={[sty.host, Platform.OS === 'web' ? ({ cursor } as object) : null]} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} {...responder.panHandlers} testID="part-canvas">
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <GridPaper frame={frame} uid={`pc-${side}-${part}`} dots={grid} />
        <View style={StyleSheet.absoluteFill}>
        <SketchArt view={v} uid={`pc-${side}-${part}`} side={side} focus={part} background="none" viewBox={vb} pencil={look === 'sketch'}>
          {box ? <Dimensions box={box} scale={scale} /> : null}
          {mirror ? <Line x1={ART_W / 2} y1={frame.y - frame.h} x2={ART_W / 2} y2={frame.y + frame.h * 2} stroke={CAD.dim} strokeWidth={1 / scale} strokeDasharray={`${6 / scale} ${5 / scale}`} opacity={0.6} /> : null}
          {preview}
          {mirror && preview ? <G transform={`translate(${ART_W} 0) scale(-1 1)`} opacity={0.6}>{preview}</G> : null}
          {selBox}
          {readout}
        </SketchArt>
        </View>
      </View>
    </View>
  );
}

/** Small static picture of one part (or the whole garment when part is null), on grid paper. */
export function PartThumb({ part, side, uid }: { part: PartKey | null; side: 'front' | 'back'; uid: string }) {
  const doc = useEditor((s) => s.doc);
  const look = useEditor((s) => s.look);
  const [aspect, setAspect] = useState(1);
  const g = doc?.views[side].garment;
  const box = useMemo(() => (g ? (part ? partBox(g, side, part) : garmentBox(g, side)) : null), [g, side, part]);
  if (!doc || !g) return null;
  const frame = frameBox(box ?? { x: 120, y: 40, w: 360, h: 740 }, aspect, part ? 0.16 : 0.08);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e: LayoutChangeEvent) => { const { width: w, height: h } = e.nativeEvent.layout; if (w > 0 && h > 0) setAspect(w / h); }}>
      <GridPaper frame={frame} uid={`${uid}-gp`} />
      <View style={StyleSheet.absoluteFill}>
        <SketchArt view={doc.views[side]} uid={uid} side={side} focus={part} soft background="none" viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`} pencil={look === 'sketch'} />
      </View>
    </View>
  );
}

export const STAMPS: MotifShape[] = ['butti', 'paisley', 'lotus', 'peacock', 'star', 'leaf'];
export { motifPath };

const sty = StyleSheet.create({
  host: { flex: 1, overflow: 'hidden', backgroundColor: CAD.paper, ...(Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as object) : {}) },
});
