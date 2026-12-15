/**
 * Render Studio settings: lighting rigs, camera and stage for the live 3D view.
 * The default rig is a photo-real softbox (strong key, low ambient, seamless floor), so screens that pass no
 * `render` prop get the realistic look too.
 */

export interface LightSpec {
  position: [number, number, number];
  intensity: number;
  color: string;
  shadow?: boolean;
}

export interface LightRig {
  id: string;
  label: string;
  note: string;
  ambient: { sky: string; ground: string; intensity: number };
  lights: LightSpec[];
  background: string;
  floor: 'grid' | 'plain' | 'none';
  shadowOpacity: number;
}

export interface RenderSettings {
  rig: string; // LightRig id
  exposure: number; // tone-mapping exposure, 0.4..2
  fov: number; // camera field of view, degrees
  zoom: number; // 0.6 (far) .. 1.8 (close)
  height: number; // camera height offset, m (-0.5..0.6)
  turntable: number; // turns per minute while the view is '360' (0 = default speed)
  background?: string; // overrides the rig's background
  floor?: LightRig['floor'];
  keyAngle: number; // rotates the key light around the figure, degrees
}

export const DEFAULT_RENDER: RenderSettings = { rig: 'softbox', exposure: 1.05, fov: 36, zoom: 1, height: 0, turntable: 0, keyAngle: 0 };

export const LIGHT_RIGS: LightRig[] = [
  {
    id: 'softbox', label: 'Studio softbox', note: 'Neutral three-point light with soft shadows', background: '#E9E6E1', floor: 'plain', shadowOpacity: 0.3,
    ambient: { sky: '#fffaf3', ground: '#b9b1a6', intensity: 0.3 },
    lights: [
      { position: [2.2, 4.2, 3], intensity: 1.9, color: '#fff7ec', shadow: true },
      { position: [-3, 2, 1.5], intensity: 0.45, color: '#eef2ff' },
      { position: [0, 1.2, 4], intensity: 0.25, color: '#ffffff' },
      { position: [0, 3, -4], intensity: 0.9, color: '#fff0e0' },
    ],
  },
  {
    id: 'atelier', label: 'Photo studio', note: 'Realistic photo-studio light: big soft key, warm bounce, bright rim, seamless floor', background: '#E6E2DB', floor: 'plain', shadowOpacity: 0.32,
    ambient: { sky: '#fffaf3', ground: '#cfc6b8', intensity: 0.42 },
    lights: [
      { position: [2.4, 3.6, 3.2], intensity: 1.45, color: '#fff6ea', shadow: true },
      { position: [-3.2, 1.8, 2.2], intensity: 0.42, color: '#f3f5ff' },
      { position: [0, 0.4, 3.5], intensity: 0.22, color: '#ffe9d4' },
      { position: [-1.6, 3.2, -3.6], intensity: 1.05, color: '#ffffff' },
      { position: [1.8, 2.6, -3.4], intensity: 0.7, color: '#fff1e2' },
    ],
  },
  {
    id: 'catalogue', label: 'E-commerce white', note: 'Bright, even, almost shadowless — for product listings', background: '#FFFFFF', floor: 'none', shadowOpacity: 0.12,
    ambient: { sky: '#ffffff', ground: '#f4f4f4', intensity: 0.85 },
    lights: [
      { position: [0, 3.5, 4], intensity: 1.0, color: '#ffffff', shadow: true },
      { position: [-3, 2, 2], intensity: 0.6, color: '#ffffff' },
      { position: [3, 2, 2], intensity: 0.6, color: '#ffffff' },
      { position: [0, 2.5, -3.5], intensity: 0.5, color: '#ffffff' },
    ],
  },
  {
    id: 'golden', label: 'Golden hour', note: 'Warm low sun from the side — bridal and festive shoots', background: '#E9D8C2', floor: 'plain', shadowOpacity: 0.3,
    ambient: { sky: '#ffe2b8', ground: '#8a6a4a', intensity: 0.45 },
    lights: [
      { position: [3.5, 1.6, 1.5], intensity: 1.6, color: '#ffb769', shadow: true },
      { position: [-3, 2, 2], intensity: 0.3, color: '#b9c8ff' },
      { position: [0, 2.5, -4], intensity: 0.9, color: '#ffcf8a' },
    ],
  },
  {
    id: 'runway', label: 'Runway spot', note: 'Hard top spot on a dark stage', background: '#1A1A1E', floor: 'plain', shadowOpacity: 0.45,
    ambient: { sky: '#3a3a46', ground: '#101014', intensity: 0.25 },
    lights: [
      { position: [0, 5, 1.6], intensity: 2.0, color: '#ffffff', shadow: true },
      { position: [-2.5, 1.5, -2.5], intensity: 0.9, color: '#9fb4ff' },
      { position: [2.5, 1.5, -2.5], intensity: 0.9, color: '#ffb0d0' },
    ],
  },
  {
    id: 'daylight', label: 'Overcast daylight', note: 'Cool, diffuse outdoor light — shows true fabric colour', background: '#DDE3E8', floor: 'plain', shadowOpacity: 0.16,
    ambient: { sky: '#e8f0ff', ground: '#b9b2a6', intensity: 0.8 },
    lights: [
      { position: [1, 5, 2], intensity: 0.9, color: '#f2f6ff', shadow: true },
      { position: [-3, 2, 1], intensity: 0.35, color: '#ffffff' },
    ],
  },
  {
    id: 'rembrandt', label: 'Editorial dramatic', note: 'One strong key at 45° with deep shadows', background: '#2B2622', floor: 'plain', shadowOpacity: 0.5,
    ambient: { sky: '#4a4036', ground: '#120f0c', intensity: 0.18 },
    lights: [
      { position: [2.8, 3.2, 2.2], intensity: 1.9, color: '#fff1dc', shadow: true },
      { position: [-1.5, 2.4, -3], intensity: 0.6, color: '#d8c4ff' },
    ],
  },
];

