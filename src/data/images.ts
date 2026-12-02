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
  // Aura Studios — Blossom Collection (Design Series)
  'blossom-aur-001': require('../../assets/images/blossom/aur-001.jpg'),
  'blossom-aur-002': require('../../assets/images/blossom/aur-002.jpg'),
  'blossom-aur-003': require('../../assets/images/blossom/aur-003.jpg'),
  'blossom-aur-004': require('../../assets/images/blossom/aur-004.jpg'),
  'blossom-aur-005': require('../../assets/images/blossom/aur-005.jpg'),
  'blossom-aur-006': require('../../assets/images/blossom/aur-006.jpg'),
  'blossom-aur-007': require('../../assets/images/blossom/aur-007.jpg'),
  'blossom-aur-008': require('../../assets/images/blossom/aur-008.jpg'),
  'blossom-aur-009': require('../../assets/images/blossom/aur-009.jpg'),
  'blossom-aur-010': require('../../assets/images/blossom/aur-010.jpg'),
  'blossom-view-front': require('../../assets/images/blossom/view-front.jpg'),
  'blossom-view-side': require('../../assets/images/blossom/view-side.jpg'),
  'blossom-view-back': require('../../assets/images/blossom/view-back.jpg'),
  'blossom-view-34': require('../../assets/images/blossom/view-34.jpg'),
  'blossom-sw-001': require('../../assets/images/blossom/sw-001.jpg'),
  'blossom-sw-002': require('../../assets/images/blossom/sw-002.jpg'),
  'blossom-sw-003': require('../../assets/images/blossom/sw-003.jpg'),
  'blossom-sw-004': require('../../assets/images/blossom/sw-004.jpg'),
  'blossom-sw-005': require('../../assets/images/blossom/sw-005.jpg'),
  'blossom-sw-006': require('../../assets/images/blossom/sw-006.jpg'),
  'blossom-detail-neckline': require('../../assets/images/blossom/detail-neckline.jpg'),
  'blossom-detail-sleeve': require('../../assets/images/blossom/detail-sleeve.jpg'),
  'blossom-detail-border': require('../../assets/images/blossom/detail-border.jpg'),
  'blossom-detail-pallu': require('../../assets/images/blossom/detail-pallu.jpg'),
  'blossom-seasons': require('../../assets/images/blossom/seasons.jpg'),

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
