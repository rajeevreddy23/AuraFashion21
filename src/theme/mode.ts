/**
 * App-wide look: 'genz' (playful pastel stickers) or 'classic' (aubergine & champagne).
 * The choice is stored on the device and read once at start-up, because every style sheet is built from the theme tokens.
 * Switching saves the choice and restarts the app / reloads the page, so every screen is repainted in the new look.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
export type ThemeMode = 'genz' | 'classic';
export const KEY = 'aura.theme';

export function readMode(): ThemeMode {
  try {
    const v = Platform.OS === 'web' ? (typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null) : SecureStore.getItem(KEY);
    return v === 'genz' ? 'genz' : 'classic'; // everyone starts in Classic; Gen-Z is a choice
  } catch {
    return 'classic';
  }
}

