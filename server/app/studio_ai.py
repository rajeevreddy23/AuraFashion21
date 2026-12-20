"""AI Fashion Studio (Describe, Build, Sketch, Upload & Transform, Try-on views).

Modular services behind the studio, all on the existing job + wallet pipeline:
  * Fashion prompt understanding   -> POST /studio/understand (LLM when configured, else the app's on-device reader)
  * Reference image analysis       -> POST /studio/read-reference (vision LLM when configured)
  * Dress generation / sketch / redesign / editing / angles / AI-model shoot -> paid jobs (see JOB_KINDS)
  * Engine status for the app      -> GET /studio/status (which features are live, never keys)

Every prompt is built here from a cleaned, size-limited design spec, so user text can only describe a garment.
Images come from image-capable engines (providers.py); a text model never "draws". If an engine is not
configured the app shows that the feature needs setup instead of a fake image.
"""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from . import pricing
from . import services as S
from .config import settings
from .db import get_db
from .models import User
from .providers import slot_available
from .security import current_user, rate_limit

router = APIRouter()

# ------------------------------------------------------------------ job kinds owned by the studio
JOB_KINDS = ("ai_design", "sketch_convert", "redesign", "design_edit", "design_angle", "model_shoot", "tryon_angle")
VIEWS = ("front", "back", "left", "right", "three_quarter_front", "three_quarter_back", "closeup")
VIEW_TEXT = {
    "front": "front view, facing the camera",
    "back": "back view, seen from directly behind, showing the full back of the garment",
    "left": "left side profile view",
    "right": "right side profile view",
    "three_quarter_front": "three-quarter front view, turned about 45 degrees",
    "three_quarter_back": "three-quarter back view, turned about 135 degrees so the back and one side show",
    "closeup": "close-up detail shot of the neckline, trims and fabric texture",
}

SPEC_TEXT_KEYS = ("aesthetic", "garment", "neckline", "sleeves", "silhouette", "length", "fit", "fabric", "colour", "colour2",
                  "print", "back", "notes", "occasion", "accessories")
SPEC_LIST_KEYS = ("aesthetics", "details", "fabrics")


def clean_spec(spec: dict | None) -> dict:
    """Keep only known keys with short, plain text. Anything else is dropped."""
    out: dict = {}
    if not isinstance(spec, dict):
        return out
    world = spec.get("world")
    out["world"] = world if world in ("genz", "classic") else "genz"
    out["fusion"] = bool(spec.get("fusion"))
    for k in SPEC_TEXT_KEYS:
        v = spec.get(k)
        if isinstance(v, str) and v.strip():
            out[k] = S.clean_instruction(v, 160 if k == "notes" else 60)
    for k in SPEC_LIST_KEYS:
        v = spec.get(k)
        if isinstance(v, list):
            items = [S.clean_instruction(x, 40) for x in v[:12] if isinstance(x, str) and x.strip()]
            if items:
                out[k] = items
    return out


def describe(spec: dict) -> str:
    """One plain description of the outfit, used by every prompt so all views describe the SAME design."""
    g = spec.get("garment") or "outfit"
    looks = ", ".join(spec.get("aesthetics") or ([spec["aesthetic"]] if spec.get("aesthetic") else []))
    parts = [f"{looks + ' ' if looks else ''}{g}"]
    if spec.get("silhouette"):
        parts.append(f"{spec['silhouette']} silhouette")
    if spec.get("length"):
        parts.append(f"{spec['length']} length")
    if spec.get("fit"):
        parts.append(f"{spec['fit']} fit")
    if spec.get("neckline"):
        parts.append(f"{spec['neckline']} neckline")
    if spec.get("sleeves"):
        parts.append(f"{spec['sleeves']} sleeves")
    fabrics = spec.get("fabrics") or ([spec["fabric"]] if spec.get("fabric") else [])
    if fabrics:
        parts.append("in " + " and ".join(fabrics))
    if spec.get("colour"):
        parts.append(f"main colour {spec['colour']}" + (f" with {spec['colour2']} accents" if spec.get("colour2") else ""))
    if spec.get("print") and spec["print"].lower() not in ("solid", "none"):
        parts.append(f"{spec['print']} print")
    if spec.get("details"):
        parts.append("details: " + ", ".join(spec["details"]))
    if spec.get("accessories"):
        parts.append(f"styled with {spec['accessories']}")
    if spec.get("back"):
        parts.append(f"back design: {spec['back']}")
    if spec.get("occasion"):
        parts.append(f"for {spec['occasion']}")
    if spec.get("notes"):
        parts.append(spec["notes"])
    return "; ".join(parts)


