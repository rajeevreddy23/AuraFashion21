"""Turn the raw renders of tools/human/render.ts into the WebP model images in assets/models/.

    npx tsx tools/human/render.ts /tmp/models 3 && python3 tools/build-mannequins.py /tmp/models
"""
import glob, os, sys
from PIL import Image

src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/models'
out = os.path.join(os.path.dirname(__file__), '..', 'assets', 'models')
os.makedirs(out, exist_ok=True)
W, H = map(int, open(os.path.join(src, 'size.txt')).read().split())
for f in sorted(glob.glob(os.path.join(src, '*.rgba'))):
    im = Image.frombytes('RGBA', (W, H), open(f, 'rb').read()).resize((900, 1200), Image.LANCZOS)
    name = os.path.basename(f)[:-5] + '.webp'
    im.save(os.path.join(out, name), 'WEBP', quality=86, method=6)
    print(name, os.path.getsize(os.path.join(out, name)))
