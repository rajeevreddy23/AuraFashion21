#!/usr/bin/env python3
"""
fetch_cc0_motifs.py
-------------------
Downloads PUBLIC-DOMAIN / CC0 Indian textile motifs, borders and patterns
from open-access museum APIs into your AuraFashion assets folder, and writes
a license log you can keep for your records.

Sources (all CC0 / public domain -> safe for a commercial public app):
  - Cleveland Museum of Art  (Open Access, CC0 - no API key)
  - Smithsonian Open Access  (CC0 - free API key embedded)

NO API KEY NEEDED FOR CMA. Smithsonian key is free/public for open-access.
Only the Python standard library is used.

Run it from inside the aurafashion folder:
    cd D:\\AuraStudios\\aurafashion
    python tools\\fetch_cc0_motifs.py

Output:
    assets/motifs/<category>/*.jpg
    assets/motifs/LICENSES.csv   (id, title, source, license, page_url, image_url)
    src/data/heritage.generated.ts  (the index the app reads - restart Expo after running)
"""

import os, csv, json, time, urllib.request, urllib.parse, ssl

# ----------------------------------------------------------------------
# config -- tweak MAX_PER_QUERY if you want more/fewer images per theme
# ----------------------------------------------------------------------
OUT_ROOT      = os.path.join("assets", "motifs")
MAX_PER_QUERY = 15            # images to keep per search theme
TIMEOUT       = 30
PAUSE         = 0.4           # be polite to the APIs

HEADERS = {"User-Agent": "AuraFashion-asset-fetch/1.0 (educational; CC0 only)"}
rows = []   # license log
seen = set()

# Smithsonian open-access API key (free, public for open-access data)
SI_KEY = "MynMNSAEgEz3GQ1qqj9rf1aIe4oFsDwPaLy3nbhP"

# Create an SSL context that doesn't verify (some museum CDNs have cert issues on Windows)
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE


def get_json(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=TIMEOUT, context=ctx) as r:
        return json.load(r)


def download(url, path):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=TIMEOUT, context=ctx) as r, open(path, "wb") as f:
        f.write(r.read())


# ----------------------------------------------------------------------
# Cleveland Museum of Art  -- https://openaccess-api.clevelandart.org/
# No API key needed. CC0 images.
# ----------------------------------------------------------------------
CMA_QUERIES = {
    "borders":    ["sari border", "textile border"],
    "paisley":    ["paisley", "boteh"],
    "blockprint": ["block print", "kalamkari", "chintz India"],
    "embroidery": ["embroidery India", "zardozi", "phulkari"],
    "textiles":   ["sari", "Indian textile", "Indian silk"],
    "floral":     ["Indian floral", "lotus India", "floral textile"],
}

def fetch_cma():
    base = "https://openaccess-api.clevelandart.org/api/artworks"
    for category, terms in CMA_QUERIES.items():
        folder = os.path.join(OUT_ROOT, category)
        os.makedirs(folder, exist_ok=True)
        kept = 0
        for term in terms:
            if kept >= MAX_PER_QUERY:
                break
            q = urllib.parse.quote(term)
            url = f"{base}/?q={q}&has_image=1&cc0=1&limit=30&indent=0"
            try:
                data = get_json(url)
            except Exception as e:
                print(f"  [cma] search failed '{term}': {e}")
                continue
            for art in data.get("data", []):
                if kept >= MAX_PER_QUERY:
                    break
                aid = art.get("id")
                key = ("cma", aid)
                if key in seen:
                    continue
                seen.add(key)
                # get a web-size image
                images = art.get("images", {})
                if isinstance(images, dict):
                    img = images.get("web", {}).get("url")
                elif isinstance(images, list) and len(images) > 0:
                    img = images[0].get("web", {}).get("url") if isinstance(images[0], dict) else None
                else:
                    img = None
                if not img:
                    continue
                title = art.get("title", "")
                dst = os.path.join(folder, f"cma_{aid}.jpg")
                try:
                    download(img, dst)
                    kept += 1
                    page = f"https://www.clevelandart.org/art/{aid}"
                    rows.append([aid, title, "Cleveland Museum of Art",
                                 "CC0 / Public Domain", page, img, category, f"cma_{aid}.jpg"])
                    print(f"  [cma/{category}] {title[:60]}")
                except Exception as e:
                    print(f"  [cma] download failed {aid}: {e}")
                time.sleep(PAUSE)
        print(f"[cma] {category}: {kept} images")


