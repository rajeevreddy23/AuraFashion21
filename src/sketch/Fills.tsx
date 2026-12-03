/** SVG <defs> for print patterns and fabric textures, generated from the garment's own colours. */
import React from 'react';
import { Circle, Defs, G, LinearGradient, Line, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { motifPath } from '@/studio/motifs';
import { GarmentSpec } from './types';

export function FillDefs({ id, g }: { id: string; g: GarmentSpec }) {
  const a = g.accent;
  return (
    <Defs>
      {g.pattern === 'stripes' && (
        <Pattern id={`${id}-pat`} width={18} height={18} patternUnits="userSpaceOnUse">
          <Rect x={0} y={0} width={6} height={18} fill={a} opacity={0.55} />
        </Pattern>
      )}
      {g.pattern === 'checks' && (
        <Pattern id={`${id}-pat`} width={24} height={24} patternUnits="userSpaceOnUse">
          <Rect x={0} y={0} width={12} height={24} fill={a} opacity={0.25} />
          <Rect x={0} y={0} width={24} height={12} fill={a} opacity={0.25} />
        </Pattern>
      )}
      {g.pattern === 'polka' && (
        <Pattern id={`${id}-pat`} width={22} height={22} patternUnits="userSpaceOnUse">
          <Circle cx={6} cy={6} r={3.2} fill={a} />
          <Circle cx={17} cy={17} r={3.2} fill={a} />
        </Pattern>
      )}
      {(g.pattern === 'butti' || g.embroidery === 'butti' || g.embroidery === 'all_over') && (
        <Pattern id={`${id}-butti`} width={g.embroidery === 'all_over' ? 22 : 34} height={g.embroidery === 'all_over' ? 22 : 34} patternUnits="userSpaceOnUse">
          <Path d={motifPath('butti', 9, 9, 5)} fill={a} />
          <Path d={motifPath('butti', 26, 26, 5)} fill={a} opacity={g.embroidery === 'all_over' ? 0 : 1} />
        </Pattern>
      )}
      {g.pattern === 'paisley' && (
        <Pattern id={`${id}-pat`} width={40} height={40} patternUnits="userSpaceOnUse">
          <Path d={motifPath('paisley', 12, 12, 8)} fill={a} opacity={0.8} />
          <Path d={motifPath('paisley', 32, 32, 8)} fill={a} opacity={0.8} />
        </Pattern>
      )}
      {g.pattern === 'floral' && (
        <Pattern id={`${id}-pat`} width={36} height={36} patternUnits="userSpaceOnUse">
          <Path d={motifPath('lotus', 10, 12, 7)} fill={a} opacity={0.85} />
          <Path d={motifPath('leaf', 27, 28, 6)} fill={a} opacity={0.6} />
        </Pattern>
      )}
      {g.pattern === 'ikat' && (
        <Pattern id={`${id}-pat`} width={30} height={20} patternUnits="userSpaceOnUse">
          <Path d="M0 10 L7 3 L15 10 L7 17 Z M15 10 L22 3 L30 10 L22 17 Z" fill={a} opacity={0.45} />
        </Pattern>
      )}
      {/* fabric textures */}
      <LinearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#ffffff" stopOpacity={0} />
        <Stop offset="0.45" stopColor="#ffffff" stopOpacity={g.fabric === 'silk' || g.fabric === 'brocade' ? 0.32 : 0.12} />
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
          <Stop key={i} offset={i / 14} stopColor={i % 2 ? '#ffffff' : '#000000'} stopOpacity={i % 2 ? (g.fabric === 'silk' || g.fabric === 'georgette' ? 0.14 : 0.08) : (g.fabric === 'velvet' ? 0.22 : 0.14)} />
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
  };
  const t = tex[g.fabric];
  if (t) layers.push(<Path key="t" d={d} fill={`url(#${id}-${t})`} />);
  if (g.fabric === 'brocade') layers.push(<Path key="t2" d={d} fill={`url(#${id}-sheen)`} />);
  // volume: drape folds on flowing pieces, then form + fall shading on every piece
  if (flowing) layers.push(<Path key="f" d={d} fill={`url(#${id}-folds)`} />);
  if (part && part !== 'border' && part !== 'collar') {
    layers.push(<Path key="v" d={d} fill={`url(#${id}-form)`} />);
    layers.push(<Path key="h" d={d} fill={`url(#${id}-fall)`} />);
  }
  return <G>{layers}</G>;
}

/** Fabric transparency: sheer fabrics show the croquis through. */
export const fabricOpacity = (g: GarmentSpec) => (g.fabric === 'georgette' ? 0.86 : g.fabric === 'net' ? 0.7 : 1);
