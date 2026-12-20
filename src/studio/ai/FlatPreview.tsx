/**
 * Live design sketch drawn from the spec on the device (free, instant). Every builder choice redraws it, so the
 * user sees their selections before paying for an AI photo. It is labelled as a sketch, never as a result.
 */
import React, { useMemo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';
import { hexOf } from './catalog';
import { DesignSpec } from './spec';

const CX = 150;
type Side = 'front' | 'back';

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
  return `#${[f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
const light = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
};

const HEM: Record<string, number> = { Cropped: 150, 'Micro mini': 228, Mini: 250, 'Above knee': 272, Midi: 318, Ankle: 368, 'Floor length': 384 };

export function FlatPreview({ spec, side = 'front', uid, bg = 'transparent' }: { spec: DesignSpec; side?: Side; uid: string; bg?: string }) {
  const g = useMemo(() => geometry(spec, side), [spec, side]);
  const main = hexOf(spec.colour), acc = spec.colour2 ? hexOf(spec.colour2) : shade(main, light(main) ? -0.25 : 0.22);
  const ink = light(main) ? shade(main, -0.45) : shade(main, -0.55);
  const fab = (spec.fabric ?? '').toLowerCase();
  const print = spec.print ?? 'Solid';
  const det = (spec.details ?? []).map((d) => d.toLowerCase());
  const hasD = (w: string) => det.some((d) => d.includes(w));
  const fill = print === 'Solid' || !print ? main : `url(#pr-${uid})`;
  const sheen = /satin|silk|sequin|velvet/.test(fab);
  const mesh = /mesh/.test(fab) || (spec.sleeves ?? '').toLowerCase().includes('mesh');

  return (
    <Svg viewBox="0 0 300 400" width="100%" height="100%">
      <Defs>
        <LinearGradient id={`gr-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={main} /><Stop offset="1" stopColor={acc} />
        </LinearGradient>
        <LinearGradient id={`sh-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity={0.16} /><Stop offset="0.35" stopColor="#fff" stopOpacity={sheen ? 0.28 : 0.06} />
          <Stop offset="0.55" stopColor="#fff" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.18} />
        </LinearGradient>
        <Pattern id={`pr-${uid}`} patternUnits="userSpaceOnUse" width={print === 'Stripes' ? 12 : 22} height={print === 'Stripes' ? 400 : 22}>
          <Rect width="40" height="400" fill={print === 'Gradient' ? `url(#gr-${uid})` : main} />
          {print === 'Stripes' ? <Rect width="5" height="400" fill={acc} /> : null}
          {print === 'Floral' ? <G fill={acc}><Circle cx="6" cy="6" r="2.4" /><Circle cx="3.6" cy="4" r="1.6" /><Circle cx="8.4" cy="4" r="1.6" /><Circle cx="3.6" cy="8" r="1.6" /><Circle cx="8.4" cy="8" r="1.6" /><Circle cx="17" cy="16" r="2" fill="#fff" opacity={0.6} /></G> : null}
          {print === 'Geometric' ? <Path d="M0 22 L11 4 L22 22 Z" fill={acc} opacity={0.85} /> : null}
          {print === 'Animal print' ? <G fill={ink}><Ellipse cx="6" cy="7" rx="4" ry="3" /><Ellipse cx="16" cy="16" rx="3" ry="4" /></G> : null}
          {print === 'Abstract' ? <Path d="M0 14 Q6 2 11 12 T22 9" stroke={acc} strokeWidth={2.2} fill="none" /> : null}
          {print === 'AI-generated print' || print === 'Custom uploaded print' ? <G fill={acc}><Rect x="3" y="3" width="6" height="6" rx="2" /><Circle cx="16" cy="15" r="3" /></G> : null}
        </Pattern>
        <Pattern id={`mesh-${uid}`} patternUnits="userSpaceOnUse" width="5" height="5">
          <Path d="M0 0 L5 5 M5 0 L0 5" stroke={main} strokeWidth={0.7} />
        </Pattern>
      </Defs>
      {bg !== 'transparent' ? <Rect width="300" height="400" fill={bg} /> : null}

      {/* sleeves sit behind the bodice */}
      {g.sleeves.map((d, i) => <Path key={`s${i}`} d={d} fill={mesh ? `url(#mesh-${uid})` : fill} stroke={ink} strokeWidth={1.4} strokeLinejoin="round" />)}
      {g.bottom ? <Path d={g.bottom} fill={fill} stroke={ink} strokeWidth={1.4} strokeLinejoin="round" /> : null}
      {g.bottom ? <Path d={g.bottom} fill={`url(#sh-${uid})`} /> : null}
      {g.legs.map((d, i) => <Path key={`l${i}`} d={d} fill={fill} stroke={ink} strokeWidth={1.4} />)}
      <Path d={g.bodice} fill={fill} stroke={ink} strokeWidth={1.4} strokeLinejoin="round" />
      <Path d={g.bodice} fill={`url(#sh-${uid})`} />
      {g.drape ? <Path d={g.drape} fill={acc} opacity={0.88} stroke={ink} strokeWidth={1.2} /> : null}
      {g.collar ? <Path d={g.collar} fill={fill} stroke={ink} strokeWidth={1.4} /> : null}

      {/* construction lines */}
      {g.tiers.map((d, i) => <Path key={`t${i}`} d={d} stroke={ink} strokeWidth={1} fill="none" opacity={0.7} />)}
      {g.pleats.map((d, i) => <Path key={`p${i}`} d={d} stroke={ink} strokeWidth={0.8} fill="none" opacity={0.45} />)}
      {g.boning.map((d, i) => <Path key={`b${i}`} d={d} stroke={acc} strokeWidth={1.2} fill="none" />)}
      {/denim/.test(fab) ? g.stitch.map((d, i) => <Path key={`st${i}`} d={d} stroke="#E3A547" strokeWidth={0.8} strokeDasharray="3 2" fill="none" />) : null}

      {/* back designs */}
      {g.backCut ? <Path d={g.backCut} fill={bg === 'transparent' ? '#F2EEE8' : bg} stroke={ink} strokeWidth={1.2} /> : null}
      {g.laces ? <Path d={g.laces} stroke={acc} strokeWidth={1.4} fill="none" /> : null}
      {g.cross ? <Path d={g.cross} stroke={ink} strokeWidth={2.2} fill="none" /> : null}

      {/* details */}
      {hasD('cut-out') && side === 'front' ? <G fill={bg === 'transparent' ? '#F2EEE8' : bg} stroke={ink} strokeWidth={1}><Ellipse cx={CX - g.waistW + 7} cy={g.waistY - 14} rx={5} ry={10} /><Ellipse cx={CX + g.waistW - 7} cy={g.waistY - 14} rx={5} ry={10} /></G> : null}
      {(hasD('button')) && side === 'front' ? <G fill={acc} stroke={ink} strokeWidth={0.6}>{[0, 1, 2, 3].map((i) => <Circle key={i} cx={CX} cy={g.neckY + 14 + i * ((g.waistY - g.neckY - 14) / 4)} r={2.4} />)}</G> : null}
      {(hasD('zip') && side === 'front') || (spec.back === 'Zip back' && side === 'back') ? <Line x1={CX} y1={g.neckY + 4} x2={CX} y2={g.waistY + 40} stroke="#9AA0A6" strokeWidth={2} strokeDasharray="2 1.5" /> : null}
      {hasD('chain') ? <G stroke="#C9CDD2" strokeWidth={1.6} fill="none"><Path d={`M${CX - g.waistW} ${g.waistY + 2} Q${CX} ${g.waistY + 22} ${CX + g.waistW} ${g.waistY + 2}`} strokeDasharray="3 1.6" /><Path d={`M${CX - g.waistW + 4} ${g.waistY + 8} Q${CX} ${g.waistY + 34} ${CX + g.waistW - 4} ${g.waistY + 8}`} strokeDasharray="3 1.6" /></G> : null}
      {hasD('bow') || hasD('ribbon') || (spec.back === 'Bow back' && side === 'back') ? <Bow x={CX} y={side === 'back' ? g.waistY - 4 : hasD('neck') ? g.neckY + 6 : g.waistY - 2} c={acc} ink={ink} /> : null}
      {hasD('pocket') && g.bottom ? <G fill="none" stroke={ink} strokeWidth={1}><Rect x={CX - g.waistW - 6} y={g.waistY + 28} width={18} height={16} rx={2} /><Rect x={CX + g.waistW - 12} y={g.waistY + 28} width={18} height={16} rx={2} /></G> : null}
      {hasD('ruffle') || hasD('frill') || hasD('lace') ? <Path d={g.scallop} fill="none" stroke={hasD('lace') ? '#F6F1E7' : acc} strokeWidth={hasD('lace') ? 3 : 2.2} /> : null}
      {hasD('lace') ? <Path d={g.neckTrim} fill="none" stroke="#F6F1E7" strokeWidth={3} strokeDasharray="1 3" strokeLinecap="round" /> : null}
      {hasD('embroider') || hasD('bead') || hasD('sequin') || /zari|border/i.test(spec.notes ?? '') ? <Path d={g.hemTrim} fill="none" stroke={spec.colour2 ? acc : '#C9A24B'} strokeWidth={hasD('embroider') ? 4 : 2.4} strokeDasharray={hasD('bead') ? '1 4' : '2 2'} strokeLinecap="round" /> : null}
      {hasD('piping') ? <Path d={g.bodice} fill="none" stroke={acc} strokeWidth={2.4} /> : null}
      {hasD('strap') ? <G stroke={ink} strokeWidth={1.6}><Line x1={CX - 30} y1={g.neckY - 6} x2={CX - 38} y2={g.waistY - 30} /><Line x1={CX + 30} y1={g.neckY - 6} x2={CX + 38} y2={g.waistY - 30} /></G> : null}
      {/sequin/.test(fab) || hasD('sequin') ? <G fill="#fff" opacity={0.7}>{SPARKS.map(([x, y], i) => (y < g.hemY ? <Circle key={i} cx={x} cy={y} r={1.1} /> : null))}</G> : null}
    </Svg>
  );
}

const SPARKS = Array.from({ length: 42 }, (_, i) => [CX - 40 + ((i * 37) % 80), 80 + ((i * 53) % 300)] as const);

function Bow({ x, y, c, ink }: { x: number; y: number; c: string; ink: string }) {
  return (
    <G fill={c} stroke={ink} strokeWidth={0.9}>
      <Path d={`M${x} ${y} L${x - 13} ${y - 8} L${x - 13} ${y + 8} Z`} /><Path d={`M${x} ${y} L${x + 13} ${y - 8} L${x + 13} ${y + 8} Z`} />
      <Path d={`M${x - 2} ${y + 2} L${x - 7} ${y + 18} M${x + 2} ${y + 2} L${x + 7} ${y + 18}`} fill="none" strokeWidth={2} stroke={c} />
      <Circle cx={x} cy={y} r={3} />
    </G>
  );
}

function geometry(s: DesignSpec, side: Side) {
  const gar = (s.garment ?? 'Mini dress').toLowerCase();
  const sil = s.silhouette ?? '';
  const over = sil === 'Oversized' || /oversized/i.test((s.aesthetics ?? []).join(' '));
  const corset = sil === 'Corset fit';
  const top = /top|blouse|shirt|jacket|crop/.test(gar) && !/co-ord/.test(gar);
  const crop = /crop|blouse|lehenga|saree|co-ord/.test(gar);
  const skirtOnly = gar === 'skirt';
  const long = /gown|maxi|anarkali|lehenga|saree/.test(gar);
  const pants = /salwar|co-ord/.test(gar) && /street|athleisure|oversized|cargo/i.test(`${(s.aesthetics ?? []).join(' ')} ${s.notes ?? ''}`) || /salwar/.test(gar);

  const sw = over ? 58 : 46, bw = over ? 52 : 40, ww = over ? 46 : corset ? 27 : 31;
  const waistY = crop ? 148 : gar === 'shirt' ? 236 : top ? (gar === 'jacket' ? 222 : 200) : 165;
  const neck = side === 'back' ? (s.neckline === 'Off-shoulder' || s.neckline === 'Halter' ? s.neckline : 'Back') : s.neckline ?? 'Round neck';
  let neckY = 60;
  let nl = '', shoulders: [number, number] = [sw, 66];
  const nw = 17;
  const L = (x: number, y: number) => `L${x} ${y}`;
  switch (neck) {
    case 'V-neck': nl = `M${CX - nw} 60 L${CX} 104 L${CX + nw} 60`; break;
    case 'Square neck': nl = `M${CX - 22} 60 L${CX - 22} 86 L${CX + 22} 86 L${CX + 22} 60`; break;
    case 'Sweetheart': nl = `M${CX - 26} 66 C${CX - 26} 90 ${CX - 8} 92 ${CX} 84 C${CX + 8} 92 ${CX + 26} 90 ${CX + 26} 66`; break;
    case 'Boat neck': nl = `M${CX - 32} 62 Q${CX} 72 ${CX + 32} 62`; break;
    case 'High neck': nl = `M${CX - 13} 58 L${CX + 13} 58`; neckY = 46; break;
    case 'Halter': nl = `M${CX - 7} 46 L${CX} 74 L${CX + 7} 46`; shoulders = [7, 46]; neckY = 46; break;
    case 'Off-shoulder': nl = `M${CX - 50} 84 Q${CX} 96 ${CX + 50} 84`; shoulders = [54, 84]; neckY = 84; break;
    case 'Back': nl = `M${CX - nw} 60 Q${CX} 66 ${CX + nw} 60`; break;
    default: nl = `M${CX - nw} 60 Q${CX} 82 ${CX + nw} 60`;
  }
  const asym = neck === 'Asymmetric' || s.sleeves === 'One-shoulder' || s.sleeves === 'One long sleeve';
  const [sx, sy] = shoulders;
  let bodice: string;
  if (asym && side === 'front') {
    bodice = `M${CX - 26} 60 L${CX - sw} 66 ${L(CX - bw, 100)} ${L(CX - ww, waistY)} ${L(CX + ww, waistY)} ${L(CX + bw, 100)} L${CX + bw - 4} 92 Q${CX + 6} 78 ${CX - 26} 60 Z`;
  } else if (neck === 'Off-shoulder') {
    bodice = `${nl.replace('M', 'M')} ${L(CX + bw + 4, 104)} ${L(CX + ww, waistY)} ${L(CX - ww, waistY)} ${L(CX - bw - 4, 104)} Z`;
  } else {
    const start = nl.split(' L')[0].split(' Q')[0].split(' C')[0];
    const startX = Number(start.slice(1).split(' ')[0]);
    bodice = `${nl} L${CX + sx} ${sy} ${L(CX + bw, 100)} ${L(CX + ww, waistY)} ${L(CX - ww, waistY)} ${L(CX - bw, 100)} L${CX - sx} ${sy} L${startX} ${start.split(' ')[1]} Z`;
  }
  let collar: string | undefined = neck === 'High neck' ? `M${CX - 13} 44 L${CX + 13} 44 L${CX + 13} 60 L${CX - 13} 60 Z` : undefined;
  if (gar === 'shirt' || gar === 'jacket') collar = `M${CX - 17} 60 L${CX - 4} 80 L${CX - 24} 74 Z M${CX + 17} 60 L${CX + 4} 80 L${CX + 24} 74 Z`;

  // sleeves
  const sl = s.sleeves ?? 'Sleeveless';
  const sleeve = (dir: 1 | -1, kind: string): string | null => {
    const x0 = CX + dir * (neck === 'Off-shoulder' ? bw + 2 : sw), y0 = neck === 'Off-shoulder' ? 88 : 66;
    const ax = CX + dir * bw, ay = 100;
    const X = (dx: number) => x0 + dir * dx;
    switch (kind) {
      case 'Cap sleeve': return `M${x0} ${y0} Q${X(16)} ${y0 + 6} ${X(14)} ${y0 + 24} L${ax} ${ay} Z`;
      case 'Puff sleeve': return `M${x0} ${y0} C${X(30)} ${y0 - 10} ${X(34)} ${y0 + 36} ${X(16)} ${y0 + 44} L${ax} ${ay} Z`;
      case 'Bell sleeve': return `M${x0} ${y0} L${X(16)} ${y0 + 80} Q${X(40)} ${y0 + 150} ${X(4)} ${y0 + 156} L${X(-2)} ${y0 + 84} L${ax} ${ay} Z`;
      case 'Balloon sleeve': return `M${x0} ${y0} C${X(46)} ${y0 + 20} ${X(46)} ${y0 + 140} ${X(18)} ${y0 + 150} L${X(4)} ${y0 + 150} C${X(-2)} ${y0 + 100} ${X(-6)} ${y0 + 60} ${ax} ${ay} Z`;
      case 'Sleeveless': case 'One-shoulder': case 'Off-shoulder': return null;
      default: return `M${x0} ${y0} L${X(26)} ${y0 + 156} L${X(10)} ${y0 + 160} L${ax} ${ay} Z`; // full / mesh / one long / custom
    }
  };
  const sleeves: string[] = [];
  if (sl === 'One long sleeve') { const a = sleeve(-1, 'Full sleeve'); if (a) sleeves.push(a); }
  else if (sl === 'Off-shoulder') { sleeves.push(sleeve(-1, 'Puff sleeve')!, sleeve(1, 'Puff sleeve')!); }
  else for (const d of [-1, 1] as const) { const a = sleeve(d, sl); if (a) sleeves.push(a); }

  // skirt / bottom
  const hemY = top ? waistY : HEM[s.length ?? (long ? 'Floor length' : skirtOnly ? 'Mini' : 'Midi')] ?? 300;
  const flare = sil === 'Bodycon' || sil === 'Mermaid' || sil === 'Corset fit' && hemY < 260 ? 6 : sil === 'Fit and flare' || /lehenga|anarkali/.test(gar) ? 70 : sil === 'A-line' ? 40 : sil === 'Layered' || sil === 'Pleated' ? 52 : over ? 18 : 28;
  const topY = skirtOnly ? 150 : waistY;
  const sw2 = skirtOnly ? 33 : ww;
  const hw = sw2 + flare + (hemY - topY) * 0.08;
  let bottom: string | undefined;
  const legs: string[] = [];
  const tiers: string[] = [], pleats: string[] = [], stitch: string[] = [];
  const asymHem = sil === 'Asymmetric';
  if (!top) {
    if (pants) {
      const ty = crop ? 166 : waistY;
      legs.push(`M${CX - 33} ${ty} L${CX + 33} ${ty} L${CX + 40} 380 L${CX + 6} 380 L${CX} ${ty + 46} L${CX - 6} 380 L${CX - 40} 380 Z`);
    } else {
      const ty = crop && !skirtOnly ? 160 : topY;
      const yL = asymHem ? hemY - 40 : hemY, yR = hemY;
      if (sil === 'Mermaid') bottom = `M${CX - sw2} ${ty} Q${CX - sw2 - 12} ${(ty + hemY) / 2} ${CX - sw2 + 4} ${hemY - 50} Q${CX - sw2 - 30} ${hemY - 10} ${CX - sw2 - 36} ${hemY} L${CX + sw2 + 36} ${hemY} Q${CX + sw2 + 30} ${hemY - 10} ${CX + sw2 - 4} ${hemY - 50} Q${CX + sw2 + 12} ${(ty + hemY) / 2} ${CX + sw2} ${ty} Z`;
      else bottom = `M${CX - sw2} ${ty} Q${CX - sw2 - 6} ${(ty + yL) / 2} ${CX - hw} ${yL} Q${CX} ${Math.max(yL, yR) + 10} ${CX + hw} ${yR} Q${CX + sw2 + 6} ${(ty + yR) / 2} ${CX + sw2} ${ty} Z`;
      if (sil === 'Layered' || /tier|layered/i.test(s.notes ?? '')) for (let i = 1; i < 3; i++) { const y = ty + ((hemY - ty) * i) / 3; const w = sw2 + (hw - sw2) * (i / 3); tiers.push(`M${CX - w} ${y} Q${CX} ${y + 8} ${CX + w} ${y}`); }
      if (sil === 'Pleated' || /lehenga|anarkali/.test(gar) || (s.details ?? []).includes('Pleats')) for (let i = -3; i <= 3; i++) pleats.push(`M${CX + i * (sw2 / 3.4)} ${ty + 4} L${CX + i * (hw / 3.4)} ${hemY - 4}`);
      if (sil === 'Draped') for (let i = 0; i < 3; i++) pleats.push(`M${CX - sw2 + 6} ${ty + 10 + i * 14} Q${CX} ${ty + 40 + i * 30} ${CX + hw - 10} ${hemY - 60 + i * 20}`);
      stitch.push(`M${CX - sw2 + 3} ${ty + 4} L${CX + sw2 - 3} ${ty + 4}`);
    }
  }
  const boning = corset ? [-18, -6, 6, 18].map((dx) => `M${CX + dx} ${neck === 'Sweetheart' ? 90 : 88} L${CX + dx * 0.8} ${waistY - 2}`) : [];
  stitch.push(`M${CX - ww + 3} ${waistY - 3} L${CX + ww - 3} ${waistY - 3}`);

  // saree pallu / lehenga dupatta
  const drape = /saree/.test(gar) && side === 'front' ? `M${CX - 34} 66 L${CX - 10} 62 L${CX + 70} 300 L${CX + 40} 312 Z`
    : /lehenga/.test(gar) && side === 'front' ? `M${CX + 30} 64 Q${CX + 62} 120 ${CX + 64} 300 L${CX + 52} 300 Q${CX + 50} 130 ${CX + 22} 70 Z` : undefined;

  // back
  let backCut: string | undefined, laces: string | undefined, cross: string | undefined;
  if (side === 'back') {
    const b = s.back ?? '';
    if (b === 'Backless') backCut = `M${CX - 26} 72 Q${CX - 30} ${waistY - 8} ${CX} ${waistY - 6} Q${CX + 30} ${waistY - 8} ${CX + 26} 72 Z`;
    if (b === 'Low back') backCut = `M${CX - 20} 64 Q${CX} 136 ${CX + 20} 64 Z`;
    if (b === 'Keyhole back') backCut = `M${CX - 8} 80 Q${CX} 108 ${CX + 8} 80 Q${CX} 72 ${CX - 8} 80 Z`;
    if (b === 'Lace-up back') { backCut = `M${CX - 9} 72 L${CX + 9} 72 L${CX + 5} ${waistY - 4} L${CX - 5} ${waistY - 4} Z`; laces = Array.from({ length: 6 }, (_, i) => { const y = 78 + i * ((waistY - 86) / 6); return `M${CX - 10} ${y} L${CX + 10} ${y + 9} M${CX + 10} ${y} L${CX - 10} ${y + 9}`; }).join(' '); }
    if (b === 'Cross straps') { backCut = `M${CX - 30} 70 L${CX + 30} 70 L${CX + 24} ${waistY - 30} L${CX - 24} ${waistY - 30} Z`; cross = `M${CX - 30} 70 L${CX + 24} ${waistY - 30} M${CX + 30} 70 L${CX - 24} ${waistY - 30}`; }
  }
  const scallop = bottom ? Array.from({ length: 12 }, (_, i) => { const x = CX - hw + (i * 2 * hw) / 12; return `${i === 0 ? 'M' : ''}${x} ${hemY} q${hw / 12} 8 ${(2 * hw) / 12} 0`; }).join(' ') : `M${CX - ww} ${waistY} q8 8 16 0 q8 8 16 0 q8 8 16 0 q8 8 16 0`;
  const hemTrim = bottom ? `M${CX - hw + 3} ${hemY - 5} Q${CX} ${hemY + 5} ${CX + hw - 3} ${hemY - 5}` : `M${CX - ww + 2} ${waistY - 4} L${CX + ww - 2} ${waistY - 4}`;
  return { bodice, collar, sleeves, bottom, legs, tiers, pleats, boning, stitch, drape, backCut, laces, cross, scallop, hemTrim, neckTrim: nl, waistY, waistW: ww, neckY, hemY };
}
