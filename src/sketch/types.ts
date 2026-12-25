/**
 * 2D Fashion Design Studio — document model.
 * A sketch has a FRONT and a BACK view. Each view has:
 *   - a parametric garment (template + components) that the studio draws for you, and
 *   - free drawing layers (pen, brush, shapes, decorative stamps) on top.
 * Coordinates are canvas units on a 600 x 800 artboard (portrait fashion croquis).
 */
export const ART_W = 600;
export const ART_H = 800;

export type Tool = 'select' | 'pen' | 'brush' | 'eraser' | 'line' | 'curve' | 'rect' | 'ellipse' | 'pan';

export type TemplateId =
  | 'saree' | 'lehenga' | 'kurti' | 'salwar' | 'anarkali' | 'gown' | 'western' | 'shirt' | 'trousers' | 'skirt'
  | 'crop_top' | 'coord' | 'coord_pants' | 'bodycon' | 'jumpsuit' | 'custom'
  | 'hoodie' | 'tee_oversized' | 'cargo' | 'wide_jeans' | 'corset' | 'jacket' | 'mini_skirt' | 'slip_dress';

/** Separately designable pieces of a garment. */
export type PartKey = 'top' | 'sleeves' | 'collar' | 'bottom' | 'dupatta' | 'border';
/** Per-part overrides: any piece can have its own colour, print, print colour and fabric. */
export interface PartLook { colour?: string; pattern?: PatternFill; accent?: string; fabric?: FabricTexture; printScale?: number }

export type Neckline = 'round' | 'v' | 'sweetheart' | 'boat' | 'square' | 'high' | 'halter' | 'deep_u' | 'keyhole' | 'closed';
export type Sleeve = 'none' | 'cap' | 'short' | 'elbow' | 'three_quarter' | 'full' | 'puff' | 'bell' | 'cold_shoulder';
export type Collar = 'none' | 'mandarin' | 'peter_pan' | 'shirt' | 'shawl';
export type Waistline = 'empire' | 'natural' | 'drop' | 'low';
export type SkirtShape = 'a_line' | 'flared' | 'straight' | 'mermaid' | 'ball' | 'pleated' | 'tiered';
export type Length = 'crop' | 'hip' | 'knee' | 'midi' | 'ankle' | 'floor';
export type Border = 'none' | 'thin' | 'broad' | 'double' | 'scallop';
export type Embroidery = 'none' | 'butti' | 'yoke' | 'all_over' | 'hem_band';
export type PatternFill = 'solid' | 'stripes' | 'checks' | 'polka' | 'butti' | 'paisley' | 'floral' | 'ikat'
  | 'chevron' | 'leheriya' | 'bandhani' | 'houndstooth' | 'temple' | 'geometric' | 'kalamkari' | 'pinstripe'
  /** a seamless print from the print library (heroPrints.ts), e.g. 'hp:moroccan' */
  | `hp:${string}`;
export type FabricTexture = 'silk' | 'cotton' | 'velvet' | 'georgette' | 'net' | 'brocade' | 'denim' | 'linen'
  | 'chiffon' | 'organza' | 'satin' | 'crepe' | 'chanderi' | 'khadi';
export type PantStyle = 'straight' | 'palazzo' | 'churidar' | 'salwar';

export interface GarmentSpec {
  template: TemplateId;
  neckline: Neckline;
  sleeve: Sleeve;
  collar: Collar;
  waistline: Waistline;
  skirt: SkirtShape;
  length: Length;
  pants: PantStyle;
  border: Border;
  embroidery: Embroidery;
  pattern: PatternFill;
  fabric: FabricTexture;
  colour: string; // main fabric
  colour2: string; // border / pants / blouse
  accent: string; // embroidery / motifs
  dupatta: boolean;
  /** print size: 0.6 small, 1 medium, 1.6 large */
  printScale?: number;
  /** Gen-Z street garments: fit (oversized / regular / boxy) and cut (e.g. zip_up, parachute, barrel) */
  fit?: 'oversized' | 'regular' | 'boxy';
  cut?: string;
  /** per-part looks (top, sleeves, bottom, dupatta, border, collar) — falls back to the garment-wide values */
  looks?: Partial<Record<PartKey, PartLook>>;
  /** CLO-style pattern data: numeric adjustments (cm), per-piece looks, piece placement and internal lines */
  patternAdj?: PatternAdj;
  pieceLooks?: Record<string, PartLook>;
  piecePlace?: Record<string, PiecePlace>;
  pieceHidden?: string[];
  patternLines?: PatternLine[];
  fabricWidth?: number; // cm, cutting layout width
}

export interface PatternAdj {
  bodiceLen?: number;
  sleeveLen?: number;
  skirtLen?: number;
  pantsLen?: number;
  flare?: number; // 0..1
  panels?: number;
  ease?: number;
  dupattaLen?: number;
}
/** placement on the cutting sheet, in cm; r = rotation in degrees */
export interface PiecePlace { x: number; y: number; r: 0 | 90 | 180 | 270 }
export type PatternLineKind = 'line' | 'stitch' | 'fold';
/** internal line drawn on a piece, points in the piece's own cm coordinates */
export interface PatternLine { id: string; piece: string; pts: number[]; colour: string; kind: PatternLineKind }

export interface Xform { tx: number; ty: number; sx: number; sy: number; rot: number }
export const IDENTITY: Xform = { tx: 0, ty: 0, sx: 1, sy: 1, rot: 0 };

export type ShapeKind = 'path' | 'line' | 'curve' | 'rect' | 'ellipse' | 'stamp';
export interface Shape {
  id: string;
  kind: ShapeKind;
  /** path/line/curve: SVG path data in artboard units. rect/ellipse/stamp: drawn from the box. */
  d?: string;
  box: { x: number; y: number; w: number; h: number }; // untransformed bounds
  ctrl?: { x: number; y: number }; // curve control point
  pts?: number[]; // curve end points [x1, y1, x2, y2]
  stamp?: string; // motif id for decorative stamps
  stroke: string;
  width: number;
  fill: string; // 'none' or colour
  opacity: number;
  xf: Xform;
  /** the garment part this was drawn on (2D parts studio): it is clipped to that part's outline when combined */
  part?: PartKey;
}

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  shapes: Shape[];
  erase: { d: string; width: number }[]; // eraser strokes cut this layer only
}

export interface SketchView {
  garment: GarmentSpec;
  showGarment: boolean;
  layers: Layer[];
  /** model shown behind the garment: shaded female / male figure (default female) */
  figure?: 'female' | 'male' | 'none';
  skin?: string;
}

export interface SketchDoc {
  id: string;
  name: string;
  serverId?: string; // id on the backend once synced
  /** garment picked in the 2D parts studio (partsPlan GARMENTS id) */
  kind?: string;
  version?: number;
  views: { front: SketchView; back: SketchView };
  /** results of realistic generation, newest first */
  renders: { view: 'front' | 'back'; assetId?: string; uri: string; at: number; saved?: boolean }[];
  /** tailor's sheet: size, body and garment measurements (cm) and notes for the boutique */
  spec?: DesignSpec;
  updatedAt: number;
}

export interface DesignSpec {
  size?: string;
  measures?: Record<string, number>;
  notes?: string;
  lining?: boolean;
  work?: string; // hand work: zari, mirror, aari, sequins, none
}
