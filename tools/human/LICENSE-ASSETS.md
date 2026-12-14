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

## Photo-real woman (2D studio)

The `assets/models/female-*` images for the five skin tones (not the porcelain `e9e6e2` dress form) are AI-generated
studio photos (Figma AI, gpt-image model) of no real person, fitted to the artboard with `tools/human/fit_photo.py`
(`pip install rembg onnxruntime scipy`, then `python3 tools/human/fit_photo.py <photo.png> /tmp/fit/female-front-<tone>`
and `python3 tools/build-mannequins.py /tmp/fit`, with `/tmp/fit/size.txt` holding `1800 2400`).
