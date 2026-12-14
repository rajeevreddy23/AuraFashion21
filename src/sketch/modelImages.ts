/** Rendered realistic models for the 2D canvas (tools/human/render.ts: real human anatomy, face, hair and skin). One body and one arms layer per view and tone. */
/* eslint-disable @typescript-eslint/no-require-imports */
export type ModelKey = `${'female' | 'male'}-${'front' | 'back'}-${string}`;
export const MODEL_IMAGES: Record<string, { body: number; arms: number }> = {
  'female-front-e9e6e2': { body: require('../../assets/models/female-front-e9e6e2.webp'), arms: require('../../assets/models/female-front-e9e6e2-arms.webp') },
  'female-front-f3d2b8': { body: require('../../assets/models/female-front-f3d2b8.webp'), arms: require('../../assets/models/female-front-f3d2b8-arms.webp') },
  'female-front-e5b58e': { body: require('../../assets/models/female-front-e5b58e.webp'), arms: require('../../assets/models/female-front-e5b58e-arms.webp') },
  'female-front-c98f63': { body: require('../../assets/models/female-front-c98f63.webp'), arms: require('../../assets/models/female-front-c98f63-arms.webp') },
  'female-front-9c6a45': { body: require('../../assets/models/female-front-9c6a45.webp'), arms: require('../../assets/models/female-front-9c6a45-arms.webp') },
  'female-front-6f4730': { body: require('../../assets/models/female-front-6f4730.webp'), arms: require('../../assets/models/female-front-6f4730-arms.webp') },
  'female-back-e9e6e2': { body: require('../../assets/models/female-back-e9e6e2.webp'), arms: require('../../assets/models/female-back-e9e6e2-arms.webp') },
  'female-back-f3d2b8': { body: require('../../assets/models/female-back-f3d2b8.webp'), arms: require('../../assets/models/female-back-f3d2b8-arms.webp') },
  'female-back-e5b58e': { body: require('../../assets/models/female-back-e5b58e.webp'), arms: require('../../assets/models/female-back-e5b58e-arms.webp') },
  'female-back-c98f63': { body: require('../../assets/models/female-back-c98f63.webp'), arms: require('../../assets/models/female-back-c98f63-arms.webp') },
  'female-back-9c6a45': { body: require('../../assets/models/female-back-9c6a45.webp'), arms: require('../../assets/models/female-back-9c6a45-arms.webp') },
  'female-back-6f4730': { body: require('../../assets/models/female-back-6f4730.webp'), arms: require('../../assets/models/female-back-6f4730-arms.webp') },
  'male-front-e9e6e2': { body: require('../../assets/models/male-front-e9e6e2.webp'), arms: require('../../assets/models/male-front-e9e6e2-arms.webp') },
  'male-front-f3d2b8': { body: require('../../assets/models/male-front-f3d2b8.webp'), arms: require('../../assets/models/male-front-f3d2b8-arms.webp') },
  'male-front-e5b58e': { body: require('../../assets/models/male-front-e5b58e.webp'), arms: require('../../assets/models/male-front-e5b58e-arms.webp') },
  'male-front-c98f63': { body: require('../../assets/models/male-front-c98f63.webp'), arms: require('../../assets/models/male-front-c98f63-arms.webp') },
  'male-front-9c6a45': { body: require('../../assets/models/male-front-9c6a45.webp'), arms: require('../../assets/models/male-front-9c6a45-arms.webp') },
  'male-front-6f4730': { body: require('../../assets/models/male-front-6f4730.webp'), arms: require('../../assets/models/male-front-6f4730-arms.webp') },
  'male-back-e9e6e2': { body: require('../../assets/models/male-back-e9e6e2.webp'), arms: require('../../assets/models/male-back-e9e6e2-arms.webp') },
  'male-back-f3d2b8': { body: require('../../assets/models/male-back-f3d2b8.webp'), arms: require('../../assets/models/male-back-f3d2b8-arms.webp') },
  'male-back-e5b58e': { body: require('../../assets/models/male-back-e5b58e.webp'), arms: require('../../assets/models/male-back-e5b58e-arms.webp') },
  'male-back-c98f63': { body: require('../../assets/models/male-back-c98f63.webp'), arms: require('../../assets/models/male-back-c98f63-arms.webp') },
  'male-back-9c6a45': { body: require('../../assets/models/male-back-9c6a45.webp'), arms: require('../../assets/models/male-back-9c6a45-arms.webp') },
  'male-back-6f4730': { body: require('../../assets/models/male-back-6f4730.webp'), arms: require('../../assets/models/male-back-6f4730-arms.webp') },
};

const TONES = ['e9e6e2', 'f3d2b8', 'e5b58e', 'c98f63', '9c6a45', '6f4730'];
const rgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));

/** nearest rendered tone, so designs saved with an older or custom skin colour still get the realistic model */
export function nearestTone(skin: string): string {
  const h = skin.replace('#', '').toLowerCase();
  if (!/^[0-9a-f]{6}$/.test(h)) return TONES[0];
  if (TONES.includes(h)) return h;
  const [r, g, b] = rgb(h);
  let best = TONES[0], bd = Infinity;
  for (const t of TONES) {
    const [r2, g2, b2] = rgb(t);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

/** the rendered model for a figure (front or back, nearest skin tone) */
export function modelImage(kind: 'female' | 'male', back: boolean, skin: string) {
  return MODEL_IMAGES[`${kind}-${back ? 'back' : 'front'}-${nearestTone(skin)}`] ?? null;
}
