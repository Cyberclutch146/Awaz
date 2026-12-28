"""Draws the draft app icon into apps/mobile/assets: the hill at night, the lit window, the disc on the horizon.

Flat shapes in the token colours (direction.md). To use another icon, put pictures of the same size in place of these.
Run from the repo root: uv run --with pillow python scripts/draw-icon.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

SIZE, FINE = 1024, 4
OUT = Path(__file__).parents[1] / "apps/mobile/assets"
NIGHT, HILL, LAMP, INK, MOON = "#0B1322", "#1B4637", "#FFC247", "#10231C", "#EEF2F8"


def bezier(a, b, c, d, n=60):
    for i in range(n + 1):
        t, u = i / n, 1 - i / n
        yield tuple(u**3 * p + 3 * u * u * t * q + 3 * u * t * t * r + t**3 * s for p, q, r, s in zip(a, b, c, d))


def draw(sky, hill, moon, lamp, bars, zoom=1.0):
    """`zoom` is around the middle: a launcher may cut everything outside the middle two thirds of an adaptive icon."""
    big = SIZE * FINE
    image = Image.new("RGBA", (big, big), sky or (0, 0, 0, 0))
    pen = ImageDraw.Draw(image)

    def at(x, y):
        return ((x - 512) * zoom + 512) * FINE, ((y - 512) * zoom + 512) * FINE

    def box(x0, y0, x1, y1, fill):
        pen.rectangle([*at(x0, y0), *at(x1, y1)], fill=fill)

    if moon:
        pen.ellipse([*at(670, 380), *at(860, 570)], fill=moon)
    edge = list(bezier((-600, 760), (-100, 700), (180, 600), (470, 600)))
    edge += list(bezier((470, 600), (700, 600), (900, 470), (1624, 420)))
    if hill:
        pen.polygon([at(*p) for p in [*edge, (1624, 1624), (-600, 1624)]], fill=hill)
    # The window: tall, with a cross in it and no house around it.
    x0, y0, x1, y1, bar = 270, 230, 590, 680, 30
    mid, sill = (x0 + x1 - bar) / 2, 400
    box(x0, y0, x1, y1, lamp)
    for a, b in ((mid, y0), (x0, sill)):
        box(a, b, *((a + bar, y1) if b == y0 else (x1, b + bar)), bars or (0, 0, 0, 0))
    if bars:
        box(x0, y0, x0 + bar, y1, bars), box(x1 - bar, y0, x1, y1, bars)
        box(x0, y0, x1, y0 + bar, bars), box(x0, y1 - bar, x1, y1, bars)
    return image.resize((SIZE, SIZE), Image.LANCZOS)


draw(NIGHT, HILL, MOON, LAMP, INK).convert("RGB").save(OUT / "icon.png", optimize=True)
draw(None, HILL, MOON, LAMP, INK, 0.72).save(OUT / "icon-front.png", optimize=True)
# Android 13 and later paint this one in the phone's own colour.
draw(None, None, "white", "white", None, 0.72).save(OUT / "icon-plain.png", optimize=True)
