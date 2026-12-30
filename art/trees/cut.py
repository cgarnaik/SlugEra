# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy", "scipy", "rembg[cpu]"]
# ///
"""Cut the large trees out of sheet.png into <name>.png, three times enlarged. Run: uv run cut.py [row]
The names set to None do not separate from their panels automatically and need tracing by hand."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove
from scipy import ndimage as nd

HERE = Path(__file__).parent
COLUMNS, ROWS = [(276, 420), (548, 672), (794, 914), (1042, 1184)], [(106, 229), (242, 364), (366, 490), (490, 597), (616, 722)]
NAMES = [["crystal", "lantern-willow", None, None], ["oak", "willow", "birch", None], ["fir", "snow-cedar", "redwood", "mountain-pine"],
         ["banyan", "palm", "jungle", "baobab"], ["emberwood", "frost-spire", "bramble", "golden"]]
sheet, session = Image.open(HERE / "sheet.png").convert("RGB"), new_session("isnet-general-use")
for r in map(int, sys.argv[1:] or range(5)):
    for c, name in enumerate(NAMES[r]):
        if not name:
            continue
        im = sheet.crop((COLUMNS[c][0], ROWS[r][0], COLUMNS[c][1], ROWS[r][1]))
        im = im.resize((im.width * 3, im.height * 3), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.5, 90, 2))
        alpha = np.clip((np.asarray(remove(im, session=session).getchannel("A")) / 255 - .3) / .45, 0, 1)
        label, n = nd.label(alpha > .3)
        size = nd.sum(alpha > .3, label, range(1, n + 1))
        alpha *= nd.binary_dilation(np.isin(label, 1 + np.flatnonzero(size > size.max() * .004)), iterations=2)
        # gaps between trunks still show the panel: drop patches of its colour
        rgb = np.asarray(im).astype(float)
        panel = np.median(rgb[alpha < .02], axis=0)
        gap, n = nd.label(nd.binary_opening(np.abs(rgb - panel).max(axis=2) < 24, iterations=2))
        size = nd.sum(gap > 0, gap, range(1, n + 1))
        alpha *= ~nd.binary_dilation(np.isin(gap, 1 + np.flatnonzero(size > 60)), iterations=2)
        im.putalpha(Image.fromarray((alpha * 255).astype("uint8")))
        im.crop(Image.fromarray(((alpha > .2) * 255).astype("uint8")).getbbox()).save(HERE / f"{name}.png")
