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
| Exports | GLB (with fabric textures), GLB + avatar, OBJ + MTL + textures (.zip), FBX 7.4 binary, PNG, JPG; pattern SVG (cm), DXF R12 (mm), PDF 1:1, graded nest SVG/DXF (layer per size) | `ExportSheet.tsx`, `src/studio/export/` |

## Limits

- The blouse is a fitted shell (fit and strain come from the fit solver), not a free cloth simulation.
- Cloth does not collide with the arms; the dupatta rests on the skirt's surface rather than full cloth-on-cloth contact.
- FBX carries fabric colours, not texture images (GLB and OBJ include the textures).
- Bending range is limited for stability: stiff fabrics stand wider and fold less, but very stiff ones (leather, denim) drape closer than in reality.
- Native (Android/iOS) PNG/JPG capture and file sharing are written against Expo APIs but not yet tested on a device.

## Tests

```bash
npm run test:physics   # 24 tests: physics behaviour, stability sweep, chains, motifs, exports, grading, assistant
npx tsc --noEmit
EXPORT_DIR=/tmp/exports npm run test:physics   # also writes sample GLB/FBX/OBJ/SVG/DXF/PDF files
```
