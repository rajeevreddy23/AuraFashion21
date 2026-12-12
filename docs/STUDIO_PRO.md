# Dressmate Pro Studio — feature map and engine contracts

The goal: the design studio should cover what professional 3D fashion tools do (pattern CAD, cloth simulation,
fit, production documents, rendering), tuned for Indian wear. This file tracks what is built, what is next,
and how each external API plugs in. Built in phases so the Dec 31 launch build stays stable.

Status: ✅ built and tested · 🟡 partly built · ⏭ planned (phase noted)

## 1. Capability map

| Capability (what pro tools offer) | Status | Where |
|---|---|---|
| 2D pattern pieces, mm-precise measurements, darts, pleats, seam allowance | ✅ | `src/app/studio/pattern.tsx`, `PatternEditor.tsx` |
| Grading XS–XXL with grade rules, graded nest | ✅ | `model.ts` (`gradeDesign`, `gradedRun`) |
| Pattern export SVG / DXF (CAD, plotters) / PDF 1:1 | ✅ | `src/studio/export/pattern.ts` |
| Live cloth simulation (stretch, shear, bend, collision, wind) | ✅ | `src/studio/physics/cloth.ts` |
| Motion: walk, runway, twirl, sit, timeline | ✅ | `rig.ts`, `TimelinePanel.tsx` |
| Fabric library with physical values | ✅ | `FABRIC_PRESETS` |
| **Fabric scan** (photo → fabric colour, gloss, texture depth, print repeat) | ✅ new | `fabricScan.ts`, `/studio/fabricscan` |
| Fabric digitiser: seamless weave relief from a swatch photo drives the 3D surface | ✅ on the phone (slot `fabric_digitize` can take a lab PBR engine later) | `/studio/fabricscan`, `photoAI.surfaceFromSwatch`, `weave.scanNormal` |
| Avatar measurements, body archetypes, male/female | ✅ | `/studio/avatar` |
| Avatar from photos: front (+ side) photo + height → bust, underbust, waist, hip, shoulder | ✅ on the phone, photos never uploaded (±3–5 cm) | `/studio/photo?mode=body`, `photoAI.bodyFromPhoto` |
| Strain / pressure fit map | ✅ | `/studio/strain` |
| **Size-run fit session** (every size on any body, ease per point, recommended size, regrade) | ✅ new | `fitRun.ts`, `/studio/sizerun` |
| **Colorways** (stories, harmonies, festive presets, zari contrast check) | ✅ new | `colorways.ts`, `/studio/colorways` |
| **Render studio** (6 lighting rigs, exposure, key angle, camera shots, lens, turntable, backdrops, ghost mannequin, stills, 3-angle sheet) | ✅ new | `render.ts`, `/studio/render` |
| **Photoreal render** (3D shot → photo through an AI engine) | ✅ new | job `render_photoreal`, slot `photoreal_render` |
| **Tech pack** (graded POM table, BOM from real pattern areas, notions, cost sheet, construction steps, PDF/CSV) | ✅ new | `techpack.ts`, `/studio/techpack` |
| 3D exports GLB / OBJ / FBX, PNG / JPG | ✅ | `src/studio/export/` |
| Versions, undo/redo, autosave | ✅ | `projectStore.ts` |
| Embellishment: zari, sequin, mirror, resham, prints, hand placement, heritage library | ✅ | `/studio/motifs`, `/studio/heritage` |
| Jewellery & accessories simulated (chains, latkans, dori, buttons) | ✅ | `accessories.ts` |
| Sketch → realistic garment, edit one detail | ✅ | `/studio/generate` |
| Seam check (sewn pairs measured along curves), fit zones + size chart, multi-size marker with cost | ✅ | `/studio/workspace`, `src/studio/pro/` |
| AI lab: AI fabric prints, scene renders, background cut-out, photo → 3D (Meshy), LLM designer | ✅ (demo until keys) | `/studio/workspace?panel=ai`, `server/app/integrations.py`, `docs/API_SETUP.md` |
| Try-on: quick / standard / dual / design (FASHN) / HD | ✅ (server router) | `server/app/providers.py` |
| Free-form 2D pattern drawing (templates, add/remove points, curve handles, notches, internal lines, mirror, scale, DXF/SVG/PDF) | ✅ | `/studio/cad`, `src/studio/cad.ts` |
| Sewing lines editor (pick two edges → sew; plain / eased / gathered with length checks) | ✅ (arrangement points still planned) | `/studio/cad` → Sew |
| Topstitch (single / twin needle), piping cord, metal or invisible zip, hooks in 3D; costed in the tech pack | ✅ blouse (skirt hem stitching and elastic still planned) | `/studio/construction`, `construction.ts`, `Construction3D.tsx` |
| Full blouse cloth sim + arm collision + cloth-on-cloth | ⏭ later (see `docs/STUDIO.md` limits) | |
| Pose library + keyframe timeline (legs, knees, body turn, hip sway, sit); cloth follows; used by Render studio “My pose” | ✅ (arms stay in A-pose: arm keyframes need the arm rig rework) | `/studio/pose`, `rig.sampleKeys` |
| Measure tool on the 3D garment (tape round the draped cloth and the body, ease table) | ✅ | `/studio/measure`, `measure3d.ts` |
| Marker making / nesting with fabric width and efficiency %, interlocked 180° pairs, CAD pieces | ✅ | Production workspace → Marker, `nest.ts` |
| Photo → pattern: skirt shape, panels, lengths, colours, border; AI vision adds sleeve/neckline | ✅ on the phone + `POST /ai/pattern-from-photo` (Anthropic/OpenAI vision) | `/studio/photo?mode=pattern` |
| Text → design with an LLM | ✅ AI lab (Anthropic or OpenAI-compatible key) | `/ai/assistant` |
| Print placement per part (scale, rotate, offset an all-over print) | ✅ (3D view; 2D pattern view shows the base repeat) | `/studio/colorways` |
| Sculpting / mesh modelling (Blender-style) | Not planned — not needed for garment making | |

