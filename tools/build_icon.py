#!/usr/bin/env python3
"""Generate the Trazia master app icon (1024x1024, opaque, no alpha).

Brand mark: a white paper plane on the blue->violet diagonal gradient
(#3B82F6 -> #8B5CF6), matching marketing/web/assets/logo.svg. Filled edge to
edge — iOS applies its own corner mask. Run: `python3 tools/build_icon.py`
(needs `pip install pillow`). Output: assets/images/icon.png (the path
expo.icon points to in app.json).
"""

from PIL import Image, ImageDraw

S = 1024
img = Image.new("RGB", (S, S))
px = img.load()
c0 = (0x3B, 0x82, 0xF6)  # blue
c1 = (0x8B, 0x5C, 0xF6)  # violet
for y in range(S):
    for x in range(S):
        t = (x + y) / (2 * (S - 1))  # diagonal
        px[x, y] = (
            int(c0[0] + (c1[0] - c0[0]) * t),
            int(c0[1] + (c1[1] - c0[1]) * t),
            int(c0[2] + (c1[2] - c0[2]) * t),
        )

d = ImageDraw.Draw(img, "RGBA")
sc = S / 64.0
P = lambda pts: [(x * sc, y * sc) for x, y in pts]
d.polygon(P([(14, 42), (50, 16), (36, 52), (30, 38), (18, 46)]), fill=(255, 255, 255, 255))  # plane
d.polygon(P([(30, 38), (36, 52), (30, 44)]), fill=(255, 255, 255, 140))  # fold
d.ellipse(P([(10 - 1.5, 50 - 1.5), (10 + 1.5, 50 + 1.5)]), fill=(255, 255, 255, 115))  # trail
d.ellipse(P([(14 - 1.2, 56 - 1.2), (14 + 1.2, 56 + 1.2)]), fill=(255, 255, 255, 77))

img.save("assets/images/icon.png", "PNG")
print("ok", img.size, img.mode)
