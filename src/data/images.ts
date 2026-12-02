import type { ImageSourcePropType } from 'react-native';
import { PLACE_PHOTOS, unsplash } from './photos';

/**
 * IMAGE REGISTRY — add your images here.
 *
 * 1. Put the file in  assets/images/  (jpg / png / webp).
 * 2. Replace `undefined` with  require('../../assets/images/<file>.jpg')
 *    e.g.  'peach-organza-saree': require('../../assets/images/peach-organza-saree.jpg'),
 *
 * Until an image is added, the app shows a styled placeholder with the same size and
 * aspect ratio as the Stitch design, so layouts never break.
 * Product images loaded from your API (a https:// url) are used automatically.
 */
export const IMAGES: Record<string, ImageSourcePropType | undefined> = {
  // brand
  logo: undefined,
  'hero-bridal': undefined,
  'avatar-user': undefined,

  // categories
  'cat-sarees': undefined,
  'cat-lehenga': undefined,
  'cat-kurtis': undefined,
  'cat-blouses': undefined,
  'cat-gowns': undefined,

  // products
  'peach-organza-saree': undefined,
  'emerald-bridal-lehenga': undefined,
  'ivory-anarkali-set': undefined,
  'designer-saree': undefined,
  'party-gown': undefined,
  'silk-saree': undefined,
  'embroidered-lehenga': undefined,
  'dusty-rose-lehenga': undefined,
  'royal-zari-lehenga': undefined,
  'crimson-zardozi-lehenga': undefined,
  'mint-organza-choli': undefined,

  // design variants (one photo per design of a dress — the try-on uses this image)
  'p1-peach': undefined,
  'p1-mint': undefined,
  'p1-lilac': undefined,
  'p2-emerald': undefined,
  'p2-wine': undefined,
  'p2-navy': undefined,
  'p2-ivory': undefined,
  'p3-ivory': undefined,
  'p3-blush': undefined,
  'p5-rose': undefined,
  'p5-crimson': undefined,
  'p5-teal': undefined,
  'p5-gold': undefined,
  'p8-sage': undefined,
  'p8-rani': undefined,
  'p8-mustard': undefined,
  'p10-rose': undefined,
  'p10-red': undefined,
  'p10-green': undefined,
  'p10-peach': undefined,
  'p10-wine': undefined,

  // try-on
  'sample-aanya': undefined,
  'sample-meera': undefined,
  'sample-tara': undefined,
  'sample-rhea': undefined,
  'tryon-result': undefined,

  // studio
  'tpl-lehenga': undefined,
  'tpl-saree': undefined,
  'tpl-blouse': undefined,
  'tpl-gown': undefined,
  'trim-zari': undefined,
  'trim-sequins': undefined,
  'trim-mirror': undefined,
  'trim-pearls': undefined,
  'trim-latkan': undefined,
  'fabric-brocade': undefined,

  // community
  'post-1': undefined,
  'post-2': undefined,
  'post-3': undefined,
  'post-4': undefined,
  'post-5': undefined,
  'post-6': undefined,
  'creator-ananya': undefined,
};

// fill every empty slot that has a real photo
for (const [k, id] of Object.entries(PLACE_PHOTOS)) if (!IMAGES[k]) IMAGES[k] = { uri: unsplash(id, k.startsWith('cat-') ? 400 : 720, k.startsWith('cat-') ? 400 : undefined) };

export type ImageKey = keyof typeof IMAGES | string;
