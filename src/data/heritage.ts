/**
 * HERITAGE LIBRARY — real Indian textile borders, paisleys, block prints and embroidery
 * from public-domain (CC0) museum collections.
 *
 * The list itself is written by `python tools/fetch_cc0_motifs.py` into heritage.generated.ts
 * (images are bundled with require(), so React Native / Expo can load them).
 * Until the script has been run the library is simply empty and the app shows a hint.
 */
import type { ImageSourcePropType } from 'react-native';
import { HERITAGE_RAW } from './heritage.generated';

export type HeritageCategory = 'borders' | 'paisley' | 'blockprint' | 'embroidery' | 'textiles';

export interface HeritageItem {
  id: string;
  title: string;
  category: HeritageCategory;
  /** Museum that holds the original, shown as credit even though CC0 does not require it. */
  source: string;
  license: string;
  pageUrl: string;
  image: ImageSourcePropType;
}

export const HERITAGE: HeritageItem[] = HERITAGE_RAW as unknown as HeritageItem[];

export const HERITAGE_CATEGORIES: { key: HeritageCategory; label: string }[] = [
  { key: 'borders', label: 'Borders' },
  { key: 'paisley', label: 'Paisley' },
  { key: 'blockprint', label: 'Block print' },
  { key: 'embroidery', label: 'Embroidery' },
  { key: 'textiles', label: 'Sarees & textiles' },
];

export const heritageByCategory = (c: HeritageCategory) => HERITAGE.filter((h) => h.category === c);
