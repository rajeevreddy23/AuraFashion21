import type { Accessory } from './accessories';
import type { MotifPlacement } from './motifs';

/**
 * Shared garment model. The 2D pattern editor, 3D drape studio, fabric lab, avatar rig and
 * strain inspector all read/write THIS structure, so they stay in sync ("CAD Sync").
 * All lengths in cm.
 */

export type GarmentType = 'lehenga' | 'saree' | 'blouse' | 'gown';
export type PartKey = 'front' | 'back' | 'sleeve' | 'skirt' | 'dupatta';

export interface Body {
  height: number;
  bust: number;
  underbust: number;
  waist: number;
  hip: number;
  shoulder: number;
  armLength: number;
  bicep: number;
  heel: number; // heel height in cm
}

export interface Pattern {
  blouseLength: number;
  neckDepthFront: number;
  neckDepthBack: number;
  sleeveLength: number;
  ease: number; // wearing ease added to bust/waist
  armholeEase: number;
  skirtLength: number;
  kaliCount: number; // number of skirt panels
  flare: number; // 0..1 hem fullness
  dupattaLength: number;
  dupattaWidth: number;
  seam: number; // seam allowance
  dartIntake?: number; // blouse front waist dart width, cm (0 = no dart); default 2.4
  dartLength?: number; // dart length from the waist, cm; default 9
  pleats?: number; // box pleats per skirt panel at the waist (0 = none)
  pleatDepth?: number; // fabric folded into each pleat, cm; default 2
}

export interface Fabric {
  name: string;
  sku: string;
  gsm: number;
  thickness: number; // mm
  warpStretch: number; // %
  weftStretch: number; // %
  bending: number; // 0..100
  shear: number; // 0..100
  friction: number; // μ
  particleDistance: number; // mm
  roughness: number;
  metallic: number;
  normalDepth: number;
  opacity: number;
  color: string;
  zari: string;
  embroidery: 'zardozi' | 'mukaish' | 'cutdana' | 'none';
  embellishDensity: number; // 0..100
  /** relief map scanned from a real swatch (64×64 bytes, base64) — drives the 3D surface instead of the weave preset */
  scanHeight?: string;
  /** real size of the scanned swatch square, cm */
  scanTileCm?: number;
}

export type MoodItem = { id: string; kind: 'image' | 'swatch' | 'note'; uri?: string; color?: string; text?: string; tall?: boolean };

export interface Design {
  id: string;
  name: string;
  type: GarmentType;
  version: number;
  updatedAt: number;
  body: Body;
  pattern: Pattern;
  fabrics: Record<'skirt' | 'blouse' | 'dupatta' | 'lining', Fabric>;
  trims: string[];
  motifs: MotifPlacement[]; // small designs (buttis) placed on the garment
  accessories?: Accessory[]; // jewellery, chains, tassels, buttons (simulated in 3D)
  sourceProductId?: string; // when customising a shop dress
  sex?: 'f' | 'm';
  skin?: string;
  avatarStyle?: 'mannequin' | 'human';
  /** realistic avatar hair (3D) */
  hairStyle?: 'bun' | 'long' | 'bob' | 'short';
  hairColor?: string;
  eyeColor?: string;
  pants?: 'straight' | 'palazzo' | 'churidar' | 'salwar' | 'none';
  pantsColor?: string;
  hidden: string[]; // layer ids hidden in 3D
  locked: string[];
  /** named colour stories of the same garment (Colorways); applied by colorways.ts */
  colorways?: Colorway[];
  activeColorway?: string;
  /** user-digitised fabrics kept with the design (Fabric scan) */
  customFabrics?: Fabric[];
  /** free-form pattern pieces + seams drafted in Pattern CAD */
  cad?: import('./cad').CadDoc;
  /** print placement per part: scale, rotation, offset of all-over prints */
  printPlace?: Partial<Record<'skirt' | 'blouse' | 'dupatta', { scale: number; rotate: number; dx: number; dy: number }>>;
  /** custom pose timeline from the Pose studio (used by the render studio's "My pose") */
  poseKeys?: import('./physics/rig').PoseKey[];
  /** topstitch, piping, zip / hooks — shown in 3D and costed in the tech pack */
  construction?: { [K in keyof import('./construction').Construction]?: Partial<import('./construction').Construction[K]> };
  /** mood board: reference photos (small JPEG data URLs), colour swatches and notes */
  moodboard?: MoodItem[];
  /** private copy on the server (needed for paid photoreal renders) */
  serverId?: string;
  serverVersion?: number;
}

