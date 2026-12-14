/**
 * FIREBASE AUTH — user login with phone OTP, email + password, or Google.
 *
 * Uses the "Aura" Firebase project (aura-70a87). These web-app ids are public by design (they ship in every
 * web page that uses Firebase); security comes from the server checking each ID token. Override them with the
 * EXPO_PUBLIC_FIREBASE_* values in .env, or set EXPO_PUBLIC_FIREBASE_API_KEY=off to switch back to demo sign-in.
 *
 * After Firebase signs the user in, the Firebase ID token is swapped for our own session token at
 * POST /auth/firebase, where the server checks the token signature. Roles always come from the server.
 */
import { Platform } from 'react-native';
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  Auth,
  ConfirmationResult,
  GoogleAuthProvider,
  RecaptchaVerifier,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  initializeAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyCefq77PgK2R7ViyRQC_Dw-axlR-_qwAO8',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'aura-70a87.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'aura-70a87',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:402371244007:web:1eb04ab9ac3d5e326b5742',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '402371244007',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'aura-70a87.firebasestorage.app',
};

export const FIREBASE_READY = config.apiKey !== 'off' && !!(config.apiKey && config.projectId && config.authDomain);
/**
 * Real SMS OTP needs Firebase's Blaze (pay-as-you-go) plan and the Phone provider switched on.
 * Until then set nothing; once ready set EXPO_PUBLIC_FIREBASE_PHONE=on to show mobile OTP on the website.
 */
export const PHONE_OTP = process.env.EXPO_PUBLIC_FIREBASE_PHONE === 'on';
/** Phone OTP and Google pop-up need the browser (reCAPTCHA / pop-up). The phone app uses email for now. */
export const WEB = Platform.OS === 'web';

let app: FirebaseApp | null = null;
let authInst: Auth | null = null;

export function firebaseAuth(): Auth {
  if (!FIREBASE_READY) throw new Error('Login is not set up yet');
  if (authInst) return authInst;
  app = getApps()[0] ?? initializeApp(config);
  if (WEB) {
    authInst = getAuth(app);
  } else {
    // keep the user signed in between app launches on Android / iOS
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getReactNativePersistence } = require('firebase/auth') as { getReactNativePersistence: (s: unknown) => never };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const storage = require('@react-native-async-storage/async-storage').default;
    authInst = initializeAuth(app, { persistence: getReactNativePersistence(storage) });
  }
  authInst.useDeviceLanguage();
  return authInst;
}

/** Friendly text for Firebase error codes (never show raw errors to users). */
export function authErrorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-credential': 'Wrong email or password',
    'auth/wrong-password': 'Wrong email or password',
    'auth/user-not-found': 'No account with this email. Create one below',
    'auth/email-already-in-use': 'This email already has an account. Log in instead',
    'auth/weak-password': 'Password must be at least 8 characters',
    'auth/invalid-email': 'Enter a valid email',
    'auth/invalid-phone-number': 'Enter a valid 10-digit mobile number',
    'auth/invalid-verification-code': 'Wrong OTP',
    'auth/code-expired': 'OTP expired. Request a new one',
    'auth/too-many-requests': 'Too many attempts. Please wait a few minutes',
    'auth/popup-closed-by-user': 'Google sign-in was closed',
    'auth/cancelled-popup-request': 'Google sign-in was closed',
    'auth/popup-blocked': 'Allow pop-ups for this site to use Google sign-in',
    'auth/network-request-failed': 'No internet connection',
    'auth/operation-not-allowed': 'This sign-in method is not switched on yet',
    'auth/unauthorized-domain': 'This website is not allowed to sign in yet',
    'auth/billing-not-enabled': 'Mobile OTP is not available yet. Use email or Google',
    'auth/captcha-check-failed': 'Security check failed. Please try again',
  };
  if (map[code]) return map[code];
  const msg = (e as Error)?.message ?? '';
  return msg && msg.length < 80 && !msg.startsWith('Firebase') ? msg : 'Sign in failed';
}

/* ---------------------------------------------------------------- email + password */
export async function emailSignIn(email: string, password: string): Promise<User> {
  return (await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password)).user;
}

export async function emailSignUp(email: string, password: string, name: string): Promise<User> {
  const cred = await createUserWithEmailAndPassword(firebaseAuth(), email.trim(), password);
  if (name.trim()) await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
  sendEmailVerification(cred.user).catch(() => {});
  return cred.user;
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(firebaseAuth(), email.trim());
}

/* ---------------------------------------------------------------- Google (web) */
export async function googleSignIn(): Promise<User> {
  if (!WEB) throw new Error('Google sign-in is on the website for now. Use email on the app');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(firebaseAuth(), provider)).user;
}

/* ---------------------------------------------------------------- phone OTP (web) */
let verifier: RecaptchaVerifier | null = null;
let pending: ConfirmationResult | null = null;

/** Sends a real SMS OTP. `containerId` is an empty element on the page used for the invisible reCAPTCHA. */
export async function sendPhoneOtp(mobile10: string, containerId: string) {
  if (!WEB) throw new Error('Mobile OTP is on the website for now. Use email on the app');
  const auth = firebaseAuth();
  if (!verifier) verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  try {
    pending = await signInWithPhoneNumber(auth, '+91' + mobile10, verifier);
  } catch (e) {
    verifier.clear();
    verifier = null;
    throw e;
  }
}

export async function confirmPhoneOtp(code: string): Promise<User> {
  if (!pending) throw new Error('Request an OTP first');
  const cred = await pending.confirm(code);
  pending = null;
  return cred.user;
}

/* ---------------------------------------------------------------- session */
export async function firebaseSignOut() {
  if (!FIREBASE_READY || !authInst) return;
  await signOut(authInst).catch(() => {});
}
