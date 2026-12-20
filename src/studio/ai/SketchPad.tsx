/**
 * Simple drawing canvas for "Sketch Your Outfit": pencil, brush, eraser, line and shapes, colours, undo/redo,
 * zoom, clear, a photo reference under the drawing and ready-made front/back garment outlines.
 */
import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { GestureResponderEvent, Image, Platform, StyleSheet, View } from 'react-native';
import Svg, { Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { Stroke } from './store';

export const OUTLINES: Record<string, { name: string; front: string; back: string }> = {
  dress: {
    name: 'Dress',
    front: 'M133 60 Q150 80 167 60 L196 66 L190 100 L181 165 Q205 230 214 300 Q150 312 86 300 Q95 230 119 165 L110 100 L104 66 Z',
    back: 'M133 60 Q150 66 167 60 L196 66 L190 100 L181 165 Q205 230 214 300 Q150 312 86 300 Q95 230 119 165 L110 100 L104 66 Z',
  },
  skirt: {
    name: 'Skirt',
    front: 'M117 150 L183 150 L186 166 Q206 240 220 320 Q150 334 80 320 Q94 240 114 166 Z',
    back: 'M117 150 L183 150 L186 166 Q206 240 220 320 Q150 334 80 320 Q94 240 114 166 Z',
  },
  blouse: {
    name: 'Blouse',
    front: 'M133 70 Q150 98 167 70 L198 78 L232 128 L214 140 L190 116 L186 168 L114 168 L110 116 L86 140 L68 128 L102 78 Z',
    back: 'M133 70 Q150 80 167 70 L198 78 L232 128 L214 140 L190 116 L186 168 L114 168 L110 116 L86 140 L68 128 L102 78 Z',
  },
  top: {
    name: 'Top',
    front: 'M131 62 Q150 84 169 62 L204 72 L244 140 L222 152 L194 112 L192 220 L108 220 L106 112 L78 152 L56 140 L96 72 Z',
    back: 'M131 62 Q150 70 169 62 L204 72 L244 140 L222 152 L194 112 L192 220 L108 220 L106 112 L78 152 L56 140 L96 72 Z',
  },
};

const WIDTH: Record<Stroke['tool'], number> = { pencil: 2, brush: 9, eraser: 18, line: 3, rect: 3, ellipse: 3 };
const rid = () => Math.random().toString(36).slice(2, 9);

export interface SketchPadHandle { undo: () => void; redo: () => void; clear: () => void; toPng: () => Promise<string>; strokes: () => Stroke[] }

export const SketchPad = forwardRef<SketchPadHandle, {
  strokes: Stroke[]; onChange: (s: Stroke[]) => void; tool: Stroke['tool']; color: string; size?: number; zoom: number;
  outline?: string; reference?: string; refOpacity?: number; hostId: string; paper: string;
}>(function SketchPad({ strokes, onChange, tool, color, size, zoom, outline, reference, refOpacity = 0.35, hostId, paper }, ref) {
  const [box, setBox] = useState({ w: 300, h: 400 });
  const [draft, setDraft] = useState<Stroke | null>(null);
  const redoStack = useRef<Stroke[]>([]);
  const svgRef = useRef<{ toDataURL?: (cb: (b64: string) => void, o?: object) => void } | null>(null);

  // screen point -> drawing units (300 x 400), undoing the zoom about the centre
  const toUnits = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    const x = (locationX / box.w) * 300, y = (locationY / box.h) * 400;
    return [150 + (x - 150) / zoom, 200 + (y - 200) / zoom];
  };
  const start = (e: GestureResponderEvent) => {
    const [x, y] = toUnits(e);
    redoStack.current = [];
    setDraft({ id: rid(), tool, color: tool === 'eraser' ? paper : color, width: (size ?? WIDTH[tool]) / Math.max(1, zoom * 0.8), pts: [x, y, x, y] });
  };
  const move = (e: GestureResponderEvent) => {
    if (!draft) return;
    const [x, y] = toUnits(e);
    if (draft.tool === 'line' || draft.tool === 'rect' || draft.tool === 'ellipse') setDraft({ ...draft, pts: [draft.pts[0], draft.pts[1], x, y] });
    else {
      const lx = draft.pts[draft.pts.length - 2], ly = draft.pts[draft.pts.length - 1];
      if (Math.hypot(x - lx, y - ly) > 1.2) setDraft({ ...draft, pts: [...draft.pts, x, y] });
    }
  };
  const end = () => { if (draft) onChange([...strokes, draft]); setDraft(null); };

  useImperativeHandle(ref, () => ({
    undo: () => { const last = strokes[strokes.length - 1]; if (last) { redoStack.current.push(last); onChange(strokes.slice(0, -1)); } },
    redo: () => { const s = redoStack.current.pop(); if (s) onChange([...strokes, s]); },
    clear: () => { redoStack.current = []; onChange([]); },
    strokes: () => strokes,
    toPng: async () => {
      if (Platform.OS === 'web') {
        const svg = document.getElementById(hostId)?.querySelector('svg');
        if (!svg) throw new Error('Nothing to export');
        const clone = svg.cloneNode(true) as SVGSVGElement;
        clone.setAttribute('width', '768'); clone.setAttribute('height', '1024'); clone.setAttribute('viewBox', '0 0 300 400');
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.querySelector('g')?.removeAttribute('transform'); // export the whole drawing, not the zoomed view
        const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
        const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new window.Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Export failed')); i.src = url; });
        const c = document.createElement('canvas'); c.width = 768; c.height = 1024;
        const ctx = c.getContext('2d')!; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 768, 1024); ctx.drawImage(img, 0, 0, 768, 1024);
        return c.toDataURL('image/png').split(',')[1];
      }
      const s = svgRef.current;
      if (!s?.toDataURL) throw new Error('Nothing to export');
      return new Promise((res) => s.toDataURL!((b) => res(b), { width: 768, height: 1024 }));
    },
  }), [strokes, onChange, hostId]);

  const all = draft ? [...strokes, draft] : strokes;
  return (
    <View style={[st.wrap, { backgroundColor: paper }]} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {reference ? <Image source={{ uri: reference }} style={[StyleSheet.absoluteFill, { opacity: refOpacity, transform: [{ scale: zoom }] }]} resizeMode="contain" /> : null}
      <View nativeID={hostId} style={[StyleSheet.absoluteFill, Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'crosshair' } as object) : null]}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
        onResponderGrant={start} onResponderMove={move} onResponderRelease={end} onResponderTerminate={end}>
        <Svg ref={svgRef as never} viewBox="0 0 300 400" width="100%" height="100%" pointerEvents="none">
          <G transform={`translate(${150 - 150 * zoom} ${200 - 200 * zoom}) scale(${zoom})`}>
            {outline ? <Path d={outline} fill="none" stroke="#9A97A6" strokeWidth={1.4} strokeDasharray="5 4" /> : null}
            {all.map((s) => <StrokeEl key={s.id} s={s} />)}
          </G>
        </Svg>
      </View>
    </View>
  );
});