export type FabricSlot = 'skirt' | 'blouse' | 'dupatta' | 'lining';
export interface Colorway {
  id: string;
  name: string;
  colors: Record<FabricSlot, string>;
  zari: string;
  pants?: string;
}

export const MEASUREMENT_PRESETS: { id: string; label: string; body: Partial<Body> }[] = [
  { id: 'custom', label: 'Custom (38B)', body: { bust: 96, underbust: 80, waist: 78, hip: 102 } },
  { id: 'petite', label: 'Petite (34A)', body: { bust: 84, underbust: 72, waist: 66, hip: 90, height: 152 } },
  { id: 'bridal', label: 'Bridal Fit (36C)', body: { bust: 88, underbust: 74, waist: 72, hip: 98, height: 165 } },
  { id: 'plus', label: 'Plus (42D)', body: { bust: 108, underbust: 92, waist: 94, hip: 116, height: 163 } },
];

export const BODY_ARCHETYPES = [
  { id: 'hourglass', label: 'Indian Bridal Hourglass', body: { bust: 88, underbust: 74, waist: 72, hip: 98 } },
  { id: 'petite', label: 'Petite', body: { bust: 82, underbust: 70, waist: 66, hip: 88, height: 150 } },
  { id: 'curvy', label: 'Curvy', body: { bust: 100, underbust: 84, waist: 84, hip: 112 } },
  { id: 'athletic', label: 'Athletic', body: { bust: 86, underbust: 76, waist: 74, hip: 92 } },
  { id: 'tall', label: 'Tall Statuesque', body: { height: 178, bust: 90, waist: 74, hip: 100 } },
];

export const MALE_BODY: Partial<Body> = { height: 175, bust: 98, underbust: 92, waist: 84, hip: 98, shoulder: 46, armLength: 50, bicep: 32, heel: 2 };
export const MALE_ARCHETYPES = [
  { id: 'm-regular', label: 'Regular', body: { bust: 98, waist: 84, hip: 98 } },
  { id: 'm-slim', label: 'Slim', body: { bust: 90, waist: 74, hip: 92, shoulder: 43 } },
  { id: 'm-athletic', label: 'Athletic', body: { bust: 104, waist: 80, hip: 98, shoulder: 49, bicep: 36 } },
  { id: 'm-broad', label: 'Broad', body: { bust: 112, waist: 98, hip: 108, shoulder: 50, bicep: 38 } },
];

