/**
 * App-wide look: 'genz' (playful stickers) or 'classic' (white & black couture).
 * Gen-Z comes in palettes: 'grape' (grape, hot pink, sun yellow) and 'matcha' (matcha, oat milk, honey, strawberry).
 * The choice is stored on the device and read once at start-up, because every style sheet is built from the theme tokens.
 * Switching saves the choice and restarts the app / reloads the page, so every screen is repainted in the new look.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
export type ThemeMode = 'genz' | 'classic';
export type GenzPalette = 'grape' | 'matcha';
export const KEY = 'aura.theme';
export const PALETTE_KEY = 'aura.genz.palette';
export const GENZ_PALETTES: { id: GenzPalette; name: string; blurb: string; swatch: string[] }[] = [
  { id: 'grape', name: 'Grape Pop', blurb: 'Grape, hot pink and sun yellow on cream paper', swatch: ['#6C3BD1', '#FF4F9A', '#FFD84D', '#FFF9F2'] },
  { id: 'matcha', name: 'Matcha Latte', blurb: 'Matcha green, oat milk, honey and strawberry', swatch: ['#4E7A2E', '#D65A3F', '#F5D76E', '#F7F3EA'] },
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
    return read(PALETTE_KEY) === 'matcha' ? 'matcha' : 'grape';
  } catch {
    return 'grape';
  }
}
