/**
 * Interactive drawing surface: mouse, touch and stylus (all arrive as pointer/touch events).
 * Tools: select (move / resize / rotate / curve handle), pen, brush, eraser, line, curve, rect, ellipse, pan.
 * Two-finger pinch zooms on phones; mouse wheel zooms on web.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, PanResponder, Platform, StyleSheet, View } from 'react-native';
import { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { colors } from '@/theme';
import { SketchArt, xfString } from './SketchArt';
import { activeLayer, useEditor } from './store';
import { ART_H, ART_W, Shape } from './types';

type Pt = { x: number; y: number };

function smoothPath(pts: Pt[]): string {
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

const centre = (s: Shape) => ({ x: s.box.x + s.box.w / 2, y: s.box.y + s.box.h / 2 });

/** artboard point -> shape's own (untransformed) space */
function toLocal(s: Shape, p: Pt): Pt {
  const c = centre(s);
  let x = p.x - c.x - s.xf.tx, y = p.y - c.y - s.xf.ty;
  const r = (-s.xf.rot * Math.PI) / 180;
  [x, y] = [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  return { x: c.x + x / s.xf.sx, y: c.y + y / s.xf.sy };
}
/** shape's own space -> artboard */
function toArtboard(s: Shape, p: Pt): Pt {
  const c = centre(s);
  let x = (p.x - c.x) * s.xf.sx, y = (p.y - c.y) * s.xf.sy;
  const r = (s.xf.rot * Math.PI) / 180;
  [x, y] = [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  return { x: c.x + x + s.xf.tx, y: c.y + y + s.xf.ty };
}

function hit(s: Shape, p: Pt, pad: number) {
  const q = toLocal(s, p);
  const m = pad + s.width;
  return q.x >= s.box.x - m && q.x <= s.box.x + s.box.w + m && q.y >= s.box.y - m && q.y <= s.box.y + s.box.h + m;
}

type Drag =
  | { mode: 'draw'; pts: Pt[] }
  | { mode: 'box'; a: Pt; b: Pt }
  | { mode: 'move'; id: string; start: Pt; xf: Shape['xf'] }
  | { mode: 'resize'; id: string; start: Pt; xf: Shape['xf']; shape: Shape }
  | { mode: 'rotate'; id: string; shape: Shape }
  | { mode: 'ctrl'; id: string; shape: Shape }
  | { mode: 'pan'; start: Pt; pan: Pt }
  | { mode: 'pinch'; dist: number; zoom: number };

export function SketchCanvas() {
  const doc = useEditor((s) => s.doc);
  const view = useEditor((s) => s.view);
  const zoom = useEditor((s) => s.zoom);
  const pan = useEditor((s) => s.pan);
  const partSel = useEditor((s) => s.partSel);
  const selected = useEditor((s) => s.selected);
  const mirror = useEditor((s) => s.mirror);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [live, setLive] = useState<Drag | null>(null);
  const drag = useRef<Drag | null>(null);
  const hostRef = useRef<any>(null);

  const sizeRef = useRef(size);
  sizeRef.current = size;

  /** container (screen) point -> artboard units, undoing zoom/pan and the "meet" fit */
  const toArt = (sx: number, sy: number): Pt => {
    const { w, h } = sizeRef.current;
    const { zoom: z, pan: p } = useEditor.getState();
    const lx = w / 2 + (sx - w / 2 - p.x) / z, ly = h / 2 + (sy - h / 2 - p.y) / z;
    const s0 = Math.min(w / ART_W, h / ART_H);
    return { x: (lx - (w - ART_W * s0) / 2) / s0, y: (ly - (h - ART_H * s0) / 2) / s0 };
  };
  const artScale = () => Math.min(sizeRef.current.w / ART_W, sizeRef.current.h / ART_H) * useEditor.getState().zoom;

  const point = (e: GestureResponderEvent) => toArt(e.nativeEvent.locationX, e.nativeEvent.locationY);

  const begin = (e: GestureResponderEvent) => {
    const st = useEditor.getState();
    const touches = e.nativeEvent.touches;
    if (touches && touches.length >= 2) {
      const d = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
      drag.current = { mode: 'pinch', dist: d, zoom: st.zoom };
      return;
    }
    const p = point(e);
    const handle = 14 / artScale();
    if (st.tool === 'pan') { drag.current = { mode: 'pan', start: { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }, pan: st.pan }; return; }
    if (st.tool === 'select') {
      const shapes = st.doc!.views[st.view].layers.filter((l) => l.visible && !l.locked).flatMap((l) => l.shapes);
      const sel = shapes.find((s) => s.id === st.selected);
      if (sel) {
        const corner = toArtboard(sel, { x: sel.box.x + sel.box.w, y: sel.box.y + sel.box.h });
        const top = toArtboard(sel, { x: sel.box.x + sel.box.w / 2, y: sel.box.y - 28 / artScale() / Math.abs(sel.xf.sy || 1) });
        if (Math.hypot(p.x - corner.x, p.y - corner.y) < handle) { st.edit(() => {}); drag.current = { mode: 'resize', id: sel.id, start: p, xf: sel.xf, shape: sel }; return; }
        if (Math.hypot(p.x - top.x, p.y - top.y) < handle) { st.edit(() => {}); drag.current = { mode: 'rotate', id: sel.id, shape: sel }; return; }
        if (sel.kind === 'curve' && sel.ctrl) {
          const c = toArtboard(sel, sel.ctrl);
          if (Math.hypot(p.x - c.x, p.y - c.y) < handle) { st.edit(() => {}); drag.current = { mode: 'ctrl', id: sel.id, shape: sel }; return; }
        }
      }
      const target = [...shapes].reverse().find((s) => hit(s, p, 8 / artScale()));
      st.set({ selected: target?.id ?? null });
      if (target) { st.edit(() => {}); drag.current = { mode: 'move', id: target.id, start: p, xf: target.xf }; }
      return;
    }
    const layer = activeLayer(st);
    if (!layer || layer.locked || !layer.visible) { drag.current = null; return; }
    if (st.tool === 'pen' || st.tool === 'brush' || st.tool === 'eraser') drag.current = { mode: 'draw', pts: [p] };
    else drag.current = { mode: 'box', a: p, b: p };
    setLive(drag.current);
  };

  const move = (e: GestureResponderEvent) => {
    const d = drag.current;
    if (!d) return;
    const st = useEditor.getState();
    if (d.mode === 'pinch') {
      const t = e.nativeEvent.touches;
      if (t && t.length >= 2) {
        const dist = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
        st.set({ zoom: Math.min(6, Math.max(0.5, d.zoom * (dist / d.dist))) });
      }
      return;
    }
    if (d.mode === 'pan') {
      st.set({ pan: { x: d.pan.x + e.nativeEvent.locationX - d.start.x, y: d.pan.y + e.nativeEvent.locationY - d.start.y } });
      return;
    }
    const p = point(e);
    if (d.mode === 'draw') {
      const last = d.pts[d.pts.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) > 1.5 / Math.max(0.5, st.zoom)) { d.pts.push(p); setLive({ ...d }); }
    } else if (d.mode === 'box') { d.b = p; setLive({ ...d }); }
    else if (d.mode === 'move') st.updateShape(d.id, { xf: { ...d.xf, tx: d.xf.tx + p.x - d.start.x, ty: d.xf.ty + p.y - d.start.y } }, false);
    else if (d.mode === 'resize') {
      const c = centre(d.shape);
      const c0 = { x: c.x + d.xf.tx, y: c.y + d.xf.ty };
      const r0 = Math.hypot(d.start.x - c0.x, d.start.y - c0.y), r1 = Math.hypot(p.x - c0.x, p.y - c0.y);
      const k = Math.max(0.1, r1 / Math.max(1, r0));
      st.updateShape(d.id, { xf: { ...d.xf, sx: d.xf.sx * k, sy: d.xf.sy * k } }, false);
    } else if (d.mode === 'rotate') {
      const c = centre(d.shape);
      const c0 = { x: c.x + d.shape.xf.tx, y: c.y + d.shape.xf.ty };
      const ang = (Math.atan2(p.y - c0.y, p.x - c0.x) * 180) / Math.PI + 90;
      st.updateShape(d.id, { xf: { ...d.shape.xf, rot: Math.round(ang) } }, false);
    } else if (d.mode === 'ctrl') {
      const q = toLocal(d.shape, p);
      const [x1, y1, x2, y2] = d.shape.pts!;
      st.updateShape(d.id, { ctrl: q, d: `M ${x1} ${y1} Q ${q.x.toFixed(1)} ${q.y.toFixed(1)} ${x2} ${y2}` }, false);
    }
  };

  const end = () => {
    const d = drag.current;
    drag.current = null;
    setLive(null);
    if (!d) return;
    const st = useEditor.getState();
    if (d.mode === 'draw') {
      if (d.pts.length < 2) d.pts.push({ x: d.pts[0].x + 0.5, y: d.pts[0].y + 0.5 });
      const path = smoothPath(d.pts);
      if (st.tool === 'eraser') {
        const layer = activeLayer(st);
        if (layer) st.edit((_doc, v) => {
          const er = v.layers.find((l) => l.id === layer.id)!.erase;
          er.push({ d: path, width: st.width * 4 });
          if (st.mirror) er.push({ d: smoothPath(d.pts.map((q) => ({ x: ART_W - q.x, y: q.y }))), width: st.width * 4 });
        });
        return;
      }
      const brush = st.tool === 'brush';
      st.addShape({ kind: 'path', d: path, box: bounds(d.pts), stroke: st.stroke, width: brush ? st.width * 3 : st.width, fill: 'none', opacity: brush ? 0.85 : 1 });
    } else if (d.mode === 'box') {
      const { a, b } = d;
      if (Math.hypot(b.x - a.x, b.y - a.y) < 4) return;
      const box = bounds([a, b]);
      if (st.tool === 'line') st.addShape({ kind: 'line', d: `M ${a.x} ${a.y} L ${b.x} ${b.y}`, box, stroke: st.stroke, width: st.width, fill: 'none', opacity: 1 });
      else if (st.tool === 'curve') {
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, len = Math.hypot(b.x - a.x, b.y - a.y);
        const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
        const ctrl = { x: mx + nx * len * 0.3, y: my + ny * len * 0.3 };
        const id = st.addShape({ kind: 'curve', d: `M ${a.x} ${a.y} Q ${ctrl.x} ${ctrl.y} ${b.x} ${b.y}`, pts: [a.x, a.y, b.x, b.y], ctrl,
          box: bounds([a, b, ctrl]), stroke: st.stroke, width: st.width, fill: 'none', opacity: 1 });
        if (id) st.set({ selected: id });
      } else st.addShape({ kind: st.tool === 'ellipse' ? 'ellipse' : 'rect', box, stroke: st.stroke, width: st.width, fill: st.fill, opacity: 1 });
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
  }), []);

  // mouse-wheel / trackpad zoom on web
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = hostRef.current as unknown as HTMLElement | null;
    if (!node?.addEventListener) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const st = useEditor.getState();
      st.set({ zoom: Math.min(6, Math.max(0.5, st.zoom * (ev.deltaY < 0 ? 1.1 : 0.9))) });
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, []);

  if (!doc) return null;
  const v = doc.views[view];
  const selShape = selected ? v.layers.flatMap((l) => l.shapes).find((s) => s.id === selected) : undefined;
  const inv = 1 / Math.max(0.01, Math.min(size.w / ART_W, size.h / ART_H) * zoom);
  const st = useEditor.getState();

  let preview: React.ReactNode = null;
  if (live?.mode === 'draw') {
    const eraser = st.tool === 'eraser';
    preview = <Path d={smoothPath(live.pts)} stroke={eraser ? '#ffffffcc' : st.stroke} strokeWidth={eraser ? st.width * 4 : st.tool === 'brush' ? st.width * 3 : st.width} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={st.tool === 'brush' ? 0.85 : 1} />;
  } else if (live?.mode === 'box') {
    const b = bounds([live.a, live.b]);
    preview = st.tool === 'line' || st.tool === 'curve'
      ? <Line x1={live.a.x} y1={live.a.y} x2={live.b.x} y2={live.b.y} stroke={st.stroke} strokeWidth={st.width} strokeDasharray={st.tool === 'curve' ? '6 4' : undefined} />
      : st.tool === 'ellipse'
        ? <Ellipse cx={b.x + b.w / 2} cy={b.y + b.h / 2} rx={b.w / 2} ry={b.h / 2} stroke={st.stroke} strokeWidth={st.width} fill={st.fill} />
        : <Rect x={b.x} y={b.y} width={b.w} height={b.h} stroke={st.stroke} strokeWidth={st.width} fill={st.fill} />;
  }

  return (
    <View
      ref={hostRef}
      style={st0.host}
      onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...responder.panHandlers}
      testID="sketch-canvas"
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: zoom }] }]}>
        <SketchArt view={v} uid={`ed-${view}`} highlight={partSel}>
          {mirror && <Line x1={ART_W / 2} y1={0} x2={ART_W / 2} y2={ART_H} stroke={colors.primary} strokeWidth={1.2 * inv} strokeDasharray={`${8 * inv} ${6 * inv}`} opacity={0.55} />}
          {preview}
          {mirror && preview ? <G transform={`translate(${ART_W} 0) scale(-1 1)`} opacity={0.6}>{preview}</G> : null}
          {selShape && (
            <G transform={xfString(selShape)}>
              <Rect x={selShape.box.x - 6 * inv} y={selShape.box.y - 6 * inv} width={selShape.box.w + 12 * inv} height={selShape.box.h + 12 * inv}
                stroke={colors.primary} strokeWidth={1.5 * inv / Math.abs(selShape.xf.sx || 1)} strokeDasharray={`${6 * inv} ${4 * inv}`} fill="none" />
              <Line x1={selShape.box.x + selShape.box.w / 2} y1={selShape.box.y - 6 * inv} x2={selShape.box.x + selShape.box.w / 2} y2={selShape.box.y - 28 * inv / Math.abs(selShape.xf.sy || 1)} stroke={colors.primary} strokeWidth={1.2 * inv} />
              <Circle cx={selShape.box.x + selShape.box.w / 2} cy={selShape.box.y - 28 * inv / Math.abs(selShape.xf.sy || 1)} r={7 * inv / Math.abs(selShape.xf.sx || 1)} fill="#fff" stroke={colors.primary} strokeWidth={1.5 * inv} />
              <Rect x={selShape.box.x + selShape.box.w - 6 * inv} y={selShape.box.y + selShape.box.h - 6 * inv} width={12 * inv} height={12 * inv} fill={colors.primary} />
              {selShape.kind === 'curve' && selShape.ctrl && <Circle cx={selShape.ctrl.x} cy={selShape.ctrl.y} r={7 * inv} fill={colors.gold} stroke="#fff" strokeWidth={1.5 * inv} />}
            </G>
          )}
        </SketchArt>
      </View>
    </View>
  );
}

const st0 = StyleSheet.create({
  host: { flex: 1, overflow: 'hidden', backgroundColor: '#EFEBE4', ...(Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'crosshair', userSelect: 'none' } as object) : {}) },
});
