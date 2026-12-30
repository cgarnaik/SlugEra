# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy", "scipy", "rembg[cpu]"]
# ///
"""Cuts the dodge frames into sprites/dodge-<hero>.webp: 4 of the ground slide, then 5 of the air twist.
The sheets' first ground frame and both last frames are left out: the game's own standing pose covers them.
Run: uv run art/dodge/cut.py [hero ...]"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage as nd

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "sprites"
W, H, CELL = 420, 320, (320, 244)  # on a 2576 pixel wide sheet, then in the game file
FRAMES = [(x, 274) for x in (670, 1090, 1500, 1915)] + [(x, 776) for x in (280, 672, 1088, 1498, 1910)]  # centre, top
ARROWS = [(424, 504), (836, 916), (1248, 1328), (1666, 1746), (2074, 2154)]
session = new_session("isnet-general-use")
for hero in sys.argv[1:] or ["marksman", "juggernaut", "outlaw", "engineer", "warrior"]:
    sheet = Image.open(HERE / f"{hero}.png").convert("RGB")
    k = sheet.width / 2576
    atlas = Image.new("RGBA", (CELL[0] * len(FRAMES), CELL[1]))
    for i, (cx, top) in enumerate(FRAMES):
        x0 = cx - W // 2
        im = sheet.crop([round(v * k) for v in (x0, top, x0 + W, top + H)]).resize((W, H), Image.LANCZOS)
        p = np.asarray(im).astype(float) / 255
        body = np.asarray(remove(im, session=session))[..., 3] / 255
        body = np.clip((body - .35) / .4, 0, 1)
        # the panel is a smooth gradient: fit it, then lift dust, sparks and rings that are brighter than it
        yy, xx = np.mgrid[0:H, 0:W] / 400
        A = np.stack([np.ones_like(xx), xx, yy, xx * yy, xx ** 2, yy ** 2], -1).reshape(-1, 6)
        keep = nd.binary_erosion(body < .01, iterations=6).ravel()
        for _ in range(4):
            fit = np.linalg.lstsq(A[keep], p.reshape(-1, 3)[keep], rcond=None)[0]
            b = (A @ fit).reshape(H, W, 3)
            keep &= np.abs(p - b).max(axis=2).ravel() < .05
        # jeans and dark suits are close to the panel's colour and leave holes: fill what differs from it inside the figure
        solid = body > .5
        inside = nd.binary_fill_holes(solid) | nd.binary_closing(np.pad(solid, 20), iterations=16)[20:-20, 20:-20]
        fill = nd.binary_closing(inside & (np.abs(p - b).max(axis=2) > (.028 if hero == "marksman" else .055)), iterations=3) & inside
        holes, n = nd.label(nd.binary_fill_holes(fill | solid) & ~(fill | solid))
        fill |= np.isin(holes, 1 + np.flatnonzero(nd.sum(holes > 0, holes, range(1, n + 1)) < 500))  # specks, not gaps between limbs
        if hero == "marksman" and i in (1, 2):  # the lit thigh is exactly the panel's colour
            shut = nd.binary_closing(np.pad(fill | solid, 20), iterations=7)[20:-20, 20:-20]
            holes, n = nd.label(nd.binary_fill_holes(shut) & ~(fill | solid) & (xx * 400 > 215) & (yy * 400 > 150))
            fill |= holes > 0
        fill = nd.binary_opening(fill | solid, iterations=1)
        body = np.maximum(body, nd.gaussian_filter(fill.astype(float), .7))
        glow = ((p - b) / (1 - b)).max(axis=2)
        a = np.clip((glow - .1) / .9 * 1.25, 0, 1)
        lit = np.clip(b + (p - b) / np.maximum(a, .05)[..., None], 0, 1)
        for l, r in ARROWS:  # the sheet's own arrows between frames
            mid = 440 if top < 500 else 943
            a[max(0, mid - 26 - top):mid + 26 - top, max(0, l - x0):max(0, r - x0)] = 0
        if x0 < 90:
            a[:, :90 - x0] = 0  # panel border
        spots, n = nd.label(a > 0)
        a *= np.isin(spots, 1 + np.flatnonzero(nd.sum(a > 0, spots, range(1, n + 1)) > 12))
        rgb = np.where((body > a)[..., None], p, lit)
        cell = Image.fromarray((np.dstack([rgb, np.maximum(a, body)]) * 255).astype("uint8"), "RGBA")
        atlas.paste(cell.resize(CELL, Image.LANCZOS), (i * CELL[0], 0))
    atlas.save(OUT / f"dodge-{hero}.webp", quality=86, alpha_quality=80)
