"""Paints the Awaz scene (direction.md, "the picture") into apps/mobile/assets. Deterministic.

Run from the repo root: uv run --with pillow --with numpy python scripts/paint-scene.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1200, 1350
rng = np.random.default_rng(7)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)


def noise(cell, cell_y=None, seed=0):
    r = np.random.default_rng(seed)
    cy = cell_y or cell
    small = r.random((H // cy + 3, W // cell + 3)).astype(np.float32)
    big = Image.fromarray(small, 'F').resize((small.shape[1] * cell, small.shape[0] * cy), Image.BICUBIC)
    return np.asarray(big)[:H, :W]


def fbm(base, seed, octaves=5):
    out, amp, total = 0, 1.0, 0
    for o in range(octaves):
        out = out + amp * noise(max(2, base >> o), seed=seed + o)
        total += amp
        amp *= 0.55
    return out / total


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def ramp(t, stops):
    t = np.clip(t, 0, 1)
    pos = [p for p, _ in stops]
    return np.stack([np.interp(t, pos, [rgb(c)[k] for _, c in stops]) for k in range(3)], -1).astype(np.float32)


def blend(base, colour, alpha):
    a = np.clip(alpha, 0, 1)[..., None]
    return base * (1 - a) + colour * a


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mask(draw_fn, blur=0.8, scale=3):
    m = Image.new('L', (W * scale, H * scale), 0)
    draw_fn(ImageDraw.Draw(m), scale)
    m = m.resize((W, H), Image.LANCZOS)
    if blur:
        m = m.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(m, np.float32) / 255


def cloud(img, cx, base, width, height, seed, lit, shade, mid='#DCE3EA', opacity=1.0):
    """A cumulus: overlapping puffs with a flat base, each shaded from its upper left."""
    r = np.random.default_rng(seed)
    puffs = []
    for i in range(26):
        u = r.uniform(-1, 1)
        rad = height * r.uniform(0.2, 0.46) * (1 - 0.55 * abs(u))
        x = cx + u * width / 2
        y = base - rad * r.uniform(0.55, 1.0) - (1 - u * u) * height * r.uniform(0, 0.45)
        puffs.append((x, y, rad))
    puffs.sort(key=lambda p: p[1])
    # Wobble the coordinates so the edges are painted, not compass drawn.
    dx = (fbm(48, seed + 11) - 0.5) * height * 0.3
    dy = (fbm(48, seed + 23) - 0.5) * height * 0.3
    # Paint the puffs opaque on their own layer, so a faint cloud does not show each one.
    layer, cover = np.zeros_like(img), np.zeros((H, W), np.float32)
    for x, y, rad in puffs:
        d = np.hypot(X + dx - x, Y + dy - y)
        a = smooth(rad + 3, rad - 5, d) * smooth(base + 16, base - 26, Y + dy * 0.5)
        light = smooth(-0.7, 0.9, ((x - X) * 0.45 + (y - Y)) / rad)
        colour = ramp(light, [(0, shade), (0.55, mid), (1, lit)])
        layer = blend(layer, colour, a)
        cover = cover + a * (1 - cover)
    return blend(img, layer / np.maximum(cover, 1e-3)[..., None], cover * opacity)


def ridge(points):
    xs, ys = zip(*points)
    fine = np.linspace(0, W, 600)
    y = np.interp(fine, xs, ys)
    k = np.ones(70) / 70
    y = np.convolve(np.pad(y, 70, mode='edge'), k, mode='same')[70:-70]
    return fine, np.interp(np.arange(W), fine, y).astype(np.float32)


def land(img, line, top, bottom, seed, grass=0.0, rim=None):
    d = Y - line[None, :]
    a = smooth(-1.2, 1.2, d)
    colour = ramp(d / 420, [(0, top), (1, bottom)])
    colour = colour * (1 + (fbm(90, seed) - 0.5)[..., None] * 0.28)
    if grass:
        blades = noise(3, 14, seed + 5) - 0.5
        colour = colour * (1 + (blades * grass * smooth(0, 60, d))[..., None])
    if rim:
        colour = blend(colour, rgb(rim), np.exp(-np.clip(d, 0, None) / 9) * 0.55)
    return blend(img, colour, a)


def scene(night):
    horizon = 1010
    if night:
        img = ramp(Y / horizon, [(0, '#070B18'), (0.6, '#14233F'), (1, '#3B5675')])
        stars = np.zeros((H, W), np.float32)
        for _ in range(260):
            x, y = rng.integers(0, W), rng.integers(0, 760)
            stars[y:y + 2, x:x + 2] = rng.uniform(0.2, 0.85)
        img = blend(img, rgb('#E8EEF7'), stars)
        for args in [(180, 330, 420, 150, 3), (900, 560, 560, 170, 5), (520, 760, 380, 100, 9)]:
            img = cloud(img, *args, lit='#4A5A78', mid='#2E3D5C', shade='#18233B', opacity=0.7)
    else:
        img = ramp(Y / horizon, [(0, '#3F6FA8'), (0.55, '#7FA8CF'), (1, '#E4DFD0')])
        for args in [(210, 300, 460, 170, 3), (930, 200, 330, 120, 4), (850, 560, 600, 200, 5),
                     (170, 700, 360, 120, 6), (540, 800, 420, 110, 9), (1090, 830, 300, 90, 12)]:
            img = cloud(img, *args, lit='#FBF8F0', shade='#9CB0C8')

    # The disc: one third behind the ridge.
    dcx, r = 800, 170
    _, mid = ridge([(0, 1010), (300, 960), (640, 1040), (820, 985), (1000, 1000), (1200, 940)])
    dcy = mid[dcx] - r / 3
    dist = np.hypot(X - dcx, Y - dcy)
    if night:
        img = blend(img, rgb('#9FB6D8'), np.exp(-np.clip(dist - r, 0, None) / 90) * 0.28)
    face = ramp(((X - dcx) * 0.5 + (Y - dcy)) / (2 * r) + 0.5,
                [(0, '#FFF6DF' if not night else '#F4F1E6'), (1, '#E9B97A' if not night else '#AEB9C9')])
    face = face * (1 + (fbm(40, 61) - 0.5)[..., None] * 0.16)
    img = blend(img, face, smooth(r + 1, r - 1, dist))

    if night:
        img = land(img, mid, '#1B2A3C', '#0B121D', 21, rim='#42597A')
    else:
        img = land(img, mid, '#38564C', '#16271F', 21, rim='#8FA587')
    _, front = ridge([(0, 1150), (180, 1075), (380, 1030), (560, 1085), (800, 1200), (1000, 1170), (1200, 1225)])
    if night:
        img = land(img, front, '#101B22', '#05090C', 33, grass=0.55, rim='#2C4257')
    else:
        img = land(img, front, '#1F3427', '#08100C', 33, grass=0.65, rim='#637C55')

    # The window, standing alone, with its light spilling onto the grass.
    wx, ww, wh = 372, 118, 164
    foot = float(front[wx]) + 14
    left, top = wx - ww / 2, foot - wh
    spill = np.exp(-(((X - wx) / 190) ** 2 + ((Y - foot - 40) / 62) ** 2))
    img = blend(img, rgb('#E39A45'), spill * smooth(-4, 16, Y - front[None, :]) * 0.62)
    halo = np.exp(-(((X - wx) / 150) ** 2 + ((Y - (top + wh / 2)) / 170) ** 2))
    img = blend(img, rgb('#FFB85C'), halo * (0.34 if night else 0.2))

    def box(x0, y0, x1, y1):
        return mask(lambda d, s: d.rectangle([x0 * s, y0 * s, x1 * s, y1 * s], fill=255))

    img = blend(img, rgb('#171310'), box(left - 4, top - 4, left + ww + 4, foot + 2))
    img = blend(img, rgb('#171310'), box(left - 14, foot - 4, left + ww + 14, foot + 8))
    glass = ramp((Y - top) / wh, [(0, '#FFE2A6'), (0.55, '#FFBF5E'), (1, '#E88E35')])
    glass = glass * (1 + (fbm(24, 71) - 0.5)[..., None] * 0.22)
    pw, ph, gap = (ww - 30) / 2, (wh - 34) / 2, 10
    for i in range(2):
        for j in range(2):
            x0, y0 = left + 10 + i * (pw + gap), top + 12 + j * (ph + gap)
            img = blend(img, glass, box(x0, y0, x0 + pw, y0 + ph))

    # Canvas: weave, brush drag and grain, so it reads as paint.
    weave = (noise(2, 2, 90) - 0.5) * 0.07 + (noise(26, 3, 91) - 0.5) * 0.045 + (fbm(220, 92) - 0.5) * 0.06
    img = img * (1 + weave[..., None])
    vignette = 1 - 0.16 * smooth(0.55, 1.15, np.hypot((X - W / 2) / (W / 2), (Y - H / 2) / (H / 2)))
    img = img * vignette[..., None]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))


out = Path(__file__).resolve().parent.parent / 'apps' / 'mobile' / 'assets'
for name, night in (('day', False), ('night', True)):
    scene(night).save(out / f'scene-{name}.webp', quality=86, method=6)
