# Dressmate Studio — status

What the studio does today, and the limits that remain. Everything listed under "Working" is implemented, tested and live.

## Working

| Area | What works | Where |
|---|---|---|
| Cloth physics | XPBD particle cloth: stretch, shear, bend constraints; gravity, wind, gusts, air drag, damping, sub-steps; pinned waistband/shoulders; body, petticoat, stool and floor collision with friction; spatial-hash self-collision; speed cap and blow-up guard | `src/studio/physics/cloth.ts` |
| Garments | Skirt/saree cut from the pattern and dupatta/pallu simulated live; lehenga/saree drape over a simulated petticoat (can-can) | `src/studio/Garment3D.tsx` |
| Motion | Stand, walk, runway (walks forward, turns, walks back), turn, twirl, sit (with stool); knees bend; looping motion timeline with editable clips | `src/studio/physics/rig.ts`, `TimelinePanel.tsx` |
| Fabric library | 20 materials with physical values (gsm, thickness, stretch, bending, shear, friction) and look (roughness, metallic, opacity) | `FABRIC_PRESETS` in `src/studio/model.ts` |
| Simulation panel | Play/pause, restart, speed, gravity, wind, gusts, stretch, bend, damping, solver quality, mesh resolution, self-collision, petticoat, fabric swap | `SimPanel.tsx` |
| Jewellery & accessories | Necklace, waist chain, dupatta latkans, blouse back dori (simulated chains); buttons; metal finish, length, bead size | `accessories.ts`, `AccessoryPanel.tsx` |
| Embellishment | Repeat motifs by zone and technique (zari, sequin, mirror, resham, print), plus drag-to-place single motifs | `src/app/studio/motifs.tsx` |
| Pattern | mm-precise measurement fields, darts (intake, length), box pleats, seam allowance, XS–XXL grading overlay | `src/app/studio/pattern.tsx`, `model.ts` |
| Layers | Show/hide and lock for skirt, blouse, dupatta, lining (petticoat) and accessories; locks block edits | Studio → 3D |
| Projects | Autosave on the device, named versions with compare/restore, undo/redo (40 steps), .dressmate.json save/open | `projectStore.ts`, `VersionPanel.tsx` |
| Design assistant | Plain-language description → editable spec (each value shows the words it came from) → apply (undoable). Keyword-based, on the device — not a generative AI model | `designAssistant.ts` |
| Pro Studio | One workspace (`/studio/pro`, Design tab → Pro Studio) with a 12-stage design-to-production map and tools below | `src/app/studio/pro.tsx`, `src/studio/pro/` |
| Seam check | Walks every sewn pair along its curve: shoulder, side seam, sleeve-cap ease against the armhole, kali sides, skirt waist against waistband (pleats folded out); status and fix for each | `pro/seams.ts` |
| Fit map & sizing | Ease, status and estimated pressure at bust, waist, hip, armhole and bicep, with stretch fabrics absorbing negative ease; size chart (IN/UK/US/EU) and size recommender for dress, top or bottom | `pro/fitMap.ts`, `pro/sizing.ts` |
| Marker making | Nests every piece for the chosen sizes on the fabric width, keeping grain; mirrored pairs; optional 180° turns; length, utilisation, metres per garment and cost; real-size SVG | `pro/marker.ts` |
| Colorways | Six harmonies from any base colour, save and re-apply colour versions per design, zari contrast ratio | `pro/colorways.ts` |
| Tech pack | Graded points of measure with tolerances for XS–XXL, bill of materials with metres from the marker and fabric weight, trims, closures, accessories, construction steps; CSV export | `pro/techPack.ts` |
| AI lab | Brief → full design (LLM when connected, on-device otherwise), AI fabric print applied as an all-over skirt print, photoreal render of the 3D view in six scenes, background cut-out, photo → GLB. Demo mode until keys are added: see `docs/API_SETUP.md` | `src/services/integrations.ts`, `server/app/integrations.py` |
| Sewn blouse (Phase 7) | On by default (Simulation → Sewn blouse turns it off): the two fronts, two backs and two sleeves are meshed from the pattern (Delaunay, ~3 cm), placed around the avatar, and pulled together by seam links (shoulders, sides, armholes, sleeve underarms, darts, centre front/back) without gravity for 1.5 s, then hang as one cloth | `physics/sew.ts`, `SewnBlouse` in `Garment3D.tsx` |
| Layer order | The dupatta stays on the outside of the sewn blouse (one-way cloth-on-cloth contact against the blouse's outward normals); it rests on the skirt as before | `Cloth.under` in `physics/cloth.ts` |
| Pin and tack tools | 3D view palette: Pin holds a point of the sewn blouse where it is (click again to release); Tack stitches two clicked points together, which also makes a fold when both are on the same piece. Restart clears them | `drape.tsx`, `Cloth.pin/unpin`, `sew.ts tack` |
| Arm collision (Phase 6) | Upper arm and forearm capsules match the avatar's arms in every pose, so the dupatta and sleeves rest on them | `armColliders` in `physics/rig.ts` |
| Photoreal stills and video (Phase 6) | Render studio: path-traced still (Quick 64, Studio 160, Final 400 samples, web) and 10 s turntable, 6 s walk or 12 s runway video (MP4 where the browser supports it, else WebM) | `export/live.ts`, `src/app/studio/render.tsx` |
| Tech pack PDF and AAMA DXF (Phase 6) | Multi-page A4 tech pack PDF with three views, POMs, BOM, costing and construction; AAMA/ASTM D6673 DXF for base size or graded XS–XXL | `techpackPdf.ts`, `export/aama.ts` |
| Share link (Phase 6) | Pro Studio → share icon copies a read-only 3D link (`/studio/view#d=…`); the design travels inside the link, checked and clamped on open; big uploaded pictures are left out | `share.ts`, `src/app/studio/view.tsx` |
| Exports | GLB (with fabric textures), GLB + avatar, OBJ + MTL + textures (.zip), FBX 7.4 binary, PNG, JPG; pattern SVG (cm), DXF R12 (mm), PDF 1:1, graded nest SVG/DXF (layer per size) | `ExportSheet.tsx`, `src/studio/export/` |

## Limits

- The fitted shell is still used for the strain heat map and when Sewn blouse is turned off. Its neckline and hem have no facing or band, and there is no lining layer under it yet.
- The dupatta rests on the skirt's surface (rings), not on the skirt cloth itself; the sleeves of the sewn blouse aren't layered against the dupatta's inside.
- Pins hold a point in the stage, not on the body, so a pinned point stays behind when the avatar walks.
- The solver runs on the CPU in the page. A WebGPU solver is not built yet.
- FBX carries fabric colours, not texture images (GLB and OBJ include the textures).
- Bending range is limited for stability: stiff fabrics stand wider and fold less, but very stiff ones (leather, denim) drape closer than in reality.
- Native (Android/iOS) PNG/JPG capture and file sharing are written against Expo APIs but not yet tested on a device.

## Tests

```bash
npm run test:physics   # 64 tests: physics behaviour, stability sweep, chains, motifs, exports, grading, assistant
npx tsc --noEmit
EXPORT_DIR=/tmp/exports npm run test:physics   # also writes sample GLB/FBX/OBJ/SVG/DXF/PDF files
```
