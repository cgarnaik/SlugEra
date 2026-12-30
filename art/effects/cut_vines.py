# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy"]
# ///
"""Cut five mid-air vine frames out of vines-sheet.png into ../../sprites/vines.webp, 256 px each. Run: uv run cut_vines.py"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

HERE, CELL = Path(__file__).parent, 256
sheet = Image.open(HERE / "vines-sheet.png").convert("RGB")
k = sheet.width / 2576  # centres were measured on a 2576 px wide view
atlas = Image.new("RGBA", (CELL * 5, CELL))
for i, (x, y) in enumerate([(800, 330), (2272, 330), (2272, 625), (1290, 922), (1790, 922)]):  # sheet frames 2, 5, 10, 13, 14
    im = sheet.crop([round(v * k) for v in (x - 126, y - 98, x + 126, y + 98)]).resize((252, 196), Image.LANCZOS)
    rgb = np.asarray(im).astype(float)
    alpha = np.clip((rgb[..., 1] - rgb[..., 2] - 5) / 22, 0, 1)  # only the plants are greener than blue: sky, clouds and the painted figure drop out
    # vines have a dark outline, so keep near-black pixels that touch them
    near = np.asarray(Image.fromarray(((alpha > .6) * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3))) > 0
    alpha = np.where(near & (rgb.max(axis=2) < 70), 1, alpha)
    rgb[..., 2] = np.minimum(rgb[..., 2], rgb[..., 1] * .8 + 10)  # no blue fringe
    atlas.paste(Image.fromarray(np.dstack([rgb, alpha * 255]).astype("uint8"), "RGBA"), (i * CELL + 2, 30))
atlas.save(HERE / "../../sprites/vines.webp", quality=90)
print("saved", atlas.size)