export const FABRIC_PRESETS: Fabric[] = [
  { name: 'Pure Varanasi Raw Silk Brocade', sku: 'VNS-SLK-882', gsm: 280, thickness: 0.8, warpStretch: 12, weftStretch: 8, bending: 52, shear: 45, friction: 0.42, particleDistance: 5, roughness: 0.28, metallic: 0.65, normalDepth: 0.8, opacity: 100, color: '#9E1B32', zari: '#C9A24D', embroidery: 'zardozi', embellishDensity: 75 },
  { name: 'Organza Net', sku: 'ORG-NET-210', gsm: 45, thickness: 0.2, warpStretch: 4, weftStretch: 4, bending: 18, shear: 30, friction: 0.3, particleDistance: 5, roughness: 0.4, metallic: 0.1, normalDepth: 0.3, opacity: 55, color: '#E9B7C0', zari: '#C9A24D', embroidery: 'mukaish', embellishDensity: 40 },
  { name: 'Silk Velvet', sku: 'VLV-SLK-330', gsm: 330, thickness: 1.4, warpStretch: 6, weftStretch: 5, bending: 70, shear: 55, friction: 0.6, particleDistance: 5, roughness: 0.75, metallic: 0.05, normalDepth: 0.9, opacity: 100, color: '#0B5D3F', zari: '#C9A24D', embroidery: 'zardozi', embellishDensity: 60 },
  { name: 'Georgette', sku: 'GEO-PLY-120', gsm: 70, thickness: 0.3, warpStretch: 10, weftStretch: 10, bending: 12, shear: 25, friction: 0.35, particleDistance: 5, roughness: 0.55, metallic: 0, normalDepth: 0.2, opacity: 90, color: '#B9C9B2', zari: '#D9D9D9', embroidery: 'cutdana', embellishDensity: 30 },
  { name: 'Cotton Lining', sku: 'CTN-LIN-090', gsm: 90, thickness: 0.3, warpStretch: 3, weftStretch: 3, bending: 25, shear: 35, friction: 0.5, particleDistance: 8, roughness: 0.9, metallic: 0, normalDepth: 0.1, opacity: 100, color: '#F2EFEA', zari: '#F2EFEA', embroidery: 'none', embellishDensity: 0 },
  { name: 'Kanchipuram Silk', sku: 'KNC-SLK-310', gsm: 310, thickness: 0.7, warpStretch: 6, weftStretch: 5, bending: 62, shear: 55, friction: 0.4, particleDistance: 5, roughness: 0.25, metallic: 0.55, normalDepth: 0.6, opacity: 100, color: '#6A1B4D', zari: '#D4AF37', embroidery: 'zardozi', embellishDensity: 65 },
  { name: 'Banarasi Katan Silk', sku: 'BNR-KTN-240', gsm: 240, thickness: 0.6, warpStretch: 7, weftStretch: 6, bending: 48, shear: 45, friction: 0.38, particleDistance: 5, roughness: 0.3, metallic: 0.5, normalDepth: 0.6, opacity: 100, color: '#8E1B3A', zari: '#C9A24D', embroidery: 'zardozi', embellishDensity: 55 },
  { name: 'Mulmul Cotton', sku: 'CTN-MUL-110', gsm: 110, thickness: 0.35, warpStretch: 4, weftStretch: 4, bending: 30, shear: 40, friction: 0.55, particleDistance: 5, roughness: 0.88, metallic: 0, normalDepth: 0.2, opacity: 100, color: '#F4EDE1', zari: '#F4EDE1', embroidery: 'none', embellishDensity: 0 },
  { name: 'Handloom Linen', sku: 'LIN-HND-170', gsm: 170, thickness: 0.45, warpStretch: 2, weftStretch: 2, bending: 45, shear: 50, friction: 0.6, particleDistance: 5, roughness: 0.92, metallic: 0, normalDepth: 0.35, opacity: 100, color: '#D9CDB8', zari: '#D9CDB8', embroidery: 'none', embellishDensity: 0 },
  { name: 'Duchess Satin', sku: 'SAT-DCH-190', gsm: 190, thickness: 0.4, warpStretch: 3, weftStretch: 3, bending: 40, shear: 40, friction: 0.2, particleDistance: 5, roughness: 0.18, metallic: 0.15, normalDepth: 0.15, opacity: 100, color: '#E8D7C8', zari: '#E8D7C8', embroidery: 'none', embellishDensity: 0 },
  { name: 'Silk Chiffon', sku: 'CHF-SLK-045', gsm: 45, thickness: 0.15, warpStretch: 8, weftStretch: 8, bending: 6, shear: 20, friction: 0.3, particleDistance: 5, roughness: 0.5, metallic: 0, normalDepth: 0.1, opacity: 70, color: '#F2C6CF', zari: '#D9D9D9', embroidery: 'mukaish', embellishDensity: 20 },
  { name: 'Moss Crepe', sku: 'CRP-MOS-140', gsm: 140, thickness: 0.4, warpStretch: 12, weftStretch: 12, bending: 22, shear: 30, friction: 0.45, particleDistance: 5, roughness: 0.7, metallic: 0, normalDepth: 0.3, opacity: 100, color: '#3E4A6B', zari: '#C9A24D', embroidery: 'cutdana', embellishDensity: 25 },
  { name: 'Tissue Zari', sku: 'TIS-ZRI-090', gsm: 90, thickness: 0.25, warpStretch: 3, weftStretch: 3, bending: 35, shear: 40, friction: 0.25, particleDistance: 5, roughness: 0.22, metallic: 0.85, normalDepth: 0.25, opacity: 85, color: '#D8B56A', zari: '#E8C77A', embroidery: 'none', embellishDensity: 0 },
  { name: 'Bridal Tulle', sku: 'TUL-BRD-030', gsm: 30, thickness: 0.12, warpStretch: 15, weftStretch: 15, bending: 10, shear: 20, friction: 0.3, particleDistance: 5, roughness: 0.6, metallic: 0, normalDepth: 0.2, opacity: 40, color: '#FFF4F6', zari: '#D9D9D9', embroidery: 'mukaish', embellishDensity: 15 },
  { name: 'Chantilly Lace', sku: 'LAC-CHN-090', gsm: 90, thickness: 0.5, warpStretch: 14, weftStretch: 14, bending: 20, shear: 25, friction: 0.4, particleDistance: 5, roughness: 0.6, metallic: 0, normalDepth: 0.6, opacity: 65, color: '#F6F0E6', zari: '#F6F0E6', embroidery: 'none', embellishDensity: 0 },
  { name: 'Indigo Denim', sku: 'DNM-IND-400', gsm: 400, thickness: 0.9, warpStretch: 2, weftStretch: 18, bending: 85, shear: 70, friction: 0.65, particleDistance: 5, roughness: 0.85, metallic: 0, normalDepth: 0.5, opacity: 100, color: '#2C4A7A', zari: '#B88A3E', embroidery: 'none', embellishDensity: 0 },
  { name: 'Merino Wool Suiting', sku: 'WOL-MRN-280', gsm: 280, thickness: 0.7, warpStretch: 6, weftStretch: 6, bending: 60, shear: 55, friction: 0.6, particleDistance: 5, roughness: 0.9, metallic: 0, normalDepth: 0.4, opacity: 100, color: '#4A4A52', zari: '#4A4A52', embroidery: 'none', embellishDensity: 0 },
  { name: 'Lambskin Leather', sku: 'LTH-LMB-700', gsm: 700, thickness: 1.0, warpStretch: 1, weftStretch: 1, bending: 92, shear: 85, friction: 0.7, particleDistance: 5, roughness: 0.45, metallic: 0, normalDepth: 0.5, opacity: 100, color: '#5A3A2A', zari: '#5A3A2A', embroidery: 'none', embellishDensity: 0 },
  { name: 'Polyester Blend', sku: 'PLY-BLN-120', gsm: 120, thickness: 0.3, warpStretch: 8, weftStretch: 8, bending: 28, shear: 35, friction: 0.35, particleDistance: 5, roughness: 0.6, metallic: 0.05, normalDepth: 0.2, opacity: 100, color: '#7A8C9E', zari: '#7A8C9E', embroidery: 'none', embellishDensity: 0 },
  { name: 'Brocade Jacquard', sku: 'BRC-JAC-350', gsm: 350, thickness: 0.9, warpStretch: 4, weftStretch: 4, bending: 75, shear: 65, friction: 0.45, particleDistance: 5, roughness: 0.35, metallic: 0.6, normalDepth: 0.9, opacity: 100, color: '#14324F', zari: '#C9A24D', embroidery: 'zardozi', embellishDensity: 70 },
];

