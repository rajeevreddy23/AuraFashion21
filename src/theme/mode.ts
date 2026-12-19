/**
 * App-wide look: 'genz' (playful stickers) or 'classic' (white & black couture).
 * Gen-Z comes in palettes: 'street' (the default: oxblood patent, washed denim, sage and bandana orange, from the
 * Y2K streetwear references) and 'grape' (grape, hot pink, sun yellow).
 * The choice is stored on the device and read once at start-up, because every style sheet is built from the theme tokens.
 * Switching saves the choice and restarts the app / reloads the page, so every screen is repainted in the new look.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
export type ThemeMode = 'genz' | 'classic';
export type GenzPalette = 'street' | 'grape';
export const KEY = 'aura.theme';
export const PALETTE_KEY = 'aura.genz.palette';
export const GENZ_PALETTES: { id: GenzPalette; name: string; blurb: string; swatch: string[] }[] = [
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
    return read(PALETTE_KEY) === 'grape' ? 'grape' : 'street';
  } catch {
    return 'street';
  }
}
