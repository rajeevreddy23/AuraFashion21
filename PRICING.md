# Dressmate: pricing and unit economics

All prices include GST (they are what the user pays). The rule is that **every sale must make a profit
even in the worst case**. The admin screen enforces this and refuses to save a price that loses money.

## Cost assumptions (November 2026)

| Item | Value used | Notes |
|---|---|---|
| USD → INR | ₹100 | Market is about ₹96.5; the buffer covers card forex markup and rupee moves |
| GST on our services | 18% (inside the price) | So ₹1 charged = ₹0.847 before costs |
| Razorpay | 2% + 18% GST = 2.36% | The same rate applies to UPI, cards and net banking on standard pricing |
| Razorpay Subscriptions | +0.9% add-on (+GST) | Used for Creator and Pro plans |
| Razorpay Route transfer | 0.25% + GST | Charged on the amount sent to the boutique |
| Risk buffer | 3% | Fraud, support and written-off failed jobs |
| Wallet bonus | up to 15% | The model assumes the user paid with the biggest bonus |
| Budget try-on API | $0.02, max $0.05 including one retry | ModelsLab / fal-hosted / Vertex class |
| Premium try-on API | FASHN v1.6 $0.075 (failed runs not billed) | Used for design try-on |
| Premium Max | FASHN Try-On Max $0.15 | Used for HD bridal try-on |
| Infra per job | ₹0.50 | Storage, bandwidth, background removal |
| Worst shipping (500 g) | ₹110 | J&K / North-East surface rate |

Money kept per ₹1 charged, worst case: `0.85 × (1/1.18 − 0.0236 − 0.03) = ₹0.675`

## Realistic garment generation (Phase 2) — one-time, per view

| Product | Price | Worst-case cost | Worst profit | Typical profit |
|---|---|---|---|---|
| Realistic garment (one view, from your drawing) | **₹15** | ₹6.50 (cap $0.06) | ₹3.62 | ₹7.41 |
| Regenerate one detail | **₹9** | ₹4.50 | ₹1.57 | ₹2.64 |
| Advanced Studio tools (lifetime, on-device) | **₹299 once** | ~₹0 per use | — | — |

The 2D sketch studio itself is free. No subscription is needed for any core journey. The server refuses to
start if any job price would lose money in the worst case (`server/app/pricing.py → assert_all_profitable`).

## Try-on (per successful image)

| Mode | Price | Worst-case cost | Worst profit | Typical profit |
|---|---|---|---|---|
| Quick preview (cheapest model, ≤$0.035) | **₹6** | ₹4.00 | ₹0.05 | ₹2.26 |
| Normal (1 person) | **₹9** | ₹5.50 | ₹0.57 | ₹4.64 |
| Dual (2 people, 2 generations) | **₹17** | ₹11.00 | ₹0.47 | ₹8.50 |
| Design (your studio design) | **₹19** | ₹8.50 | ₹4.32 | ₹6.58 |
| HD Max (heavy zari / sequins) | **₹29** | ₹16.00 | ₹3.57 | ₹7.02 |
| Live 3D studio | Free | ~₹0 (runs on the phone) | — | — |

The old ₹2 / ₹5 prices lost money on **every** try-on. ₹2 keeps only ₹1.59 after GST and the gateway,
but the cheapest commercial API already costs about ₹2.50 per image.

Router rules that keep this true:
- Quick is ₹6, not ₹5: at ₹5 the worst case loses money unless the provider costs ≤ $0.02/image (volume pricing). The router must reject any provider above $0.035 for Quick. Lower it to ₹5 only after you have a ≤ $0.02 contract.
- Normal and dual use budget models only. If a budget model fails, the fallback is another budget model, never the premium one.
- One retry at most. After that the job fails and the wallet hold is refunded.
- The user pays only for success: money is **held** from the wallet, **charged** when the image is made, and **refunded** on failure, cancel, or a 60 s timeout.

## Wallet (closed-loop; usable only inside Dressmate, not withdrawable)

| Pay | Bonus | Credit |
|---|---|---|
| ₹50 | — | ₹50 |
| ₹100 | +₹5 | ₹105 |
| ₹250 | +₹20 | ₹270 |
| ₹500 | +₹75 | ₹575 |

The minimum top-up is ₹50. A single try-on can still be paid directly by UPI or card. The maximum balance is ₹10,000.

## Optional monthly packs (not required for any feature)

| Plan | Price | Included | Worst profit (all quota used) |
|---|---|---|---|
| Free | ₹0 | 2D basic, 3D draft, 3 designs, 3 motif layers | — |
| Creator | **₹199** | 5 design try-ons, full studio, unlimited motifs, tech pack | ₹98 |
| Pro | **₹499** | 15 design + 2 HD Max try-ons, avatar rig, strain | ₹191 |

## Marketplace

| Rule | Value |
|---|---|
| Ready-to-wear commission | **15% + GST** (paid by the boutique; Dressmate pays gateway and transfer fees from it) |
| Custom stitching commission | **12% + GST** |
| Minimum order / minimum custom quote | ₹499 / ₹999 |
| Shipping | ₹79 below ₹1,499, free above |
| Non-defect return pickup | ₹99 deducted from the refund |
| Cash on delivery | Off at launch (prepaid only) to avoid RTO losses |
| Fabric pickup (custom, own fabric) | ₹99, at cost |

Worst-case platform profit per ready-to-wear order: ₹499 → ₹16.9 • ₹999 → ₹78.9 • ₹1,499 → ₹75.7 • ₹3,499 → ₹323.5.
Custom stitching keeps about 7.9% net on any quote (₹999 → ₹78.7, ₹13,500 → ₹1,064).

## Before launch, confirm with a CA
- GST registration and the GST treatment of wallet top-ups (advance for services).
- TCS (1%) as an e-commerce operator collecting for sellers.
- That the wallet stays a closed-system prepaid instrument (no cash-out, no transfer).

Re-run `pricing_model.py` (included in the zip) whenever an API price or the rupee rate changes.
