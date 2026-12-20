"""Server-owned price list (paise). The app only displays these; it never sends an amount.

Worst-case profit check (same formula as the app's pricing model):
  keep = price * 0.85 * (1/1.18 - 0.0236 - 0.03)   -> about 0.675 of the price
  profit = keep - (max provider cost * ₹100/USD * generations + ₹0.5 infra per generation)
`assert_all_profitable()` runs at start-up and refuses to boot with a loss-making price.
"""
from dataclasses import dataclass

FX = 100.0
KEEP = 0.85 * (1 / 1.18 - 0.0236 - 0.03)
INFRA = 0.5


@dataclass(frozen=True)
class JobProduct:
    kind: str
    label: str
    price_inr: int
    max_provider_usd: float  # provider router refuses anything above this
    generations: int
    slot: str  # which engine handles it
    eta_seconds: int
    daily_cap: int

    @property
    def price(self) -> int:  # paise
        return self.price_inr * 100

    def worst_profit_inr(self) -> float:
        return self.price_inr * KEEP - (self.max_provider_usd * FX * self.generations + INFRA * self.generations)


JOBS: dict[str, JobProduct] = {p.kind: p for p in [
    # Phase 2 — realistic garment generation from the user's sketch (one view per job)
    JobProduct("generate", "Realistic Garment (one view)", 15, 0.06, 1, "garment_generation", 40, 30),
    JobProduct("regenerate", "Regenerate a detail", 9, 0.04, 1, "garment_edit", 30, 40),
    # 3D Render Studio snapshot -> photoreal image (same engine class as generation)
    JobProduct("render_photoreal", "Photoreal 3D Render", 15, 0.06, 1, "photoreal_render", 40, 30),
    # Phase 3 — try-on. Standard image try-on vs design try-on use different engines and prices.
    JobProduct("tryon_quick", "Quick Preview Try-On", 6, 0.035, 1, "tryon_budget", 20, 40),
    JobProduct("tryon_normal", "Standard Try-On", 9, 0.05, 1, "tryon_standard", 25, 40),
    JobProduct("tryon_dual", "Dual Try-On", 17, 0.05, 2, "tryon_standard", 45, 20),
    JobProduct("tryon_design", "Design Try-On", 19, 0.075, 1, "tryon_design", 40, 20),
    JobProduct("tryon_hd", "Advanced HD Try-On", 29, 0.15, 1, "tryon_advanced", 60, 10),
    # AI Fashion Studio (studio_ai.py). Each is one image from an image-capable engine; extra views are separate,
    # cheaper jobs so a user only pays for the angles they ask for.
    JobProduct("ai_design", "AI design from your description", 15, 0.06, 1, "text_to_image", 40, 30),
    JobProduct("sketch_convert", "Sketch to dress", 15, 0.06, 1, "garment_generation", 40, 30),
    JobProduct("redesign", "Redesign an uploaded photo", 15, 0.06, 1, "garment_edit", 40, 30),
    JobProduct("design_edit", "Change one part of a design", 9, 0.04, 1, "garment_edit", 30, 60),
    JobProduct("design_angle", "Extra design view", 9, 0.04, 1, "garment_edit", 30, 60),
    JobProduct("model_shoot", "Design on an AI model", 15, 0.06, 1, "garment_edit", 40, 30),
    JobProduct("tryon_angle", "Extra try-on view", 9, 0.04, 1, "garment_edit", 30, 60),
]}

# AI lab tools: charged per use from the wallet when the server runs live keys (free in mock/demo mode).
# (label, price ₹, worst-case provider cost USD). Same worst-case profit check as jobs.
AI_TOOLS: dict[str, tuple[str, int, float]] = {
    "texture": ("AI fabric print", 6, 0.03),
    "render": ("AI scene render", 9, 0.04),
    "cutout": ("Background cut-out", 3, 0.01),
    "assistant": ("AI designer brief", 4, 0.02),
    "pattern_photo": ("AI photo-to-pattern read", 6, 0.03),
    "read_reference": ("AI reading of an uploaded outfit", 6, 0.03),
    "image_to_3d": ("Photo to 3D model", 99, 0.6),
}


def ai_tool_profit_inr(tool: str) -> float:
    _label, price, usd = AI_TOOLS[tool]
    return price * KEEP - (usd * FX + INFRA)


# One-time products (no subscription is required for any core journey)
STUDIO_UNLOCK_INR = 299  # Advanced Studio tools, lifetime, on-device (no per-use API cost)
WALLET_PACKS = {"pack50": (50, 0), "pack100": (100, 5), "pack250": (250, 20), "pack500": (500, 75)}  # pay, bonus ₹
MIN_CUSTOM_QUOTE_INR = 999
MAX_CUSTOM_QUOTE_INR = 500_000
CUSTOM_COMMISSION_PCT = 12
FABRIC_PICKUP_INR = 99  # courier pickup of the customer's fabric, charged at cost
MAX_WALLET_BALANCE_INR = 10_000


def assert_all_profitable() -> None:
    for p in JOBS.values():
        if p.worst_profit_inr() <= 0:
            raise RuntimeError(f"Price for {p.kind} loses money in the worst case")
    for t in AI_TOOLS:
        if ai_tool_profit_inr(t) <= 0:
            raise RuntimeError(f"Price for AI tool {t} loses money in the worst case")
    for pay, bonus in WALLET_PACKS.values():
        if bonus > pay * 0.15:
            raise RuntimeError("Wallet bonus above 15% breaks the pricing model")


def public_price_list() -> dict:
    return {
        "jobs": {k: {"label": p.label, "price": p.price_inr, "eta_seconds": p.eta_seconds} for k, p in JOBS.items()},
        "ai_tools": {k: {"label": v[0], "price": v[1]} for k, v in AI_TOOLS.items()},
        "studio_unlock": STUDIO_UNLOCK_INR,
        "wallet_packs": {k: {"pay": v[0], "bonus": v[1]} for k, v in WALLET_PACKS.items()},
        "custom": {"min_quote": MIN_CUSTOM_QUOTE_INR, "commission_pct": CUSTOM_COMMISSION_PCT, "fabric_pickup": FABRIC_PICKUP_INR},
    }