## 2. Engines (APIs) — how they connect

Every engine runs on the **server**. Keys are environment variables on the backend; the app only asks
`GET /engines` which are on (names and on/off — never keys). Screen: **Pro Studio → API connections**.

Turn on real engines: set `PROVIDER_MODE=live` plus the keys below. In `mock` mode every engine returns a local
placeholder so the full flow (payment hold → job → result → refund on failure) works offline.

| Slot | Used by | Env vars | Provider order |
|---|---|---|---|
| `tryon_design` | Design try-on (₹19) | `FASHN_API_KEY` or `FAL_KEY` | FASHN direct → FASHN via fal |
| `tryon_advanced` | HD try-on (₹29) | `FASHN_API_KEY` or `FAL_KEY` | FASHN direct (quality) → fal |
| `tryon_standard` | Standard / dual try-on | `FAL_KEY` | fal virtual-try-on |
| `tryon_budget` | Quick try-on (₹6) | `BUDGET_TRYON_URL`, `BUDGET_TRYON_KEY`, `BUDGET_TRYON_COST_USD` | any HTTP API (below) |
| `garment_generation` | Sketch → garment (₹15) | `FAL_KEY` | flux kontext |
| `garment_edit` | Edit a detail (₹9) | `FAL_KEY` | flux kontext |
| `photoreal_render` | Render Studio (₹15) | `FAL_KEY` | flux kontext |

The router never uses a provider that costs more than the product's `max_provider_usd` (`pricing.py`), so a
price can never lose money; `assert_all_profitable()` refuses to boot with a loss-making price.

### FASHN direct
`POST https://api.fashn.ai/v1/run` with `Authorization: Bearer $FASHN_API_KEY` and
`{"model_name": $FASHN_MODEL, "inputs": {model_image, garment_image, category, garment_photo_type, mode}}`,
then polls `GET /v1/status/{id}` until `status == "completed"` and downloads `output[0]`.
`FASHN_MODEL` defaults to `tryon-v1.6`; FASHN now recommends its newer models for new projects, so change the
env var (and the payload in `FashnProvider.payload` if the inputs differ) when you pick one.

### Budget try-on (any provider, no code)
```
POST $BUDGET_TRYON_URL
Authorization: Bearer $BUDGET_TRYON_KEY
{"person_image": "data:image/jpeg;base64,...", "garment_image": "data:image/jpeg;base64,...", "category": "auto|tops|bottoms|one-pieces"}

→ {"image_url": "https://..."}   or   {"image_base64": "..."}   (also accepted: output[0], images[0].url)
```
Must be `https://`. Set `BUDGET_TRYON_COST_USD` to the provider's real price per image; above $0.035 the Quick
tier refuses it. If the provider's format differs, write a 30-line class next to `HttpTryOnProvider`.

### On-device engines (phase 3) and their upgrade paths
- `fabric_digitize`: runs on the phone (relief map, 64×64, stored as `Fabric.scanHeight`). A lab engine can later return `{albedo, normal, roughness, displacement}` maps for the same slot.
- `avatar_from_photo`: runs on the phone (silhouette widths at body levels → ellipse girths; side photo gives depth). A body-scan API can replace `bodyFromPhoto` with the same `Partial<Body>` output.
- `pattern_from_photo`: phone reads shape and colour; `POST /ai/pattern-from-photo {image}` adds a vision LLM read `{type, silhouette, sleeve, neckline, work, motif, colour, accent, kali_count, skirt_length_ratio, notes}`, checked by `visionRead.cleanVision`. Uses the same keys as the design assistant, behind the studio unlock and the hourly AI cap.
- `text_to_design`: served by `/ai/assistant`.

## 3. Tests

```bash
npm run test:physics          # 30 tests incl. tests/studioPro.test.ts (colorways, tech pack, size run, fabric scan, render)
cd server && python -m pytest -q   # 46 tests incl. engines status, FASHN payload, budget adapter, photoreal render + refund
npx tsc --noEmit
```