# ----------------------------------------------------------------------
# Smithsonian Open Access  -- https://api.si.edu/openaccess/api/v1.0/
# Free API key. CC0 images from Cooper Hewitt & other Smithsonian museums.
# ----------------------------------------------------------------------
SI_QUERIES = {
    "borders":    ["sari border textile"],
    "paisley":    ["paisley textile India"],
    "blockprint": ["block print India textile", "kalamkari textile"],
    "embroidery": ["embroidery India textile"],
    "textiles":   ["Indian textile silk", "Indian cotton textile"],
    "floral":     ["Indian floral pattern", "lotus textile India"],
}

def fetch_si():
    base = "https://api.si.edu/openaccess/api/v1.0/search"
    for category, terms in SI_QUERIES.items():
        folder = os.path.join(OUT_ROOT, category)
        os.makedirs(folder, exist_ok=True)
        kept = 0
        for term in terms:
            if kept >= MAX_PER_QUERY:
                break
            q = urllib.parse.quote(term)
            url = f"{base}?q={q}&rows=30&api_key={SI_KEY}"
            try:
                data = get_json(url)
            except Exception as e:
                print(f"  [si] search failed '{term}': {e}")
                continue
            response = data.get("response", {})
            for row in response.get("rows", []):
                if kept >= MAX_PER_QUERY:
                    break
                content = row.get("content", {})
                desc = content.get("descriptiveNonRepeating", {})
                freetext = content.get("freetext", {})

                # only CC0
                usage = desc.get("usage", {})
                access = usage.get("access", "")
                if "CC0" not in access.upper() and "PUBLIC" not in access.upper():
                    continue

                # get image URL
                online_media = desc.get("online_media", {})
                media_list = online_media.get("media", [])
                img = None
                for m in media_list:
                    if m.get("type", "").startswith("Images"):
                        thumb = m.get("thumbnail")
                        content_url = m.get("content")
                        img = content_url or thumb
                        break
                if not img:
                    continue

                sid = row.get("id", "")
                key = ("si", sid)
                if key in seen:
                    continue
                seen.add(key)
                title = row.get("title", desc.get("title", {}).get("content", ""))
                if isinstance(title, dict):
                    title = title.get("content", "")

                safe_id = sid.replace(":", "_").replace("/", "_")[-30:]
                fname = f"si_{safe_id}.jpg"
                dst = os.path.join(folder, fname)
                try:
                    download(img, dst)
                    kept += 1
                    page = desc.get("record_link", "")
                    rows.append([sid, title, "Smithsonian",
                                 "CC0 / Public Domain", page, img, category, fname])
                    print(f"  [si/{category}] {title[:60]}")
                except Exception as e:
                    print(f"  [si] download failed {sid}: {e}")
                time.sleep(PAUSE)
        print(f"[si] {category}: {kept} images")


def write_ts_index():
    """Writes src/data/heritage.generated.ts so the app can bundle every image with require()."""
    out = os.path.join("src", "data", "heritage.generated.ts")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    lines = [
        "// AUTO-GENERATED by tools/fetch_cc0_motifs.py - re-run the script instead of editing.",
        "// All images are CC0 / public domain (see assets/motifs/LICENSES.csv).",
        "// eslint-disable-next-line @typescript-eslint/no-explicit-any",
        "export const HERITAGE_RAW: any[] = [",
    ]
    for r in rows:
        oid, title, source, lic, page, _img, category, fname = r
        lines.append(
            "  { id: %s, title: %s, category: %s, source: %s, license: %s, pageUrl: %s, image: require(%s) },"
            % (json.dumps(f"{source[:3].lower()}_{oid}"), json.dumps(title), json.dumps(category),
               json.dumps(source), json.dumps(lic), json.dumps(page),
               json.dumps(f"../../assets/motifs/{category}/{fname}"))
        )
    lines.append("];")
    with open(out, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"App index written: {out}")


def main():
    os.makedirs(OUT_ROOT, exist_ok=True)
    print("Fetching CC0 Indian motifs/borders ...\n")
    print("--- Cleveland Museum of Art (CC0, no key) ---")
    fetch_cma()
    print("\n--- Smithsonian Open Access (CC0) ---")
    fetch_si()
    # write license log
    log = os.path.join(OUT_ROOT, "LICENSES.csv")
    with open(log, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "title", "source", "license", "page_url", "image_url", "category", "file"])
        w.writerows(rows)
    write_ts_index()
    print(f"\nDone. {len(rows)} images saved under {OUT_ROOT}/")
    print(f"License log: {log}")
    print("All images are CC0 / Public Domain - free for commercial use.")


if __name__ == "__main__":
    main()
