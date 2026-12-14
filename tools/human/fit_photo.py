"""Fit a generated studio photo of a model (full body, A-pose, plain light background) onto the 2D artboard.

    python3 tools/human/fit_photo.py <photo> <out-basename> [back]

Cuts the model out of the background, scales her so the crown sits at y=20 and the soles at y=778 of the
600 x 800 artboard (rendered at 1800 x 2400), centres her, and splits the arms and hands into a separate layer
(the outer pieces of the silhouette in each row), as the studio draws the hands over skirts.
Writes <out>.rgba and <out>-arms.rgba (raw RGBA) for tools/build-mannequins.py.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
W, H = 1800, 2400
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.float32)
h, w, _ = a.shape
# cut-out: a learned matte (rembg) when available, else the distance to the border colour
border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
bg = np.median(border, axis=0)
d = np.sqrt(((a - bg) ** 2).sum(-1))
try:
    from rembg import new_session, remove
    matte = remove(im, session=new_session('birefnet-portrait'), only_mask=True)
    alpha = np.asarray(matte).astype(np.float32) / 255
except ImportError:
    alpha = np.clip((d - 6) / 30, 0, 1)
fg = alpha > 0.5
lab, n = ndimage.label(fg)
sizes = ndimage.sum(fg, lab, range(1, n + 1))
fg = ndimage.binary_fill_holes(lab == (1 + int(np.argmax(sizes))))
alpha = alpha * ndimage.binary_dilation(fg, iterations=3)
# un-mix the background from edge pixels
aa = np.clip(alpha, 1e-3, 1)[..., None]
rgb = np.clip((a - bg * (1 - aa)) / aa, 0, 255)
rows = np.where(fg.any(1))[0]
top, bot = rows[0], rows[-1]
# scale: crown -> y 20, soles -> y 778 (artboard px, x3)
s = (778 - 20) * 3 / (bot - top)
cols = np.where(fg[int(top + (bot - top) * 0.1)])[0]  # centre on the head
cx = (cols[0] + cols[-1]) / 2
rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
big = Image.fromarray(rgba, 'RGBA').resize((int(w * s), int(h * s)), Image.LANCZOS)
canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
canvas.alpha_composite(big, (int(round(900 - cx * s)), int(round(60 - top * s))))
res = np.asarray(canvas).copy()
# arms layer: find each arm where it hangs free of the body (a separate outer piece of the row), then follow it
# down row by row to the fingertips, cutting it off where it touches the hip or thigh.
m = res[..., 3] > 128
arms = np.zeros_like(m)

def runs(row):
    lab1, k = ndimage.label(row)
    return [(int(np.where(lab1 == i)[0][0]), int(np.where(lab1 == i)[0][-1])) for i in range(1, k + 1)]

for side in (0, 1):
    seed = None
    for y in range(int(H * 0.30), int(H * 0.45)):
        r = runs(m[y])
        if len(r) >= 3:
            seg = r[0] if side == 0 else r[-1]
            if 15 < seg[1] - seg[0] < 220:
                seed = (y, seg)
                break
    if not seed:
        continue
    y0, (l, rr) = seed
    w0 = rr - l
    for direction in (1, -1):
        pl, pr, y, wa, merged = l, rr, y0, w0, 0
        while 0 < y < H - 1:
            hits = [g for g in runs(m[y]) if g[1] >= pl - 6 and g[0] <= pr + 6]
            if not hits:
                break
            g = hits[0] if side == 0 else hits[-1]
            if direction == -1 and g[1] - g[0] > 2.2 * w0:
                break  # reached the shoulder
            if g[1] - g[0] > 1.6 * max(wa, 20):
                # touching the hip / thigh: keep the arm's last free width on the outer side, for a hand's length at most
                merged += 1
                if direction == -1 or merged > 150 or y > 0.62 * H:
                    break
                g = (g[0], g[0] + wa) if side == 0 else (g[1] - wa, g[1])
            else:
                merged = 0
                wa = g[1] - g[0]
            arms[y, g[0]:g[1] + 1] = True
            pl, pr = g
            y += direction
arms = ndimage.binary_opening(arms, iterations=1)
arms = ndimage.binary_dilation(arms, iterations=2) & m
ar = res.copy()
ar[~arms] = 0
res.tofile(out + '.rgba')
ar.tofile(out + '-arms.rgba')
print(out, 'scale', round(s, 3), 'top', top, 'bottom', bot)
