/**
 * REAL-MONEY PRICING — single source of truth (all ₹, GST-inclusive = what the user pays).
 *
 * Every price was checked against worst-case costs so EVERY sale is profitable:
 *   keep = price × (1 − max wallet bonus) × (1/1.18 GST − 2.36% Razorpay − 3% risk buffer)
 *   profit = keep − worst-case provider cost        (see PRICING.md and unitEconomics() below)
 *
 * The backend loads the admin-editable table and overrides these defaults; the admin screen
 * refuses to save a price that would lose money.
 */

export type TryOnMode = 'quick' | 'normal' | 'dual' | 'design' | 'hd' | 'live';

export interface TryOnPrice {
  mode: TryOnMode;
  label: string;
  price: number; // ₹ charged per successful generation
  description: string;
  /** Provider slot the backend router uses for this job type. */
  providerSlot: 'budget' | 'premium' | 'premium_max' | 'on_device';
  /** Highest provider cost (USD) the router may spend on ONE job, including one retry. */
  maxProviderUsd: number;
  generations: number; // API calls per job (dual = 2 people)
  dailyCap: number; // per user per day — abuse / cost guard
}

export const COSTS = {
  fxInrPerUsd: 100, // conservative: market ≈ ₹96.5 + card forex markup
  gstPct: 18,
  gatewayPct: 2.36, // Razorpay 2% + 18% GST
  subscriptionGatewayPct: 3.42, // + 0.9% subscriptions add-on (+GST)
  routeTransferPct: 0.295, // Razorpay Route 0.25% + GST on amounts sent to boutiques
  riskBufferPct: 3, // fraud, support, written-off failures
  infraPerJob: 0.5, // storage, bandwidth, background removal, server time
  worstShipping: 110, // 500 g parcel to J&K / North-East
};

export const TRYON_PRICES: Record<TryOnMode, TryOnPrice> = {
  // Quick preview: cheapest hosted model only. ₹6 is the lowest price that is still profitable in the
  // worst case with a provider capped at $0.035/image (₹5 only works with a ≤$0.02 provider).
  quick: {
    mode: 'quick', label: 'Quick Preview', price: 6, generations: 1,
    description: 'Fast, lower-detail preview on the budget model. Best for plain and printed dresses.',
    providerSlot: 'budget', maxProviderUsd: 0.035, dailyCap: 40,
  },
  normal: {
    mode: 'normal', label: 'Normal Try-On', price: 9, generations: 1,
    description: 'One person, one outfit. Any catalog dress, a variant, or a dress you upload.',
    providerSlot: 'budget', maxProviderUsd: 0.05, dailyCap: 40,
  },
  dual: {
    mode: 'dual', label: 'Dual Try-On', price: 17, generations: 2,
    description: 'Two people in one photo. Style adapted for men and women; one dress image = same style on both.',
    providerSlot: 'budget', maxProviderUsd: 0.05, dailyCap: 20,
  },
  design: {
    mode: 'design', label: 'Design Try-On', price: 19, generations: 1,
    description: 'Your own 2D/3D studio design (with motifs) rendered on your photo by the premium model.',
    providerSlot: 'premium', maxProviderUsd: 0.075, dailyCap: 20,
  },
  hd: {
    mode: 'hd', label: 'HD Max Try-On', price: 29, generations: 1,
    description: 'Highest detail for heavy embroidery, zari and sequins (bridal). Premium Max model.',
    providerSlot: 'premium_max', maxProviderUsd: 0.15, dailyCap: 10,
  },
  live: {
    mode: 'live', label: 'Live 3D Studio', price: 0, generations: 0,
    description: 'Runs on your device — no per-use charge. Advanced tools are in Creator / Pro.',
    providerSlot: 'on_device', maxProviderUsd: 0, dailyCap: 9999,
  },
};

/**
 * Wallet: closed-loop credit usable only inside Dressmate (not withdrawable / transferable).
 * Bonus never exceeds 15% — the pricing model already absorbs a 15% bonus.
 */
export const WALLET_PACKS = [
  { id: 'pack50', pay: 50, bonus: 0, tag: '5 normal try-ons' },
  { id: 'pack100', pay: 100, bonus: 5, tag: '+5% bonus' },
  { id: 'pack250', pay: 250, bonus: 20, tag: 'Most popular' },
  { id: 'pack500', pay: 500, bonus: 75, tag: 'Best value +15%' },
];
export const MIN_TOPUP = 50;
export const MAX_WALLET_BALANCE = 10000; // keeps the wallet a small closed-loop balance
export const WELCOME_FREE_TRYONS = 0; // marketing lever — each free try-on costs up to ₹5.50