export const COLORWAYS = [
  { name: 'Crimson', hex: '#9E1B32' },
  { name: 'Peacock', hex: '#0F5E6B' },
  { name: 'Rani Pink', hex: '#C2185B' },
  { name: 'Antique Gold', hex: '#B08A3E' },
  { name: 'Emerald', hex: '#0B5D3F' },
  { name: 'Dusty Rose', hex: '#C98C8F' },
];

export const TRIMS = [
  { id: 'zari', name: 'Zari Gold', image: 'trim-zari', color: '#C9A24D' },
  { id: 'sequins', name: 'Sequins Jaal', image: 'trim-sequins', color: '#D8C7A0' },
  { id: 'mirror', name: 'Abhla Mirror', image: 'trim-mirror', color: '#BFD3E0' },
  { id: 'pearls', name: 'Basra Pearls', image: 'trim-pearls', color: '#F3EEE2' },
  { id: 'latkan', name: 'Latkan Tassel', image: 'trim-latkan', color: '#B23A48' },
];

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export function newDesign(type: GarmentType = 'lehenga', name = 'Royal Peacock Bridal Lehenga'): Design {
  return {
    id: 'd' + Date.now().toString(36),
    name,
    type,
    version: 1,
    updatedAt: Date.now(),
    body: { height: 165, bust: 88, underbust: 74, waist: 72, hip: 98, shoulder: 38, armLength: 42, bicep: 26, heel: 8.9 },
    pattern: {
      blouseLength: type === 'gown' ? 38 : 36,
      neckDepthFront: 18.5,
      neckDepthBack: 22,
      sleeveLength: type === 'gown' ? 52 : 14.5,
      ease: 0.6,
      armholeEase: 0.6,
      skirtLength: type === 'blouse' ? 0 : 105,
      kaliCount: type === 'gown' ? 6 : 8,
      flare: type === 'saree' ? 0.35 : 0.7,
      dupattaLength: type === 'saree' ? 550 : 240,
      dupattaWidth: 110,
      seam: 1.5,
    },
    fabrics: {
      skirt: clone(FABRIC_PRESETS[0]),
      blouse: { ...clone(FABRIC_PRESETS[0]), name: 'Raw Silk Sweetheart', embroidery: 'zardozi' },
      dupatta: clone(FABRIC_PRESETS[1]),
      lining: clone(FABRIC_PRESETS[4]),
    },
    trims: ['zari'],
    motifs: [],
    hidden: [],
    locked: ['blouse'],
  };
}