function StrokeEl({ s }: { s: Stroke }) {
  const [x0, y0, x1, y1] = s.pts;
  if (s.tool === 'line') return <Line x1={x0} y1={y0} x2={s.pts[s.pts.length - 2]} y2={s.pts[s.pts.length - 1]} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" />;
  if (s.tool === 'rect') return <Rect x={Math.min(x0, x1)} y={Math.min(y0, y1)} width={Math.abs(x1 - x0)} height={Math.abs(y1 - y0)} stroke={s.color} strokeWidth={s.width} fill="none" />;
  if (s.tool === 'ellipse') return <Ellipse cx={(x0 + x1) / 2} cy={(y0 + y1) / 2} rx={Math.abs(x1 - x0) / 2} ry={Math.abs(y1 - y0) / 2} stroke={s.color} strokeWidth={s.width} fill="none" />;
  let d = `M${s.pts[0]} ${s.pts[1]}`;
  for (let i = 2; i < s.pts.length; i += 2) d += ` L${s.pts[i].toFixed(1)} ${s.pts[i + 1].toFixed(1)}`;
  return <Path d={d} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={s.tool === 'brush' ? 0.85 : 1} />;
}

const st = StyleSheet.create({ wrap: { width: '100%', aspectRatio: 0.75, overflow: 'hidden', borderRadius: 12 } });
