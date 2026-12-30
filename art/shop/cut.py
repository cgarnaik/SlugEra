# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy", "rembg[cpu]"]
# ///
"""Cuts the blaster mods, shop icons and dodge button into sprites/. Run: uv run art/shop/cut.py"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "sprites"
K = 2688 / 2576  # the numbers below were read off a 2576 pixel wide copy
mods, shop = (Image.open(HERE / f"{n}.png").convert("RGB") for n in ("mods", "shop"))
session = new_session("isnet-general-use")
box = lambda *v: [round(n * K) for n in v]


def cut(sheet, name, area, size):
    im = remove(sheet.crop(box(*area)), session=session)
    im.putalpha(im.getchannel("A").point(lambda a: max(0, min(255, round((a - 110) * 2.2)))))  # drop leftover glow and panel
    im = im.crop(Image.fromarray(((np.asarray(im)[..., 3] > 40) * 255).astype("uint8")).getbbox())
    im.thumbnail((size, size), Image.LANCZOS)
    im.save(OUT / f"{name}.webp", quality=88)


def disc(sheet, name, x, y, r, turn=0):  # same margin as art/controls/cut.py
    x, y, r = x * K, y * K, r * K
    half = round(r * 1.3)
    im = sheet.crop((round(x) - half, round(y) - half, round(x) + half, round(y) + half)).rotate(turn, Image.BICUBIC)
    d = np.hypot(*np.mgrid[-half + .5:half, -half + .5:half])
    im.putalpha(Image.fromarray((np.clip(r - d + .5, 0, 1) * 255).astype("uint8")))
    im.resize((256, 256), Image.LANCZOS).save(OUT / f"{name}.webp", quality=88)


ICONS = {1: (820, 225, 1055, 392), 2: (795, 475, 1080, 628), 3: (820, 705, 1075, 866), 4: (840, 935, 1035, 1100)}
GUNS = {1: (232, 420, 390), 2: (468, 656, 627), 3: (704, 892, 865), 4: (930, 1130, 1100)}  # top, bottom, where the caption starts
for n, area in ICONS.items():
    cut(mods, f"mod{n}", area, 200)
    top, low, words = GUNS[n]
    im = np.asarray(mods.crop(box(1270, top, 1775, low))).copy()
    a, b = round((words - top) * K), round((1412 - 1270) * K)
    im[a:, b:] = im[a - 1, b:]  # paint the panel over the caption
    Image.fromarray(im).save(OUT / f"gun{n}.webp", quality=86)
cut(shop, "shop", (112, 430, 470, 772), 256)
disc(shop, "ui-shop", 607, 985, 67)
disc(shop, "coin", 2025, 471, 22)
disc(mods, "ui-dodge", 1623, 1285, 70)
disc(mods, "ui-fly", 1890, 1285, 70, 90)  # the boost arrows, turned to point up
