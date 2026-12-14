# Firebase login security

Project: **Aura** (`aura-70a87`, number `402371244007`). Web config lives in `src/services/firebase.ts`.

## On now (no setup needed)
| Protection | Where |
|---|---|
| Server checks every Firebase ID token (signature, project, expiry) | `server/app/security.py` `verify_firebase_token` |
| Roles only from our database, never from the token | `/auth/firebase` |
| Only verified emails are stored or linked (no account takeover) | `/auth/firebase` |
| Paying and ordering need a verified email or phone | `verified_user` on `/payments/order`, `/custom-requests`, accept, `/group-requests`; app: `src/services/verify.ts` |
| Password rule: 8 to 64 chars, a letter and a number, no common passwords, not the email | `passwordProblem` in `firebase.ts` |
| Lockout after 5 failed logins, survives reloads: 1 min, 5, 15, then 60 min | `loginGuard` in `src/services/security.ts`; server rate limits too |
| Change password re-checks the old one, then ends all other sessions | `/security` screen + `/auth/logout-all` |
| "Sign out all other devices" | `/security` screen |
| Firestore and Storage: deny all (we don't use them) | `firestore.rules`, `storage.rules` |

## Owner steps to switch on the rest
1. **Deploy the deny-all rules:** `firebase deploy --only firestore:rules,storage` (Firestore/Storage must exist first; skip if you never created them).
2. **Password policy in Firebase too:** Console > Authentication > Settings > Password policy: min 8, require lowercase + numeric, "Require enforcement".
3. **Email enumeration protection:** Console > Authentication > Settings > User actions: turn on.
4. **2-step login (TOTP):** upgrade to Firebase Authentication with Identity Platform (Blaze plan), enable TOTP MFA, then set `EXPO_PUBLIC_FIREBASE_MFA=on` (Vercel) and, once boutiques have enrolled, `STAFF_MFA_REQUIRED=1` (server).
5. **App Check:** Console > App Check > register the web app with reCAPTCHA Enterprise; put the site key in `EXPO_PUBLIC_FIREBASE_APPCHECK_KEY` (Vercel). Set server `APPCHECK_MODE=monitor`, watch logs for `appcheck_failed`, then `enforce`. Also enforce App Check for Authentication in the console.
6. **Restrict the web API key:** Google Cloud > APIs & Services > Credentials > the "Browser key": HTTP referrers `aura-fashion-hazel.vercel.app/*`, `localhost:8081/*`.
