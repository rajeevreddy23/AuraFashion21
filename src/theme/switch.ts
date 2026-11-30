import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { KEY, ThemeMode } from './mode';
import { reloadAppAsync } from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '@/store/useApp';

const STASH = 'aura.stash';
/** Remember the signed-in session / cart across the restart that a theme switch needs. */
async function stash() {
  const json = JSON.stringify(useApp.getState());
  if (Platform.OS === 'web') sessionStorage.setItem(STASH, json);
  else await AsyncStorage.setItem(STASH, json);
}
/** Called once at start-up (before the first screen) to put that session back. */
export async function restoreStash() {
  try {
    const json = Platform.OS === 'web' ? sessionStorage.getItem(STASH) : await AsyncStorage.getItem(STASH);
    if (!json) return;
    if (Platform.OS === 'web') sessionStorage.removeItem(STASH);
    else await AsyncStorage.removeItem(STASH);
    useApp.setState(JSON.parse(json));
  } catch {
    /* start fresh */
  }
}


export async function switchMode(next: ThemeMode) {
  try {
    await stash();
    if (Platform.OS === 'web') {
      localStorage.setItem(KEY, next);
      window.location.reload();
    } else {
      SecureStore.setItem(KEY, next);
      await reloadAppAsync();
    }
  } catch {
    /* storage blocked: nothing to do */
  }
}
