/**
 * CLO3D-style 2D pattern window: flat pattern pieces (bodice halves, sleeves, skirt panels, trouser legs)
 * laid over a grey avatar silhouette on a grid. Pieces are generated from the body measurements and the
 * garment spec, so changing size, sleeve, length or flare redraws them. Tap a piece to select it.
 */
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Figure } from '@/sketch/Figure';
import type { GarmentSpec } from '@/sketch/types';
import { Body } from './model';
import { designFromSketch } from './fromSketch';

const S = 4.2; // px per cm on the 600 x 800 artboard
const CX = 300;

interface Piece { id: string; label: string; d: string; fill: string; x: number; y: number; w: number; h: number; count?: number }

const f = (n: number) => Math.round(n * 10) / 10;

export default function PatternView({ spec, sex, skin, body }: { spec: GarmentSpec; sex: 'f' | 'm'; skin: string; body: Partial<Body> }) {
  const [sel, setSel] = useState<string | null>(null);
  const d = useMemo(() => designFromSketch(spec, { sex, skin, body }), [spec, sex, skin, body]);

  const pieces = useMemo(() => {
    const b = d.body;
    const p = d.pattern;
    const out: Piece[] = [];
    const hasTop = !d.hidden.includes('blouse');
    const hasSkirt = !d.hidden.includes('skirt') && p.skirtLength > 0;
    const hasPants = !!d.pants && d.pants !== 'none';
    const top = 140;

    if (hasTop) {
      const L = Math.max(14, p.blouseLength);
      const nd = Math.min(p.neckDepthFront, L * 0.6);
      const sh = b.shoulder / 2;
      const W = b.bust / 4 + 3 + p.ease * 2;
      const wW = b.waist / 4 + 3;
      const gap = 3;
      // right half in cm, origin at the centre-front neck line
      const half = (m: 1 | -1, ox: number) => {
        const X = (x: number) => f(ox + m * x * S);
        const Y = (y: number) => f(top + y * S);
        return `M${X(0)},${Y(nd)} C${X(0.4)},${Y(nd * 0.35)} ${X(3.5)},${Y(0.4)} ${X(6.5)},${Y(0)} L${X(sh)},${Y(2.4)} Q${X(sh + 1.6)},${Y(10)} ${X(W)},${Y(18)} L${X(wW)},${Y(L * 0.7)} L${X(wW + 0.5)},${Y(L)} L${X(0)},${Y(L)} Z`;
      };
      const wpx = (W + 1) * S;
      out.push({ id: 'fr', label: 'Front bodice', d: half(1, CX + gap * S / 2), fill: d.fabrics.blouse.color, x: CX + gap * S / 2, y: top, w: wpx, h: L * S });
      out.push({ id: 'fl', label: 'Front bodice', d: half(-1, CX - gap * S / 2), fill: d.fabrics.blouse.color, x: CX - gap * S / 2 - wpx, y: top, w: wpx, h: L * S });
      if (p.sleeveLength > 0) {
        const sl = p.sleeveLength;
        const w = b.bicep * 1.3;
        const sleeve = (ox: number) => {
          const X = (x: number) => f(ox + x * S);
          const Y = (y: number) => f(top + 30 + y * S);
          return `M${X(0)},${Y(5)} Q${X(w * 0.5)},${Y(-2)} ${X(w)},${Y(5)} L${X(w * 0.92)},${Y(sl)} L${X(w * 0.08)},${Y(sl)} Z`;
        };
        const sw = w * S;
        out.push({ id: 'sl', label: 'Sleeve', d: sleeve(30), fill: d.fabrics.blouse.color, x: 30, y: top + 30 - 2 * S, w: sw, h: (sl + 2) * S });
        out.push({ id: 'sr', label: 'Sleeve', d: sleeve(600 - 30 - sw), fill: d.fabrics.blouse.color, x: 600 - 30 - sw, y: top + 30 - 2 * S, w: sw, h: (sl + 2) * S });
      }
    }

    const lowY = hasTop ? top + Math.max(14, p.blouseLength) * S + 22 : top + 10;
    if (hasSkirt) {
      const hipR = b.hip / (2 * Math.PI) / 100;
      const hemR = hipR + 0.08 + p.flare * 0.42;
      const n = p.kaliCount;
      const topW = Math.min(((b.waist + 8) / n) * 1.0, 30);
      const hemW = Math.min(((2 * Math.PI * hemR * 100) / n), 56);
      const h = Math.min(p.skirtLength, (780 - lowY) / S);
      const x0 = hasPants ? 450 : CX;
      const X = (x: number) => f(x0 + x * S);
      const Y = (y: number) => f(lowY + y * S);
      out.push({
        id: 'sk', label: 'Skirt panel', fill: d.fabrics.skirt.color, count: n,
        d: `M${X(-topW / 2)},${Y(0)} L${X(topW / 2)},${Y(0)} L${X(hemW / 2)},${Y(h)} Q${X(0)},${Y(h + 3)} ${X(-hemW / 2)},${Y(h)} Z`,
        x: x0 - (hemW / 2) * S, y: lowY, w: hemW * S, h: (h + 2) * S,
      });
    }
    if (hasPants) {
      const style = d.pants;
      const h = Math.min(95 * (b.height / 165), (780 - lowY) / S);
      const hipW = b.hip / 4 + 4;
      const hem = style === 'palazzo' ? hipW * 0.95 : style === 'churidar' ? hipW * 0.38 : style === 'salwar' ? hipW * 0.5 : hipW * 0.62;
      const leg = (x0: number) => {
        const X = (x: number) => f(x0 + x * S);
        const Y = (y: number) => f(lowY + y * S);
        return `M${X(-hipW / 2)},${Y(0)} L${X(hipW / 2)},${Y(0)} L${X(hipW / 2 - 1)},${Y(h * 0.45)} L${X(hem / 2)},${Y(h)} L${X(-hem / 2)},${Y(h)} L${X(-hipW / 2 + 1)},${Y(h * 0.45)} Z`;
      };
      const xs = hasSkirt ? [150, 275] : [CX - 62, CX + 62];
      xs.forEach((x0, i) => out.push({ id: 'pl' + i, label: 'Trouser leg', d: leg(x0), fill: d.pantsColor ?? d.fabrics.skirt.color, x: x0 - (hipW / 2) * S, y: lowY, w: hipW * S, h: h * S }));
    }
    return out;
  }, [d]);

  const picked = pieces.find((x) => x.id === sel);
  const grid: React.ReactNode[] = [];
  for (let i = 0; i <= 600; i += 40) grid.push(<Line key={'v' + i} x1={i} y1={0} x2={i} y2={800} stroke="#B9BCC2" strokeWidth={0.6} />);
  for (let j = 0; j <= 800; j += 40) grid.push(<Line key={'h' + j} x1={0} y1={j} x2={600} y2={j} stroke="#B9BCC2" strokeWidth={0.6} />);

  return (
    <View style={{ flex: 1, backgroundColor: '#C6C8CD' }}>
      <Svg width="100%" height="100%" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid meet">
        <Rect x={0} y={0} width={600} height={800} fill="#C6C8CD" onPress={() => setSel(null)} />
        {grid}
        <G opacity={0.32}>
          <Figure kind={sex === 'm' ? 'male' : 'female'} skin="#8F949C" uid="pattern" />
        </G>
        {pieces.map((pc) => (
          <Path key={pc.id} d={pc.d} fill={pc.fill} stroke="#3F4552" strokeWidth={1.3} strokeLinejoin="round" onPress={() => setSel(pc.id)} />
        ))}
        {picked && (
          <G>
            <Rect x={picked.x - 6} y={picked.y - 6} width={picked.w + 12} height={picked.h + 12} fill="none" stroke="#2E8BFF" strokeWidth={1.6} strokeDasharray="6 4" />
            <SvgText x={picked.x - 6} y={picked.y - 12} fontSize={14} fontWeight="700" fill="#1D5FBF">
              {picked.label}{picked.count ? ` ×${picked.count}` : ''}
            </SvgText>
          </G>
        )}
        <SvgText x={14} y={786} fontSize={13} fill="#4A4F5C">
          Bust {d.body.bust} · Waist {d.body.waist} · Hip {d.body.hip} cm  —  tap a piece
        </SvgText>
      </Svg>
    </View>
  );
}
