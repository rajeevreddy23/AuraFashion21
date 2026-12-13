import React from 'react';
import Svg, { Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Design } from './model';

/**
 * Front fashion flat of a design, drawn from its real pattern numbers: blouse length, neckline,
 * sleeve length, skirt length, flare and kali count, dupatta and the fabric colours.
 * Used to compare versions side by side and on outfit and mood boards.
 */
export function FlatSketch({ d, width = 140, height = 220, ink = '#111111' }: { d: Design; width?: number; height?: number; ink?: string }) {
  const p = d.pattern;
  const cx = 60;
  const sc = 0.95; // px per cm (approx) inside the 120×200 board
  const top = 18;
  const shoulder = Math.min(22, d.body.shoulder * 0.5 * sc * 0.95);
  const bust = Math.min(20, (d.body.bust / 4) * sc * 0.55);
  const waistHalf = Math.min(16, (d.body.waist / 4) * sc * 0.5);
  const blouseLen = Math.min(60, Math.max(28, p.blouseLength * sc * 0.75));
  const waistY = top + blouseLen;
  const neck = Math.min(blouseLen - 8, p.neckDepthFront * sc * 0.7);
  const sleeve = Math.min(40, p.sleeveLength * sc * 0.6);
  const gownOrLeh = d.type === 'lehenga' || d.type === 'gown';
  const skirtLen = Math.min(196 - waistY, p.skirtLength * sc * 0.9);
  const hem = waistHalf + 8 + p.flare * 42;
  const kalis = Math.max(2, Math.min(16, Math.round(p.kaliCount / 2)));
  const blouseC = d.fabrics.blouse.color;
  const skirtC = d.fabrics.skirt.color;
  const dupC = d.fabrics.dupatta.color;

  const bodice = `M${cx - 6} ${top} Q${cx} ${top + neck} ${cx + 6} ${top} L${cx + shoulder} ${top + 3} L${cx + bust} ${top + 18} L${cx + waistHalf} ${waistY} L${cx - waistHalf} ${waistY} L${cx - bust} ${top + 18} L${cx - shoulder} ${top + 3} Z`;
  const sleeveR = sleeve > 2 ? `M${cx + shoulder} ${top + 3} L${cx + shoulder + sleeve * 0.55} ${top + 3 + sleeve} L${cx + shoulder + sleeve * 0.55 - 9} ${top + 5 + sleeve} L${cx + bust} ${top + 18} Z` : '';
  const sleeveL = sleeve > 2 ? `M${cx - shoulder} ${top + 3} L${cx - shoulder - sleeve * 0.55} ${top + 3 + sleeve} L${cx - shoulder - sleeve * 0.55 + 9} ${top + 5 + sleeve} L${cx - bust} ${top + 18} Z` : '';
  const hemY = waistY + skirtLen;
  const skirt = `M${cx - waistHalf} ${waistY} L${cx + waistHalf} ${waistY} Q${cx + hem * 0.7} ${waistY + skirtLen * 0.55} ${cx + hem} ${hemY} Q${cx} ${hemY + 6} ${cx - hem} ${hemY} Q${cx - hem * 0.7} ${waistY + skirtLen * 0.55} ${cx - waistHalf} ${waistY} Z`;
  const saree = `M${cx - waistHalf} ${waistY} L${cx + waistHalf} ${waistY} L${cx + waistHalf + 6} ${hemY} L${cx - waistHalf - 6} ${hemY} Z`;
  const pallu = `M${cx - shoulder + 2} ${top + 4} L${cx + shoulder} ${top + 3} L${cx + waistHalf + 8} ${waistY + 4} L${cx + waistHalf + 14} ${Math.min(hemY - 20, waistY + 70)} L${cx + waistHalf - 2} ${Math.min(hemY - 24, waistY + 66)} L${cx - 2} ${waistY - 6} Z`;
  const dupatta = `M${cx + shoulder - 2} ${top + 2} L${cx + shoulder + 6} ${top + 4} L${cx + shoulder + 12} ${Math.min(hemY - 10, top + p.dupattaLength * 0.25)} L${cx + shoulder + 3} ${Math.min(hemY - 8, top + p.dupattaLength * 0.25 + 4)} Z`;
  const kaliLines = [];
  if (gownOrLeh) {
    for (let i = 1; i < kalis; i++) {
      const t = i / kalis - 0.5;
      kaliLines.push(<Line key={i} x1={cx + t * waistHalf * 2} y1={waistY + 1} x2={cx + t * hem * 2} y2={hemY + (1 - Math.abs(t) * 2) * 4} stroke={ink} strokeOpacity={0.22} strokeWidth={0.6} />);
    }
  }
  return (
    <Svg width={width} height={height} viewBox="0 0 120 200">
      <Defs>
        <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity="0.18" />
          <Stop offset="0.5" stopColor="#fff" stopOpacity="0.12" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </LinearGradient>
      </Defs>
      <G strokeLinejoin="round">
        {d.type === 'blouse' ? null : d.type === 'saree' ? <Path d={saree} fill={skirtC === '#FFFFFF' ? dupC : dupC} stroke={ink} strokeWidth={0.8} /> : <Path d={skirt} fill={skirtC} stroke={ink} strokeWidth={0.8} />}
        {d.type !== 'blouse' && d.type !== 'saree' ? <Path d={skirt} fill="url(#sheen)" /> : null}
        {kaliLines}
        {d.type !== 'blouse' && d.type !== 'saree' ? <Path d={`M${cx - hem + 2} ${hemY - 3} Q${cx} ${hemY + 3} ${cx + hem - 2} ${hemY - 3}`} stroke={d.fabrics.skirt.zari} strokeWidth={2.2} fill="none" /> : null}
        {sleeveL ? <Path d={sleeveL} fill={blouseC} stroke={ink} strokeWidth={0.8} /> : null}
        {sleeveR ? <Path d={sleeveR} fill={blouseC} stroke={ink} strokeWidth={0.8} /> : null}
        <Path d={bodice} fill={d.type === 'gown' ? skirtC : blouseC} stroke={ink} strokeWidth={0.8} />
        {d.type === 'saree' ? <Path d={pallu} fill={dupC} fillOpacity={0.85} stroke={ink} strokeWidth={0.7} /> : null}
        {d.type === 'lehenga' ? <Path d={dupatta} fill={dupC} fillOpacity={0.6} stroke={ink} strokeWidth={0.6} /> : null}
        <Rect x={0} y={0} width={0} height={0} />
      </G>
    </Svg>
  );
}
