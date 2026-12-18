"""Provider abstraction layer (Phase 6).

Each processing engine ("slot") has an ordered list of providers. The router picks the first one that
  1. is configured (its API key exists on the server),
  2. costs no more than the product's max_provider_usd (pricing.py), so a price can never lose money.
Swap or add providers here without touching routes, payments or the app.

Inputs are sent to providers as base64 data URIs from our own storage, so user photos are never put on a
public URL. API keys live only in server environment variables.
"""
import asyncio
import base64
import io
from dataclasses import dataclass, field
from datetime import datetime, timezone

import httpx
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from .config import settings


class ProviderError(Exception):
    """Safe-to-show failure. Never contains keys or raw provider responses."""


@dataclass
class JobInput:
    sketch: bytes | None = None  # Phase 2: user's 2D drawing (front or back)
    garment: bytes | None = None  # Phase 3: garment image (generated design or catalog photo)
    person: bytes | None = None
    person2: bytes | None = None
    prompt: str = ""
    category: str = "auto"
    extra: dict = field(default_factory=dict)


def data_uri(b: bytes) -> str:
    return "data:image/jpeg;base64," + base64.b64encode(b).decode()


class Provider:
    name = "base"
    cost_usd = 0.0
    needs_key = ""

    def configured(self) -> bool:
        return bool(getattr(settings, self.needs_key, "")) if self.needs_key else True

    async def run(self, inp: JobInput) -> bytes:  # returns a JPEG/PNG
        raise NotImplementedError


