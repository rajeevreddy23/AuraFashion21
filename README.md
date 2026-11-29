# AURA Fashion — cross-platform app (Android · iOS · Web)

One Expo / React Native codebase built from the AuraStudios Stitch designs
(Emerald Ivory design system: Plus Jakarta Sans + DM Sans, emerald / gold / ivory).

## Run it

```bash
npm install
npx expo start          # press  a = Android, i = iOS (Expo Go / simulator), w = Web
npm run typecheck       # TypeScript check
npm run build:web       # static web build in ./dist (deploy to Vercel / any host)
```

The 3D studio uses `expo-gl`, which is included in Expo Go, so the app runs in Expo Go.
Store builds use EAS (no Mac needed for iOS):

```bash
npx eas-cli@latest build -p android --profile preview   # installable APK
npx eas-cli@latest build -p ios --profile production    # needs an Apple Developer account
```

## Run the backend (`server/`)

```
cd server
pip install -r requirements.txt
cp .env.example .env          # fill in secrets for production
uvicorn app.main:app --reload --port 8000
python -m pytest -q           # 24 security + money tests
```

Then set `EXPO_PUBLIC_API_URL=http://localhost:8000` in the app's `.env` (use https in production).
Without keys the server runs AI engines in **mock** mode; set `PROVIDER_MODE=live` and `FAL_KEY` for real renders.

## The complete design journey

DRAW (`/studio/sketch`) → CUSTOMIZE (components, fabric, layers, front/back) → MAKE IT REAL
(`/studio/generate`, ₹15/view) → TRY IT ON (`/studio/wear`, ₹19 / ₹29) → CREATE MY REAL DRESS (`/studio/realdress`).

## Dresses from outside the app (Try Any Dress — `/tryon/share`)

- **Share sheet:** in Instagram, Myntra, Ajio, Meesho or Photos tap **Share → AURA Fashion** (needs a development/production build: `npx expo run:android` or EAS; Expo Go cannot receive shares). Uses `expo-share-intent`.
- **Paste a link:** the server opens the product page safely (https only, public addresses only, re-checked redirects, size/time limits) and reads the product image, title and price.
- **Gallery screenshot:** uploaded, cleaned (EXIF/GPS removed) and checked.
- **Free dress check before paying:** image quality (resolution, darkness, blur), main colours, detail level; heavy zari/sequins suggests the HD engine.
- Then the normal try-on payment (wallet or one-time UPI/card). The dress stays private and is deleted after 24 h.

## Model library

- **Boutiques** (`/boutique/models`, up to 30): upload the models who wear their collection; a signed model release must be confirmed.
- **Shoppers who have paid for anything** (`/models`, up to 5): save photos of themselves/family and try dresses without uploading again.
- Saved models appear on the try-on screen under **My models**; they are private, owner-only, and are not deleted after a try-on (one-off photos are).

## Material (fabric) workflow for custom dresses

1. Customer accepts the boutique's quote (and pays into escrow).
2. Boutique → **Custom Orders** (`/boutique/orders`) chooses **We have the material** or **Need customer's material** (+ what to send, e.g. "3.5 m silk + 1 m lining").
3. Customer sees it on **Create My Real Dress** and on the **Order Tracker**: *Material available* (nothing to send) or *Boutique needs your material* → **Book pickup ₹99** (paid once) or **I'll drop it off**.
4. Boutique taps **Mark material received** → customer sees *Material received / transferred*.
5. Stitching (and escrow milestones) can only start when the material is available or received — enforced on the server.

## Folder map

| Path | What it is |
|---|---|
| `src/app/` | Every screen (Expo Router: one file = one route) |
| `src/app/(tabs)/` | Home · Shop · Design · Community · Profile |
| `src/app/tryon/` | Upload & consent → Payment → AI progress → Result, plus **Try Any Dress** (`share`) |
| `src/app/studio/` | **2D pattern editor**, **3D drape studio**, **small designs (motifs)**, fabric lab, avatar rig, strain inspection |
| `src/app/orders/` | Orders, escrow milestone tracker, fabric pickup, trial fitting, delivery, disputes |
| `src/app/boutique/` | Boutique dashboard, dress upload, stitching leads, quote, tech pack, production board, payouts |
| `src/app/admin/` | Admin pricing / provider router with live profit check |
| `src/app/custom/` | Custom stitching request → boutique bids → accept & pay into escrow |
| `src/studio/` | The engine: shared garment model, SVG pattern canvas, Three.js 3D garment + Verlet cloth |
| `src/config/pricing.ts` | **All real-money prices and money rules** (single source of truth) |
| `src/services/api.ts` | **The only file that talks to your backend.** Every endpoint is documented |
| `src/data/images.ts` | **Image registry** — plug your images in here |
| `src/data/mock.ts` | Demo catalog / leads / orders used until the API is connected |
| `src/theme/` | Design tokens copied 1:1 from the Stitch DESIGN.md |

## 1 · Add your images

1. Copy images into `assets/images/`.
2. In `src/data/images.ts` replace `undefined` with `require('../../assets/images/<file>')`.

Until then every image slot shows a styled placeholder with the right size, so no layout breaks.
Products coming from your API can use `https://` URLs directly.

## 2 · Connect your APIs

