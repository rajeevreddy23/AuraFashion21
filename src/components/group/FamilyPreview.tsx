/**
 * A group portrait in the chosen theme: one simple, elegant figure per person, standing together.
 * Adults are full height, children smaller, babies smallest. Each outfit is drawn in the theme's
 * main colour with its accent on borders, dupattas, stoles and buttons.
 */
import React from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { Member, Outfit, Theme } from '@/data/groupThemes';

const SKIN = ['#C98E6B', '#E0AC8A', '#B57C5B', '#D99E7C', '#A86F4F', '#EBC0A0'];
const HAIR = '#2B1D17';
const BOX_W = 80;
const BOX_H = 200;
const SCALE: Record<Member['age'], number> = { woman: 1, man: 1.04, girl: 0.74, boy: 0.74, baby: 0.5 };

type Shape = 'long' | 'kurta' | 'coat' | 'jacket' | 'shirt' | 'frock' | 'romper';
const SHAPE: Record<Outfit, Shape> = {
  saree: 'long', lehenga: 'long', anarkali: 'long', gown: 'long', kids_lehenga: 'long',
  kurti_set: 'kurta', kurta_pyjama: 'kurta', kids_kurta: 'kurta',
  sherwani: 'coat', nehru_set: 'jacket', shirt_trouser: 'shirt', frock: 'frock', romper: 'romper',
};

