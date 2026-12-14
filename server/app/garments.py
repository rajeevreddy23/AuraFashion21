"""Dresses shared from outside the app (shopping-site links, gallery screenshots).

import_from_link(): safe server-side fetch of a product page → main product image + title + price.
  - https only; every hop's host must resolve to PUBLIC IP addresses (blocks SSRF to localhost, 10.x, 169.254.x…)
  - redirects followed manually (max 3) and re-checked; strict timeouts and size limits; HTML / image types only
analyze_image(): free, on-server quality check of the dress image so the user knows before paying.
"""
import html as htmllib
import io
import ipaddress
import json
import re
import socket
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlparse

import httpx
from PIL import Image, ImageFilter, ImageStat

MAX_HTML = 2_000_000
MAX_IMG = 8_000_000
TIMEOUT = httpx.Timeout(8.0, connect=4.0)
UA = "Mozilla/5.0 (compatible; AuraFashionBot/1.0; personal try-on preview)"
# Sites that have asked not to be fetched can be listed here (or loaded from the admin table).
DENYLIST: set[str] = set()


class ImportError_(Exception):
    """User-safe message."""


def _public_host(host: str) -> bool:
    if not host or host.endswith((".local", ".internal", ".localhost")) or host == "localhost":
        return False
    try:
        infos = socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global or ip.is_multicast:
            return False
    return True


def check_url(url: str) -> str:
    u = urlparse(url.strip())
    if u.scheme != "https" or not u.hostname or len(url) > 2048 or u.username or u.password:
        raise ImportError_("Paste a public https:// link")
    if u.port not in (None, 443):
        raise ImportError_("Paste a public https:// link")
    host = u.hostname.lower()
    if host in DENYLIST or any(host.endswith("." + d) for d in DENYLIST):
        raise ImportError_("This site does not allow importing — upload a screenshot instead")
    if not _public_host(host):
        raise ImportError_("This link cannot be opened")
    return u.geturl()


def _get(url: str, kind: str, limit: int) -> tuple[bytes, str, str]:
    """Fetch with manual, re-validated redirects. Returns (body, content_type, final_url)."""
    for _ in range(4):
        url = check_url(url)
        # trust_env=False: never route through an env proxy, so the peer check below sees the real server
        with httpx.Client(timeout=TIMEOUT, follow_redirects=False, trust_env=False,
                          headers={"User-Agent": UA, "Accept": "text/html,image/*"}) as c:
            with c.stream("GET", url) as r:
                # DNS-rebinding guard: check the address we actually connected to, not only what DNS said earlier
                stream = r.extensions.get("network_stream")
                peer = stream.get_extra_info("server_addr") if stream is not None else None
                # fail closed: if we can't see where we connected, don't read the answer
                if not peer:
                    raise ImportError_("This link cannot be opened")
                ip = ipaddress.ip_address(peer[0])
                if not ip.is_global or ip.is_multicast:
                    raise ImportError_("This link cannot be opened")
                if r.is_redirect:
                    url = urljoin(url, r.headers.get("location", ""))
                    continue
                if r.status_code != 200:
                    raise ImportError_("The site did not return the page — upload a screenshot instead")
                ctype = r.headers.get("content-type", "").split(";")[0].strip().lower()
                if kind == "html" and ctype not in ("text/html", "application/xhtml+xml"):
                    raise ImportError_("That link is not a product page")
                if kind == "image" and not ctype.startswith("image/"):
                    raise ImportError_("Could not read the dress image")
                buf = bytearray()
                for chunk in r.iter_bytes():
                    buf += chunk
                    if len(buf) > limit:
                        raise ImportError_("The page is too large")
                return bytes(buf), ctype, url
    raise ImportError_("Too many redirects")


@dataclass
class Product:
    title: str = ""
    image: str = ""
    price: float | None = None
    currency: str = ""
    site: str = ""
    images: list[str] = field(default_factory=list)


