# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy", "scipy"]
# ///
"""Lays the floor pictures out of Wang tiles, so they run on without mirrored repeats or seams.
Every tile edge has one of 3 "colours". Each colour is one strip of the painting: a tile's left edge is the right half of its
strip and the neighbour's right edge is the left half, so tiles with the same colour always join. The middle of a tile is another
piece of the painting, joined along the path where the two pictures differ least.
Writes sprites/floor-<name>-front.webp (40 x 5 metres) and -top.webp (40 x 6.5 metres). Run: uv run art/levels/floors.py [name ...]"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "sprites"
sheet = Image.open(HERE / "ground.png").convert("RGB")
M = 64  # working pixels a metre
LONG, DEEP = 40 * M, 5 * M
# fronts: painted height in metres, then the pieces. tops: painted width in metres, then the pieces.
FRONTS = {
    "ice": (1.5, [(302, 1376, 476, 1421), (112, 1376, 248, 1421), (490, 1376, 662, 1421)]),
    "lava": (1.5, [(938, 1374, 1110, 1422), (750, 1374, 910, 1422), (1130, 1374, 1298, 1422)]),
    "crystal": (1.5, [(1576, 1379, 1748, 1422), (1388, 1379, 1548, 1422), (1768, 1379, 1936, 1422)]),
    "temple": (2.2, [(1384, 543, 1543, 676), (1578, 543, 1736, 676)]),
    "metal": (2.0, [(1383, 794, 1544, 926), (1577, 794, 1738, 926), (1773, 794, 1935, 926)]),
    "grass": (2.0, [(1384, 1048, 1543, 1174), (1579, 1048, 1735, 1174)]),
}
TOPS = {
    "ice": (8, [(335, 1305, 455, 1366)]), "lava": (7, [(965, 1302, 1085, 1366), (792, 1302, 890, 1366), (1137, 1302, 1250, 1366)]),
    "crystal": (14, [(335, 312, 660, 374)]), "temple": (7, [(335, 548, 485, 612), (499, 548, 645, 612)]), "metal": (14, [(335, 799, 640, 868)]), "grass": (14, [(335, 1058, 640, 1117)]),
}
# the plain cavern rock below the lips, and its colours from dark to light
ROCK = [(1386, 326, 1543, 392), (1578, 326, 1738, 392)]
SHADES = {"ice": [(38, 66, 92), (74, 116, 146), (138, 184, 208)], "lava": [(26, 16, 18), (62, 46, 48), (112, 88, 86)], "crystal": [(14, 26, 48), (30, 62, 92), (62, 124, 140)]}
MOSS = [(20, 62, 78), (48, 128, 134), (140, 238, 214)]


def piece(box, w, h):
    return np.asarray(sheet.crop(box).resize((round(w), round(h)), Image.LANCZOS)).astype(float)


def tint(a, shades):
    """Repaints a picture in three colours by its brightness."""
    light = a.mean(axis=2)
    return np.stack([np.interp(light, np.percentile(light, [2, 50, 98]), [c[i] for c in shades]) for i in range(3)], axis=2)


def cut(a, b, soft=1.2):
    """Joins two same-sized pictures, a on the left and b on the right, along the cheapest path from top to bottom."""
    cost = ((a - b) ** 2).sum(axis=2)
    edge = min(int(soft * 2.5), cost.shape[1] // 2 - 1)  # room for the soft blend on both sides
    cost[:, :edge] += 1e6
    cost[:, cost.shape[1] - edge:] += 1e6
    total = cost.copy()
    for y in range(1, len(cost)):
        total[y] += nd.minimum_filter1d(total[y - 1], 3, mode="nearest")
    x, right = int(total[-1].argmin()), np.zeros(cost.shape)
    for y in range(len(cost) - 1, -1, -1):
        right[y, x:] = 1
        lo = max(0, x - 1)
        x = lo + int(total[y - 1, lo:x + 2].argmin()) if y else x
    right = nd.gaussian_filter(right, soft)[..., None]
    return a * (1 - right) + b * right, total[-1].min()


def under(rng, front, body, seam=36):
    """Adds rows of plain rock below a front until it is DEEP tall, each row shifted sideways."""
    while len(front) < DEEP:
        row = np.roll(body, rng.integers(LONG), axis=1)
        join = cut(front[-seam:].swapaxes(0, 1), row[:seam].swapaxes(0, 1), 2)[0].swapaxes(0, 1)
        front = np.concatenate([front[:-seam], join, row[seam:]])
    return front[:DEEP]


def wang(rng, panels, width, lap, soft=1.2, colours=3, kinds=2):
    """Builds the tile set and lays one endless row of it."""
    count = LONG // width
    pick = lambda w: (lambda p: p[:, (x := rng.integers(p.shape[1] - w + 1)):x + w])(panels[rng.integers(len(panels))])
    edges = [pick(2 * lap) for _ in range(colours)]
    tiles = {}
    for a in range(colours):
        for b in range(colours):
            made = []
            for _ in range(120):
                mid = pick(width).copy()
                left, c1 = cut(edges[a][:, lap:], mid[:, :lap], soft)
                right, c2 = cut(mid[:, -lap:], edges[b][:, :lap], soft)
                mid[:, :lap], mid[:, -lap:] = left, right
                made.append((c1 + c2, mid))
            made.sort(key=lambda m: m[0])
            tiles[a, b] = [m[1] for m in made[:8:8 // kinds]]
    row = [int(rng.integers(colours))]
    while len(row) < count:
        row.append(int(rng.choice([c for c in range(colours) if len(row) < 2 or (row[-2], row[-1]) != (row[-1], c)])))
    return np.concatenate([tiles[row[i], row[(i + 1) % count]][rng.integers(kinds)] for i in range(count)], axis=1)


def save(a, name, size):
    im = Image.fromarray(np.clip(a, 0, 255).astype("uint8")).resize(size, Image.LANCZOS)
    im.filter(ImageFilter.UnsharpMask(2, 60, 2)).save(OUT / f"{name}.webp", quality=80)


for name in sys.argv[1:] or FRONTS:
    tall, boxes = FRONTS[name]
    rng = np.random.default_rng(7)
    k = tall * M / (boxes[0][3] - boxes[0][1])
    if name == "metal":  # plates share one frame, so any plate fits beside any other
        plates = [piece(b, 160, 2 * M) for b in boxes]
        front = np.concatenate([np.concatenate([plates[rng.choice(3, p=[.45, .43, .12])] for _ in range(LONG // 160)], axis=1) for _ in range(3)])[:DEEP]
    else:
        fronts = [piece(b, (b[2] - b[0]) * k, tall * M) for b in boxes]
        if name == "temple":  # courses of brick stack as they are
            panels = [np.concatenate([fronts[i], fronts[1 - i][:, :fronts[i].shape[1]] if fronts[1 - i].shape[1] >= fronts[i].shape[1] else np.pad(fronts[1 - i], ((0, 0), (0, fronts[i].shape[1] - fronts[1 - i].shape[1]), (0, 0)), mode="reflect"), fronts[i]])[:DEEP] for i in (0, 1)]
        else:
            if name == "grass":
                body = [f[len(f) // 2:] for f in fronts]
            else:
                body = [tint(piece(b, (b[2] - b[0]) * 1.5, 99), SHADES[name]) for b in ROCK]
            front = under(rng, wang(rng, fronts, 128, 40), wang(rng, body, 128, 40))
        if name == "temple":
            front = wang(rng, panels, 160, 44)
    save(front, f"floor-{name}-front", (4096, 512))

    wide, boxes = TOPS[name]
    rows = 160
    tops = [piece(b, wide * M * (b[2] - b[0]) / (boxes[0][2] - boxes[0][0]), rows) for b in boxes]
    if name == "metal":
        both = np.concatenate([tops[0], tops[0][:, ::-1]], axis=1)
        top = np.asarray(Image.fromarray(np.tile(both, (1, 2, 1)).clip(0, 255).astype("uint8")).resize((LONG, rows), Image.LANCZOS)).astype(float)
    else:
        if name == "crystal":
            tops = [tint(t, MOSS) for t in tops]
        top = wang(rng, tops, 320, 100, 14) if name == "ice" else wang(rng, tops, 320, 70, 3 if name in ("crystal", "grass") else 1.2)
    save(top, f"floor-{name}-top", (4096, 256))
