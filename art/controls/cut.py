# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy", "rembg[cpu]"]
# ///
"""Cuts the touch buttons out of sheet.png into sprites/ui-<name>.webp. Run: uv run art/controls/cut.py"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "sprites"
# name: centre x, centre y, radius of the solid disc
DISCS = {"knob": (373, 234, 27), "fire": (104, 527, 49), "fire-on": (223, 527, 47), "aim": (360, 534, 44), "sup": (530, 537, 38), "sup-on": (623, 537, 38),
         "fly": (1150, 537, 39), "fly-on": (1248, 537, 39), "gear": (815, 684, 27)}
GLOWS = {"fire-on", "sup-on", "fly-on"}
sheet = Image.open(HERE / "sheet.png").convert("RGB")
for name, (x, y, r) in DISCS.items():
    half = round(r * 1.3)
    p = np.asarray(sheet.crop((x - half, y - half, x + half, y + half))).astype(float) / 255
    d = np.hypot(*np.mgrid[-half + .5:half, -half + .5:half])
    a, rgb = np.clip(r - d + .5, 0, 1), p
    if name in GLOWS:  # keep the light around a pressed button, without the panel behind it
        b = np.array([33, 48, 62]) / 255
        g = np.clip(((p - b) / (1 - b)).max(axis=2) * 1.2 - .1, 0, 1) * np.clip((half - d) / 6, 0, 1) * (np.abs(np.arange(2 * half) - half + .5) < r * 1.14)[:, None]  # captions sit just below
        lit = np.clip(b + (p - b) / np.maximum(g, .05)[..., None], 0, 1)
        rgb = np.where((d > r)[..., None], lit, p)
        a = np.maximum(a, g)
    im = Image.fromarray((np.dstack([rgb, a]) * 255).astype("uint8"), "RGBA")
    im.resize((256, 256), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 60, 2)).save(OUT / f"ui-{name}.webp", quality=88)

base = sheet.crop((58, 180, 288, 410)).resize((920, 920), Image.LANCZOS)
cut = remove(base, session=new_session("isnet-general-use"))
cut.resize((460, 460), Image.LANCZOS).save(OUT / "ui-stick.webp", quality=88)
