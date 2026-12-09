# Dressmate: security

The app is the **untrusted** side. Anyone can modify an APK or call the API directly, so every rule
about money, roles and ownership MUST be enforced by the backend. The app only adds extra protection on the device.

## Already built into the app

| Area | What the app does |
|---|---|
| Session | Token kept in the iOS Keychain / Android Keystore (`expo-secure-store`, this-device-only). On web it is held in memory only. 401 → automatic sign-out. Logout revokes the token on the server. |
| Login | Mobile / email format checks, password ≥ 8 characters or 6-digit OTP, **lock for 60 s after 5 failed tries**, password field cleared after every attempt. |
| Roles | No "Admin" tab on the public login. Roles come **only** from the server response (`user.roles`). `/boutique/*` and `/admin/*` sit behind `RoleGate`: a shopper who opens /admin is redirected home (tested). |
| Prices | The app never sends an amount. Checkout sends `{productId, variantId, size, qty}`; try-on sends `{mode, productId, variantId, designId}`; bids send `{requestId, bidId}`. The server looks up every price. |
| Double charge | Every POST / PUT carries a fresh `Idempotency-Key`; Pay buttons have a busy guard. |
| Wallet holds | If upload or job creation fails after the hold, the hold is released at once (this bug was fixed). Holds above the balance are refused. |
| Photos | Every photo is **re-encoded to JPEG and resized to ≤1536 px on the phone, which strips EXIF / GPS location** before upload. Type, size (≤10 MB) and minimum resolution are checked. |
| Consent | Self or 18+ consent and terms are required before payment, and checked again at the payment step. |
| Links | "Try Any Dress" accepts only public `https://` links: no credentials in the URL, no localhost or private IPs. |
| Input | Text is trimmed, length-capped and stripped of control characters and `<>`. PIN, mobile and amounts are validated. |
| Network | The API must be `https://` (localhost allowed only for development). 20 s timeout. Raw server errors are never shown to users. |
| Abuse limits | Per-mode daily caps and monthly plan quotas are checked before payment (the server enforces them too). |
| Privacy | Input photos are deleted after the job; results are auto-deleted after 24 h unless saved; "Delete all my photos & data" is in Profile. |

## Server (`/server`, FastAPI) — built and tested

Run `python -m pytest -q` in `server/` — 40 tests, all passing. What they prove:

| Threat | Protection | Test |
|---|---|---|
| Opening / editing someone else's design | Every design, asset, job and order query filters by owner; others get **404** (no id enumeration); ids are random 128-bit | `test_design_private_and_owner_only` |
| Using another user's photo or design in a paid job | Every referenced asset/design is checked for ownership before charging | `test_cannot_use_other_users_design_or_photo` |
| Changing the price | Server decides every amount (`amount_for`); client sends only ids | `test_client_cannot_choose_amount` |
| Forged payment | Razorpay signature HMAC-SHA256 checked with constant-time compare | `test_topup_verify_is_idempotent_and_signature_checked` |
| Paying for someone else / stealing their order | Payment rows are owner-bound | `test_cannot_verify_someone_elses_payment` |
| Fake or replayed webhook | Webhook body HMAC + event-id replay table + amount must match | `test_webhook_signature_and_replay` |
| Double tap / retry charging twice | `Idempotency-Key` per user action; unique ledger (kind, ref) | `test_insufficient_balance_and_double_tap` |
| Parallel requests overspending the wallet | Per-user lock + `SELECT … FOR UPDATE`; append-only ledger | `test_parallel_spending_cannot_overdraw` |
| Lost money on failed jobs | Automatic refund exactly once on failure / cancel | `test_generation_flow_and_refund_on_failure`, `test_tryon_deletes_person_photo_and_cancel_refunds` |
| Unpaid jobs running | One-time-payment jobs stay `awaiting_payment` until verified | `test_pay_per_job_with_razorpay` |
| Boutique reading another boutique's orders | All boutique queries filter by the boutique id from the DB; boutique sees a frozen design snapshot, never the live private design | `test_real_dress_flow_and_boutique_isolation` |
| Skipping steps (production before payment, or before material is available) | Server-side state machine; material can be set only by the order's own boutique, only after acceptance; fabric pickup fee decided by the server | `test_real_dress_flow_and_boutique_isolation`, `test_material_available_at_boutique` |
| Measurements leak from the database | Encrypted at rest (Fernet / AES-128-CBC + HMAC) | `test_measurements_encrypted_at_rest` |
| Malicious uploads, GPS in photos | Real type detected from bytes, decompression-bomb limit, re-encoded (EXIF/GPS removed) | `test_upload_rejects_non_images_and_strips_gps` |
| Hot-linking / downloading other people's images | Media only through 10-minute HMAC-signed links issued to the owner | `test_media_links_are_signed_and_owner_only` |
| OTP guessing, brute force | 5 tries per phone per 15 min + per-IP limits; made-up tokens cannot reset the count | `test_wrong_otp_and_rate_limit`, `test_auth_limit_not_bypassed_by_rotating_tokens` |
| Demo code used to break in | Demo sign-in code is a secret (`DEV_OTP`), off on hosted servers without one, constant-time compare, never opens boutique/admin accounts | `test_demo_signin_never_opens_staff_accounts`, `test_demo_signin_off_without_a_code`, `test_hosted_server_has_no_default_demo_code` |
| Flooding / scraping | Rate limit on every route, per-IP ceiling, no endless request bodies | `test_global_per_ip_ceiling`, `test_chunked_body_without_length_rejected` |
| Stolen session | `logout-all` revokes every token (token version) | `test_logout_all_revokes_tokens` |
| Self-granted admin | Roles live only in the DB; extra login fields ignored | `test_client_cannot_give_itself_roles` |
| Info leaks | No stack traces, security headers, docs off in prod, prod refuses to boot without secrets / with SQLite / with dev OTP | `test_security_headers_and_no_stack_traces` |

