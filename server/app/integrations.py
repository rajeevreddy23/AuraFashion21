"""Pro Studio integrations: AI texture, photoreal render, background cut-out, design assistant (LLM) and
image-to-3D. Every integration is switched off until its key is in the server environment; with
PROVIDER_MODE=mock (the default) each endpoint answers with a local stand-in so the app works end to end.

Keys never leave the server. The app only ever sees the booleans from GET /integrations/status.
Setup order and every variable: docs/API_SETUP.md.
"""
import asyncio
import base64
import hashlib
import io
import json
import re

import httpx
from fastapi import APIRouter, Depends, HTTPException
from PIL import Image, ImageDraw, ImageFilter
from pydantic import BaseModel, Field

import uuid
from contextlib import asynccontextmanager

from sqlalchemy.orm import Session

from . import pricing
from . import services as S
from .config import settings
from .db import get_db
from .models import User
from .security import _check, current_user, rate_limit, sanitize_image, sign_owned_id, unsign_owned_id

router = APIRouter()

MAX_GLB_BYTES = 30 * 1024 * 1024


# ------------------------------------------------------------------ registry (order = setup order)
def registry() -> list[dict]:
    llm = bool(settings.anthropic_api_key) or bool(settings.openai_api_key and settings.openai_model)
    return [
        {"id": "fal", "name": "fal.ai", "purpose": "AI fabric prints, photoreal renders, cut-outs, try-on", "env": ["FAL_KEY"], "configured": bool(settings.fal_key)},
        {"id": "llm", "name": "Design assistant (Anthropic or OpenAI-compatible)", "purpose": "Turns a description or a dress photo into a design spec",
         "env": ["ANTHROPIC_API_KEY", "ANTHROPIC_MODEL", "OPENAI_API_KEY", "OPENAI_MODEL", "OPENAI_BASE_URL"], "configured": llm},
        {"id": "meshy", "name": "Meshy", "purpose": "Photo of an accessory or prop to a 3D model (GLB)", "env": ["MESHY_API_KEY"], "configured": bool(settings.meshy_api_key)},
    ]


def live(integration: str) -> bool:
    if settings.provider_mode != "live":
        return False
    return next((r["configured"] for r in registry() if r["id"] == integration), False)


def gate(user: User) -> None:
    """Live calls cost real API credit: require the studio unlock (or staff) and cap use per user per hour."""
    if settings.provider_mode == "live":
        if settings.ai_requires_unlock and not (user.studio_unlocked or user.has("boutique") or user.has("admin")):
            raise HTTPException(402, "Unlock the studio to use AI tools")
        _check(f"ai:{user.id}", settings.ai_per_hour, 3600, "AI limit reached for this hour")


@asynccontextmanager
async def charged(db: Session, user: User, tool: str):
    """Live AI calls are paid per use from the wallet (price list: pricing.AI_TOOLS), refunded if the engine fails."""
    from .ops import policy as ops_policy
    if ops_policy.ai_paused():
        raise HTTPException(503, "AI features are paused for a short while. Please try again later.")
    price = pricing.AI_TOOLS[tool][1] * 100
    ref = f"ai:{tool}:{uuid.uuid4().hex}"
    with S.user_lock(user.id):
        S.hold_funds(db, user, price, ref)
        db.commit()
    try:
        yield price
    except BaseException:
        S.ledger_add(db, user.id, price, "refund", ref, "AI tool failed")
        db.commit()
        raise


@router.get("/integrations/status", dependencies=[Depends(rate_limit("read"))])
def integrations_status():
    return {"mode": settings.provider_mode, "items": [{k: v for k, v in r.items()} for r in registry()]}


# ------------------------------------------------------------------ helpers
def decode_data_uri(uri: str) -> bytes:
    m = re.match(r"^data:image/(png|jpeg|jpg|webp);base64,(.+)$", uri or "", re.S)
    if not m:
        raise HTTPException(400, "Send the image as a data URI")
    try:
        raw = base64.b64decode(m.group(2), validate=True)
    except Exception:
        raise HTTPException(400, "Bad image data")
    try:
        return sanitize_image(raw, max_side=1536, min_side=64)
    except ValueError as e:
        raise HTTPException(400, str(e))


def to_data_uri(b: bytes, mime: str = "image/jpeg") -> str:
    return f"data:{mime};base64," + base64.b64encode(b).decode()


