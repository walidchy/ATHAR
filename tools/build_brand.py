"""Draws the ATHAR mark: one khatam, half raw clay and half glazed.

Run from the repository root:

    .venv/Scripts/python tools/build_brand.py

Writes the favicon, the app icons and the monochrome mark used by the web app.
The same sixteen points are drawn by apps/web/src/components/Logo.tsx.
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "apps" / "web"
CLAY, GLAZE, HONEY, CHARCOAL, IVORY = "#A65C39", "#1B6A54", "#D48E27", "#201B15", "#F5EFE4"
NOTCH = 0.76536686  # radius of a notch over the radius of a tip, for a khatam


def star(cx: float, cy: float, radius: float) -> list[tuple[float, float]]:
    points = []
    for k in range(16):
        r = radius if k % 2 == 0 else radius * NOTCH
        a = k * math.pi / 8 - math.pi / 2
        points.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return points


def svg_points(points) -> str:
    return " ".join(f"{x:.2f},{y:.2f}" for x, y in points)


def mark_svg(size: int = 48, plate: bool = False) -> str:
    """The mark. With a plate it sits on a charcoal square with cut corners (app icon)."""
    radius = size * (0.33 if plate else 0.4375)
    c = size / 2
    pts = svg_points(star(c, c, radius))
    gap = IVORY if not plate else CHARCOAL
    cut = size * 0.16
    back = (
        f'<path d="M{cut:.1f} 0H{size}V{size - cut:.1f}L{size - cut:.1f} {size}H0V{cut:.1f}Z" fill="{CHARCOAL}"/>' if plate else ""
    )
    a, b = c - radius * 0.86, c + radius * 0.86
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
        f'<defs><clipPath id="r"><path d="M0 0H{size}L0 {size}Z"/></clipPath>'
        f'<clipPath id="g"><path d="M{size} 0V{size}H0Z"/></clipPath></defs>{back}'
        f'<polygon points="{pts}" fill="{CLAY}" clip-path="url(#r)"/>'
        f'<polygon points="{pts}" fill="{GLAZE}" clip-path="url(#g)"/>'
        f'<path d="M{b:.2f} {a:.2f} {a:.2f} {b:.2f}" stroke="{gap}" stroke-width="{size * 0.046:.2f}"/>'
        f'<circle cx="{c}" cy="{c}" r="{size * 0.071:.2f}" fill="{HONEY}"/></svg>\n'
    )


def mono_svg(size: int = 48) -> str:
    c = size / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
        f'<polygon points="{svg_points(star(c, c, size * 0.4375))}" fill="currentColor"/></svg>\n'
    )


def png(size: int) -> Image.Image:
    """The plated icon, drawn four times larger and reduced: Pillow has no anti-aliased polygons."""
    k = 4
    s = size * k
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cut = s * 0.16
    d.polygon([(cut, 0), (s, 0), (s, s - cut), (s - cut, s), (0, s), (0, cut)], fill=CHARCOAL)
    radius = s * 0.33
    pts = star(s / 2, s / 2, radius)
    raw = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    ImageDraw.Draw(raw).polygon(pts, fill=CLAY)
    glazed = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    ImageDraw.Draw(glazed).polygon(pts, fill=GLAZE)
    half = Image.new("L", (s, s), 0)
    ImageDraw.Draw(half).polygon([(0, 0), (s, 0), (0, s)], fill=255)
    other = Image.new("L", (s, s), 0)
    ImageDraw.Draw(other).polygon([(s, 0), (s, s), (0, s)], fill=255)
    im.paste(raw, (0, 0), Image.composite(raw.getchannel("A"), Image.new("L", (s, s), 0), half))
    im.paste(glazed, (0, 0), Image.composite(glazed.getchannel("A"), Image.new("L", (s, s), 0), other))
    d = ImageDraw.Draw(im)
    a, b = s / 2 - radius * 0.86, s / 2 + radius * 0.86
    d.line([(b, a), (a, b)], fill=CHARCOAL, width=round(s * 0.046))
    r = s * 0.071
    d.ellipse([s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r], fill=HONEY)
    return im.resize((size, size), Image.LANCZOS)


def main() -> None:
    brand = WEB / "public" / "brand"
    brand.mkdir(parents=True, exist_ok=True)
    (WEB / "src" / "app" / "icon.svg").write_text(mark_svg(48, plate=True), encoding="utf-8")
    (brand / "athar-icon.svg").write_text(mark_svg(48, plate=True), encoding="utf-8")
    (brand / "athar-mark.svg").write_text(mark_svg(48), encoding="utf-8")
    (brand / "athar-monochrome.svg").write_text(mono_svg(), encoding="utf-8")
    for size in (192, 512):
        png(size).save(brand / f"athar-icon-{size}.png", optimize=True)
    png(180).save(WEB / "src" / "app" / "apple-icon.png", optimize=True)
    # for the browsers and tools that ask for /favicon.ico whatever the page declares
    png(256).save(WEB / "src" / "app" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("brand written:", sorted(p.name for p in brand.iterdir()))


if __name__ == "__main__":
    main()