/** darken a #rrggbb colour by k (0..1) */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * (1 - k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function Figure({ m, theme, i }: { m: Member; theme: Theme; i: number }) {
  const skin = SKIN[i % SKIN.length];
  const shape = SHAPE[m.outfit];
  const female = m.age === 'woman' || m.age === 'girl';
  const main = theme.main;
  const acc = theme.accent;
  const light = theme.light;
  const outline = shade(main, 0.35);
  const parts: React.ReactNode[] = [];

  // legs / pants first (behind the garment)
  if (shape === 'kurta' || shape === 'coat' || shape === 'jacket' || shape === 'shirt') {
    const pant = shape === 'shirt' ? shade(main, 0.45) : light;
    parts.push(<Path key="legs" d="M30 120 L28 194 L38 194 L40 134 L42 194 L52 194 L50 120 Z" fill={pant} stroke={shade(pant, 0.25)} strokeWidth={0.6} />);
  }
  if (shape === 'frock') parts.push(<Rect key="legs" x={33} y={130} width={5} height={64} rx={2} fill={skin} />, <Rect key="legs2" x={42} y={130} width={5} height={64} rx={2} fill={skin} />);

  // arms (skin, behind the torso)
  const armTop = 40;
  parts.push(<Path key="arms" d={`M24 ${armTop} Q18 70 20 102 L25 102 Q24 72 29 ${armTop + 6} Z M56 ${armTop} Q62 70 60 102 L55 102 Q56 72 51 ${armTop + 6} Z`} fill={shape === 'coat' || shape === 'shirt' || shape === 'jacket' ? main : skin} />);
  parts.push(<Circle key="h1" cx={22.5} cy={104} r={3} fill={skin} />, <Circle key="h2" cx={57.5} cy={104} r={3} fill={skin} />);

  // garment
  if (shape === 'long') {
    parts.push(<Path key="skirt" d="M31 76 L14 190 Q40 197 66 190 L49 76 Z" fill={main} stroke={outline} strokeWidth={0.8} />);
    parts.push(<Path key="border" d="M15.5 183 Q40 190 64.5 183 L66 190 Q40 197 14 190 Z" fill={acc} />);
    parts.push(<Path key="bodice" d="M27 38 Q40 34 53 38 L50 78 L30 78 Z" fill={main} stroke={outline} strokeWidth={0.8} />);
    parts.push(<Rect key="waist" x={29} y={74} width={22} height={4} fill={acc} />);
    if (m.outfit === 'saree' || m.outfit === 'lehenga' || m.outfit === 'kids_lehenga') {
      parts.push(<Path key="dupatta" d="M50 38 L56 40 L30 120 L22 116 Z" fill={acc} opacity={0.85} />);
    }
  } else if (shape === 'kurta') {
    parts.push(<Path key="kurta" d="M27 38 Q40 34 53 38 L56 128 Q40 132 24 128 Z" fill={main} stroke={outline} strokeWidth={0.8} />);
    parts.push(<Line key="placket" x1={40} y1={38} x2={40} y2={62} stroke={acc} strokeWidth={1.6} />);
    parts.push(<Path key="hem" d="M24.5 122 Q40 126 55.5 122 L56 128 Q40 132 24 128 Z" fill={acc} />);
    if (female) parts.push(<Path key="dupatta" d="M50 38 L56 40 L30 112 L23 108 Z" fill={acc} opacity={0.8} />);
  } else if (shape === 'coat') {
    parts.push(<Path key="coat" d="M26 38 Q40 34 54 38 L57 150 Q40 154 23 150 Z" fill={main} stroke={outline} strokeWidth={0.8} />);
    for (let k = 0; k < 6; k++) parts.push(<Circle key={'b' + k} cx={40} cy={46 + k * 12} r={1.4} fill={acc} />);
    parts.push(<Path key="stole" d="M27 40 L33 38 L36 120 L30 122 Z" fill={acc} opacity={0.9} />);
    parts.push(<Rect key="collar" x={35} y={35} width={10} height={5} rx={2} fill={acc} />);
  } else if (shape === 'jacket') {
    parts.push(<Path key="kurta" d="M27 38 Q40 34 53 38 L56 128 Q40 132 24 128 Z" fill={light} stroke={shade(light, 0.2)} strokeWidth={0.8} />);
    parts.push(<Path key="vest" d="M29 40 L38 40 L38 98 L27 96 Z M42 40 L51 40 L53 96 L42 98 Z" fill={main} stroke={outline} strokeWidth={0.6} />);
    for (let k = 0; k < 4; k++) parts.push(<Circle key={'b' + k} cx={41} cy={50 + k * 12} r={1.3} fill={acc} />);
  } else if (shape === 'shirt') {
    parts.push(<Path key="shirt" d="M27 38 Q40 34 53 38 L54 104 Q40 107 26 104 Z" fill={main} stroke={outline} strokeWidth={0.8} />);
    parts.push(<Path key="collar" d="M34 36 L40 44 L46 36 Z" fill={acc} />);
    parts.push(<Rect key="belt" x={27} y={102} width={26} height={4} fill={shade(main, 0.55)} />);
  } else if (shape === 'frock') {
    parts.push(<Path key="frock" d="M30 40 Q40 36 50 40 L49 76 L62 132 Q40 140 18 132 L31 76 Z" fill={main} stroke={outline} strokeWidth={0.8} />);
    parts.push(<Path key="hem" d="M19.5 126 Q40 133 60.5 126 L62 132 Q40 140 18 132 Z" fill={acc} />);
    parts.push(<Rect key="sash" x={30} y={72} width={20} height={5} rx={2} fill={acc} />);
  } else {
    parts.push(<Path key="romper" d="M26 40 Q40 34 54 40 L58 150 Q48 158 40 150 Q32 158 22 150 Z" fill={main} stroke={outline} strokeWidth={0.8} />);
    parts.push(<Path key="collar" d="M33 38 Q40 48 47 38 Z" fill={acc} />);
    parts.push(<Rect key="f1" x={24} y={148} width={14} height={8} rx={4} fill={light} />, <Rect key="f2" x={42} y={148} width={14} height={8} rx={4} fill={light} />);
  }

  // feet
  if (shape !== 'romper') parts.push(<Ellipse key="f1" cx={32} cy={195} rx={6} ry={2.4} fill={shade(main, 0.6)} />, <Ellipse key="f2" cx={48} cy={195} rx={6} ry={2.4} fill={shade(main, 0.6)} />);

  // neck, head, hair
  parts.push(<Rect key="neck" x={36.5} y={28} width={7} height={10} rx={3} fill={skin} />);
  parts.push(<Circle key="head" cx={40} cy={20} r={11} fill={skin} />);
  if (female) {
    parts.push(<Path key="hair" d="M29 21 Q28 7 40 7 Q52 7 51 21 Q48 13 40 13 Q32 13 29 21 Z" fill={HAIR} />);
    parts.push(<Circle key="bun" cx={40} cy={6} r={5} fill={HAIR} />);
    if (m.age === 'woman') parts.push(<Circle key="bindi" cx={40} cy={16} r={0.9} fill="#B3122E" />);
  } else if (m.age !== 'baby') {
    parts.push(<Path key="hair" d="M29 19 Q29 8 40 8 Q51 8 51 19 Q48 12 40 12.5 Q32 12 29 19 Z" fill={HAIR} />);
  } else {
    parts.push(<Path key="hair" d="M33 12 Q40 7 47 12 Q40 10 33 12 Z" fill={HAIR} />);
  }
  return <G>{parts}</G>;
}

/** draws the group standing together; height decides the drawing size, width follows */
export default function FamilyPreview({ members, theme, height = 220, mode = 'match' }: { members: Member[]; theme: Theme; height?: number; mode?: 'match' | 'coordinate' }) {
  // coordinated: every second person wears the soft shade with the main colour as accent
  const look = (i: number): Theme => (mode === 'coordinate' && i % 2 === 1 ? { ...theme, main: theme.light === '#FFFFFF' ? theme.accent : theme.light, accent: theme.main, light: theme.light } : theme);
  const list = members.length ? members : [];
  const gap = -8; // a little overlap, like a group photo
  const widths = list.map((m) => BOX_W * SCALE[m.age]);
  const total = Math.max(BOX_W, widths.reduce((s, w) => s + w + gap, -gap));
  const vbW = total + 20;
  const vbH = BOX_H + 16;
  let x = 10;
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${vbW} ${vbH}`} preserveAspectRatio="xMidYMax meet">
      <Ellipse cx={vbW / 2} cy={BOX_H + 6} rx={vbW / 2 - 4} ry={7} fill="#000" opacity={0.08} />
      {list.map((m, i) => {
        const s = SCALE[m.age];
        const el = (
          <G key={m.id} transform={`translate(${x} ${BOX_H + 4 - BOX_H * s}) scale(${s})`}>
            <Figure m={m} theme={look(i)} i={i} />
          </G>
        );
        x += widths[i] + gap;
        return el;
      })}
    </Svg>
  );
}
