# Remove leftover key colour at the edges, trim, save game-size WebP: finish.py <in.png> <out.webp> slug|form|layer green|magenta
import sys, numpy as np
from PIL import Image, ImageFilter
src, out, kind, key = sys.argv[1:]
im = Image.open(src).convert('RGBA'); a = np.asarray(im).astype(float)
near = np.asarray(im.getchannel('A').filter(ImageFilter.MinFilter(5 if kind == 'layer' else 15))) < 250
r, g, b, al = (a[..., i].copy() for i in range(4))
if key == 'green':
    spill = near & (g > np.maximum(r * 0.86, b)); strength = np.clip((g - np.maximum(r, b)) / 60, 0, 1)
    a[..., 1] = np.where(spill, np.maximum(r * 0.6, b), g)
else:
    m = np.minimum(r, b) - g; spill = near & (m > 12); strength = np.clip((m - 40) / 80, 0, 1)
    a[..., 0] = np.where(spill, r - m * 0.8, r); a[..., 2] = np.where(spill, b - m * 0.8, b)
a[..., 3] = np.where(spill, al * (1 - strength), al)
im = Image.fromarray(a.clip(0, 255).astype('uint8'))
if kind != 'layer': im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 40)).getbbox())
if kind == 'slug': s = max(im.size); sq = Image.new('RGBA', (s, s)); sq.paste(im, ((s - im.width) // 2, s - im.height)); im = sq.resize((420, 420), Image.LANCZOS)
elif kind == 'form': im.thumbnail((900, 900), Image.LANCZOS)
im.save(out, quality=88); print(out.split('/')[-1], im.size)
