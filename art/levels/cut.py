# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy"]
# ///
"""Cuts the level sheets into sprites/: backgrounds, floor textures, the weather atlas, menu pictures and level trees.
Run: uv run art/levels/cut.py"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "sprites"
K = 2688 / 2576  # the numbers below were read off a 2576 pixel wide copy


def enlarge(im, k, sharp=70):
    return im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, sharp, 2))


def alpha_out(im, floor=0.07):
    """Lifts see-through paint off its flat dark panel: the least alpha that explains each pixel."""
    p = np.asarray(im.convert("RGB")).astype(float) / 255
    b = np.median(np.concatenate([p[:, :12].reshape(-1, 3), p[:, -12:].reshape(-1, 3)]), axis=0)
    a = np.where(p > b, (p - b) / (1 - b), (b - p) / b).max(axis=2)
    rgb = np.clip(b + (p - b) / np.maximum(a, 1e-3)[..., None], 0, 1)
    a = np.clip((a - floor) / (1 - floor), 0, 1)
    return Image.fromarray((np.dstack([rgb, a]) * 255).astype("uint8"), "RGBA")


# backgrounds, without their frames and name plates
sheet, thumbs = Image.open(HERE / "backgrounds.png").convert("RGB"), Image.new("RGB", (7 * 192, 108))
COLS, ROWS = [(41, 846), (886, 1690), (1731, 2535)], [(322, 747), (911, 1337)]
for i, name in enumerate(["cavern", "magma", "frost", "jungle", "ridge", "citadel"]):
    (x0, x1), (y0, y1) = COLS[i % 3], ROWS[i // 3]
    if name == "citadel":
        y1 = 1288  # a generator mark sits below this line
    im = sheet.crop([round(v * K) for v in (x0, y0, x1, y1)])
    enlarge(im, 2).save(OUT / f"level-{name}.webp", quality=84)
    thumbs.paste(im.resize((192, 108), Image.LANCZOS), (i * 192, 0))
orchard = HERE / "orchard.png"  # a screenshot of the seventh level
if orchard.exists():
    thumbs.paste(Image.open(orchard).convert("RGB").resize((192, 108), Image.LANCZOS), (6 * 192, 0))
thumbs.save(OUT / "levels.webp", quality=84)

# floors: (left, top, right, bottom) of the walking surface, then of the front face
sheet = Image.open(HERE / "ground.png").convert("RGB")
FLOORS = {
    "ice": ((335, 1305, 455, 1366), (304, 1376, 474, 1421)),
    "lava": ((965, 1302, 1085, 1366), (940, 1374, 1108, 1422)),
    "crystal": ((1474, 1322, 1498, 1337), (1578, 1379, 1746, 1422)),
    "temple": ((335, 548, 640, 612), (1384, 543, 1543, 676)),
    "metal": ((335, 799, 640, 868), (1383, 794, 1544, 926)),
    "grass": ((335, 1058, 640, 1117), (1384, 1048, 1543, 1174)),
}
for name, boxes in FLOORS.items():
    for part, box in zip(("top", "front"), boxes):
        im = sheet.crop(box)
        enlarge(im, min(4, 512 / im.width)).save(OUT / f"floor-{name}-{part}.webp", quality=86)

# weather: 6 pictures in each of 5 rows. The bubble row is left in the sheet: no level is under water.
sheet, W, H = Image.open(HERE / "weather.png").convert("RGB"), 372, 134
atlas = Image.new("RGBA", (6 * W, 5 * H))
CENTRES, TOPS = [500, 865, 1230, 1593, 1957, 2322], [245, 447, 650, 853, 1259]
for r, top in enumerate(TOPS):
    for c, x in enumerate(CENTRES):
        if (r, c) == (4, 5):
            continue  # a generator mark sits on this one, and row 3 has splashes
        h = H if r < 4 else 92  # the last row has captions
        box = (round(x * K - W / 2), round(top * K), round(x * K + W / 2), round(top * K) + h)
        im = alpha_out(sheet.crop(box))
        a = np.asarray(im).astype(float)  # fade the edges, so no picture ends in a straight line
        ramp = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / 9, 0, 1)
        a[..., 3] *= ramp(W)[None, :] * ramp(h)[:, None]
        atlas.paste(Image.fromarray(a.astype("uint8"), "RGBA"), (c * W, r * H + H - h))
atlas.save(OUT / "weather.webp", quality=84, alpha_quality=60)

for name in ["crystal", "lantern-willow", "emberwood", "frost-spire", "snow-cedar", "jungle", "banyan", "bramble"]:
    im = Image.open(HERE.parent / "trees" / f"{name}.png")
    im.thumbnail((480, 480), Image.LANCZOS)
    im.save(OUT / f"tree-{name}.webp", quality=86)