export const rigOf = (id: string) => LIGHT_RIGS.find((r) => r.id === id) ?? LIGHT_RIGS[0];

export const BACKDROPS = ['#EDEBE6', '#FFFFFF', '#F6EFE6', '#E9D8C2', '#DDE3E8', '#C9D6C3', '#F2C6CF', '#2B2622', '#1A1A1E', '#0F2A3A'];

/** rotates a light position around the vertical axis by `deg` degrees */
export function rotateY([x, y, z]: [number, number, number], deg: number): [number, number, number] {
  if (!deg) return [x, y, z];
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, y, -x * s + z * c];
}

/** camera position for a viewport aspect ratio and the render settings (figure framed at 0.82 m) */
export function cameraFor(aspect: number, r: Pick<RenderSettings, 'zoom' | 'height'>): { pos: [number, number, number]; look: [number, number, number] } {
  const base = aspect < 0.8 ? 5.0 : 4.3;
  const dist = base / Math.max(0.4, Math.min(2.5, r.zoom || 1));
  return { pos: [0, 0.95 + (r.height || 0), dist], look: [0, 0.82 + (r.height || 0) * 0.6, 0] };
}

export const CAMERA_SHOTS: { id: string; label: string; zoom: number; height: number; fov: number }[] = [
  { id: 'full', label: 'Full length', zoom: 1, height: 0, fov: 36 },
  { id: 'three-q', label: 'Three-quarter', zoom: 1.35, height: 0.2, fov: 34 },
  { id: 'bodice', label: 'Bodice close-up', zoom: 2.1, height: 0.5, fov: 30 },
  { id: 'hem', label: 'Hem & border', zoom: 1.9, height: -0.45, fov: 32 },
  { id: 'wide', label: 'Wide (runway)', zoom: 0.75, height: 0.05, fov: 42 },
];
