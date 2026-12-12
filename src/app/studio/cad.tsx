/**
 * Pattern CAD — draft your own pattern pieces: start from a template, drag points, add/remove points,
 * curve any edge, mark notches, draw internal / topstitch / fold lines, and sew edges together with a
 * live length check. Pieces join the marker, the tech pack and the SVG / DXF / PDF exports.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors, radius } from '@/theme';
import { BackHeader, Button, Chip, IconBtn, Notice, Num, Row, Screen, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { useApp } from '@/store/useApp';
import type { FabricSlot, Pt } from '@/studio/model';
import {
  addSeam, CAD_TEMPLATES, cadSheet, CadDoc, CadEdge, CadLine, CadPiece, CadSeam, checkSeam, cutLine, edgeLength, edgePoints, emptyCad,
  insertPoint, mirrorPiece, nearestEdge, newPiece, openEdges, outline, perimeter, pieceArea, pointInPolygon, reindexSeams, removePoint, toggleCurve, cadId,
} from '@/studio/cad';
import { toDXF, toPDF, toSVG } from '@/studio/export/pattern';
import { safeName, saveFile } from '@/studio/saveFile';
import { guard, PlanBanner } from '@/studio/StudioChrome';

type Tool = 'select' | 'point' | 'curve' | 'notch' | 'line' | 'sew';
const TOOLS: { k: Tool; l: string; i: string; hint: string }[] = [
  { k: 'select', l: 'Move', i: 'open_with', hint: 'Drag a piece, a point or a curve handle. Drag empty space to pan.' },
  { k: 'point', l: 'Points', i: 'add_circle_outline', hint: 'Tap an edge to add a point, tap a point to remove it.' },
  { k: 'curve', l: 'Curve', i: 'gesture', hint: 'Tap an edge to curve it (tap again to straighten). Drag the handle in Move.' },
  { k: 'notch', l: 'Notch', i: 'change_history', hint: 'Tap a point to mark or clear a notch.' },
  { k: 'line', l: 'Lines', i: 'show_chart', hint: 'Drag across a piece to draw a line of the chosen kind.' },
  { k: 'sew', l: 'Sew', i: 'link', hint: 'Tap one edge, then the edge it is sewn to.' },
];
const LINE_KINDS: { k: CadLine['kind']; l: string; color: string; dash?: string }[] = [
  { k: 'internal', l: 'Design line', color: '#111111' },
  { k: 'topstitch', l: 'Topstitch', color: '#B08D4A', dash: '4 3' },
  { k: 'fold', l: 'Fold', color: '#5B3FD6', dash: '10 4 2 4' },
];
const SEAM_COLORS = ['#C62E3D', '#1E7A46', '#2C4A7A', '#B0703C', '#7B5EA7', '#0F5E6B', '#C2185B', '#6B8E23'];
const FABRICS: FabricSlot[] = ['skirt', 'blouse', 'dupatta', 'lining'];
const H = 460;

export default function PatternCAD() {
  const d = useApp((s) => s.activeDesign());
  const update = useApp((s) => s.updateDesign);
  const saved = d.cad ?? emptyCad();
  const [doc, setDoc] = useState<CadDoc>(saved);
  const [sel, setSel] = useState<string | null>(saved.pieces[0]?.id ?? null);
  const [tool, setTool] = useState<Tool>('select');
  const [lineKind, setLineKind] = useState<CadLine['kind']>('internal');
  const [pending, setPending] = useState<CadEdge | null>(null);
  const [view, setView] = useState({ s: 4, ox: 20, oy: 20 }); // px per cm, offset px
  const [w, setW] = useState(360);
  const [draft, setDraft] = useState<{ a: Pt; b: Pt } | null>(null);

  // keep in sync when the design changes elsewhere (undo/redo)
  useEffect(() => { setDoc(d.cad ?? emptyCad()); }, [d.cad]);

  const R = useRef({ doc, sel, tool, view, pending, lineKind });
  R.current = { doc, sel, tool, view, pending, lineKind };
  const commit = (next: CadDoc, record = true) => { setDoc(next); update((x) => { x.cad = next; }, record); };

  const toCm = (px: number, py: number): Pt => ({ x: (px - R.current.view.ox) / R.current.view.s, y: (py - R.current.view.oy) / R.current.view.s });
  const local = (p: CadPiece, q: Pt): Pt => ({ x: q.x - p.at.x, y: q.y - p.at.y });

  const drag = useRef<null | { kind: 'piece' | 'pt' | 'ctrl' | 'pan' | 'line'; id?: string; i?: number; start: Pt; base: CadDoc; v0?: { ox: number; oy: number }; px0?: { x: number; y: number } }>(null);

  const pr = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const { locationX, locationY } = e.nativeEvent;
      const q = toCm(locationX, locationY);
      const { doc: cur, sel: s, tool: t, view: v, pending: pend } = R.current;
      const tol = 12 / v.s; // 12 px in cm
      const selP = cur.pieces.find((p) => p.id === s);
      const hitPiece = [...cur.pieces].reverse().find((p) => pointInPolygon(local(p, q), outline(p)));
      const hitEdge = (p: CadPiece) => { const ne = nearestEdge(p, local(p, q)); return ne.d <= tol ? ne : null; };
      const edgePiece = selP && hitEdge(selP) ? selP : cur.pieces.find((p) => hitEdge(p));
      if (t === 'select') {
        if (selP) {
          const lq = local(selP, q);
          const i = selP.pts.findIndex((pt) => Math.hypot(pt.x - lq.x, pt.y - lq.y) <= tol);
          if (i >= 0) { drag.current = { kind: 'pt', id: selP.id, i, start: q, base: cur }; return; }
          const c = selP.pts.findIndex((pt) => pt.c && Math.hypot(pt.c.x - lq.x, pt.c.y - lq.y) <= tol);
          if (c >= 0) { drag.current = { kind: 'ctrl', id: selP.id, i: c, start: q, base: cur }; return; }
        }
        if (hitPiece) { setSel(hitPiece.id); drag.current = { kind: 'piece', id: hitPiece.id, start: q, base: cur }; return; }
        drag.current = { kind: 'pan', start: q, base: cur, v0: { ox: v.ox, oy: v.oy }, px0: { x: locationX, y: locationY } };
        return;
      }
      if (t === 'line') {
        if (hitPiece) { setSel(hitPiece.id); drag.current = { kind: 'line', id: hitPiece.id, start: q, base: cur }; setDraft({ a: q, b: q }); }
        return;
      }
      if (t === 'point') {
        if (selP) {
          const lq = local(selP, q);
          const i = selP.pts.findIndex((pt) => Math.hypot(pt.x - lq.x, pt.y - lq.y) <= tol);
          if (i >= 0) {
            const np = removePoint(selP, i);
            if (!np) return toast('A piece needs at least 3 points');
            const seams = reindexSeams(cur, selP.id, { removed: i });
            commit({ pieces: cur.pieces.map((p) => (p.id === selP.id ? np : p)), seams });
            return;
          }
        }
        if (edgePiece) {
          const ne = nearestEdge(edgePiece, local(edgePiece, q));
          const seams = reindexSeams(cur, edgePiece.id, { insertedAfter: ne.edge });
          // the sewn edge that was split keeps its seam on the first half
          commit({ pieces: cur.pieces.map((p) => (p.id === edgePiece.id ? insertPoint(p, ne.edge, ne.t) : p)), seams });
          setSel(edgePiece.id);
        } else if (hitPiece) setSel(hitPiece.id);
        return;
      }
      if (t === 'curve') {
        if (edgePiece) { const ne = nearestEdge(edgePiece, local(edgePiece, q)); commit({ ...cur, pieces: cur.pieces.map((p) => (p.id === edgePiece.id ? toggleCurve(p, ne.edge) : p)) }); setSel(edgePiece.id); }
        else if (hitPiece) setSel(hitPiece.id);
        return;
      }
      if (t === 'notch') {
        for (const p of cur.pieces) {
          const lq = local(p, q);
          const i = p.pts.findIndex((pt) => Math.hypot(pt.x - lq.x, pt.y - lq.y) <= tol);
          if (i >= 0) { commit({ ...cur, pieces: cur.pieces.map((x) => (x.id === p.id ? { ...x, pts: x.pts.map((pt, k) => (k === i ? { ...pt, notch: !pt.notch } : pt)) } : x)) }); setSel(p.id); return; }
        }
        return;
      }
      if (t === 'sew') {
        if (!edgePiece) return;
        const ne = nearestEdge(edgePiece, local(edgePiece, q));
        const e: CadEdge = { piece: edgePiece.id, edge: ne.edge };
        if (!pend) { setPending(e); setSel(edgePiece.id); toast(`Edge picked (${edgeLength(edgePiece, ne.edge).toFixed(1)} cm) — now tap the edge it is sewn to`); return; }
        if (pend.piece === e.piece && pend.edge === e.edge) { setPending(null); return; }
        commit(addSeam(cur, pend, e));
        setPending(null);
      }
    },
    onPanResponderMove: (e, g) => {
      const st = drag.current;
      if (!st) return;
      const { locationX, locationY } = e.nativeEvent;
      const v = R.current.view;
      if (st.kind === 'pan') { setView({ ...v, ox: st.v0!.ox + g.dx, oy: st.v0!.oy + g.dy }); return; }
      const dx = g.dx / v.s, dy = g.dy / v.s;
      if (st.kind === 'line') { setDraft({ a: st.start, b: { x: st.start.x + dx, y: st.start.y + dy } }); return; }
      void locationX; void locationY;
      const pieces = st.base.pieces.map((p) => {
        if (p.id !== st.id) return p;
        if (st.kind === 'piece') return { ...p, at: { x: p.at.x + dx, y: p.at.y + dy } };
        if (st.kind === 'pt') return { ...p, pts: p.pts.map((pt, k) => (k === st.i ? { ...pt, x: pt.x + dx, y: pt.y + dy } : pt)) };
        return { ...p, pts: p.pts.map((pt, k) => (k === st.i && pt.c ? { ...pt, c: { x: pt.c.x + dx, y: pt.c.y + dy } } : pt)) };
      });
      setDoc({ ...st.base, pieces });
    },
    onPanResponderRelease: (_e, g) => {
      const st = drag.current;
      drag.current = null;
      if (!st || st.kind === 'pan') return;
      const v = R.current.view;
      if (st.kind === 'line') {
        setDraft(null);
        const p = st.base.pieces.find((x) => x.id === st.id);
        if (!p || Math.hypot(g.dx, g.dy) < 8) return;
        const a = local(p, st.start), b = local(p, { x: st.start.x + g.dx / v.s, y: st.start.y + g.dy / v.s });
        commit({ ...st.base, pieces: st.base.pieces.map((x) => (x.id === p.id ? { ...x, lines: [...(x.lines ?? []), { a, b, kind: R.current.lineKind }] } : x)) });
        return;
      }
      if (Math.hypot(g.dx, g.dy) < 2) return;
      commit(R.current.doc);
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const piece = doc.pieces.find((p) => p.id === sel) ?? null;
  const checks = doc.seams.map((s) => checkSeam(doc, s)).filter((c): c is NonNullable<typeof c> => !!c);
  const seamColor = (s: CadSeam) => SEAM_COLORS[doc.seams.indexOf(s) % SEAM_COLORS.length];
  const setPiece = (fn: (p: CadPiece) => CadPiece, record = true) => piece && commit({ ...doc, pieces: doc.pieces.map((p) => (p.id === piece.id ? fn(p) : p)) }, record);

  const addTemplate = (id: string) => {
    const maxX = doc.pieces.reduce((m, p) => Math.max(m, p.at.x + Math.max(...outline(p).map((q) => q.x)) + 8), 0);
    const p = newPiece(id, { x: maxX, y: 0 });
    const next = { ...doc, pieces: [...doc.pieces, p] };
    commit(next);
    setSel(p.id);
    setTool('select');
    fit(next);
  };
  const del = () => { if (!piece) return; commit({ pieces: doc.pieces.filter((p) => p.id !== piece.id), seams: doc.seams.filter((s) => s.a.piece !== piece.id && s.b.piece !== piece.id) }); setSel(null); };
  const dup = (mirror: boolean) => {
    if (!piece) return;
    const base = mirror ? mirrorPiece(piece) : { ...piece, id: cadId(), name: `${piece.name} copy` };
    const b = Math.max(...outline(piece).map((q) => q.x));
    const p = { ...base, at: { x: piece.at.x + b + 6, y: piece.at.y } };
    commit({ ...doc, pieces: [...doc.pieces, p] });
    setSel(p.id);
  };
  const fit = (d: CadDoc = doc) => {
    const pts = d.pieces.flatMap((p) => outline(p).map((q) => ({ x: q.x + p.at.x, y: q.y + p.at.y })));
    if (!pts.length) return setView({ s: 4, ox: 20, oy: 20 });
    const x0 = Math.min(...pts.map((q) => q.x)), x1 = Math.max(...pts.map((q) => q.x)), y0 = Math.min(...pts.map((q) => q.y)), y1 = Math.max(...pts.map((q) => q.y));
    const s = Math.max(0.8, Math.min(14, Math.min((w - 40) / Math.max(1, x1 - x0), (H - 40) / Math.max(1, y1 - y0))));
    setView({ s, ox: 20 - x0 * s, oy: 20 - y0 * s });
  };
  const zoom = (k: number) => setView((v) => { const s = Math.max(0.8, Math.min(20, v.s * k)); const cx = w / 2, cy = H / 2; return { s, ox: cx - ((cx - v.ox) / v.s) * s, oy: cy - ((cy - v.oy) / v.s) * s }; });
  const exp = async (fmt: 'svg' | 'dxf' | 'pdf') => {
    if (!doc.pieces.length) return toast('Add a piece first');
    if (!guard('creator')) return;
    const sheet = cadSheet(doc, d.pattern.seam ?? 1.5);
    const n = `${safeName(d.name)}-cad`;
    try {
      if (fmt === 'svg') await saveFile(`${n}.svg`, toSVG(sheet, d.name), 'image/svg+xml');
      else if (fmt === 'dxf') await saveFile(`${n}.dxf`, toDXF(sheet), 'application/dxf');
      else await saveFile(`${n}.pdf`, toPDF(sheet, d.name), 'application/pdf');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save'); }
  };

  const P = (q: Pt, p: CadPiece) => `${((q.x + p.at.x) * view.s + view.ox).toFixed(1)},${((q.y + p.at.y) * view.s + view.oy).toFixed(1)}`;
  const pathOf = (pts: Pt[], p: CadPiece) => `M${pts.map((q) => P(q, p)).join(' L')} Z`;
  const X = (x: number) => x * view.s + view.ox, Y = (y: number) => y * view.s + view.oy;
  const grid = 10 * view.s;

  return (
    <Screen pad={false} header={<BackHeader title="Pattern CAD" sub={`${doc.pieces.length} pieces · ${doc.seams.length} seams`} right={<>
      <IconBtn name="zoom_out" onPress={() => zoom(0.8)} accessibilityLabel="Zoom out" />
      <IconBtn name="zoom_in" onPress={() => zoom(1.25)} accessibilityLabel="Zoom in" />
      <IconBtn name="fit_screen" onPress={() => fit()} accessibilityLabel="Fit all pieces" />
    </>} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, padding: 10 }}>
        {TOOLS.map((t) => <Chip key={t.k} label={t.l} icon={t.i} active={tool === t.k} onPress={() => { setTool(t.k); setPending(null); }} />)}
      </ScrollView>
      <View style={{ paddingHorizontal: 12, paddingBottom: 6 }}>
        <T v="bodySm" color={colors.onSurfaceVariant}>{TOOLS.find((t) => t.k === tool)!.hint}{pending ? ' · first edge picked' : ''}</T>
        {tool === 'line' ? <Row gap={6} style={{ marginTop: 6 }}>{LINE_KINDS.map((k) => <Chip key={k.k} label={k.l} active={lineKind === k.k} onPress={() => setLineKind(k.k)} />)}</Row> : null}
      </View>
      <View style={st.board} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} {...pr.panHandlers}>
        <Svg width={w} height={H} pointerEvents="none">
          <Rect x={0} y={0} width={w} height={H} fill="#FBFAF7" />
          {grid > 6 && Array.from({ length: Math.ceil(w / grid) + 1 }, (_v, i) => <Line key={`gx${i}`} x1={(view.ox % grid) + i * grid} y1={0} x2={(view.ox % grid) + i * grid} y2={H} stroke="#ECE8E0" strokeWidth={1} />)}
          {grid > 6 && Array.from({ length: Math.ceil(H / grid) + 1 }, (_v, i) => <Line key={`gy${i}`} x1={0} y1={(view.oy % grid) + i * grid} x2={w} y2={(view.oy % grid) + i * grid} stroke="#ECE8E0" strokeWidth={1} />)}
          {doc.pieces.map((p) => {
            const on = p.id === sel;
            const sewn = doc.seams.flatMap((s) => [s.a, s.b].filter((e2) => e2.piece === p.id).map((e2) => ({ e: e2, s })));
            return (
              <G key={p.id}>
                <Path d={pathOf(cutLine(p, d.pattern.seam ?? 1.5), p)} fill="none" stroke="#B9B2A6" strokeWidth={1} strokeDasharray="5 4" />
                <Path d={pathOf(outline(p), p)} fill={on ? 'rgba(176,141,74,0.16)' : 'rgba(17,17,17,0.04)'} stroke={on ? colors.primary : '#444'} strokeWidth={on ? 2 : 1.4} />
                {sewn.map(({ e: e2, s }) => {
                  const pts = [...edgePoints(p, e2.edge, 16), p.pts[(e2.edge + 1) % p.pts.length]];
                  return <Path key={`${s.id}-${e2.edge}`} d={`M${pts.map((q) => P(q, p)).join(' L')}`} fill="none" stroke={seamColor(s)} strokeWidth={4} strokeOpacity={0.75} />;
                })}
                {pending && pending.piece === p.id ? (() => { const pts = [...edgePoints(p, pending.edge, 16), p.pts[(pending.edge + 1) % p.pts.length]]; return <Path d={`M${pts.map((q) => P(q, p)).join(' L')}`} fill="none" stroke="#FF8A00" strokeWidth={5} />; })() : null}
                {(p.lines ?? []).map((l, i) => { const k = LINE_KINDS.find((x) => x.k === l.kind) ?? LINE_KINDS[0]; return <Line key={i} x1={X(l.a.x + p.at.x)} y1={Y(l.a.y + p.at.y)} x2={X(l.b.x + p.at.x)} y2={Y(l.b.y + p.at.y)} stroke={k.color} strokeWidth={1.4} strokeDasharray={k.dash} />; })}
                {p.pts.map((pt, i) => (pt.notch ? <Path key={`n${i}`} d={`M${X(pt.x + p.at.x) - 4},${Y(pt.y + p.at.y) - 7} L${X(pt.x + p.at.x) + 4},${Y(pt.y + p.at.y) - 7} L${X(pt.x + p.at.x)},${Y(pt.y + p.at.y)} Z`} fill="#C62E3D" /> : null))}
                {on && p.pts.map((pt, i) => <Circle key={`v${i}`} cx={X(pt.x + p.at.x)} cy={Y(pt.y + p.at.y)} r={5} fill="#fff" stroke={colors.primary} strokeWidth={1.6} />)}
                {on && p.pts.map((pt, i) => (pt.c ? (
                  <G key={`c${i}`}>
                    <Line x1={X(pt.x + p.at.x)} y1={Y(pt.y + p.at.y)} x2={X(pt.c.x + p.at.x)} y2={Y(pt.c.y + p.at.y)} stroke="#B08D4A" strokeWidth={1} strokeDasharray="3 2" />
                    <Rect x={X(pt.c.x + p.at.x) - 4} y={Y(pt.c.y + p.at.y) - 4} width={8} height={8} fill="#B08D4A" />
                  </G>
                ) : null))}
                {(() => { const o = outline(p); const cx = o.reduce((s, q) => s + q.x, 0) / o.length, cy = o.reduce((s, q) => s + q.y, 0) / o.length; return <SvgText x={X(cx + p.at.x)} y={Y(cy + p.at.y)} fontSize={11} fill="#333" textAnchor="middle">{`${p.name} ×${p.cut * (p.mirror ? 2 : 1)}`}</SvgText>; })()}
              </G>
            );
          })}
          {draft ? <Line x1={X(draft.a.x)} y1={Y(draft.a.y)} x2={X(draft.b.x)} y2={Y(draft.b.y)} stroke={LINE_KINDS.find((k) => k.k === lineKind)!.color} strokeWidth={2} /> : null}
          <SvgText x={10} y={H - 10} fontSize={10} fill={colors.outline}>{`Grid 10 cm · ${view.s.toFixed(1)} px/cm`}</SvgText>
        </Svg>
      </View>

      <View style={{ padding: 16, gap: 14 }}>
        <PlanBanner need="creator" feature="Pattern CAD export" />
        <T v="eyebrow" color={colors.onSurfaceVariant}>Add a piece</T>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          {CAD_TEMPLATES.map((t) => <Chip key={t.id} label={t.label} icon="add" onPress={() => addTemplate(t.id)} />)}
        </Row>

        {piece ? (
          <View style={st.card}>
            <Row gap={8}>
              <TextInput value={piece.name} onChangeText={(v) => setPiece((p) => ({ ...p, name: v.slice(0, 30) }), false)} style={[st.input, { flex: 1 }]} accessibilityLabel="Piece name" />
              <IconBtn name="content_copy" onPress={() => dup(false)} accessibilityLabel="Duplicate piece" />
              <IconBtn name="flip" onPress={() => dup(true)} accessibilityLabel="Mirror copy" />
              <IconBtn name="delete_outline" onPress={del} accessibilityLabel="Delete piece" />
            </Row>
            <Row gap={10} style={{ marginTop: 10, flexWrap: 'wrap' }}>
              <Tag label={`Area ${(pieceArea(piece) / 100).toFixed(1)} dm²`} />
              <Tag label={`Perimeter ${perimeter(piece).toFixed(1)} cm`} />
              <Tag label={`${piece.pts.length} points`} />
              <Tag label={`${openEdges(doc, piece.id).length} open edges`} />
            </Row>
            <Row gap={8} style={{ marginTop: 10, alignItems: 'center' }}>
              <T v="labelLg">Cut</T>
              <IconBtn name="remove" onPress={() => setPiece((p) => ({ ...p, cut: Math.max(1, p.cut - 1) }))} accessibilityLabel="Fewer" />
              <Num v="titleSm">{piece.cut}</Num>
              <IconBtn name="add" onPress={() => setPiece((p) => ({ ...p, cut: Math.min(40, p.cut + 1) }))} accessibilityLabel="More" />
              <Chip label="Mirrored pair" active={!!piece.mirror} onPress={() => setPiece((p) => ({ ...p, mirror: !p.mirror }))} />
            </Row>
            <Row gap={6} style={{ marginTop: 8, flexWrap: 'wrap' }}>
              {FABRICS.map((f) => <Chip key={f} label={`Fabric: ${f}`} active={piece.fabric === f} onPress={() => setPiece((p) => ({ ...p, fabric: f }))} />)}
            </Row>
            <T v="labelLg" style={{ marginTop: 10 }}>Edges</T>
            {piece.pts.map((_pt, i) => (
              <Row key={i} gap={8} style={{ paddingVertical: 3 }}>
                <T v="bodySm" style={{ width: 54 }}>Edge {i + 1}</T>
                <Num v="bodySm" style={{ flex: 1 }}>{edgeLength(piece, i).toFixed(1)} cm{piece.pts[i].c ? ' · curved' : ''}</Num>
                {doc.seams.some((s) => (s.a.piece === piece.id && s.a.edge === i) || (s.b.piece === piece.id && s.b.edge === i)) ? <Tag label="sewn" /> : null}
              </Row>
            ))}
          </View>
        ) : (
          <Notice tone="grey" icon="architecture" text="Add a piece from a template, then shape it with the tools above. Tap a piece to edit it." />
        )}

        <T v="eyebrow" color={colors.onSurfaceVariant}>Seams ({checks.length})</T>
        {checks.length === 0 ? <T v="bodySm" color={colors.onSurfaceVariant}>Use the Sew tool to join edges. Each seam is checked: plain seams must match, gathers need 1.2–3× fullness, eased seams up to 4%.</T> : null}
        {checks.map((c, i) => {
          const pa = doc.pieces.find((p) => p.id === c.seam.a.piece)!, pb = doc.pieces.find((p) => p.id === c.seam.b.piece)!;
          return (
            <View key={c.seam.id} style={[st.seam, { borderLeftColor: seamColor(c.seam) }]}>
              <Row gap={8}>
                <T v="titleSm" style={{ flex: 1 }}>S{i + 1}: {pa.name} e{c.seam.a.edge + 1} ↔ {pb.name} e{c.seam.b.edge + 1}</T>
                <Tag label={c.note} color="#fff" bg={c.ok ? '#1E7A46' : '#C62E3D'} />
              </Row>
              <T v="bodySm" color={colors.onSurfaceVariant}>{c.la} cm vs {c.lb} cm</T>
              <Row gap={6} style={{ marginTop: 6, flexWrap: 'wrap' }}>
                {(['plain', 'ease', 'gather'] as const).map((k) => <Chip key={k} label={k} active={(c.seam.kind ?? 'plain') === k} onPress={() => commit({ ...doc, seams: doc.seams.map((s) => (s.id === c.seam.id ? { ...s, kind: k } : s)) })} />)}
                <Button title="Remove" small kind="outline" onPress={() => commit({ ...doc, seams: doc.seams.filter((s) => s.id !== c.seam.id) })} />
              </Row>
            </View>
          );
        })}

        <T v="eyebrow" color={colors.onSurfaceVariant}>Export (true scale)</T>
        <Row gap={8}>
          <Button title="DXF" small kind="outline" style={{ flex: 1 }} onPress={() => exp('dxf')} />
          <Button title="SVG" small kind="outline" style={{ flex: 1 }} onPress={() => exp('svg')} />
          <Button title="PDF 1:1" small kind="outline" style={{ flex: 1 }} onPress={() => exp('pdf')} />
        </Row>
        <T v="bodySm" color={colors.onSurfaceVariant}>Your pieces are added to the marker and the tech pack fabric metres for their fabric.</T>
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  board: { height: H, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.ghost, overflow: 'hidden' },
  card: { padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost },
  input: { borderWidth: 1, borderColor: colors.inputBorder, borderRadius: radius.base, paddingHorizontal: 10, paddingVertical: 8, color: colors.onSurface },
  seam: { padding: 10, borderRadius: radius.base, backgroundColor: colors.surfaceLow, borderLeftWidth: 4 },
});
