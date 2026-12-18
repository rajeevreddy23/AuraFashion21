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
  EmailAuthProvider,
  GoogleAuthProvider,
  MultiFactorError,
  MultiFactorResolver,
  RecaptchaVerifier,
  TotpMultiFactorGenerator,
  TotpSecret,
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  getMultiFactorResolver,
  onAuthStateChanged,
  multiFactor,
  reauthenticateWithCredential,
  updatePassword,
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
/**
 * 2-step login with an authenticator app (TOTP) for boutiques and staff. Needs Firebase Authentication with
 * Identity Platform and TOTP switched on for the project. Then set EXPO_PUBLIC_FIREBASE_MFA=on.
 */
export const MFA = process.env.EXPO_PUBLIC_FIREBASE_MFA === 'on';
/** App Check (reCAPTCHA Enterprise site key) proves requests come from the real Dressmate website, not bots. */
const APPCHECK_KEY = process.env.EXPO_PUBLIC_FIREBASE_APPCHECK_KEY ?? '';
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
    startAppCheck(app);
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
    'auth/requires-recent-login': 'For safety, log in again and then retry',
    'auth/missing-password': 'Enter your password',
    'auth/password-does-not-meet-requirements': 'Password needs 8+ characters with a letter and a number',
    'auth/invalid-multi-factor-session': 'The 2-step code expired. Try again',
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

/* ---------------------------------------------------------------- password policy */
/** Our rule for new passwords: 8 to 64 characters, at least one letter and one number, not an obvious one. */
const COMMON = ['password', '12345678', 'qwerty', 'dressmate', 'iloveyou', 'abcd1234', 'india123', 'welcome1'];
export function passwordProblem(pw: string, email = ''): string | null {
  if (pw.length < 8) return 'Password must be at least 8 characters';
  if (pw.length > 64) return 'Password must be 64 characters or fewer';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Use at least one letter and one number';
  const low = pw.toLowerCase();
  if (COMMON.some((c) => low.includes(c))) return 'That password is too easy to guess';
  const local = email.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && low.includes(local)) return "Don't use your email in the password";
  return null;
}

/* ---------------------------------------------------------------- verified email */
/**
 * Removes the Firebase sign-in record of the current user (called after the server deleted the account).
 * Firebase only allows this shortly after a sign-in; otherwise it answers "needs_recent_login".
 */
export async function deleteFirebaseUser(): Promise<'deleted' | 'none' | 'needs_recent_login' | 'failed'> {
  const u = FIREBASE_READY && authInst ? authInst.currentUser : null;
  if (!u) return 'none';
  try {
    await deleteUser(u);
    return 'deleted';
  } catch (e) {
    return (e as { code?: string })?.code === 'auth/requires-recent-login' ? 'needs_recent_login' : 'failed';
  }
}

export function currentFirebaseUser(): User | null {
  return FIREBASE_READY && authInst ? authInst.currentUser : null;
}

/** Calls back with the Firebase user once the saved login has loaded (and on every change). Returns unsubscribe. */
export function watchUser(cb: (u: User | null) => void): () => void {
  if (!FIREBASE_READY) { cb(null); return () => {}; }
  return onAuthStateChanged(firebaseAuth(), cb);
}

/** True when the signed-in Firebase user has a verified email or phone (or there is no Firebase user). */
export async function isVerified(): Promise<boolean> {
  const u = currentFirebaseUser();
  if (!u) return true;
  if (u.emailVerified || u.phoneNumber) return true;
  await u.reload().catch(() => {});
  const fresh = currentFirebaseUser();
  if (fresh?.emailVerified) { await fresh.getIdToken(true).catch(() => {}); return true; }
  return false;
}

export async function resendVerification() {
  const u = currentFirebaseUser();
  if (u && !u.emailVerified) await sendEmailVerification(u);
}

/* ---------------------------------------------------------------- change password */
/** Checks the current password again, then sets the new one. Firebase signs out every other device. */
export async function changePassword(current: string, next: string): Promise<User> {
  const u = currentFirebaseUser();
  if (!u || !u.email) throw new Error('Password change is for email accounts');
  const problem = passwordProblem(next, u.email);
  if (problem) throw new Error(problem);
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
  await updatePassword(u, next);
  await u.getIdToken(true);
  return u;
}

/* ---------------------------------------------------------------- 2-step login (authenticator app) */
let mfaResolver: MultiFactorResolver | null = null;

/** If sign-in needs a second step, keep it and return true so the screen can ask for the 6-digit code. */
export function needsSecondStep(e: unknown): boolean {
  if ((e as { code?: string })?.code !== 'auth/multi-factor-auth-required') return false;
  mfaResolver = getMultiFactorResolver(firebaseAuth(), e as MultiFactorError);
  return mfaResolver.hints.some((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
}

export async function finishSecondStep(code: string): Promise<User> {
  if (!mfaResolver) throw new Error('Log in again');
  const hint = mfaResolver.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID)!;
  const cred = await mfaResolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code));
  mfaResolver = null;
  return cred.user;
}

export function hasSecondStep(): boolean {
  const u = currentFirebaseUser();
  return !!u && multiFactor(u).enrolledFactors.length > 0;
}

let pendingSecret: TotpSecret | null = null;
/** Step 1 of turning on 2-step login: returns the key and an otpauth:// link for Google Authenticator etc. */
export async function startTotpEnroll(): Promise<{ key: string; url: string }> {
  const u = currentFirebaseUser();
  if (!u) throw new Error('Log in first');
  const session = await multiFactor(u).getSession();
  pendingSecret = await TotpMultiFactorGenerator.generateSecret(session);
  return { key: pendingSecret.secretKey, url: pendingSecret.generateQrCodeUrl(u.email ?? 'Dressmate', 'Dressmate') };
}

export async function finishTotpEnroll(code: string) {
  const u = currentFirebaseUser();
  if (!u || !pendingSecret) throw new Error('Start again');
  await multiFactor(u).enroll(TotpMultiFactorGenerator.assertionForEnrollment(pendingSecret, code), 'Authenticator app');
  pendingSecret = null;
  await u.getIdToken(true);
}

/* ---------------------------------------------------------------- App Check */
let appCheckGetter: (() => Promise<string | null>) | null = null;

function startAppCheck(a: FirebaseApp) {
  if (!APPCHECK_KEY || typeof window === 'undefined') return;
  // loaded only when a site key is set, so the bundle stays small otherwise
  import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaEnterpriseProvider, getToken }) => {
    const ac = initializeAppCheck(a, { provider: new ReCaptchaEnterpriseProvider(APPCHECK_KEY), isTokenAutoRefreshEnabled: true });
    appCheckGetter = async () => { try { return (await getToken(ac)).token; } catch { return null; } };
  }).catch(() => {});
}

/** App Check token for our own API calls (header X-Firebase-AppCheck), or null when App Check is off. */
export async function appCheckToken(): Promise<string | null> {
  if (!appCheckGetter && APPCHECK_KEY && FIREBASE_READY) { try { firebaseAuth(); } catch { /* not set up */ } }
  return appCheckGetter ? appCheckGetter() : null;
}
