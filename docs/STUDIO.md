# Dressmate Studio — status

Staged build of the professional studio brief. This file says what is real today and what is not built yet.

## Working now (stage 1)

| Area | What works | Where |
|---|---|---|
| Cloth physics | XPBD particle cloth: stretch, shear and bend constraints, gravity, wind with gusts, air drag, damping, sub-steps, pinned waistband/shoulders, collision with body (hips, torso, shoulders, moving legs) and floor, friction, blow-up guard | `src/studio/physics/cloth.ts` |
| Garments | Skirt/saree cut from the pattern (waist, flare, kalis, length) and dupatta/pallu simulated live; walk, turn and twirl move the body and the cloth reacts | `src/studio/Garment3D.tsx`, `src/studio/physics/rig.ts` |
| Fabric library | 20 materials with physical values (gsm, thickness, stretch, bending, shear, friction) and look (roughness, metallic, opacity) | `FABRIC_PRESETS` in `src/studio/model.ts` |
| Simulation panel | Play/pause, restart, speed, gravity, wind, gusts, stretch, bend, damping, solver quality, mesh resolution, fabric swap | `src/studio/SimPanel.tsx` on Studio → 3D |
| Exports | GLB, GLB with avatar, OBJ+MTL (.zip), PNG, JPG; pattern SVG (cm), DXF R12 (mm), PDF 1:1 with seam allowance, grain lines and a 10 cm test square | `src/studio/ExportSheet.tsx`, `src/studio/export/` |

## Not built yet

- Cloth self-collision and cloth-on-cloth collision beyond the dupatta resting on the skirt's surface
- Blouse simulation (it is a fitted shell)
- FBX export (shown as unavailable; GLB converts to FBX in Blender)
- Fabric texture images inside GLB/OBJ (colours and PBR values are exported, prints are not)
- Sit and runway-walk poses, timeline keyframes
- Chains/hanging accessories, drag-and-drop embellishment editor
- Bézier pattern editing with darts/pleats/grading, layer hierarchy panel, project versions
- AI design output as editable pattern data

## Tests

```bash
npm run test:physics   # cloth engine and export formats (16 tests)
npx tsc --noEmit
EXPORT_DIR=/tmp/exports npm run test:physics   # also writes sample GLB/OBJ/SVG/DXF/PDF files
```