/* ---------------------------------------------------------------- 2D pattern geometry */

export interface Pt { x: number; y: number }
export interface Piece {
  key: PartKey;
  label: string;
  cut: number;
  outline: Pt[]; // closed polygon in cm, origin top-left
  dims: { label: string; value: number; at: Pt }[];
  handles: { id: string; at: Pt; param: keyof Pattern | keyof Body; axis: 'x' | 'y'; scale: number }[];
  /** construction marks inside the piece: dart legs, pleat folds */
  lines?: { a: Pt; b: Pt; kind: 'dart' | 'pleat' }[];
}

/** Sample a quadratic curve. */
function quad(a: Pt, c: Pt, b: Pt, n = 10): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    out.push({
      x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
      y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
    });
  }
  return out;
}

export function buildPieces(d: Design): Piece[] {
  const { body: b, pattern: p } = d;
  const qb = (b.bust + p.ease * 4) / 4; // quarter bust with ease
  const qw = (b.waist + p.ease * 4) / 4;
  const sh = b.shoulder / 2;
  const L = p.blouseLength;
  // the waist line grows with the dart intake (relative to the standard 2.4 cm dart) so the sewn waist stays the same
  const dartHalf = Math.max(0, Math.min(4, p.dartIntake ?? 2.4)) / 2;
  const dartLen = Math.max(4, Math.min(16, p.dartLength ?? 9));
  const armDepth = (b.bust / 8) + 5 + p.armholeEase;

  // Blouse front (half, cut 2 = on fold → shown as half with fold line)
  const nfw = 7;
  const front: Pt[] = [
    { x: 0, y: p.neckDepthFront },
    ...quad({ x: 0, y: p.neckDepthFront }, { x: nfw * 0.9, y: p.neckDepthFront * 0.9 }, { x: nfw, y: 0 }),
    { x: sh + 1.5, y: 4 },
    ...quad({ x: sh + 1.5, y: 4 }, { x: sh - 1, y: armDepth * 0.8 }, { x: qb + 1, y: armDepth }),
    { x: qw + 1.5 + (dartHalf * 2 - 2.4), y: L },
    ...(dartHalf > 0 ? [{ x: qw * 0.55 + dartHalf, y: L }, { x: qw * 0.55, y: L - dartLen }, { x: qw * 0.55 - dartHalf, y: L }] : []),
    { x: 0, y: L + 1.5 },
  ];
  const frontLines: NonNullable<Piece['lines']> = dartHalf > 0
    ? [{ a: { x: qw * 0.55 + dartHalf, y: L }, b: { x: qw * 0.55, y: L - dartLen }, kind: 'dart' }, { a: { x: qw * 0.55 - dartHalf, y: L }, b: { x: qw * 0.55, y: L - dartLen }, kind: 'dart' }]
    : [];
  const back: Pt[] = [
    { x: 0, y: p.neckDepthBack },
    ...quad({ x: 0, y: p.neckDepthBack }, { x: nfw, y: p.neckDepthBack * 0.85 }, { x: nfw, y: 0 }),
    { x: sh + 1, y: 3 },
    ...quad({ x: sh + 1, y: 3 }, { x: sh, y: armDepth * 0.7 }, { x: qb, y: armDepth }),
    { x: qw + 1, y: L - 1 },
    { x: 0, y: L - 1 },
  ];
  const capH = armDepth * 0.6;
  const sw = b.bicep / 2 + 2.5;
  const sleeve: Pt[] = [
    { x: 0, y: capH },
    ...quad({ x: 0, y: capH }, { x: sw * 0.5, y: -capH * 0.35 }, { x: sw * 2, y: capH }),
    { x: sw * 2 - 1.5, y: capH + p.sleeveLength },
    { x: 1.5, y: capH + p.sleeveLength },
  ];
  // Skirt kali panel (one of kaliCount)
  const pleats = Math.max(0, Math.min(4, Math.round(p.pleats ?? 0)));
  const pleatDepth = Math.max(0.5, Math.min(6, p.pleatDepth ?? 2));
  // each box pleat folds 2 × depth of fabric away at the waist
  const waistPanel = (b.waist + 2) / p.kaliCount + pleats * 2 * pleatDepth;
  const hemCirc = (b.hip + 40) * (1 + p.flare * 5);
  const hemPanel = hemCirc / p.kaliCount;
  const sk = p.skirtLength + b.heel * 0.4;
  const skirt: Pt[] = [
    { x: (hemPanel - waistPanel) / 2, y: 0 },
    { x: (hemPanel + waistPanel) / 2, y: 0 },
    { x: hemPanel, y: sk },
    ...quad({ x: hemPanel, y: sk }, { x: hemPanel / 2, y: sk + 2.5 }, { x: 0, y: sk }),
  ];
  const skirtLines: NonNullable<Piece['lines']> = [];
  for (let i = 0; i < pleats; i++) {
    // fold and placement line of each pleat, stitched down 12 cm from the waist
    const cx = (hemPanel - waistPanel) / 2 + (waistPanel * (i + 0.5)) / pleats;
    for (const off of [-pleatDepth, pleatDepth]) skirtLines.push({ a: { x: cx + off / 2, y: 0 }, b: { x: cx + off / 2, y: 12 }, kind: 'pleat' });
  }
  const dScale = 0.25; // dupatta drawn at 1/4 scale so it fits
  const dupatta: Pt[] = [
    { x: 0, y: 0 },
    { x: p.dupattaWidth * dScale, y: 0 },
    { x: p.dupattaWidth * dScale, y: p.dupattaLength * dScale },
    { x: 0, y: p.dupattaLength * dScale },
  ];

  return [
    {
      key: 'front', label: 'Blouse Front', cut: 2, outline: front, lines: frontLines,
      dims: [
        { label: `${(qb * 2).toFixed(1)} cm`, value: qb * 2, at: { x: qb / 2, y: armDepth + 3 } },
        { label: `L ${L.toFixed(1)}`, value: L, at: { x: 1, y: L / 2 + 6 } },
      ],
      handles: [
        { id: 'neck', at: { x: 0, y: p.neckDepthFront }, param: 'neckDepthFront', axis: 'y', scale: 1 },
        { id: 'hem', at: { x: qw / 2, y: L }, param: 'blouseLength', axis: 'y', scale: 1 },
        { id: 'bust', at: { x: qb + 1, y: armDepth }, param: 'bust', axis: 'x', scale: 4 },
        { id: 'waist', at: { x: qw + 1.5, y: L }, param: 'waist', axis: 'x', scale: 4 },
      ],
    },
    {
      key: 'back', label: 'Blouse Back', cut: 2, outline: back,
      dims: [{ label: `${(qb * 2).toFixed(1)} cm`, value: qb * 2, at: { x: qb / 2, y: armDepth + 3 } }],
      handles: [{ id: 'neckB', at: { x: 0, y: p.neckDepthBack }, param: 'neckDepthBack', axis: 'y', scale: 1 }],
    },
    {
      key: 'sleeve', label: 'Sleeve', cut: 2, outline: sleeve,
      dims: [{ label: `${p.sleeveLength.toFixed(1)} cm`, value: p.sleeveLength, at: { x: sw - 3, y: capH + p.sleeveLength / 2 } }],
      handles: [{ id: 'slv', at: { x: sw, y: capH + p.sleeveLength }, param: 'sleeveLength', axis: 'y', scale: 1 }],
    },
    {
      key: 'skirt', label: `Skirt Kali (1 of ${p.kaliCount})`, cut: p.kaliCount, outline: skirt, lines: skirtLines,
      dims: [
        { label: `${sk.toFixed(0)} cm`, value: sk, at: { x: hemPanel / 2 - 4, y: sk / 2 } },
        { label: `Hem ${hemCirc.toFixed(0)} cm`, value: hemCirc, at: { x: hemPanel / 2 - 8, y: sk - 6 } },
      ],
      handles: [
        { id: 'skLen', at: { x: hemPanel / 2, y: sk + 1.2 }, param: 'skirtLength', axis: 'y', scale: 1 },
        { id: 'flare', at: { x: hemPanel, y: sk }, param: 'flare', axis: 'x', scale: 0.02 },
      ],
    },
    {
      key: 'dupatta', label: 'Dupatta (¼ scale)', cut: 1, outline: dupatta,
      dims: [{ label: `${p.dupattaLength} x ${p.dupattaWidth} cm`, value: p.dupattaLength, at: { x: 2, y: (p.dupattaLength * dScale) / 2 } }],
      handles: [{ id: 'dupL', at: { x: (p.dupattaWidth * dScale) / 2, y: p.dupattaLength * dScale }, param: 'dupattaLength', axis: 'y', scale: 4 }],
    },
  ];
}