def world_rule(spec: dict) -> str:
    if spec.get("world") == "classic":
        return ("Classic, elegant styling with fine Indian or formal tailoring, premium finishing and graceful proportions. ")
    if spec.get("fusion"):
        return "Gen Z fusion styling: contemporary and expressive, mixing modern streetwear cuts with the traditional elements asked for. "
    return ("Gen Z contemporary fashion: trend-led, expressive, modern western or Korean-inspired styling. It is NOT a saree, "
            "NOT a salwar suit, NOT bridal wear and NOT a traditional blouse. ")


PRODUCT_SHOT = ("Photorealistic fashion photograph of one original garment on an invisible mannequin against a clean light studio "
                "background, soft even lighting, true-to-life fabric texture, visible seams and stitching, sharp focus, no text, "
                "no logo, no watermark. ")


def prompt_for(kind: str, p: dict) -> str:
    spec = p.get("spec") or {}
    d = describe(spec)
    view = VIEW_TEXT.get(p.get("view", "front"), VIEW_TEXT["front"])
    keep = ("Keep it the exact same design: identical colours, fabric, prints, embroidery, trims, accessories, stitching, "
            "length and proportions. Do not invent new design elements. ")
    if kind == "ai_design":
        return f"{PRODUCT_SHOT}{world_rule(spec)}The garment: {d}. {view.capitalize()}."
    if kind == "sketch_convert":
        return ("Convert this fashion sketch into a photorealistic garment photographed on an invisible mannequin against a clean "
                "light studio background. Follow the drawing exactly: its outline, neckline, sleeves, hem length, colours, "
                f"proportions and every drawn detail. {world_rule(spec)}Interpret it as: {d}. Add realistic fabric texture, natural "
                f"folds and visible stitching. Do not add anything the drawing does not show. {view.capitalize()}.")
    if kind == "redesign":
        instr = p.get("instruction") or "recreate this design as a clean studio product photo"
        return (f"This photo is a fashion reference. {instr.rstrip('.')}. {world_rule(spec)}Target design: {d}. Show the result as "
                f"{PRODUCT_SHOT.lower()}Keep everything the instruction does not change.")
    if kind == "design_edit":
        return (f"Edit this garment photo. Change only this: {p.get('instruction', '')}. Keep every other part of the garment, its "
                f"colours, fabric, silhouette, background and camera angle exactly the same. The updated design is: {d}.")
    if kind == "design_angle":
        return (f"Show this exact same garment from a different angle: {view}. {keep}Same invisible-mannequin studio photo style, "
                f"same background and lighting. Design reference: {d}.")
    if kind == "tryon_angle":
        return (f"Show this exact same person wearing this exact same outfit from a different angle: {view}. Keep the same face, "
                f"hair, skin tone, body proportions, pose style, background and lighting. {keep}Outfit reference: {d}.")
    if kind == "model_shoot":
        m = p.get("model") or {}
        who = f"an adult {m.get('gender', 'female')} fashion model"
        bits = [f"{m['body']} body shape" if m.get("body") else "", f"{m['skin']} skin tone" if m.get("skin") else "",
                f"{m['hair']} hair" if m.get("hair") else "", f"{m['pose']} pose" if m.get("pose") else ""]
        look = ", ".join(b for b in bits if b)
        bg = m.get("background") or "clean studio"
        return (f"Photorealistic full-length fashion photo of {who}{', ' + look if look else ''}, wearing exactly this garment. "
                f"{keep}Background: {bg}. Natural skin and hair, professional fashion photography, {view}. No text, no logo.")
    return d


# ------------------------------------------------------------------ model options are picked from lists, never free text
MODEL_OPTIONS = {
    "gender": ("female", "male"),
    "body": ("slim", "average", "curvy", "plus-size", "athletic", "petite", "tall"),
    "skin": ("fair", "light", "medium", "wheatish", "tan", "brown", "deep"),
    "hair": ("long straight", "long wavy", "curly", "short bob", "pixie", "braided", "high bun", "short crop", "shoulder-length"),
    "pose": ("standing straight", "walking", "hand on hip", "relaxed", "editorial"),
    "background": ("clean studio", "city street", "rooftop at golden hour", "garden", "runway", "neon night", "palace courtyard", "beach"),
}


def clean_model(m: dict | None) -> dict:
    out = {}
    for k, allowed in MODEL_OPTIONS.items():
        v = (m or {}).get(k)
        if v in allowed:
            out[k] = v
    out.setdefault("gender", "female")
    return out


# ------------------------------------------------------------------ status: which studio features are live
FEATURE_JOBS = {
    "describe": "ai_design", "sketch": "sketch_convert", "redesign": "redesign", "edit": "design_edit",
    "angles": "design_angle", "model": "model_shoot", "tryon": "tryon_design", "tryon_angles": "tryon_angle",
}


