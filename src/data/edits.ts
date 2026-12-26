import type { Product } from './mock';

/**
 * Classic "edits": curated pages, each laid out with one of four page templates.
 * The home slideshow (components/next/ClassicSlides.tsx) shows one slide per edit, each in its own slide layout;
 * the page itself lives at /edit/[id]. Every picture comes from the catalogue's real photos.
 */
export type PageTemplate = 'magazine' | 'gallery' | 'story' | 'lookbook';
export type SlideTemplate = 'cover' | 'split' | 'triptych' | 'mosaic' | 'quote';

export interface Edit {
  id: string;
  kicker: string;
  title: string;
  line: string;
  intro: string;
  quote?: string;
  page: PageTemplate;
  slide: SlideTemplate;
  pick: (p: Product) => boolean;
}

export const TEMPLATE_NAMES: Record<PageTemplate, string> = {
  magazine: 'Magazine cover',
  gallery: 'Gallery wall',
  story: 'Story pages',
  lookbook: 'Lookbook reel',
};

export const EDITS: Edit[] = [
  {
    id: 'sharara', kicker: 'NEW CLASS · SHARARA & GHARARA', title: 'Sharara Season', line: 'Flared pants, long dupattas, all-night comfort',
    intro: 'Shararas and ghararas for mehendi, sangeet and Eid: flared from the knee, light to dance in, and finished with a long dupatta. Each set is stitched to your size by the boutique.',
    page: 'magazine', slide: 'cover', pick: (p) => p.category === 'Sharara',
  },
  {
    id: 'bridal', kicker: 'THE BRIDAL TROUSSEAU', title: 'Lehengas for the big day', line: 'Red, maroon, pastel and gold',
    intro: 'From a classic bridal red to soft pastels for the day functions. Pick one for each ceremony, then try them on your own photo before you decide.',
    quote: 'One lehenga for the vows, one for the dance floor.',
    page: 'lookbook', slide: 'triptych', pick: (p) => p.category === 'Lehenga',
  },
  {
    id: 'silk', kicker: 'SILK SAREE STORIES', title: 'Six yards, many moods', line: 'Silk, handloom and festive drapes',
    intro: 'Sarees for every kind of day: bold festive silks, quiet handlooms and party drapes. Every one comes with a blouse piece that the boutique can stitch for you.',
    page: 'story', slide: 'split', pick: (p) => p.category === 'Sarees',
  },
  {
    id: 'groom', kicker: 'NEW CLASS · MENSWEAR', title: 'The groom & the family', line: 'Sherwanis, kurtas and Nehru jackets',
    intro: 'Sherwanis for the groom, kurta sets for the brothers and Nehru jackets for everyone in between. Match them to the bride’s colours with the group planner.',
    page: 'gallery', slide: 'mosaic', pick: (p) => p.category === 'Menswear',
  },
  {
    id: 'evenings', kicker: 'INDO-WESTERN EVENINGS', title: 'Fusion for the cocktail night', line: 'Gowns, jackets and fusion sets',
    intro: 'For receptions and cocktail nights: evening gowns, bandhgala jackets and fusion sets that sit between East and West.',
    quote: 'Traditional craft, a modern cut.',
    page: 'magazine', slide: 'quote', pick: (p) => p.category === 'Indo-western' || p.category === 'Gowns',
  },
  {
    id: 'suits', kicker: 'ANARKALI & SALWAR', title: 'Everyday elegance', line: 'Anarkalis, kurta sets and salwar suits',
    intro: 'Easy festive and everyday pieces: floor-length anarkalis, printed kurta sets and salwar suits with soft dupattas.',
    page: 'gallery', slide: 'mosaic', pick: (p) => ['Anarkali', 'Salwar', 'Kurtis'].includes(p.category),
  },
  {
    id: 'winter', kicker: 'NEW CLASS · WINTER WEAR', title: 'Winter wedding layers', line: 'Coats and trench coats over your outfit',
    intro: 'December weddings get cold after sunset. Long coats and trench coats in camel, red and green that go over a saree or a suit without hiding it.',
    page: 'story', slide: 'split', pick: (p) => p.category === 'Winter Wear',
  },
];

export const editById = (id?: string) => EDITS.find((e) => e.id === id);