/* ---------------------------------------------------------------- grading */
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export type Size = (typeof SIZES)[number];
/** grade rule per size step (cm): girths ±4, shoulder ±1.2, bicep ±1.5, lengths ±0.6 */
export const GRADE_RULE = { bust: 4, underbust: 4, waist: 4, hip: 4, shoulder: 1.2, bicep: 1.5, blouseLength: 0.6, skirtLength: 0.6 } as const;

/** the base size of a design (closest standard size to its bust) */
export function baseSize(d: Design): Size {
  const i = Math.round((d.body.bust - 88) / 4) + 2; // 88 cm bust ≈ M
  return SIZES[Math.max(0, Math.min(SIZES.length - 1, i))];
}

/** a copy of the design graded by n size steps (+1 = one size up) */
export function gradeDesign(d: Design, steps: number): Design {
  const g: Design = JSON.parse(JSON.stringify(d));
  const r = GRADE_RULE;
  g.body.bust += r.bust * steps; g.body.underbust += r.underbust * steps; g.body.waist += r.waist * steps; g.body.hip += r.hip * steps;
  g.body.shoulder += r.shoulder * steps; g.body.bicep += r.bicep * steps;
  g.pattern.blouseLength += r.blouseLength * steps; g.pattern.skirtLength += r.skirtLength * steps;
  return g;
}