1. Copy `.env.example` → `.env` and set `EXPO_PUBLIC_API_URL`.
2. Build the backend endpoints listed in `src/services/api.ts` (auth, catalog, uploads, try-on jobs,
   wallet top-up, checkout, subscriptions, bids, payouts, escrow milestones, disputes, admin pricing).
3. While `EXPO_PUBLIC_API_URL` is empty the app runs in DEMO mode with local data.

Payments: Razorpay orders are created **on the server**; the app only opens checkout and the server
verifies the signature / webhook before crediting the wallet. Never put Razorpay secret keys in the app.

## Real-money rules (src/config/pricing.ts) — full analysis in PRICING.md

| Item | Price |
|---|---|
| Normal try-on (1 person) | ₹9 |
| Dual try-on (2 people) | ₹17 |
| Design try-on (your studio design + motifs) | ₹19 (5 / month in Creator, 15 in Pro) |
| HD Max try-on (heavy zari / sequins) | ₹29 |
| Live 3D studio | Free (runs on device) |
| Wallet top-ups | ₹50 · ₹100 (+₹5) · ₹250 (+₹20) · ₹500 (+₹75) |
| Plans | Free · Creator ₹199/mo · Pro ₹499/mo |
| Commission | Ready-to-wear 15% + GST · Custom stitching 12% + GST |
| Custom stitching escrow | 20% cut · 40% trial · 40% delivery |

Every price is profitable even in the worst case (most expensive allowed API, max wallet bonus, GST,
Razorpay fees, 3% buffer). The admin screen shows live profit per mode and blocks loss-making prices.
`pricing_model.py` re-checks everything when API prices or the rupee rate change.

Try-on money flow: amount is **held** in the wallet → **charged** only when the image is generated →
**released** automatically on failure, cancel, upload error or 60 s timeout.

## New in this version
- **Design variants**: boutiques add up to 8 designs per dress (colour / work type), each with its own
  photo, extra price and stock. Shoppers pick a design and try on exactly that one.
- **Small designs (motifs)**: `studio/motifs` — butti, paisley, lotus, peacock, star, leaf; placed all-over
  or as a border on skirt, blouse front/back, sleeves or dupatta; zari / resham / sequin / mirror / print;
  size, spacing, colour; live in 3D and on the 2D pattern, with a handwork cost estimate.
- **Custom stitching flow**: design or shop dress → *Get Quotes* → boutiques bid → *Accept & Pay* into escrow →
  milestone tracker → trial → delivery / dispute.
- **Security**: see SECURITY.md (secure token storage, server-side prices, idempotency, EXIF stripping,
  role gates, login lockout, SSRF-safe links).

Corrections made to the Stitch mockups for a real launch:
- Removed unverifiable claims ("RBI nodal account", "multi-signature custody", "98% accuracy",
  "99.4% scan precision", "0% commission") — replace only with claims that are true.
- Prices are no longer hard-coded (₹5 / ₹10 / ₹25 in the mockups) — all read from config / admin, and raised to profitable levels.
- Fixed copy bugs (checkout header showing "Dispute Center", private-share page titled "Product Detail").
- Merged the 3 login and 3 home variants into one clean "AURA Fashion" style.
- Confirm GST treatment of platform fees with your CA (`gstOnPlatformFeePct` placeholder).

## The 2D / 3D studio — what is real

- **2D pattern editor**: blouse front/back, sleeve, kali skirt panel and dupatta are generated from
  body measurements. Drag handles to change neckline, length, bust/waist, flare; measure tool; seam
  allowance; undo/redo; measurement presets. Changes sync to 3D instantly (same design model).
- **3D drape studio**: parametric avatar from measurements, kali skirt mesh with drape / walk / twirl
  motion (centrifugal flare), dupatta simulated as a real Verlet mass-spring cloth with gravity, wind
  and body collision. Layer visibility/lock, trims, embellishment density, AI ease suggestion.
- **Fabric lab**: GSM, stretch, bending, shear, friction, colourways, metallic zari — all feed the solver.
- **Strain inspection**: fast fit-strain estimate per zone with heatmap colouring and one-tap
  "apply ease" that writes back to the pattern. (It is a fit heuristic, not full FEA — a server
  solver can replace `computeStrain()` later.)

## Heritage library & your own designs on a dress

- **Heritage library** (`/studio/heritage`): real Indian borders, paisleys, block prints and embroidery from public-domain (CC0) museum collections (The Met, Art Institute of Chicago). Download them once with `python tools/fetch_cc0_motifs.py` (needs no key; writes `assets/motifs/`, a licence log `assets/motifs/LICENSES.csv` and the app index `src/data/heritage.generated.ts`), then restart Expo.
- **Upload your own design** (Small Designs → *Upload your own design*): a photo of a border or pattern. The app crops the plain backdrop, shrinks it to a ~2 KB tile (EXIF/GPS dropped) and the uploader must confirm they own the design or have the right to use it.
- A picture is placed like any motif: choose where (skirt border / all-over, blouse, sleeves, dupatta), work type, **height** (border thickness) and repeat. It shows live in 3D and on the 2D pattern, counts toward the free-plan layer limit and the handwork estimate.
- Code: `src/studio/tiles.ts` (pure image-tile maths), `src/studio/tilePicker.ts` (gallery / asset → tile), `src/data/heritage*.ts`, `src/app/studio/heritage.tsx`.
- Only add images whose licence allows commercial use (CC0 / public domain, or CC BY with credit). Never add scraped shop photos or "non-commercial" / "research only" datasets.
