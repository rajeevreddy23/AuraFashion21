/** SVG <defs> for print patterns and fabric textures, generated from the garment's own colours. */
import React from 'react';
import { Circle, Defs, G, LinearGradient, Line, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { motifPath } from '@/studio/motifs';
import { heroById } from './heroPrints';
import { GarmentSpec } from './types';

export function FillDefs({ id, g }: { id: string; g: GarmentSpec }) {
  const a = g.accent;
  // print size: every print tile is scaled together (small, medium, large)
  const k = Math.max(0.4, Math.min(2.5, g.printScale ?? 1));
  const pt = k === 1 ? undefined : `scale(${k})`;
  return (
    <Defs>
      {g.pattern === 'stripes' && (
        <Pattern id={`${id}-pat`} width={18} height={18} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Rect x={0} y={0} width={6} height={18} fill={a} opacity={0.55} />
        </Pattern>
      )}
      {g.pattern === 'checks' && (
        <Pattern id={`${id}-pat`} width={24} height={24} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Rect x={0} y={0} width={12} height={24} fill={a} opacity={0.25} />
          <Rect x={0} y={0} width={24} height={12} fill={a} opacity={0.25} />
        </Pattern>
      )}
      {g.pattern === 'polka' && (
        <Pattern id={`${id}-pat`} width={22} height={22} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Circle cx={6} cy={6} r={3.2} fill={a} />
          <Circle cx={17} cy={17} r={3.2} fill={a} />
        </Pattern>
      )}
      {(g.pattern === 'butti' || g.embroidery === 'butti' || g.embroidery === 'all_over') && (
        <Pattern id={`${id}-butti`} width={g.embroidery === 'all_over' ? 22 : 34} height={g.embroidery === 'all_over' ? 22 : 34} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d={motifPath('butti', 9, 9, 5)} fill={a} />
          <Path d={motifPath('butti', 26, 26, 5)} fill={a} opacity={g.embroidery === 'all_over' ? 0 : 1} />
        </Pattern>
      )}
      {g.pattern === 'paisley' && (
        <Pattern id={`${id}-pat`} width={40} height={40} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d={motifPath('paisley', 12, 12, 8)} fill={a} opacity={0.8} />
          <Path d={motifPath('paisley', 32, 32, 8)} fill={a} opacity={0.8} />
        </Pattern>
      )}
      {g.pattern === 'floral' && (
        <Pattern id={`${id}-pat`} width={36} height={36} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d={motifPath('lotus', 10, 12, 7)} fill={a} opacity={0.85} />
          <Path d={motifPath('leaf', 27, 28, 6)} fill={a} opacity={0.6} />
        </Pattern>
      )}
      {g.pattern === 'ikat' && (
        <Pattern id={`${id}-pat`} width={30} height={20} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d="M0 10 L7 3 L15 10 L7 17 Z M15 10 L22 3 L30 10 L22 17 Z" fill={a} opacity={0.45} />
        </Pattern>
      )}
      {g.pattern === 'chevron' && (
        <Pattern id={`${id}-pat`} width={24} height={16} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d="M0 12 L6 6 L12 12 L18 6 L24 12" stroke={a} strokeWidth={3} fill="none" opacity={0.6} strokeLinejoin="miter" />
        </Pattern>
      )}
      {g.pattern === 'leheriya' && (
        <Pattern id={`${id}-pat`} width={20} height={20} patternUnits="userSpaceOnUse" patternTransform={pt ? `${pt} rotate(35)` : 'rotate(35)'}>
          <Path d="M0 4 Q5 1 10 4 T20 4 M0 12 Q5 9 10 12 T20 12" stroke={a} strokeWidth={2.4} fill="none" opacity={0.6} />
        </Pattern>
      )}
      {g.pattern === 'bandhani' && (
        <Pattern id={`${id}-pat`} width={18} height={18} patternUnits="userSpaceOnUse" patternTransform={pt}>
          {[[4, 4], [13, 4], [8.5, 9], [4, 14], [13, 14]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={1.5} fill={a} />)}
          <Circle cx={8.5} cy={9} r={3.4} fill="none" stroke={a} strokeWidth={0.6} opacity={0.6} />
        </Pattern>
      )}
      {g.pattern === 'houndstooth' && (
        <Pattern id={`${id}-pat`} width={16} height={16} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d="M0 0 H8 V4 L12 0 H16 L8 8 V16 H4 L8 12 H0 Z" fill={a} opacity={0.5} />
        </Pattern>
      )}
      {g.pattern === 'temple' && (
        <Pattern id={`${id}-pat`} width={28} height={28} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d="M2 26 L8 18 L14 10 L20 18 L26 26 Z" fill={a} opacity={0.42} />
          <Path d="M8 26 L14 18 L20 26 Z" fill={a} opacity={0.7} />
        </Pattern>
      )}
      {g.pattern === 'geometric' && (
        <Pattern id={`${id}-pat`} width={26} height={26} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d="M13 2 L24 13 L13 24 L2 13 Z" stroke={a} strokeWidth={1.4} fill="none" opacity={0.6} />
          <Rect x={10} y={10} width={6} height={6} fill={a} opacity={0.55} transform="rotate(45 13 13)" />
        </Pattern>
      )}
      {g.pattern === 'kalamkari' && (
        <Pattern id={`${id}-pat`} width={44} height={44} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Path d={motifPath('peacock', 14, 14, 9)} fill={a} opacity={0.7} />
          <Path d={motifPath('lotus', 33, 32, 7)} fill={a} opacity={0.55} />
          <Path d={motifPath('leaf', 32, 10, 5)} fill={a} opacity={0.45} />
        </Pattern>
      )}
      {g.pattern === 'pinstripe' && (
        <Pattern id={`${id}-pat`} width={12} height={12} patternUnits="userSpaceOnUse" patternTransform={pt}>
          <Rect x={0} y={0} width={1.2} height={12} fill={a} opacity={0.6} />
        </Pattern>
      )}
      {g.pattern.startsWith('hp:') ? (() => {
        const hp = heroById(g.pattern.slice(3));
        if (!hp) return null;
        return (
          <Pattern id={`${id}-pat`} width={hp.w} height={hp.h} patternUnits="userSpaceOnUse" patternTransform={`scale(${0.55 * k})`}>
            {hp.d.map((d, i) => <Path key={i} d={d} fill={a} fillRule="evenodd" opacity={0.55} />)}
          </Pattern>
        );
      })() : null}
      {/* fabric textures */}
      <LinearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#ffffff" stopOpacity={0} />
        <Stop offset="0.45" stopColor="#ffffff" stopOpacity={g.fabric === 'silk' || g.fabric === 'brocade' || g.fabric === 'satin' ? 0.32 : g.fabric === 'organza' || g.fabric === 'chanderi' ? 0.22 : 0.12} />
        <Stop offset="0.55" stopColor="#ffffff" stopOpacity={0} />
        <Stop offset="1" stopColor="#000000" stopOpacity={0.12} />
      </LinearGradient>
      <RadialGradient id={`${id}-velvet`} cx="0.5" cy="0.4" r="0.7">
        <Stop offset="0" stopColor="#ffffff" stopOpacity={0.12} />
        <Stop offset="1" stopColor="#000000" stopOpacity={0.4} />
      </RadialGradient>
      <Pattern id={`${id}-net`} width={8} height={8} patternUnits="userSpaceOnUse">
        <Path d="M0 0 L8 8 M8 0 L0 8" stroke="#ffffff" strokeWidth={0.6} opacity={0.5} />
      </Pattern>
      <Pattern id={`${id}-twill`} width={6} height={6} patternUnits="userSpaceOnUse">
        <Line x1={0} y1={6} x2={6} y2={0} stroke="#ffffff" strokeWidth={0.8} opacity={0.25} />
      </Pattern>
      <Pattern id={`${id}-crepe`} width={4} height={4} patternUnits="userSpaceOnUse">
        <Circle cx={1} cy={1} r={0.5} fill="#000" opacity={0.1} />
        <Circle cx={3} cy={3} r={0.5} fill="#fff" opacity={0.14} />
      </Pattern>
      <Pattern id={`${id}-khadi`} width={7} height={7} patternUnits="userSpaceOnUse">
        <Line x1={0} y1={2} x2={7} y2={2.6} stroke="#000" strokeWidth={0.5} opacity={0.12} />
        <Line x1={0} y1={5.2} x2={7} y2={4.8} stroke="#000" strokeWidth={0.35} opacity={0.1} />
        <Line x1={3.2} y1={0} x2={3.6} y2={7} stroke="#000" strokeWidth={0.4} opacity={0.1} />
      </Pattern>
      <Pattern id={`${id}-linen`} width={5} height={5} patternUnits="userSpaceOnUse">
        <Line x1={0} y1={2.5} x2={5} y2={2.5} stroke="#000" strokeWidth={0.4} opacity={0.12} />
        <Line x1={2.5} y1={0} x2={2.5} y2={5} stroke="#000" strokeWidth={0.4} opacity={0.1} />
      </Pattern>
      {/* form shading: the cloth wraps round the body, so edges fall into shadow and the middle catches light */}
      <LinearGradient id={`${id}-form`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor="#000000" stopOpacity={0.3} />
        <Stop offset="0.16" stopColor="#000000" stopOpacity={0.06} />
        <Stop offset="0.42" stopColor="#ffffff" stopOpacity={0.12} />
        <Stop offset="0.6" stopColor="#ffffff" stopOpacity={0.04} />
        <Stop offset="0.86" stopColor="#000000" stopOpacity={0.1} />
        <Stop offset="1" stopColor="#000000" stopOpacity={0.34} />
      </LinearGradient>
      {/* soft vertical drape folds for flowing pieces (skirts, dupattas) */}
      <LinearGradient id={`${id}-folds`} x1="0" y1="0" x2="1" y2="0">
        {Array.from({ length: 15 }, (_, i) => (
          <Stop key={i} offset={i / 14} stopColor={i % 2 ? '#ffffff' : '#000000'} stopOpacity={i % 2 ? (g.fabric === 'silk' || g.fabric === 'georgette' || g.fabric === 'chiffon' || g.fabric === 'satin' ? 0.14 : 0.08) : (g.fabric === 'velvet' ? 0.22 : 0.14)} />
        ))}
      </LinearGradient>
      {/* the hem sits further from the light than the waist */}
      <LinearGradient id={`${id}-fall`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#000000" stopOpacity={0.1} />
        <Stop offset="0.25" stopColor="#000000" stopOpacity={0} />
        <Stop offset="1" stopColor="#000000" stopOpacity={0.14} />
      </LinearGradient>
      <Pattern id={`${id}-brocade`} width={16} height={16} patternUnits="userSpaceOnUse">
        <Path d="M8 1 L15 8 L8 15 L1 8 Z" stroke={a} strokeWidth={0.8} fill="none" opacity={0.45} />
      </Pattern>
    </Defs>
  );
}

/** Pattern + texture overlays for one fabric part (drawn on top of the base colour). */
export function FabricOverlay({ id, g, d, part }: { id: string; g: GarmentSpec; d: string; part?: string }) {
  const layers: React.ReactNode[] = [];
  const flowing = part === 'bottom' || part === 'dupatta';
  if (g.pattern !== 'solid') layers.push(<Path key="p" d={d} fill={`url(#${id}-${g.pattern === 'butti' ? 'butti' : 'pat'})`} />);
  if (g.embroidery === 'butti' || g.embroidery === 'all_over') layers.push(<Path key="e" d={d} fill={`url(#${id}-butti)`} />);
  const tex: Record<string, string | null> = {
    silk: 'sheen', brocade: 'brocade', velvet: 'velvet', net: 'net', denim: 'twill', linen: 'linen', georgette: 'sheen', cotton: null,
    chiffon: 'sheen', organza: 'net', satin: 'sheen', crepe: 'crepe', chanderi: 'sheen', khadi: 'khadi',
  };
  const t = tex[g.fabric];
  if (t) layers.push(<Path key="t" d={d} fill={`url(#${id}-${t})`} />);
  if (g.fabric === 'brocade' || g.fabric === 'organza') layers.push(<Path key="t2" d={d} fill={`url(#${id}-sheen)`} />);
  // volume: drape folds on flowing pieces, then form + fall shading on every piece
  if (flowing) layers.push(<Path key="f" d={d} fill={`url(#${id}-folds)`} />);
  if (part && part !== 'border' && part !== 'collar') {
    layers.push(<Path key="v" d={d} fill={`url(#${id}-form)`} />);
    layers.push(<Path key="h" d={d} fill={`url(#${id}-fall)`} />);
  }
  return <G>{layers}</G>;
}

/** Fabric transparency: sheer fabrics show the croquis through. */
export const fabricOpacity = (g: GarmentSpec) =>
  g.fabric === 'georgette' ? 0.86 : g.fabric === 'chiffon' ? 0.8 : g.fabric === 'organza' ? 0.74 : g.fabric === 'net' ? 0.7 : 1;
