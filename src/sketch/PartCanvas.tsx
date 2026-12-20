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

export type CadTool = 'pen' | 'brush' | 'line' | 'rect' | 'ellipse' | 'stamp' | 'eraser';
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
export function GridPaper({ frame, uid }: { frame: Box; uid: string }) {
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
      <Rect x={frame.x - frame.w} y={frame.y - frame.h} width={frame.w * 3} height={frame.h * 3} fill={`url(#${uid}-dots)`} opacity={0.8} />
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

/** inset: pixels on the left kept clear for the floating tool dock */
export function PartCanvas({ part, tool, stamp, inset = 0 }: { part: PartKey; tool: CadTool; stamp: MotifShape; inset?: number }) {
  const doc = useEditor((s) => s.doc);
  const side = useEditor((s) => s.view);
  const mirror = useEditor((s) => s.mirror);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const [live, setLive] = useState<{ pts: Pt[] } | null>(null);
  const drag = useRef<{ pts: Pt[] } | null>(null);
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const stampRef = useRef(stamp);
  stampRef.current = stamp;

  const g = doc?.views[side].garment;
  const box = useMemo(() => (g ? partBox(g, side, part) : null), [g, side, part]);
  const frame = useMemo(() => {
    const avail = Math.max(1, size.w - inset);
    const f0 = frameBox(box ?? { x: 0, y: 0, w: ART_W, h: 800 }, Math.max(0.3, avail / Math.max(1, size.h)), 0.12);
    const k = f0.w / avail; // artboard units per pixel
    return { x: f0.x - inset * k, y: f0.y, w: f0.w + inset * k, h: f0.h };
  }, [box, size, inset]);
  const frameRef = useRef(frame);
  frameRef.current = frame;
  const scale = size.w / frame.w;

  const toArt = (lx: number, ly: number): Pt => {
    const f = frameRef.current, { w, h } = sizeRef.current;
    const s = Math.min(w / f.w, h / f.h);
    const ox = (w - f.w * s) / 2, oy = (h - f.h * s) / 2;
    return { x: f.x + (lx - ox) / s, y: f.y + (ly - oy) / s };
  };
  const point = (e: GestureResponderEvent) => toArt(e.nativeEvent.locationX, e.nativeEvent.locationY);

  const begin = (e: GestureResponderEvent) => {
    const p = point(e);
    const t = toolRef.current;
    const st = useEditor.getState();
    if (t === 'stamp') {
      const r = 8 + st.width * 3;
      st.addShape({ kind: 'stamp', stamp: stampRef.current, box: { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 }, stroke: st.stroke, width: 0, fill: st.stroke, opacity: 1, part });
      return;
    }
    if (t === 'eraser') { eraseAt(p); drag.current = { pts: [p] }; return; }
    drag.current = { pts: [p] };
    setLive({ pts: [p] });
  };
  const move = (e: GestureResponderEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    if (toolRef.current === 'eraser') { eraseAt(p); return; }
    if (toolRef.current === 'pen' || toolRef.current === 'brush') d.pts.push(p);
    else d.pts = [d.pts[0], p];
    setLive({ pts: [...d.pts] });
  };
  const end = () => {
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
    const st = useEditor.getState();
    const v = st.doc?.views[st.view];
    if (!v) return;
    const pad = 8 / Math.max(0.01, sizeRef.current.w / frameRef.current.w);
    for (const l of [...v.layers].reverse()) {
      if (l.locked || !l.visible) continue;
      const hit = [...l.shapes].reverse().find((s) => s.part === part && (() => {
        const cx = s.box.x + s.box.w / 2 + s.xf.tx, cy = s.box.y + s.box.h / 2 + s.xf.ty;
        const hw = (s.box.w * Math.abs(s.xf.sx)) / 2 + pad + s.width, hh = (s.box.h * Math.abs(s.xf.sy)) / 2 + pad + s.width;
        return Math.abs(p.x - cx) <= hw && Math.abs(p.y - cy) <= hh;
      })());
      if (hit) {
        st.edit((_d, vv) => vv.layers.forEach((ll) => { ll.shapes = ll.shapes.filter((s) => s.id !== hit.id); }));
        return;
      }
    }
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
  }), [part]);

  useEffect(() => {
    const st = useEditor.getState();
    const lv = st.doc?.views[side].layers;
    if (!activeLayer(st) && lv?.length) useEditor.setState({ layerId: lv[lv.length - 1].id });
  }, [side, doc]);

  if (!doc || !g) return null;
  const v = doc.views[side];
  const st = useEditor.getState();
  const vb = `${frame.x} ${frame.y} ${frame.w} ${frame.h}`;

  let preview: React.ReactNode = null;
  if (live && live.pts.length) {
    const t = tool;
    const a = live.pts[0], c = live.pts[live.pts.length - 1];
    const b = bounds(live.pts);
    preview = t === 'pen' || t === 'brush'
      ? <Path d={smooth(live.pts)} stroke={st.stroke} strokeWidth={t === 'brush' ? st.width * 3 : st.width} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={t === 'brush' ? 0.85 : 1} />
      : t === 'line' ? <Line x1={a.x} y1={a.y} x2={c.x} y2={c.y} stroke={st.stroke} strokeWidth={st.width} />
        : t === 'ellipse' ? <Ellipse cx={b.x + b.w / 2} cy={b.y + b.h / 2} rx={b.w / 2} ry={b.h / 2} stroke={st.stroke} strokeWidth={st.width} fill={st.fill} />
          : <Rect x={b.x} y={b.y} width={b.w} height={b.h} stroke={st.stroke} strokeWidth={st.width} fill={st.fill} />;
  }

  return (
    <View style={sty.host} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} {...responder.panHandlers} testID="part-canvas">
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <GridPaper frame={frame} uid={`pc-${side}-${part}`} />
        <View style={StyleSheet.absoluteFill}>
        <SketchArt view={v} uid={`pc-${side}-${part}`} side={side} focus={part} background="none" viewBox={vb}>
          {box ? <Dimensions box={box} scale={scale} /> : null}
          {mirror ? <Line x1={ART_W / 2} y1={frame.y} x2={ART_W / 2} y2={frame.y + frame.h} stroke={CAD.dim} strokeWidth={1 / scale} strokeDasharray={`${6 / scale} ${5 / scale}`} opacity={0.6} /> : null}
          {preview}
          {mirror && preview ? <G transform={`translate(${ART_W} 0) scale(-1 1)`} opacity={0.6}>{preview}</G> : null}
        </SketchArt>
        </View>
      </View>
    </View>
  );
}

