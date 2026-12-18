"""Generates Bolder's PWA icons: a sprout rising from steps on a calm indigo-teal gradient.
Usage: python tools/make_icons.py  ->  public/icons/*.png"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
TOP, BOTTOM = (91, 91, 214), (23, 138, 128)

def render(size: int, pad: float) -> Image.Image:
    s = 1024
    img = Image.new("RGB", (s, s))
    px = img.load()
    for y in range(s):
        for x in range(s):
            t = (0.7 * y + 0.3 * x) / s
            px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(TOP, BOTTOM))
    d = ImageDraw.Draw(img, "RGBA")
    scale = 1 - pad * 2
    def P(x, y): return (s * pad + x * scale, s * pad + y * scale)
    # three steps
    for i in range(3):
        x0, x1 = 250 + i * 175, 250 + (i + 1) * 175
        y0 = 780 - (i + 1) * 120
        d.rounded_rectangle([*P(x0, y0), *P(x1 + 6, 780)], radius=int(26 * scale), fill=(255, 255, 255, 235 - i * 12))
    # sprout on top step: a stem with two leaves joined at its tip
    import math
    cx, base = 687, 420
    top = base - 150
    d.line([P(cx, base), P(cx, top)], fill=(255, 255, 255, 255), width=int(20 * scale))
    def leaf(ax, ay, bx, by, width, color):
        pts = []
        dx, dy = bx - ax, by - ay
        length = math.hypot(dx, dy)
        nx, ny = -dy / length, dx / length
        for side in (1, -1):
            rng = range(0, 21) if side == 1 else range(20, -1, -1)
            for i in rng:
                t = i / 20
                w = math.sin(math.pi * t) * width * side
                pts.append(P(ax + dx * t + nx * w, ay + dy * t + ny * w))
        d.polygon(pts, fill=color)
    leaf(cx, top + 20, cx - 150, top - 70, 42, (255, 214, 140, 255))
    leaf(cx, top + 5, cx + 140, top - 120, 46, (255, 190, 100, 255))
    return img.resize((size, size), Image.LANCZOS)

OUT.mkdir(parents=True, exist_ok=True)
render(192, 0.0).save(OUT / "icon-192.png")
render(512, 0.0).save(OUT / "icon-512.png")
render(512, 0.12).save(OUT / "icon-maskable-512.png")
render(180, 0.0).save(OUT / "apple-touch-icon.png")
render(1024, 0.0).save(OUT / "icon-1024.png")
print("icons written to", OUT)