# ------------------------------------------------------------------ mock (works offline, used in DEMO/tests)
class MockProvider(Provider):
    name = "mock"
    cost_usd = 0.0

    def __init__(self, behaviour: str):
        self.behaviour = behaviour

    async def run(self, inp: JobInput) -> bytes:
        await asyncio.sleep(0.05)
        if inp.extra.get("force_fail"):
            raise ProviderError("The engine could not process this image")
        if self.behaviour in ("generate", "edit"):
            # Keeps the drawing's exact outline (structure-preserving), adds shading + fabric grain.
            src = Image.open(io.BytesIO(inp.sketch or inp.garment)).convert("RGB")
            soft = src.filter(ImageFilter.GaussianBlur(2))
            grain = Image.effect_noise(src.size, 18).convert("RGB")
            out = Image.blend(Image.blend(src, soft, 0.5), grain, 0.08)
        else:  # try-on: garment pasted over the person's torso area
            person = Image.open(io.BytesIO(inp.person)).convert("RGB")
            garment = Image.open(io.BytesIO(inp.garment)).convert("RGB")
            w, h = person.size
            g = ImageOps.contain(garment, (int(w * 0.55), int(h * 0.6)))
            mask = Image.new("L", g.size, 0)
            ImageDraw.Draw(mask).ellipse((0, 0, *g.size), fill=220)
            person.paste(g, ((w - g.width) // 2, int(h * 0.25)), mask.filter(ImageFilter.GaussianBlur(12)))
            out = person
        buf = io.BytesIO()
        out.save(buf, "JPEG", quality=88)
        return buf.getvalue()


# ------------------------------------------------------------------ fal.ai queue API (one class, many models)
class FalProvider(Provider):
    needs_key = "fal_key"

    def __init__(self, model: str, cost_usd: float, build):
        self.model, self.cost_usd, self.build = model, cost_usd, build
        self.name = f"fal:{model}"

    async def run(self, inp: JobInput) -> bytes:
        headers = {"Authorization": f"Key {settings.fal_key}"}
        async with httpx.AsyncClient(timeout=30) as c:
            try:
                r = await c.post(f"https://queue.fal.run/{self.model}", json=self.build(inp), headers=headers)
                r.raise_for_status()
                q = r.json()
                for _ in range(int(settings.job_timeout_seconds / 2)):
                    s = (await c.get(q["status_url"], headers=headers)).json()
                    if s.get("status") == "COMPLETED":
                        break
                    await asyncio.sleep(2)
                else:
                    raise ProviderError("The engine took too long")
                res = (await c.get(q["response_url"], headers=headers)).json()
                url = res["images"][0]["url"]
                img = await c.get(url)
                img.raise_for_status()
                return img.content
            except ProviderError:
                raise
            except Exception:
                raise ProviderError("The engine could not process this image")


# ------------------------------------------------------------------ FASHN direct API (api.fashn.ai)
class FashnProvider(Provider):
    """POST /v1/run {model_name, inputs} -> {id}; poll GET /v1/status/{id} until status == completed."""
    needs_key = "fashn_api_key"
    BASE = "https://api.fashn.ai/v1"

    def __init__(self, mode: str, cost_usd: float):
        self.mode, self.cost_usd = mode, cost_usd
        self.name = f"fashn:{mode}"

    def payload(self, inp: JobInput) -> dict:
        return {"model_name": settings.fashn_model,
                "inputs": {"model_image": data_uri(inp.person), "garment_image": data_uri(inp.garment),
                           "category": inp.category if inp.category in ("tops", "bottoms", "one-pieces") else "auto",
                           "garment_photo_type": "auto", "mode": self.mode, "output_format": "jpeg"}}

    async def run(self, inp: JobInput) -> bytes:
        headers = {"Authorization": f"Bearer {settings.fashn_api_key}"}
        async with httpx.AsyncClient(timeout=30) as c:
            try:
                r = await c.post(f"{self.BASE}/run", json=self.payload(inp), headers=headers)
                r.raise_for_status()
                pid = r.json()["id"]
                for _ in range(int(settings.job_timeout_seconds / 2)):
                    s = (await c.get(f"{self.BASE}/status/{pid}", headers=headers)).json()
                    if s.get("status") == "completed":
                        break
                    if s.get("status") in ("failed", "canceled", "cancelled"):
                        raise ProviderError("The engine could not process this image")
                    await asyncio.sleep(2)
                else:
                    raise ProviderError("The engine took too long")
                img = await c.get(s["output"][0])
                img.raise_for_status()
                return img.content
            except ProviderError:
                raise
            except Exception:
                raise ProviderError("The engine could not process this image")


# ------------------------------------------------------------------ any HTTP try-on API, configured by env (no code)
class HttpTryOnProvider(Provider):
    """Generic adapter for a budget try-on API.
    Request:  POST BUDGET_TRYON_URL  {"person_image": data-uri, "garment_image": data-uri, "category": str}
    Response: {"image_url": "https://..."} or {"image_base64": "..."} (also accepts output[0] / images[0].url)."""
    needs_key = "budget_tryon_key"
    name = "http:budget"

    @property
    def cost_usd(self) -> float:  # type: ignore[override]
        return settings.budget_tryon_cost_usd

    def configured(self) -> bool:
        return bool(settings.budget_tryon_url and settings.budget_tryon_key and settings.budget_tryon_url.startswith("https://"))

    async def run(self, inp: JobInput) -> bytes:
        async with httpx.AsyncClient(timeout=settings.job_timeout_seconds) as c:
            try:
                r = await c.post(settings.budget_tryon_url, headers={"Authorization": f"Bearer {settings.budget_tryon_key}"},
                                 json={"person_image": data_uri(inp.person), "garment_image": data_uri(inp.garment), "category": inp.category})
                r.raise_for_status()
                j = r.json()
                if j.get("image_base64"):
                    return base64.b64decode(j["image_base64"])
                url = j.get("image_url") or (j.get("output") or [None])[0] or ((j.get("images") or [{}])[0] or {}).get("url")
                if not url or not str(url).startswith("https://"):
                    raise ProviderError("The engine could not process this image")
                img = await c.get(url)
                img.raise_for_status()
                return img.content
            except ProviderError:
                raise
            except Exception:
                raise ProviderError("The engine could not process this image")


# Structure-preserving prompt: the drawing is the conditioning image, not just a text description.
GEN_PROMPT = (
    "Convert this fashion design drawing into a photorealistic garment photographed on an invisible mannequin "
    "against an ivory studio background. Keep the exact silhouette, neckline, sleeves, hem length, colours, "
    "borders, motifs and pattern placement from the drawing. Add realistic {fabric} texture, natural folds, "
    "visible stitching and soft studio lighting. Do not add or remove design elements. {view} view."
)

# 3D studio snapshot -> photoreal product shot. The snapshot already has the exact garment, so keep it.
RENDER_PROMPT = (
    "Turn this 3D garment render into a photorealistic fashion photograph. Keep the garment's exact cut, drape, "
    "folds, colours, borders, motifs and proportions. Replace the CG look with real {fabric} fabric texture, "
    "fine weave detail, realistic stitching, natural skin and hair if a model is visible, and professional "
    "{lighting} lighting. Do not change the design. {view} view."
)

GEN_PROVIDERS = [
    FalProvider("fal-ai/flux-pro/kontext", 0.04, lambda i: {"prompt": i.prompt, "image_url": data_uri(i.sketch)}),
]
EDIT_PROVIDERS = [
    FalProvider("fal-ai/flux-pro/kontext", 0.04, lambda i: {"prompt": i.prompt, "image_url": data_uri(i.garment)}),
]
TRYON_STANDARD = [
    FalProvider("fal-ai/image-apps-v2/virtual-try-on", 0.04,
                lambda i: {"person_image_url": data_uri(i.person), "clothing_image_url": data_uri(i.garment), "preserve_pose": True}),
]
TRYON_DESIGN = [
    FashnProvider("balanced", 0.075),
    FalProvider("fal-ai/fashn/tryon/v1.6", 0.075,
                lambda i: {"model_image": data_uri(i.person), "garment_image": data_uri(i.garment),
                           "category": i.category, "mode": "balanced", "garment_photo_type": "flat-lay"}),
]
TRYON_ADVANCED = [
    FashnProvider("quality", 0.075),
    FalProvider("fal-ai/fashn/tryon/v1.6", 0.075,
                lambda i: {"model_image": data_uri(i.person), "garment_image": data_uri(i.garment),
                           "category": i.category, "mode": "quality", "garment_photo_type": "flat-lay"}),
]
# Quick tier needs a provider at or below $0.035. None is wired yet: plug one in here (e.g. a
# Fitroom/PixelAPI adapter) once its contract and response format are confirmed. Until then the router
# falls back to nothing and the Quick product is reported as unavailable in live mode.
TRYON_BUDGET: list[Provider] = [HttpTryOnProvider()]
RENDER_PROVIDERS = [
    FalProvider("fal-ai/flux-pro/kontext", 0.04, lambda i: {"prompt": i.prompt, "image_url": data_uri(i.sketch)}),
]

SLOTS: dict[str, list[Provider]] = {
    "garment_generation": GEN_PROVIDERS,
    "garment_edit": EDIT_PROVIDERS,
    "tryon_budget": TRYON_BUDGET,
    "tryon_standard": TRYON_STANDARD,
    "tryon_design": TRYON_DESIGN,
    "tryon_advanced": TRYON_ADVANCED,
    "photoreal_render": RENDER_PROVIDERS,
}
MOCK_BEHAVIOUR = {"garment_generation": "generate", "garment_edit": "edit", "photoreal_render": "generate"}

# What each engine slot is for, and which server env vars switch it on (shown on the app's Connections screen).
SLOT_INFO = {
    "garment_generation": ("Sketch to realistic garment", ["FAL_KEY"]),
    "garment_edit": ("Edit one detail of a generated garment", ["FAL_KEY"]),
    "photoreal_render": ("3D studio render to photo", ["FAL_KEY"]),
    "tryon_budget": ("Quick (budget) try-on", ["BUDGET_TRYON_URL", "BUDGET_TRYON_KEY", "BUDGET_TRYON_COST_USD"]),
    "tryon_standard": ("Standard photo try-on", ["FAL_KEY"]),
    "tryon_design": ("Design try-on (FASHN)", ["FASHN_API_KEY", "FAL_KEY"]),
    "tryon_advanced": ("HD try-on (FASHN quality)", ["FASHN_API_KEY", "FAL_KEY"]),
}


def engines_status(max_usd_by_slot: dict[str, float]) -> list[dict]:
    """Which engines are live. Never returns keys — only names and whether a key is present."""
    out = []
    for slot, providers in SLOTS.items():
        label, env = SLOT_INFO.get(slot, (slot, []))
        cap = max_usd_by_slot.get(slot, 0.0)
        configured = [p.name for p in providers if p.configured()]
        usable = [p.name for p in providers if p.configured() and p.cost_usd <= cap]
        out.append({"slot": slot, "label": label, "env": env, "mode": settings.provider_mode,
                    "providers": [p.name for p in providers], "configured": configured,
                    "live": settings.provider_mode == "live" and bool(usable),
                    "available": settings.provider_mode != "live" or bool(usable)})
    return out


# Engines the AI-quality agent has put on a short cool-down after failing a lot (name -> until, UTC).
# Jobs go to a backup engine of the same slot first; a cooled engine is still used when it is the only one.
COOLDOWN: dict[str, datetime] = {}


def cooled(name: str) -> bool:
    until = COOLDOWN.get(name)
    return bool(until and until > datetime.now(timezone.utc).replace(tzinfo=None))


def candidates(slot: str, max_usd: float) -> list[Provider]:
    """Engines that can run this slot within its price cap, healthy ones first (order kept within each group)."""
    if settings.provider_mode != "live":
        return [MockProvider(MOCK_BEHAVIOUR.get(slot, "tryon"))]
    ok = [p for p in SLOTS.get(slot, []) if p.configured() and p.cost_usd <= max_usd]
    return [p for p in ok if not cooled(p.name)] + [p for p in ok if cooled(p.name)]


def has_backup(name: str) -> bool:
    """True when some slot that uses this engine has another configured engine to fall back to."""
    for engines in SLOTS.values():
        names = [p.name for p in engines if p.configured()]
        if name in names and len(set(names)) > 1:
            return True
    return False


def pick_provider(slot: str, max_usd: float) -> Provider:
    c = candidates(slot, max_usd)
    if not c:
        raise ProviderError("This option is temporarily unavailable")
    return c[0]


def slot_available(slot: str, max_usd: float) -> bool:
    try:
        pick_provider(slot, max_usd)
        return True
    except ProviderError:
        return False
