/**
 * Client-side security helpers. The server is still the authority for every money,
 * role and ownership decision — these only reduce risk on the device.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/* ---------------------------------------------------------------- auth token */
const TOKEN_KEY = 'aura.session';
let memoryToken: string | null = null; // web: memory only (use httpOnly cookies from the server)

export const tokenStore = {
  async set(token: string) {
    memoryToken = token;
    if (Platform.OS !== 'web') await SecureStore.setItemAsync(TOKEN_KEY, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  },
  async get() {
    if (memoryToken) return memoryToken;
    if (Platform.OS !== 'web') memoryToken = await SecureStore.getItemAsync(TOKEN_KEY);
    return memoryToken;
  },
  async clear() {
    memoryToken = null;
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

/* ---------------------------------------------------------------- idempotency */
/** Sent as `Idempotency-Key` so a double tap / retry never charges twice. */
export const newIdempotencyKey = () => Crypto.randomUUID();

/* ---------------------------------------------------------------- images */
const MAX_SIDE = 1536;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED = /\.(jpe?g|png|webp|heic|heif)$/i;

/**
 * Re-encode as JPEG and shrink to ≤1536 px. Re-encoding drops ALL metadata
 * (EXIF GPS location, device info) before the photo leaves the phone.
 */
export async function sanitizeImage(uri: string, meta?: { fileSize?: number; fileName?: string | null; mimeType?: string; width?: number; height?: number }) {
  if (meta?.fileSize && meta.fileSize > MAX_UPLOAD_BYTES) throw new Error('Image must be under 10 MB');
  if (meta?.mimeType && !/^image\/(jpeg|png|webp|heic|heif)$/.test(meta.mimeType)) throw new Error('Only JPG, PNG, WEBP or HEIC images');
  if (!meta?.mimeType && meta?.fileName && !ALLOWED.test(meta.fileName)) throw new Error('Only JPG, PNG, WEBP or HEIC images');
  if (meta?.width && meta?.height && Math.min(meta.width, meta.height) < 384) throw new Error('Photo is too small — use at least 384 px');
  try {
    const ctx = ImageManipulator.manipulate(uri);
    if (meta?.width && meta?.height && Math.max(meta.width, meta.height) > MAX_SIDE) {
      ctx.resize(meta.width >= meta.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    }
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
    return out.uri;
  } catch {
    // Web without canvas support etc. — the server re-encodes again anyway.
    return uri;
  }
}

/* ---------------------------------------------------------------- input validation */
const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|169\.254\.|\[?::1\]?|.*\.local$|.*\.internal$)/i;

/** Only public https links are accepted for "Try Any Dress" (the server re-checks: SSRF guard). */
export function safeHttpsUrl(raw: string): string | null {
  const s = raw.trim();
  if (s.length > 2048) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    if (PRIVATE_HOST.test(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export const cleanText = (s: string, max = 500) => s.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, max);
export const isIndianMobile = (s: string) => /^[6-9]\d{9}$/.test(s);
export const isPin = (s: string) => /^[1-9]\d{5}$/.test(s);
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

/* ---------------------------------------------------------------- login lockout */
/**
 * Failed logins are counted on the device and survive a page reload or app restart.
 * 5 failures lock login for 1 minute, the next 5 for 5 minutes, then 15, then 60.
 * (Firebase and our server also rate-limit on their side; this stops casual guessing early.)
 */
const LOCK_KEY = 'dm.loginLock';
const LOCK_STEPS_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];
type LockState = { fails: number; level: number; until: number };

async function readLock(): Promise<LockState> {
  try {
    const raw = Platform.OS === 'web'
      ? (typeof localStorage !== 'undefined' ? localStorage.getItem(LOCK_KEY) : null)
      : await SecureStore.getItemAsync(LOCK_KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (v && typeof v.fails === 'number' && typeof v.level === 'number' && typeof v.until === 'number') return v;
  } catch { /* corrupt: start fresh */ }
  return { fails: 0, level: 0, until: 0 };
}

async function writeLock(v: LockState) {
  const raw = JSON.stringify(v);
  try {
    if (Platform.OS === 'web') { if (typeof localStorage !== 'undefined') localStorage.setItem(LOCK_KEY, raw); }
    else await SecureStore.setItemAsync(LOCK_KEY, raw);
  } catch { /* storage full or blocked: memory-only lock still applies this session */ }
}

export const loginGuard = {
  /** Seconds left on the lock, or 0 when login is allowed. */
  async secondsLeft(): Promise<number> {
    const v = await readLock();
    return v.until > Date.now() ? Math.ceil((v.until - Date.now()) / 1000) : 0;
  },
  /** Record a failure. Returns the lock length in seconds if this failure started a lock. */
  async fail(): Promise<number> {
    const v = await readLock();
    v.fails += 1;
    if (v.fails >= 5) {
      const ms = LOCK_STEPS_MS[Math.min(v.level, LOCK_STEPS_MS.length - 1)];
      v.until = Date.now() + ms;
      v.level += 1;
      v.fails = 0;
      await writeLock(v);
      return ms / 1000;
    }
    await writeLock(v);
    return 0;
  },
  async success() { await writeLock({ fails: 0, level: 0, until: 0 }); },
};

export const waitText = (sec: number) => (sec >= 60 ? `${Math.ceil(sec / 60)} min` : `${sec}s`);
