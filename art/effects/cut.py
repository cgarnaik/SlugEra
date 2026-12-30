# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy"]
# ///
"""Cut the hit effects out of sheet.png into ../../sprites/effects.webp: 8 rows x 5 frames, 256 px each. Run: uv run cut.py"""
from pathlib import Path
import numpy as np
from PIL import Image

HERE, BG, CELL = Path(__file__).parent, np.array([30, 45, 58.]), 256
LEFT, RIGHT = [(31, 132), (162, 265), (293, 394), (423, 525), (554, 645)], [(688, 787), (816, 913), (943, 1050), (1080, 1182), (1212, 1310)]
WEB = [(688, 787), (816, 918), (948, 1051), (1080, 1178)]  # the fifth has a logo on it
Y = [(112, 228), (284, 392), (448, 558), (612, 725)]
# name, columns, row, stands on the ground, frames whose dark parts stay (elsewhere they are painted-in people or ink)
ROWS = [("fire", LEFT, 0, True, (0, 1, 4)), ("shock", RIGHT, 0, False, ()), ("wind", LEFT, 1, True, ()), ("blast", RIGHT, 1, False, range(5)),
        ("punch", LEFT, 2, False, ()), ("slash", RIGHT, 2, False, ()), ("thorn and ice", LEFT, 3, True, (0, 1)), ("web", WEB, 3, False, ())]
GLOWS = {"fire": (0, 1, 2), "shock": range(5), "blast": (0, 1), "punch": range(5), "slash": (0, 1, 2)}  # soft light around them
ERASE = [(984, 148, 1012, 171), (1118, 148, 1142, 171)]  # eyes and teeth of the shocked figure

sheet = np.asarray(Image.open(HERE / "sheet.png").convert("RGB")).astype(float)
for x0, y0, x1, y1 in ERASE:
    box = sheet[y0:y1, x0:x1]
    box[box[..., 0] > 110] = BG  # yellow, unlike the lightning around them
atlas = Image.new("RGBA", (CELL * 5, CELL * len(ROWS)))
for r, (name, columns, row, ground, dark) in enumerate(ROWS):
    for c, (x0, x1) in enumerate(columns):
        rgb = sheet[Y[row][0]:Y[row][1], x0:x1]
        diff = rgb - BG
        strength = (np.abs(diff) if c in dark else diff).max(axis=2)
        alpha = np.clip((strength - 12) / (150 if c in GLOWS.get(name, ()) else 70), 0, 1)
        colour = np.clip(BG + diff / np.maximum(alpha, .05)[..., None], 0, 255)  # take the panel's blue out of soft edges
        colour = np.where(alpha[..., None] > .98, rgb, colour)
        im = Image.fromarray(np.dstack([colour, alpha * 255]).astype("uint8"), "RGBA")
        im = im.crop(Image.fromarray(((alpha > .2) * 255).astype("uint8")).getbbox())
        im = im.resize((im.width * 2, im.height * 2), Image.LANCZOS)
        assert im.width <= CELL and im.height <= CELL, (name, c, im.size)
        atlas.paste(im, (c * CELL + (CELL - im.width) // 2, r * CELL + (CELL - im.height if ground else (CELL - im.height) // 2)))
atlas.save(HERE / "../../sprites/effects.webp", quality=90)
print("saved", atlas.size)