/** Small static picture of one part (or the whole garment when part is null), on grid paper. */
export function PartThumb({ part, side, uid }: { part: PartKey | null; side: 'front' | 'back'; uid: string }) {
  const doc = useEditor((s) => s.doc);
  const [aspect, setAspect] = useState(1);
  const g = doc?.views[side].garment;
  const box = useMemo(() => (g ? (part ? partBox(g, side, part) : garmentBox(g, side)) : null), [g, side, part]);
  if (!doc || !g) return null;
  const frame = frameBox(box ?? { x: 120, y: 40, w: 360, h: 740 }, aspect, part ? 0.16 : 0.08);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e: LayoutChangeEvent) => { const { width: w, height: h } = e.nativeEvent.layout; if (w > 0 && h > 0) setAspect(w / h); }}>
      <GridPaper frame={frame} uid={`${uid}-gp`} />
      <View style={StyleSheet.absoluteFill}>
        <SketchArt view={doc.views[side]} uid={uid} side={side} focus={part} soft background="none" viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`} />
      </View>
    </View>
  );
}

export const STAMPS: MotifShape[] = ['butti', 'paisley', 'lotus', 'peacock', 'star', 'leaf'];
export { motifPath };

const sty = StyleSheet.create({
  host: { flex: 1, overflow: 'hidden', backgroundColor: CAD.paper, ...(Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'crosshair', userSelect: 'none' } as object) : {}) },
});