async def fal_image(model: str, payload: dict) -> bytes:
    headers = {"Authorization": f"Key {settings.fal_key}"}
    async with httpx.AsyncClient(timeout=30) as c:
        try:
            r = await c.post(f"https://queue.fal.run/{model}", json=payload, headers=headers)
            r.raise_for_status()
            q = r.json()
            for _ in range(int(settings.job_timeout_seconds / 2)):
                s = (await c.get(q["status_url"], headers=headers)).json()
                if s.get("status") == "COMPLETED":
                    break
                await asyncio.sleep(2)
            else:
                raise HTTPException(504, "The AI engine took too long")
            res = (await c.get(q["response_url"], headers=headers)).json()
            img = res.get("image") or (res.get("images") or [{}])[0]
            got = await c.get(img["url"])
            got.raise_for_status()
            return got.content
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(502, "The AI engine could not finish this")


def mock_texture(prompt: str, size: int = 512) -> bytes:
    """Deterministic stand-in print: colour and motif density come from the words in the prompt."""
    h = int(hashlib.sha256(prompt.lower().encode()).hexdigest()[:6], 16) % 360
    img = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(img)
    import colorsys
    bg = tuple(int(v * 255) for v in colorsys.hls_to_rgb(h / 360, 0.32, 0.55))
    fg = tuple(int(v * 255) for v in colorsys.hls_to_rgb(((h + 40) % 360) / 360, 0.65, 0.6))
    d.rectangle((0, 0, size, size), fill=bg)
    step = size // 8
    for y in range(0, size, step):
        for x in range(0, size, step):
            off = step // 2 if (y // step) % 2 else 0
            cx, cy = (x + off) % size, y + step // 2
            d.ellipse((cx - step // 5, cy - step // 3, cx + step // 5, cy + step // 3), fill=fg)
    out = io.BytesIO()
    img.filter(ImageFilter.SMOOTH).save(out, "PNG")
    return out.getvalue()


# ------------------------------------------------------------------ AI fabric print
class TextureIn(BaseModel):
    prompt: str = Field(min_length=3, max_length=400)
    seamless: bool = True


@router.post("/ai/texture", dependencies=[Depends(rate_limit("job"))])
async def ai_texture(body: TextureIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    gate(user)
    if not live("fal"):
        return {"image": to_data_uri(mock_texture(body.prompt), "image/png"), "mock": True}
    prompt = f"{body.prompt}. Flat textile print swatch, top-down, even lighting, no folds, no shadows" + (", seamless repeating tile" if body.seamless else "")
    async with charged(db, user, "texture"):
        img = await fal_image(settings.fal_texture_model, {"prompt": prompt, "image_size": "square_hd", "num_images": 1})
    return {"image": to_data_uri(img), "mock": False}


# ------------------------------------------------------------------ photoreal render of a 3D snapshot
class RenderIn(BaseModel):
    image: str = Field(max_length=12_000_000)
    prompt: str = Field(default="", max_length=400)
    scene: str = Field(default="studio", pattern=r"^(studio|runway|palace|garden|beach|night)$")


SCENES = {
    "studio": "ivory seamless studio backdrop, soft key light",
    "runway": "fashion runway with spotlights and blurred audience",
    "palace": "Rajasthani palace courtyard, warm golden hour light",
    "garden": "lush garden with soft daylight",
    "beach": "beach at sunset, warm rim light",
    "night": "evening reception hall with fairy lights",
}


@router.post("/ai/render", dependencies=[Depends(rate_limit("job"))])
async def ai_render(body: RenderIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    gate(user)
    src = decode_data_uri(body.image)
    if not live("fal"):
        img = Image.open(io.BytesIO(src)).convert("RGB")
        out = io.BytesIO()
        Image.blend(img, img.filter(ImageFilter.GaussianBlur(1.5)), 0.4).save(out, "JPEG", quality=90)
        return {"image": to_data_uri(out.getvalue()), "mock": True}
    prompt = ("Turn this 3D garment render into a photorealistic fashion photograph of a model wearing it. Keep the exact "
              f"garment shape, colours, borders and motifs. Setting: {SCENES[body.scene]}. {body.prompt}").strip()
    async with charged(db, user, "render"):
        img = await fal_image(settings.fal_render_model, {"prompt": prompt, "image_url": to_data_uri(src)})
    return {"image": to_data_uri(img), "mock": False}


# ------------------------------------------------------------------ background cut-out (for fabric scans, references)
class CutoutIn(BaseModel):
    image: str = Field(max_length=12_000_000)


@router.post("/ai/cutout", dependencies=[Depends(rate_limit("job"))])
async def ai_cutout(body: CutoutIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    gate(user)
    src = decode_data_uri(body.image)
    if not live("fal"):
        return {"image": to_data_uri(src), "mock": True}
    async with charged(db, user, "cutout"):
        img = await fal_image(settings.fal_cutout_model, {"image_url": to_data_uri(src)})
    return {"image": to_data_uri(img, "image/png"), "mock": False}


# ------------------------------------------------------------------ design assistant (LLM)
class AssistantIn(BaseModel):
    text: str = Field(min_length=3, max_length=1200)


ASSISTANT_SYSTEM = (
    "You are a senior Indian couture designer. Read the client's description and answer with ONE JSON object only, "
    "no prose. Keys (omit any you cannot infer): type (lehenga|saree|blouse|gown), occasion (short text), "
    "colour {name, hex}, accent {name, hex}, fabric (one of: {fabrics}), silhouette (straight|a-line|flared|ball), "
    "sleeve (sleeveless|cap|elbow|full), neckline (high|round|sweetheart|deep), work (print|resham|zari|sequin|mirror|none), "
    "motif (butti|paisley|lotus|peacock|star|leaf), accessories (array of necklace|waist-chain|latkan|back-dori|buttons), "
    "notes (one sentence of design advice)."
)


def _extract_json(text: str) -> dict:
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        raise HTTPException(502, "The assistant gave no design")
    try:
        data = json.loads(m.group(0))
    except Exception:
        raise HTTPException(502, "The assistant gave no design")
    return data if isinstance(data, dict) else {}


async def llm_json(system: str, user_text: str) -> dict:
    async with httpx.AsyncClient(timeout=45) as c:
        try:
            if settings.anthropic_api_key:
                r = await c.post("https://api.anthropic.com/v1/messages", headers={
                    "x-api-key": settings.anthropic_api_key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
                    json={"model": settings.anthropic_model, "max_tokens": 800, "system": system, "messages": [{"role": "user", "content": user_text}]})
                r.raise_for_status()
                text = "".join(b.get("text", "") for b in r.json().get("content", []) if b.get("type") == "text")
            else:
                r = await c.post(f"{settings.openai_base_url}/chat/completions", headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                                 json={"model": settings.openai_model, "response_format": {"type": "json_object"},
                                       "messages": [{"role": "system", "content": system}, {"role": "user", "content": user_text}]})
                r.raise_for_status()
                text = r.json()["choices"][0]["message"]["content"]
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(502, "The design assistant is unavailable")
    return _extract_json(text)


FABRIC_NAMES = [
    "Pure Varanasi Raw Silk Brocade", "Organza Net", "Silk Velvet", "Georgette", "Cotton Lining", "Kanchipuram Silk", "Banarasi Katan Silk",
    "Mulmul Cotton", "Handloom Linen", "Duchess Satin", "Silk Chiffon", "Moss Crepe", "Tissue Zari", "Bridal Tulle", "Chantilly Lace",
    "Indigo Denim", "Merino Wool Suiting", "Lambskin Leather", "Polyester Blend", "Brocade Jacquard",
]


@router.post("/ai/assistant", dependencies=[Depends(rate_limit("job"))])
async def ai_assistant(body: AssistantIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    gate(user)
    if not live("llm"):
        return {"spec": {}, "mock": True}  # the app falls back to its on-device reader
    async with charged(db, user, "assistant"):
        spec = await llm_json(ASSISTANT_SYSTEM.replace("{fabrics}", ", ".join(FABRIC_NAMES)), body.text)
    return {"spec": spec, "mock": False}  # the app validates every field before using it


# ------------------------------------------------------------------ photo to pattern (vision LLM)
class PhotoIn(BaseModel):
    image: str = Field(max_length=12_000_000)


VISION_SYSTEM = (
    "You are a pattern master for Indian and western womenswear. Look at the garment in the photo and answer with ONE "
    "JSON object only, no prose. Keys (omit any you cannot see): type (lehenga|saree|blouse|gown), silhouette "
    "(straight|a-line|flared|ball), sleeve (sleeveless|cap|elbow|full), neckline (high|round|sweetheart|deep), "
    "work (print|resham|zari|sequin|mirror|none), motif (butti|paisley|lotus|peacock|star|leaf), colour {name, hex}, "
    "accent {name, hex}, kali_count (integer 4-24, visible skirt panels), skirt_length_ratio (skirt length divided by the "
    "wearer's height, 0.3-0.75), has_dupatta (bool), notes (one sentence for the cutter)."
)


async def llm_vision_json(system: str, jpeg: bytes, text: str) -> dict:
    b64 = base64.b64encode(jpeg).decode()
    async with httpx.AsyncClient(timeout=60) as c:
        try:
            if settings.anthropic_api_key:
                r = await c.post("https://api.anthropic.com/v1/messages", headers={
                    "x-api-key": settings.anthropic_api_key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
                    json={"model": settings.anthropic_model, "max_tokens": 600, "system": system, "messages": [{"role": "user", "content": [
                        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": b64}},
                        {"type": "text", "text": text}]}]})
                r.raise_for_status()
                out = "".join(b.get("text", "") for b in r.json().get("content", []) if b.get("type") == "text")
            else:
                r = await c.post(f"{settings.openai_base_url}/chat/completions", headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                                 json={"model": settings.openai_model, "response_format": {"type": "json_object"}, "messages": [
                                     {"role": "system", "content": system},
                                     {"role": "user", "content": [{"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
                                                                  {"type": "text", "text": text}]}]})
                r.raise_for_status()
                out = r.json()["choices"][0]["message"]["content"]
        except Exception:
            raise HTTPException(502, "The photo reader is unavailable")
    return _extract_json(out)


@router.post("/ai/pattern-from-photo", dependencies=[Depends(rate_limit("job"))])
async def ai_pattern_from_photo(body: PhotoIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    gate(user)
    src = decode_data_uri(body.image)  # re-encoded JPEG, metadata stripped, size-capped
    if not live("llm"):
        return {"spec": {}, "mock": True}  # the app's on-device reader (photoAI.patternFromPhoto) is used alone
    async with charged(db, user, "pattern_photo"):
        spec = await llm_vision_json(VISION_SYSTEM, src, "Read this garment for its pattern.")
    return {"spec": spec, "mock": False}  # the app checks every value against its own lists


# ------------------------------------------------------------------ image to 3D (Meshy)
class To3DIn(BaseModel):
    image: str = Field(max_length=12_000_000)


MESHY = "https://api.meshy.ai/openapi/v1/image-to-3d"


@router.post("/ai/image-to-3d", dependencies=[Depends(rate_limit("job"))])
async def ai_to3d_start(body: To3DIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    gate(user)
    src = decode_data_uri(body.image)
    if not live("meshy"):
        return {"task_id": "mock", "mock": True}
    async with charged(db, user, "image_to_3d"), httpx.AsyncClient(timeout=30) as c:
        try:
            r = await c.post(MESHY, headers={"Authorization": f"Bearer {settings.meshy_api_key}"},
                             json={"image_url": to_data_uri(src), "enable_pbr": True, "should_texture": True})
            r.raise_for_status()
            # the id is signed to this user, so nobody else can poll (or download) their model
            return {"task_id": sign_owned_id(str(r.json()["result"]), user.id), "mock": False}
        except Exception:
            raise HTTPException(502, "The 3D engine could not start")


@router.get("/ai/image-to-3d/{task_id}", dependencies=[Depends(rate_limit("read"))])
async def ai_to3d_status(task_id: str, user: User = Depends(current_user)):
    if not re.fullmatch(r"[A-Za-z0-9_.-]{1,120}", task_id):
        raise HTTPException(400, "Bad task id")
    if task_id == "mock" or not live("meshy"):
        return {"status": "SUCCEEDED", "progress": 100, "glb": None, "mock": True}
    task_id = unsign_owned_id(task_id, user.id) or ""
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", task_id):
        raise HTTPException(404, "Not found")
    async with httpx.AsyncClient(timeout=60, follow_redirects=True) as c:
        try:
            r = await c.get(f"{MESHY}/{task_id}", headers={"Authorization": f"Bearer {settings.meshy_api_key}"})
            r.raise_for_status()
            j = r.json()
            status = j.get("status", "PENDING")
            if status != "SUCCEEDED":
                return {"status": status, "progress": j.get("progress", 0), "glb": None, "mock": False}
            url = (j.get("model_urls") or {}).get("glb")
            if not url or not url.startswith("https://"):
                raise HTTPException(502, "The 3D model is not ready")
            g = await c.get(url)
            g.raise_for_status()
            if len(g.content) > MAX_GLB_BYTES:
                raise HTTPException(413, "The 3D model is too large")
            return {"status": status, "progress": 100, "glb": base64.b64encode(g.content).decode(), "mock": False}
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(502, "The 3D engine is unavailable")