def _job_live(kind: str) -> bool:
    p = pricing.JOBS[kind]
    return settings.provider_mode == "live" and slot_available(p.slot, p.max_provider_usd)


@router.get("/studio/status", dependencies=[Depends(rate_limit("read"))])
def studio_status():
    """The app shows 'needs setup' for anything not live. Test (mock) engines never count as live."""
    from .integrations import live
    feats = {f: _job_live(k) for f, k in FEATURE_JOBS.items()}
    feats["assistant"] = live("llm")
    return {"mode": settings.provider_mode, "features": feats,
            "setup": {"images": ["FAL_KEY", "PROVIDER_MODE=live"], "tryon": ["FASHN_API_KEY or FAL_KEY"],
                      "assistant": ["ANTHROPIC_API_KEY or OPENAI_API_KEY"]},
            "prices": {k: pricing.JOBS[k].price_inr for k in (*JOB_KINDS, "tryon_design", "tryon_hd")}}


# ------------------------------------------------------------------ prompt understanding (LLM, optional)
UNDERSTAND_SYSTEM = (
    "You turn a shopper's outfit description into a design spec for a fashion studio. Answer with ONE JSON object only, "
    "no prose. Keys (omit any not mentioned or implied): aesthetics (list of style names, e.g. Y2K, Korean, Streetwear, "
    "Coquette, Old Money, Dark Feminine, Soft Girl, Grunge, Cyberpunk, Indie, Minimalist, Oversized, Festival, Partywear, "
    "Athleisure, or for classic: Saree, Lehenga, Anarkali, Kurti, Salwar suit, Bridal, Indo-Western, Gown), garment, "
    "neckline, sleeves, silhouette, length, fit, fabric, colour, colour2, print, details (list), accessories, back, occasion, "
    "notes (one short sentence). Use plain fashion words. World: {world}. {rule}"
)
EDIT_SYSTEM = (
    "You edit a fashion design spec. You get the current spec as JSON and one change request. Answer with ONE JSON object: "
    '{"changes": {only the spec keys that change, same key names as the spec}, "instruction": "one short sentence describing '
    'only the visual change, for an image editor"}. Never change keys the request does not mention.'
)


class UnderstandIn(BaseModel):
    text: str = Field(min_length=2, max_length=600)
    world: str = Field(default="genz", pattern=r"^(genz|classic)$")
    spec: dict | None = None  # present = this is an edit of an existing design


@router.post("/studio/understand", dependencies=[Depends(rate_limit("job"))])
async def understand(body: UnderstandIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    from . import integrations as AI
    AI.gate(user)
    if not AI.live("llm"):
        return {"mock": True}  # the app's on-device reader handles it (free)
    text = S.clean_instruction(body.text, 600)
    async with AI.charged(db, user, "assistant"):
        if body.spec:
            cur = clean_spec({**body.spec, "world": body.world})
            out = await AI.llm_json(EDIT_SYSTEM, f"Current spec: {cur}\nChange request: {text}")
            changes = clean_spec({**(out.get("changes") or {}), "world": body.world})
            changes = {k: v for k, v in changes.items() if k in (out.get("changes") or {})}
            return {"mock": False, "changes": changes, "instruction": S.clean_instruction(str(out.get("instruction", "")), 200)}
        rule = "" if body.world == "classic" else "Do not suggest sarees, salwar suits or bridal wear unless the text asks for them."
        out = await AI.llm_json(UNDERSTAND_SYSTEM.replace("{world}", body.world).replace("{rule}", rule), text)
    return {"mock": False, "spec": clean_spec({**out, "world": body.world})}


class ReadIn(BaseModel):
    asset_id: str = Field(min_length=4, max_length=64)
    world: str = Field(default="genz", pattern=r"^(genz|classic)$")


READ_SYSTEM = (
    "Look at the garment in this fashion photo or drawing and answer with ONE JSON object only, no prose. Keys (omit what "
    "you cannot see): garment, silhouette, neckline, sleeves, length, fit, fabric (how it looks), colour, colour2, print, "
    "details (list), back, aesthetics (list of style names). Plain fashion words, describe only what is visible."
)


@router.post("/studio/read-reference", dependencies=[Depends(rate_limit("job"))])
async def read_reference(body: ReadIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    from . import integrations as AI
    a = S.owned_asset(db, user, body.asset_id, ("garment", "generated", "sketch"))
    AI.gate(user)
    if not AI.live("llm"):
        return {"mock": True}
    async with AI.charged(db, user, "read_reference"):
        out = await AI.llm_vision_json(READ_SYSTEM, S.read_asset(a), "Describe this garment.")
    return {"mock": False, "spec": clean_spec({**out, "world": body.world})}

