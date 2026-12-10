/**
 * Interactive 2D pattern canvas (SVG — Android, iOS, Web).
 * Tools:
 *   select  → drag the green handles to change neckline, length, bust/waist, flare… (synced to 3D)
 *   curve   → same handles, finer control (½ speed) for curve shaping
 *   measure → tap two points to measure a distance in cm
 */
import React, { useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, View } from 'react-native';
import Svg, { Circle, ClipPath, G, Image as SvgImage, Line, Path, Rect, Text as SvgText, Defs, Pattern as SvgPattern } from 'react-native-svg';
import { motifPath, Zone } from './motifs';
import { tileDims } from './tiles';
import { colors } from '@/theme';
import { useApp } from '@/store/useApp';
import { buildPieces, gradedRun, offsetPolygon, PartKey, Pt, Body, Pattern } from './model';

export type Tool = 'select' | 'curve' | 'measure';
export interface Layers { pattern: boolean; stitching: boolean; measurements: boolean; fabric: boolean; grading?: boolean }

const SIZE_COLORS = ['#3B82F6', '#14B8A6', '#22C55E', '#EAB308', '#F97316', '#EF4444'];

const LIMITS: Partial<Record<keyof Pattern | keyof Body, [number, number]>> = {
  neckDepthFront: [6, 30], neckDepthBack: [6, 34], blouseLength: [28, 60], sleeveLength: [0, 60],
  skirtLength: [60, 120], flare: [0.05, 1], dupattaLength: [180, 600], bust: [70, 130], waist: [55, 120],
};

const pathOf = (pts: Pt[], sx: (p: Pt) => string) => 'M ' + pts.map(sx).join(' L ') + ' Z';

const ZONE_PART: Record<Zone, PartKey> = {
  'skirt-allover': 'skirt', 'skirt-border': 'skirt', 'blouse-front': 'front', 'blouse-back': 'back', 'blouse-sleeve': 'sleeve', 'dupatta-allover': 'dupatta', 'dupatta-border': 'dupatta',
};

