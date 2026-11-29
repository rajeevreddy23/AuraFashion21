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


# Structure-preserving prompt: the drawing is the conditioning image, not just a text description.
GEN_PROMPT = (
    "Convert this fashion design drawing into a photorealistic garment photographed on an invisible mannequin "
    "against an ivory studio background. Keep the exact silhouette, neckline, sleeves, hem length, colours, "
    "borders, motifs and pattern placement from the drawing. Add realistic {fabric} texture, natural folds, "
    "visible stitching and soft studio lighting. Do not add or remove design elements. {view} view."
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
    FalProvider("fal-ai/fashn/tryon/v1.6", 0.075,
                lambda i: {"model_image": data_uri(i.person), "garment_image": data_uri(i.garment),
                           "category": i.category, "mode": "balanced", "garment_photo_type": "flat-lay"}),
]
TRYON_ADVANCED = [
    FalProvider("fal-ai/fashn/tryon/v1.6", 0.075,
                lambda i: {"model_image": data_uri(i.person), "garment_image": data_uri(i.garment),
                           "category": i.category, "mode": "quality", "garment_photo_type": "flat-lay"}),
]
# Quick tier needs a provider at or below $0.035. None is wired yet: plug one in here (e.g. a
# Fitroom/PixelAPI adapter) once its contract and response format are confirmed. Until then the router
# falls back to nothing and the Quick product is reported as unavailable in live mode.
TRYON_BUDGET: list[Provider] = []

SLOTS: dict[str, list[Provider]] = {
    "garment_generation": GEN_PROVIDERS,
    "garment_edit": EDIT_PROVIDERS,
    "tryon_budget": TRYON_BUDGET,
    "tryon_standard": TRYON_STANDARD,
    "tryon_design": TRYON_DESIGN,
    "tryon_advanced": TRYON_ADVANCED,
}
MOCK_BEHAVIOUR = {"garment_generation": "generate", "garment_edit": "edit"}


def pick_provider(slot: str, max_usd: float) -> Provider:
    if settings.provider_mode != "live":
        return MockProvider(MOCK_BEHAVIOUR.get(slot, "tryon"))
    for p in SLOTS.get(slot, []):
        if p.configured() and p.cost_usd <= max_usd:
            return p
    raise ProviderError("This option is temporarily unavailable")


def slot_available(slot: str, max_usd: float) -> bool:
    try:
        pick_provider(slot, max_usd)
        return True
    except ProviderError:
        return False