def parse_product_html(html: str, base_url: str) -> Product:
    """Reads Open Graph / Twitter tags and schema.org Product JSON-LD (what shopping sites publish for previews)."""
    p = Product(site=(urlparse(base_url).hostname or "").removeprefix("www."))
    metas: dict[str, str] = {}
    for m in re.finditer(r"<meta\s+[^>]*>", html[:400_000], re.I):
        tag = m.group(0)
        k = re.search(r'(?:property|name|itemprop)\s*=\s*["\']([^"\']+)["\']', tag, re.I)
        v = re.search(r'content\s*=\s*["\']([^"\']*)["\']', tag, re.I)
        if k and v:
            metas.setdefault(k.group(1).lower(), htmllib.unescape(v.group(1)))
    p.title = metas.get("og:title") or metas.get("twitter:title") or ""
    img = metas.get("og:image:secure_url") or metas.get("og:image") or metas.get("twitter:image") or metas.get("image")
    for key in ("product:price:amount", "og:price:amount", "price"):
        if metas.get(key):
            try:
                p.price = float(re.sub(r"[^\d.]", "", metas[key]))
                p.currency = metas.get(key.replace("amount", "currency"), "") or metas.get("product:price:currency", "")
                break
            except ValueError:
                pass
    for block in re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', html, re.S | re.I)[:10]:
        try:
            data = json.loads(block.strip())
        except ValueError:
            continue
        for node in data if isinstance(data, list) else data.get("@graph", [data]) if isinstance(data, dict) else []:
            if not isinstance(node, dict) or "product" not in str(node.get("@type", "")).lower():
                continue
            p.title = p.title or str(node.get("name", ""))
            im = node.get("image")
            ims = im if isinstance(im, list) else [im] if im else []
            ims = [x.get("url") if isinstance(x, dict) else x for x in ims]
            p.images += [x for x in ims if isinstance(x, str)]
            offers = node.get("offers")
            offers = offers[0] if isinstance(offers, list) and offers else offers
            if isinstance(offers, dict) and p.price is None:
                try:
                    p.price = float(offers.get("price") or offers.get("lowPrice"))
                    p.currency = offers.get("priceCurrency", "")
                except (TypeError, ValueError):
                    pass
    if not img and p.images:
        img = p.images[0]
    if not p.title:
        t = re.search(r"<title[^>]*>(.*?)</title>", html, re.S | re.I)
        p.title = htmllib.unescape(t.group(1).strip()) if t else ""
    p.title = re.sub(r"\s+", " ", p.title)[:120]
    p.image = urljoin(base_url, img) if img else ""
    return p


def import_from_link(url: str) -> tuple[Product, bytes]:
    raw, _, final = _get(url, "html", MAX_HTML)
    prod = parse_product_html(raw.decode("utf-8", "ignore"), final)
    if not prod.image:
        raise ImportError_("No dress image found on that page — upload a screenshot instead")
    img, _, _ = _get(prod.image, "image", MAX_IMG)
    return prod, img


# ------------------------------------------------------------------ image analysis (free, before paying)
def _hex(rgb) -> str:
    return "#%02X%02X%02X" % tuple(int(c) for c in rgb[:3])


def analyze_image(jpeg: bytes) -> dict:
    im = Image.open(io.BytesIO(jpeg)).convert("RGB")
    w, h = im.size
    small = im.copy()
    small.thumbnail((256, 256))
    gray = small.convert("L")
    brightness = ImageStat.Stat(gray).mean[0]
    edges = gray.filter(ImageFilter.FIND_EDGES)
    edge_mean = ImageStat.Stat(edges).mean[0]
    sharp = ImageStat.Stat(edges).var[0]
    # background = how much of the border looks like one plain colour
    sw, sh = small.size
    border = [small.getpixel((x, 0)) for x in range(sw)] + [small.getpixel((x, sh - 1)) for x in range(sw)] + \
             [small.getpixel((0, y)) for y in range(sh)] + [small.getpixel((sw - 1, y)) for y in range(sh)]
    avg = tuple(sum(c[i] for c in border) / len(border) for i in range(3))
    plain_bg = sum(1 for c in border if sum(abs(c[i] - avg[i]) for i in range(3)) < 60) / len(border)
    # dominant colours (ignoring the background colour)
    pal = small.quantize(colors=5, method=Image.Quantize.MEDIANCUT)
    counts = sorted(pal.getcolors() or [], reverse=True)
    palette = pal.getpalette() or []
    colours = []
    for n, idx in counts:
        rgb = palette[idx * 3: idx * 3 + 3]
        if sum(abs(rgb[i] - avg[i]) for i in range(3)) < 40 and plain_bg > 0.6:
            continue
        colours.append({"hex": _hex(rgb), "share": round(n / (sw * sh), 2)})
    issues, tips = [], []
    if min(w, h) < 512:
        issues.append("Low resolution")
        tips.append("Use a larger image (at least 512 px on the short side)")
    if brightness < 50:
        issues.append("Too dark")
        tips.append("Use a brighter photo")
    if sharp < 120:
        issues.append("Looks blurry")
        tips.append("Use a sharper photo or the original product image")
    if plain_bg < 0.35:
        tips.append("A plain background or the product's catalogue image works best")
    detail = "heavy" if edge_mean > 38 else "medium" if edge_mean > 20 else "light"
    quality = "poor" if len(issues) >= 2 else "ok" if issues else "good"
    return {
        "width": w, "height": h, "quality": quality, "issues": issues, "tips": tips,
        "colours": colours[:4], "detail": detail, "plain_background": round(plain_bg, 2),
        # heavy zari / sequins / mirror work keeps more detail on the HD engine
        "recommended_mode": "tryon_hd" if detail == "heavy" else "tryon_normal",
    }
