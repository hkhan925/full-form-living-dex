"""Generate the app icons from the UI's own visual identity.

The mark is a PC box - a 6x5 grid with one slot lit, which is exactly what the
app tells you. Regenerate with: python scripts/make_icons.py
"""

import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "web", "public")

BG = "#0e1418"
CELL = "#1d2830"
ACCENT = "#2dd4a7"

COLS, ROWS = 6, 5
TARGET = (2, 3)  # row, col of the lit slot - 0-indexed


def render(size):
    # Work at 4x then downsample; PIL has no antialiased shape drawing.
    scale = 4
    s = size * scale
    img = Image.new("RGB", (s, s), BG)
    d = ImageDraw.Draw(img)

    pad = int(s * 0.13)
    gap = int(s * 0.022)
    grid_w = s - pad * 2
    grid_h = grid_w * ROWS / COLS
    top = (s - grid_h) / 2

    cw = (grid_w - gap * (COLS - 1)) / COLS
    ch = (grid_h - gap * (ROWS - 1)) / ROWS
    radius = max(2, int(cw * 0.22))

    for r in range(ROWS):
        for c in range(COLS):
            x0 = pad + c * (cw + gap)
            y0 = top + r * (ch + gap)
            lit = (r, c) == TARGET
            d.rounded_rectangle(
                [x0, y0, x0 + cw, y0 + ch],
                radius=radius,
                fill=ACCENT if lit else CELL,
            )

    return img.resize((size, size), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, size in (("icon-192.png", 192),
                       ("icon-512.png", 512),
                       ("apple-touch-icon.png", 180)):
        path = os.path.join(OUT, name)
        render(size).save(path)
        print(f"wrote {os.path.relpath(path, ROOT)} ({size}x{size})")


if __name__ == "__main__":
    main()
