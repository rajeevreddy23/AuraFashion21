"""Cut the garment out of each Gen-Z drop photo, so it can stand on any colour with its own colours intact.

pip install onnxruntime pillow numpy
model: isnet-general-use.onnx (Apache-2.0), from the rembg releases on GitHub
usage: python cut.py isnet-general-use.onnx assets/images/genz-drop assets/images/genz-cut [part parts]
Every cutout keeps a 3:4 frame with the garment filling it. Then run list.sh to refresh src/data/images.cut.ts.
"""
import sys
from pathlib import Path
import numpy as np
import onnxruntime as ort
from PIL import Image

model, src, dst = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
part, parts = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 1)
opt = ort.SessionOptions()
opt.intra_op_num_threads = 1 if parts > 1 else 4
net = ort.InferenceSession(model, opt, providers=['CPUExecutionProvider'])
W, H = 600, 800
for f in sorted(src.glob('*-front.webp'))[part::parts]:
    im = Image.open(f).convert('RGB')
    a = np.asarray(im.resize((1024, 1024), Image.LANCZOS), np.float32)
    a = (a / max(a.max(), 1e-6) - 0.5).transpose(2, 0, 1)[None]
    m = net.run(None, {net.get_inputs()[0].name: a})[0][0, 0]
    m = (m - m.min()) / (m.max() - m.min())
    m = np.clip((m - 0.12) / 0.72, 0, 1)  # drop the haze of the floor shadow, firm up the edge
    mask = Image.fromarray((m * 255).astype(np.uint8)).resize(im.size, Image.LANCZOS)
    box = mask.point(lambda v: 255 if v > 40 else 0).getbbox()
    out = im.copy(); out.putalpha(mask); out = out.crop(box)
    k = min((W - 16) / out.width, (H - 16) / out.height)
    out = out.resize((round(out.width * k), round(out.height * k)), Image.LANCZOS)
    page = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    page.paste(out, ((W - out.width) // 2, (H - out.height) // 2))
    page.save(dst / f.name.replace('-front', ''), quality=82, method=5)
    print(f.name, flush=True)
