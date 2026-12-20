/**
 * App-wide look: 'genz' (playful stickers) or 'classic' (white & black couture).
 * Gen-Z comes in palettes: 'fresh' (the default: a clean shopping-app look, white pages, electric violet, coral and lime),
 * 'street' (oxblood patent, washed denim, sage and bandana orange, from the Y2K streetwear references) and 'grape'
 * (grape, hot pink, sun yellow sticker look).
 * The choice is stored on the device and read once at start-up, because every style sheet is built from the theme tokens.
 * Switching saves the choice and restarts the app / reloads the page, so every screen is repainted in the new look.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
export type ThemeMode = 'genz' | 'classic';
export type GenzPalette = 'fresh' | 'street' | 'grape';
export const KEY = 'aura.theme';
export const PALETTE_KEY = 'aura.genz.palette';
export const GENZ_PALETTES: { id: GenzPalette; name: string; blurb: string; swatch: string[] }[] = [
  { id: 'fresh', name: 'Fresh Drop', blurb: 'Clean white store look with electric violet, coral and lime', swatch: ['#5B2EFF', '#FF3D71', '#C8F53B', '#FFFFFF'] },
  { id: 'street', name: 'Y2K Street', blurb: 'Oxblood patent, washed denim, sage and bandana orange', swatch: ['#7A1B27', '#5E605C', '#A9C7A1', '#C9542B'] },
  { id: 'grape', name: 'Grape Pop', blurb: 'Grape, hot pink and sun yellow on cream paper', swatch: ['#6C3BD1', '#FF4F9A', '#FFD84D', '#FFF9F2'] },
];

function read(key: string): string | null {
  return Platform.OS === 'web' ? (typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null) : SecureStore.getItem(key);
}

export function readMode(): ThemeMode {
  try {
    return read(KEY) === 'genz' ? 'genz' : 'classic'; // everyone starts in Classic; Gen-Z is a choice
  } catch {
    return 'classic';
  }
}

export function readPalette(): GenzPalette {
  try {
    const v = read(PALETTE_KEY);
    return v === 'grape' || v === 'street' ? v : 'fresh'; // only a palette someone picked by hand is kept
  } catch {
    return 'fresh';
  }
}