/** every size from XS to XXL, each with its pieces */
export function gradedRun(d: Design): { size: Size; steps: number; pieces: Piece[] }[] {
  const base = SIZES.indexOf(baseSize(d));
  return SIZES.map((size, i) => ({ size, steps: i - base, pieces: buildPieces(gradeDesign(d, i - base)) }));
}

/** Offset a polygon outward (simple vertex-normal offset) for the seam allowance line. */
export function offsetPolygon(pts: Pt[], d: number): Pt[] {
  const n = pts.length;
  // signed area to know winding
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  const sgn = area > 0 ? -1 : 1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n];
    let nx = -(c.y - a.y), ny = c.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    return { x: p.x + sgn * nx * d, y: p.y + sgn * ny * d };
  });
}

/* ---------------------------------------------------------------- fit & strain */

export interface StrainPoint { id: string; label: string; kpa: number; note: string; fixEase: number }

/**
 * Approximate garment strain (kPa) from the difference between pattern circumference and body,
 * scaled by fabric stiffness. Not FEA — a fast fit heuristic used for the heatmap and the
 * "AI tailor" verdict. Swap with a server solver later if needed.
 */
export function computeStrain(d: Design, motion: 'static' | 'sangeet' | 'walk' | 'mandap' = 'static'): StrainPoint[] {
  const f = d.fabrics.blouse;
  const stiff = 0.6 + f.bending / 100 + (100 - f.warpStretch * 4) / 200;
  const motionK = { static: 1, sangeet: 1.45, walk: 1.15, mandap: 1.3 }[motion];
  const armhole = (d.body.bicep + 14) - ((d.body.bust / 8) + 5 + d.pattern.armholeEase) * 2.05 + 0.5;
  const pts = [
    { id: 'armhole', label: 'Right Armhole', raw: Math.max(0, 1.2 + armhole * 0.45 - d.pattern.armholeEase * 1.2) },
    { id: 'underbust', label: 'Underbust Hook', raw: Math.max(0, 3.6 - d.pattern.ease * 2.5) },
    { id: 'waistband', label: 'Lehenga Waistband', raw: Math.max(0, 2.4 - d.pattern.ease * 1.5) },
    { id: 'skirt', label: `${d.pattern.kaliCount}-Kali Drape`, raw: Math.max(0.5, 2.2 - d.pattern.flare) },
  ];
  return pts.map((p) => {
    const kpa = Math.round(p.raw * 9.5 * stiff * motionK);
    let note = 'Ideal ease';
    let fixEase = 0;
    if (kpa > 45) { note = 'Strain alert: add ease'; fixEase = Math.min(1.5, Math.round(((kpa - 35) / 22) * 10) / 10); }
    else if (kpa > 28) note = 'Snug, optimal support';
    else if (kpa < 6) note = 'Relaxed';
    return { id: p.id, label: p.label, kpa, note, fixEase };
  });
}

export function fitScore(points: StrainPoint[]) {
  const penalty = points.reduce((s, p) => s + Math.max(0, p.kpa - 35) * 0.9, 0);
  return Math.max(40, Math.min(100, Math.round(100 - penalty)));
}

export function strainColor(kpa: number) {
  // 0 → green, 35 → yellow, 70+ → red
  const t = Math.max(0, Math.min(1, kpa / 70));
  const r = Math.round(t < 0.5 ? 60 + t * 2 * 180 : 240);
  const g = Math.round(t < 0.5 ? 170 + t * 2 * 40 : 210 - (t - 0.5) * 2 * 170);
  const b = Math.round(80 - t * 50);
  return `rgb(${r},${g},${b})`;
}

/** Drape coefficient approximation from bending & gsm (0..1, higher = stiffer). */
export const drapeCoefficient = (f: Fabric) =>
  Math.round(Math.min(0.95, Math.max(0.2, 0.25 + f.bending / 160 + f.gsm / 1400)) * 100) / 100;