/** Advanced 2D/3D studio tools — ONE-TIME purchase, lifetime. Runs on the device, so no per-use API cost. */
export const STUDIO_UNLOCK_PRICE = 299;
/** Every premium feature is free for every user while this is true (owner's choice, Dec 2026). */
export const PREMIUM_FREE = true;

/** Optional monthly packs. No core journey (design, generation, try-on, real dress) requires one. */
export interface Plan {
  id: 'free' | 'creator' | 'pro';
  name: string;
  price: number;
  includedDesignTryOns: number;
  includedHd: number;
  maxDesigns: number;
  perks: string[];
}
export const PLANS: Plan[] = [
  {
    id: 'free', name: 'Free', price: 0, includedDesignTryOns: 0, includedHd: 0, maxDesigns: 20,
    perks: ['Full 2D sketch studio: templates, components, layers, pattern files and image downloads', '20 saved private designs', 'Pay only for what you generate or try on', '3D preview (draft)'],
  },
  {
    id: 'creator', name: 'Creator', price: 199, includedDesignTryOns: 5, includedHd: 0, maxDesigns: 50,
    perks: ['Full 2D + 3D studio, 50 designs', 'Unlimited motifs & small designs', 'Fabric & physics lab', '5 design try-ons / month', 'Tech pack PDF export'],
  },
  {
    id: 'pro', name: 'Pro', price: 499, includedDesignTryOns: 15, includedHd: 2, maxDesigns: 500,
    perks: ['Everything in Creator', 'Avatar fit rig & strain inspection', '15 design + 2 HD Max try-ons / month', 'Priority queue', 'Share designs with boutiques'],
  },
];

/** Marketplace & custom stitching money rules. */
export const COMMERCE = {
  readyToWearCommissionPct: 15, // + GST on commission, invoiced to the boutique
  customCommissionPct: 12,
  minOrder: 499,
  minCustomQuote: 999,
  freeShippingAbove: 1499,
  shippingFee: 79,
  fabricPickupFee: 99, // at cost, for custom stitching when the customer gives fabric
  nonDefectReturnFee: 99, // reverse pickup for size/change-of-mind returns
  maxVariantsPerDress: 8,
  maxVariantExtra: 5000,
  codEnabled: false, // prepaid only at launch (cuts RTO losses)
  escrowMilestones: [
    { key: 'cut', label: 'Fabric received & cutting approved', pct: 20 },
    { key: 'trial', label: 'Trial fitting approved', pct: 40 },
    { key: 'delivery', label: 'Delivered & accepted by customer', pct: 40 },
  ],
  acceptanceWindowHours: 48,
  disputeResponseHours: 72,
  bidWindowHours: 48,
  /** Confirm GST/TCS treatment with your CA before launch. */
  tcsPct: 1,
};

export const RETENTION = { inputPhotoDeletedAfterJob: true, resultKeptHours: 24 };

export const rupee = (n: number, opts: { decimals?: boolean } = {}) =>
  '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: opts.decimals ? 2 : 0, maximumFractionDigits: opts.decimals ? 2 : 0 });

/** Rupees Dressmate keeps from ₹1 charged (after GST, gateway, risk buffer and worst-case wallet bonus). */
export const keepFactor = (maxBonusPct = 15, gatewayPct = COSTS.gatewayPct) =>
  (1 - maxBonusPct / 100) * (1 / (1 + COSTS.gstPct / 100) - gatewayPct / 100 - COSTS.riskBufferPct / 100);

/** Worst-case profit of one successful try-on at a given price. Negative = loss. */
export function unitEconomics(p: Pick<TryOnPrice, 'price' | 'maxProviderUsd' | 'generations'>) {
  const keep = p.price * keepFactor();
  const cost = p.maxProviderUsd * COSTS.fxInrPerUsd * p.generations + COSTS.infraPerJob * Math.max(1, p.generations);
  return { keep, cost, profit: keep - cost, minPrice: Math.ceil(cost / keepFactor()) };
}

/** Platform profit on a ready-to-wear order (worst-case shipping). */
export function orderEconomics(subtotal: number) {
  const ship = subtotal >= COMMERCE.freeShippingAbove ? 0 : COMMERCE.shippingFee;
  const comm = (subtotal * COMMERCE.readyToWearCommissionPct) / 100;
  const profit = comm + ship / 1.18 - ((subtotal + ship) * COSTS.gatewayPct) / 100 - ((subtotal - comm) * COSTS.routeTransferPct) / 100 - COSTS.worstShipping;
  return { ship, comm, profit };
}

export function applyRemotePricing(remote: Partial<Record<TryOnMode, Partial<TryOnPrice>>>) {
  (Object.keys(remote) as TryOnMode[]).forEach((k) => {
    if (TRYON_PRICES[k]) Object.assign(TRYON_PRICES[k], remote[k]);
  });
}
