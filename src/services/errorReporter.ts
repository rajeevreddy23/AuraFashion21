/**
 * Sends crashes and unhandled errors to the bug-hunter agent (POST /ops/client-errors).
 * Only when a real server is configured. Messages are trimmed; the server also strips tokens, emails and phone numbers.
 */
import { Platform } from 'react-native';
import { API_URL, DEMO } from './api';

const seen = new Set<string>();
let sent = 0;
let installed = false;
let screen = '';
export const setErrorScreen = (path: string) => { screen = path.slice(0, 120); };

export function reportClientError(err: unknown) {
  if (DEMO || sent >= 20) return;
  const e = err instanceof Error ? err : new Error(typeof err === 'string' ? err : 'Unknown error');
  const key = `${e.name}:${e.message}`.slice(0, 200);
  if (seen.has(key)) return;
  seen.add(key);
  sent += 1;
  fetch(API_URL + '/ops/client-errors', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: e.name.slice(0, 80), message: e.message.slice(0, 500), stack: (e.stack ?? '').slice(0, 3000),
      screen, platform: Platform.OS, release: process.env.EXPO_PUBLIC_RELEASE ?? '',
    }),
  }).catch(() => { /* reporting must never break the app */ });
}

export function installErrorReporter() {
  if (installed || DEMO) return;
  installed = true;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('error', (ev) => reportClientError(ev.error ?? ev.message));
    window.addEventListener('unhandledrejection', (ev) => reportClientError(ev.reason));
    return;
  }
  const g = globalThis as unknown as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } };
  const prev = g.ErrorUtils?.getGlobalHandler();
  g.ErrorUtils?.setGlobalHandler((e, fatal) => { reportClientError(e); prev?.(e, fatal); });
}
