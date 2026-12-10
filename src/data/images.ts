import type { ImageSourcePropType } from 'react-native';
import { PLACE_PHOTOS, stylePhoto, unsplash } from './photos';
import { SLOT_IMAGES } from './images.slots';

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
/**
 * INTRO PHOTOS — the launch film is four themed shots, each a list of real photographs:
 *   1 fabric (embroidery close-ups) · 2 atelier (outfits on dress forms) · 3 try-on (on a model) · 4 the occasion.
 * A phone shows the first photo of each shot; wider screens show 2–4 side by side. Keep the same order to keep
 * the story. The film itself is src/components/introFilm.ts.
 */
export const INTRO_IMAGES: Record<'classic' | 'genz', number[][]> = {
  classic: [
    [require('../../assets/images/blossom/detail-border.jpg'), require('../../assets/images/blossom/sw-001.jpg'), require('../../assets/images/blossom/sw-003.jpg'), require('../../assets/images/blossom/sw-002.jpg')],
    [require('../../assets/images/blossom/aur-001.jpg'), require('../../assets/images/blossom/aur-010.jpg'), require('../../assets/images/blossom/aur-003.jpg'), require('../../assets/images/blossom/aur-007.jpg')],
    [require('../../assets/images/collection/emerald-zardozi-front.jpg'), require('../../assets/images/collection/purple-silk-34.jpg'), require('../../assets/images/collection/rosegold-crystal-front.jpg'), require('../../assets/images/collection/black-sequin-side.jpg')],
    [require('../../assets/images/collection/purple-silk-front.jpg'), require('../../assets/images/collection/emerald-zardozi-pallu.jpg'), require('../../assets/images/collection/black-sequin-front.jpg'), require('../../assets/images/collection/rosegold-crystal-34.jpg')],
  ],
  genz: [
    [require('../../assets/images/blossom/sw-002.jpg'), require('../../assets/images/blossom/sw-005.jpg'), require('../../assets/images/blossom/sw-004.jpg'), require('../../assets/images/blossom/detail-pallu.jpg')],
    [require('../../assets/images/blossom/aur-002.jpg'), require('../../assets/images/blossom/aur-005.jpg'), require('../../assets/images/blossom/aur-008.jpg'), require('../../assets/images/blossom/aur-009.jpg')],
    [require('../../assets/images/collection/ruffle-lilac-34.jpg'), require('../../assets/images/collection/ruffle-blue-front.jpg'), require('../../assets/images/collection/ruffle-champagne-front.jpg'), require('../../assets/images/collection/ruffle-ivory-front.jpg')],
    [require('../../assets/images/collection/ruffle-champagne-34.jpg'), require('../../assets/images/collection/ruffle-lilac-front.jpg'), require('../../assets/images/collection/ruffle-blue-34.jpg'), require('../../assets/images/collection/ruffle-ivory-34.jpg')],
  ],
};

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

  // Collection sarees (front + side, back, three-quarter and pallu views)
  'ruffle-lilac-front': require('../../assets/images/collection/ruffle-lilac-front.jpg'),
  'ruffle-lilac-side': require('../../assets/images/collection/ruffle-lilac-side.jpg'),
  'ruffle-lilac-back': require('../../assets/images/collection/ruffle-lilac-back.jpg'),
  'ruffle-lilac-34': require('../../assets/images/collection/ruffle-lilac-34.jpg'),
  'ruffle-lilac-pallu': require('../../assets/images/collection/ruffle-lilac-pallu.jpg'),
  'ruffle-champagne-front': require('../../assets/images/collection/ruffle-champagne-front.jpg'),
  'ruffle-champagne-side': require('../../assets/images/collection/ruffle-champagne-side.jpg'),
  'ruffle-champagne-back': require('../../assets/images/collection/ruffle-champagne-back.jpg'),
  'ruffle-champagne-34': require('../../assets/images/collection/ruffle-champagne-34.jpg'),
  'ruffle-champagne-pallu': require('../../assets/images/collection/ruffle-champagne-pallu.jpg'),
  'ruffle-ivory-front': require('../../assets/images/collection/ruffle-ivory-front.jpg'),
  'ruffle-ivory-side': require('../../assets/images/collection/ruffle-ivory-side.jpg'),
  'ruffle-ivory-back': require('../../assets/images/collection/ruffle-ivory-back.jpg'),
  'ruffle-ivory-34': require('../../assets/images/collection/ruffle-ivory-34.jpg'),
  'ruffle-ivory-pallu': require('../../assets/images/collection/ruffle-ivory-pallu.jpg'),
  'ruffle-blue-front': require('../../assets/images/collection/ruffle-blue-front.jpg'),
  'ruffle-blue-side': require('../../assets/images/collection/ruffle-blue-side.jpg'),
  'ruffle-blue-back': require('../../assets/images/collection/ruffle-blue-back.jpg'),
  'ruffle-blue-34': require('../../assets/images/collection/ruffle-blue-34.jpg'),
  'ruffle-blue-pallu': require('../../assets/images/collection/ruffle-blue-pallu.jpg'),
  'emerald-zardozi-front': require('../../assets/images/collection/emerald-zardozi-front.jpg'),
  'emerald-zardozi-side': require('../../assets/images/collection/emerald-zardozi-side.jpg'),
  'emerald-zardozi-back': require('../../assets/images/collection/emerald-zardozi-back.jpg'),
  'emerald-zardozi-34': require('../../assets/images/collection/emerald-zardozi-34.jpg'),
  'emerald-zardozi-pallu': require('../../assets/images/collection/emerald-zardozi-pallu.jpg'),
  'black-sequin-front': require('../../assets/images/collection/black-sequin-front.jpg'),
  'black-sequin-side': require('../../assets/images/collection/black-sequin-side.jpg'),
  'black-sequin-back': require('../../assets/images/collection/black-sequin-back.jpg'),
  'black-sequin-34': require('../../assets/images/collection/black-sequin-34.jpg'),
  'black-sequin-pallu': require('../../assets/images/collection/black-sequin-pallu.jpg'),
  'rosegold-crystal-front': require('../../assets/images/collection/rosegold-crystal-front.jpg'),
  'rosegold-crystal-side': require('../../assets/images/collection/rosegold-crystal-side.jpg'),
  'rosegold-crystal-back': require('../../assets/images/collection/rosegold-crystal-back.jpg'),
  'rosegold-crystal-34': require('../../assets/images/collection/rosegold-crystal-34.jpg'),
  'rosegold-crystal-pallu': require('../../assets/images/collection/rosegold-crystal-pallu.jpg'),
  'purple-silk-front': require('../../assets/images/collection/purple-silk-front.jpg'),
  'purple-silk-side': require('../../assets/images/collection/purple-silk-side.jpg'),
  'purple-silk-back': require('../../assets/images/collection/purple-silk-back.jpg'),
  'purple-silk-34': require('../../assets/images/collection/purple-silk-34.jpg'),
  'purple-silk-pallu': require('../../assets/images/collection/purple-silk-pallu.jpg'),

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

// 1) your own photos dropped in assets/images/slots/ (npm run images) win over everything
for (const [k, src] of Object.entries(SLOT_IMAGES)) if (!k.startsWith('style-')) IMAGES[k] = src;
// 2) every slot still empty gets a stock photo
for (const [k, id] of Object.entries(PLACE_PHOTOS)) if (!IMAGES[k]) IMAGES[k] = { uri: unsplash(id, k.startsWith('cat-') ? 400 : 720, k.startsWith('cat-') ? 400 : undefined) };

/** Photo for a dress style (design library, home tiles): your style-<type>-<n> slots first, stock otherwise. */
export function styleSource(template: string, i = 0): ImageSourcePropType {
  const own = Object.keys(SLOT_IMAGES).filter((k) => k.startsWith(`style-${template}-`)).sort();
  return own.length ? SLOT_IMAGES[own[i % own.length]] : { uri: stylePhoto(template, i) };
}

export type ImageKey = keyof typeof IMAGES | string;
