/**
 * Paying or placing an order needs a verified email (or a phone login). The server enforces the same rule;
 * this check just explains it to the user before they start.
 */
import { toast } from '@/components/ui';
import { auth, DEMO, setAuthToken } from './api';
import * as fb from './firebase';

let lastResend = 0;

export async function ensureVerified(): Promise<boolean> {
  const before = fb.currentFirebaseUser();
  const wasVerified = !before || before.emailVerified || !!before.phoneNumber;
  if (await fb.isVerified()) {
    const u = fb.currentFirebaseUser();
    // just verified: get a fresh server session so the server sees the verified email too
    if (!wasVerified && u && !DEMO) {
      try { setAuthToken((await auth.firebase(u, 'shopper')).token); } catch { /* next login picks it up */ }
    }
    return true;
  }
  if (Date.now() - lastResend > 60_000) {
    lastResend = Date.now();
    fb.resendVerification().catch(() => {});
    toast('Please verify your email first. We sent you a link, open it and tap again');
  } else {
    toast('Please verify your email first. Check your inbox (and spam) for our link');
  }
  return false;
}
