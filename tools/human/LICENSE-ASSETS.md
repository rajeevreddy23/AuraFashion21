# Licence of the human model data

`female.json`, `male.json` and `src/studio/realHead.json` are built from the MakeHuman base mesh, macro and face
targets and default rig (https://github.com/makehumancommunity/makehuman, `makehuman/data`).

The MakeHuman project released these assets under **CC0 1.0 Universal** (public domain dedication), and states that it
makes no claim over output made from them (exports, renderings, screenshots). They can be used in a commercial app
without attribution. Only the assets are used here; no MakeHuman program code (AGPL) is included.

To rebuild: clone the MakeHuman repository, then

    python3 tools/human/build_body.py <makehuman/data>
    npx tsx tools/human/render.ts /tmp/models 3 && python3 tools/build-mannequins.py /tmp/models
    npx tsx tools/human/export_head.ts

## Realistic 3D body

`src/studio/realBody.json` (the woman's body below the head, with skinning bones) comes from the same CC0 MakeHuman
data: `python3 tools/human/build_body.py && npx tsx tools/human/export_body.ts`. `src/studio/realBody.ts` fits it onto
the avatar rig and the garment measurements at load time.