export default function PatternCanvas({ part, tool, zoom, layers, height = 360 }: { part: PartKey; tool: Tool; zoom: number; layers: Layers; height?: number }) {
  const design = useApp((s) => s.activeDesign());
  const updateDesign = useApp((s) => s.updateDesign);
  const checkpoint = useApp((s) => s.checkpoint);
  const [w, setW] = useState(340);
  const [measure, setMeasure] = useState<Pt[]>([]);
  const [activeHandle, setActiveHandle] = useState<string | null>(null);

  const piece = useMemo(() => buildPieces(design).find((p) => p.key === part)!, [design, part]);
  // other sizes of the same piece, aligned on the centre-front / top corner (the usual grading anchor)
  const graded = useMemo(() => (layers.grading ? gradedRun(design).map((g) => ({ size: g.size, steps: g.steps, piece: g.pieces.find((p) => p.key === part)! })) : []), [design, part, layers.grading]);
  const motifsHere = (design.motifs ?? []).filter((m) => ZONE_PART[m.zone] === part);

  // fit transform
  const allPts = [piece.outline, ...graded.map((g) => g.piece.outline)].flat();
  const xs = allPts.map((p) => p.x), ys = allPts.map((p) => p.y);
  const minX = Math.min(...xs) - 3, maxX = Math.max(...xs) + 3, minY = Math.min(...ys) - 3, maxY = Math.max(...ys) + 3;
  const scale = Math.min((w - 40) / (maxX - minX), (height - 40) / (maxY - minY)) * zoom;
  const ox = (w - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = (height - (maxY - minY) * scale) / 2 - minY * scale;
  const tx = (p: Pt) => ({ x: ox + p.x * scale, y: oy + p.y * scale });
  const sx = (p: Pt) => { const q = tx(p); return `${q.x.toFixed(1)} ${q.y.toFixed(1)}`; };

  const ref = useRef({ piece, scale, ox, oy, tool, dragging: null as null | { h: (typeof piece.handles)[number]; startVal: number } });
  ref.current.piece = piece; ref.current.scale = scale; ref.current.ox = ox; ref.current.oy = oy; ref.current.tool = tool;

  const pr = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const { locationX: x, locationY: y } = e.nativeEvent;
          const c = ref.current;
          if (c.tool === 'measure') {
            const pt = { x: (x - c.ox) / c.scale, y: (y - c.oy) / c.scale };
            setMeasure((m) => (m.length >= 2 ? [pt] : [...m, pt]));
            return;
          }
          let best: (typeof c.piece.handles)[number] | null = null;
          let bd = 34;
          c.piece.handles.forEach((h) => {
            const d = Math.hypot(c.ox + h.at.x * c.scale - x, c.oy + h.at.y * c.scale - y);
            if (d < bd) { bd = d; best = h; }
          });
          if (best) {
            const h = best as (typeof c.piece.handles)[number];
            const d = useApp.getState().activeDesign();
            const startVal = (h.param in d.pattern ? (d.pattern as never)[h.param] : (d.body as never)[h.param]) as number;
            c.dragging = { h, startVal };
            setActiveHandle(h.id);
            checkpoint();
          }
        },
        onPanResponderMove: (_e, g) => {
          const c = ref.current;
          if (!c.dragging) return;
          const { h, startVal } = c.dragging;
          const delta = ((h.axis === 'x' ? g.dx : g.dy) / c.scale) * h.scale * (c.tool === 'curve' ? 0.5 : 1);
          const lim = LIMITS[h.param] ?? [0, 9999];
          let v = Math.max(lim[0], Math.min(lim[1], startVal + delta));
          v = h.param === 'flare' ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
          updateDesign((d) => {
            if (h.param in d.pattern) (d.pattern as unknown as Record<string, number>)[h.param] = v;
            else (d.body as unknown as Record<string, number>)[h.param] = v;
          }, false);
        },
        onPanResponderRelease: () => {
          const c = ref.current;
          if (c.dragging) {
            c.dragging = null;
            setActiveHandle(null);
            updateDesign((d) => { d.version += 0; }, false);
          }
        },
      }),
    [updateDesign, checkpoint]
  );

  const seam = offsetPolygon(piece.outline, design.pattern.seam);
  const fabricColor = part === 'dupatta' ? design.fabrics.dupatta.color : part === 'skirt' ? design.fabrics.skirt.color : design.fabrics.blouse.color;
  const grid = 10 * scale; // 10 cm grid

  const mDist = measure.length === 2 ? Math.hypot(measure[1].x - measure[0].x, measure[1].y - measure[0].y) * (part === 'dupatta' ? 4 : 1) : 0;

  return (
    <View style={{ height, width: '100%' }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} {...pr.panHandlers}>
      <Svg width={w} height={height} pointerEvents="none">
        <Defs>
          <SvgPattern id="grid" width={Math.max(8, grid)} height={Math.max(8, grid)} patternUnits="userSpaceOnUse" x={ox % Math.max(8, grid)} y={oy % Math.max(8, grid)}>
            <Path d={`M ${Math.max(8, grid)} 0 L 0 0 0 ${Math.max(8, grid)}`} fill="none" stroke="#E4E0D8" strokeWidth={1} />
          </SvgPattern>
        </Defs>
        <Defs>
          <ClipPath id="piece"><Path d={pathOf(piece.outline, sx)} /></ClipPath>
        </Defs>
        <Rect x={0} y={0} width={w} height={height} fill="#FFFFFF" />
        <Rect x={0} y={0} width={w} height={height} fill="url(#grid)" />

        {layers.stitching && (
          <Path d={pathOf(seam, sx)} fill="none" stroke={colors.primary} strokeWidth={1.2} strokeDasharray="6 4" opacity={0.75} />
        )}
        {layers.pattern && (
          <Path
            d={pathOf(piece.outline, sx)}
            fill={layers.fabric ? fabricColor : '#F7F3EC'}
            fillOpacity={layers.fabric ? 0.28 : 1}
            stroke={colors.charcoal}
            strokeWidth={2}
          />
        )}
        {/* graded size run */}
        {graded.map((g, i) => g.steps === 0 ? null : (
          <Path key={g.size} d={pathOf(g.piece.outline, sx)} fill="none" stroke={SIZE_COLORS[i % SIZE_COLORS.length]} strokeWidth={1.2} opacity={0.9} />
        ))}
        {graded.length > 0 && (
          <G>
            {graded.map((g, i) => (
              <G key={`k${g.size}`}>
                <Rect x={w - 46} y={10 + i * 16} width={10} height={3} fill={g.steps === 0 ? colors.charcoal : SIZE_COLORS[i % SIZE_COLORS.length]} />
                <SvgText x={w - 32} y={15 + i * 16} fontSize={10} fill={colors.onSurface} fontFamily="DMSans_600SemiBold, sans-serif">{g.size}{g.steps === 0 ? ' •' : ''}</SvgText>
              </G>
            ))}
          </G>
        )}
        {/* darts and pleats */}
        {layers.pattern && (piece.lines ?? []).map((l, i) => {
          const a = tx(l.a), b = tx(l.b);
          return <Line key={`ln${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={l.kind === 'dart' ? colors.maroon : '#5B3FD6'} strokeWidth={1.4} strokeDasharray={l.kind === 'pleat' ? '8 3 2 3' : undefined} />;
        })}
        {/* small designs (motifs) clipped to the piece */}
        {layers.pattern && motifsHere.length > 0 && (
          <G clipPath="url(#piece)">
            {motifsHere.map((m) => {
              const k = part === 'dupatta' ? 0.25 : 1; // dupatta drawn at ¼ scale
              const sp = m.spacingCm * k, h = (m.sizeCm * k) / 2;
              const out: React.ReactNode[] = [];
              const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
              const border = m.zone.endsWith('border');
              const rows = border ? [y1 - (part === 'skirt' ? 8 : 6) * k - h] : Array.from({ length: Math.max(1, Math.floor((y1 - y0) / sp)) }, (_, r) => y0 + (r + 0.5) * sp);
              rows.forEach((cy, r) => {
                if (m.zone === 'skirt-allover' && cy > y1 - 12) return;
                const off = !border && r % 2 ? sp / 2 : 0;
                for (let cx = x0 + sp / 2 + off; cx < x1 && out.length < 600; cx += sp) {
                  const q = tx({ x: cx, y: cy });
                  if (m.tile) {
                    const b = tileDims(m.tile, Math.max(4, h * scale * 2));
                    out.push(<SvgImage key={`${m.uid}-${r}-${cx.toFixed(1)}`} href={{ uri: `data:image/jpeg;base64,${m.tile.jpg}` }} x={q.x - b.w / 2} y={q.y - b.h / 2} width={b.w} height={b.h} preserveAspectRatio="none" />);
                  } else {
                    out.push(<Path key={`${m.uid}-${r}-${cx.toFixed(1)}`} d={motifPath(m.shape, q.x, q.y, Math.max(2, h * scale), 18)} fill={m.color} stroke="rgba(0,0,0,0.25)" strokeWidth={0.5} />);
                  }
                }
              });
              return <G key={m.uid}>{out}</G>;
            })}
          </G>
        )}
        {/* grain line */}
        {layers.pattern && (
          <G>
            {(() => {
              const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
              const a = tx({ x: cx, y: Math.min(...ys) + (maxY - minY) * 0.25 });
              const b = tx({ x: cx, y: Math.min(...ys) + (maxY - minY) * 0.65 });
              return (
                <>
                  <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={colors.outline} strokeWidth={1.2} />
                  <Path d={`M ${a.x - 5} ${a.y + 8} L ${a.x} ${a.y} L ${a.x + 5} ${a.y + 8}`} stroke={colors.outline} fill="none" />
                  <Path d={`M ${b.x - 5} ${b.y - 8} L ${b.x} ${b.y} L ${b.x + 5} ${b.y - 8}`} stroke={colors.outline} fill="none" />
                </>
              );
            })()}
          </G>
        )}
        {layers.measurements &&
          piece.dims.map((d, i) => {
            const q = tx(d.at);
            return (
              <G key={i}>
                <Rect x={q.x - 4} y={q.y - 13} width={d.label.length * 6.6 + 8} height={18} rx={9} fill={colors.goldSoft} />
                <SvgText x={q.x} y={q.y} fontSize={11} fontWeight="600" fontFamily="DMSans_600SemiBold, sans-serif" fill={colors.secondary}>{d.label}</SvgText>
              </G>
            );
          })}
        {(tool === 'select' || tool === 'curve') &&
          piece.handles.map((h) => {
            const q = tx(h.at);
            const on = activeHandle === h.id;
            return (
              <G key={h.id}>
                <Circle cx={q.x} cy={q.y} r={on ? 13 : 10} fill={colors.primary} opacity={0.15} />
                <Circle cx={q.x} cy={q.y} r={on ? 7 : 5.5} fill={on ? colors.gold : colors.white} stroke={colors.primary} strokeWidth={2.5} />
              </G>
            );
          })}
        {measure.map((m, i) => {
          const q = tx(m);
          return <Circle key={i} cx={q.x} cy={q.y} r={5} fill={colors.maroon} />;
        })}
        {measure.length === 2 && (() => {
          const a = tx(measure[0]), b = tx(measure[1]);
          return (
            <G>
              <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={colors.maroon} strokeWidth={2} strokeDasharray="4 3" />
              <Rect x={(a.x + b.x) / 2 - 30} y={(a.y + b.y) / 2 - 22} width={60} height={20} rx={10} fill={colors.maroon} />
              <SvgText x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 8} fontSize={11} fontWeight="700" fill="#fff" textAnchor="middle">{mDist.toFixed(1)} cm</SvgText>
            </G>
          );
        })()}
        <SvgText x={12} y={height - 12} fontSize={10} fontFamily="DMSans_400Regular, sans-serif" fill={colors.outline}>{`Grid 10 cm · Seam ${design.pattern.seam} cm`}</SvgText>
      </Svg>
    </View>
  );
}