| Server-side request forgery via pasted links | https only, port 443, no credentials in URL, every hop resolved and required to be a public IP, manual re-checked redirects (max 3), HTML/image content types only, 2 MB / 8 MB caps, 8 s timeout. The address actually connected to is checked again, so DNS rebinding is blocked too | `test_import_link_blocks_ssrf` |
| Imported dresses visible to others | Stored as the importer's private asset, 24 h expiry, signed links only | `test_import_link_stores_private_garment` |
| Model photos misused | Only boutiques or paying members can save; consent / model release required; limits 30 / 5; only the owner can use or delete them | `test_models_only_for_paying_members_and_boutiques`, `test_saved_model_is_reused_not_deleted_and_private` |

Retention: person photos are deleted the moment a job ends; unsaved results expire after 24 h; unpaid jobs
are cancelled after 1 h. Prompts built from user text are length-limited and stripped of control characters.

## Backend checklist (must do before going live)

**Auth and roles**
- [ ] Firebase Auth (phone OTP / email). Verify the ID token on every request; roles come from custom claims or the DB. Never trust a role sent by the client.
- [ ] Boutique role only after KYC (PAN / GSTIN / bank verified). Admin accounts need 2FA and an IP allow-list.
- [ ] Rate-limit login / OTP per phone and per IP (for example 5 OTPs per hour).

**Payments (Razorpay)**
- [ ] Create orders server-side; verify `razorpay_signature` **and** the webhook signature before crediting the wallet or marking an order paid.
- [ ] Store processed payment / webhook IDs (idempotency) so a replayed webhook never credits twice.
- [ ] Wallet is a double-entry ledger in Postgres (`hold → charge / release`) inside DB transactions with row locks. Never trust a balance cached in the app.
- [ ] Escrow with Route `on_hold` transfers. A milestone is released only by the **customer's** authenticated call, or by the 48 h auto-release job. A boutique can never approve its own milestone. An open dispute freezes the transfer.
- [ ] Payouts only to the KYC-verified bank account, and a cooling period after the bank account changes.

**Try-on router**
- [ ] Price, provider and daily cap come from the admin table. `maxProviderUsd` is a hard stop; at most one retry.
- [ ] Re-encode uploads server-side too; reject non-images; scan the size; NSFW / minor-detection moderation on person photos.
- [ ] Signed upload URLs (5-minute expiry, one object, content-type locked). Private buckets with a lifecycle rule that deletes inputs within 1 h and results after 24 h.
- [ ] Link import: SSRF guard (resolve DNS, block private / link-local / metadata IPs, https only, 5 MB cap, 5 s timeout, no redirects to private hosts). Only fetch Open Graph images where the site's terms allow it.

**Data protection (DPDP Act 2023)**
- [ ] A privacy notice and consent records (what, why, retention); a grievance officer contact.
- [ ] Measurements and photos are personal data: encrypt at rest, minimise access, log every admin access.
- [ ] A working delete-my-data endpoint (photos, measurements, designs) within the promised time.
- [ ] Mask customer phone numbers to boutiques (use masked calling), and share only the measurements needed for an order.

**Platform**
- [ ] HTTPS everywhere (HSTS), CORS limited to your web domain, and a CSP on the web build.
- [ ] Secrets only in server env / secret manager. `EXPO_PUBLIC_*` values are public: never put keys there.
- [ ] Postgres row-level ownership checks (a user reads only their own orders, designs and photos; a boutique reads only leads and orders assigned to it).
- [ ] Audit log for money moves, role changes and admin price changes. Alerts on refund spikes or failure-rate spikes.
- [ ] Turn on Play Integrity / App Attest before scaling, to block scripted abuse of paid APIs.

## Website and libraries

- **Content Security Policy** on the website (`vercel.json`): only our own scripts and Razorpay checkout may run; no framing; HTTPS only. Checked against all 96 screens, the intro and the 3D studio.
- **Library scans on every push** (`.github/workflows/security.yml`): `pip-audit`, `npm audit`, `bandit`, the security tests and the typecheck. Dependabot opens weekly update pull requests.
- Patched: Pillow 12.3 → 13.0 (42 known vulnerabilities in the photo library), `cross-spawn` and `minimatch` pinned to fixed versions.

## Security log

Lines from the `dressmate.security` logger (Render → Logs) show attacks as they happen:
`signin_failed`, `signin_locked`, `signin_staff_blocked`, `rate_limited`, `webhook_bad_signature`, `role_granted`.
Many `signin_failed` lines for one IP or phone mean someone is guessing codes.

## Before real customers (owner steps)

1. In Render, set `APP_ENV=prod`, `AUTH_MODE=firebase`, a Postgres `DATABASE_URL`, live Razorpay keys, and remove `http://localhost:8081` from `CORS_ORIGINS`.
2. Make sure `JWT_SECRET`, `URL_SIGNING_SECRET` and `DATA_ENCRYPTION_KEY` are long random values that were never shared in chat or committed.
3. Turn on two-factor sign-in for GitHub, Vercel, Render, Firebase and Razorpay. Most real breaches start with a stolen account password, not the code.
4. Merge Dependabot pull requests when the security check passes.

Found a problem? Email the owner privately rather than opening a public issue.
