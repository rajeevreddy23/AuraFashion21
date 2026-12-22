import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { CLASSIC_KEY, ClassicPalette, KEY, PALETTE_KEY, GenzPalette, ThemeMode } from './mode';
import { reloadAppAsync } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '@/store/useApp';
import { cleanStash, dataOf } from './stash';

const STASH = 'aura.stash';
/** Remember the signed-in session / cart across the restart that a theme switch needs. */
async function stash() {
  const json = JSON.stringify({ at: Date.now(), data: dataOf(useApp.getState() as unknown as Record<string, unknown>) });
  if (Platform.OS === 'web') sessionStorage.setItem(STASH, json);
  else await AsyncStorage.setItem(STASH, json);
}

/** Called once at start-up (before the first screen) to put that session back. */
export async function restoreStash() {
  try {
    const json = Platform.OS === 'web' ? sessionStorage.getItem(STASH) : await AsyncStorage.getItem(STASH);
    if (Platform.OS === 'web') sessionStorage.removeItem(STASH);
    else await AsyncStorage.removeItem(STASH);
    const clean = cleanStash(json, useApp.getState() as unknown as Record<string, unknown>);
    if (clean) useApp.setState(clean as never);
  } catch {
    /* start fresh */
  }
}


/** Switch the look. A palette of that look can be given at the same time; without one the last chosen palette stays. */
export async function switchMode(next: ThemeMode, palette?: GenzPalette | ClassicPalette) {
  const paletteKey = next === 'genz' ? PALETTE_KEY : CLASSIC_KEY;
  try {
    await stash();
    if (Platform.OS === 'web') {
      localStorage.setItem(KEY, next);
      if (palette) localStorage.setItem(paletteKey, palette);
      window.location.reload();
    } else {
      SecureStore.setItem(KEY, next);
      if (palette) SecureStore.setItem(paletteKey, palette);
      await reloadAppAsync();
    }
  } catch {
    /* storage blocked: nothing to do */
  }
}
