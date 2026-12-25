#!/usr/bin/env python3
"""Draw the link-preview card (1200x630) for かるすぎる部屋.

The card re-draws the room from the same numbers as the SVG in index.html
(viewBox 600x380), in the same palette as style.css, so a share of the page looks
like the page. Rendered at 2x and downsampled, so the hairlines stay hairlines.

    python3 tools/make-ogp.py og.png

Needs pillow and japanize-matplotlib (which ships IPAex Gothic) — both are only
needed to redraw the card, never at runtime.
"""

from __future__ import annotations

import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
import japanize_matplotlib  # noqa: F401  (registers the font path below)

FONT = Path(japanize_matplotlib.__file__).parent / "fonts" / "ipaexg.ttf"

BG = (247, 246, 242)
INK = (23, 23, 26)
DIM = (108, 105, 97)
LINE = (221, 217, 208)
ACCENT = (181, 68, 44)

W, H, S = 1200, 630, 2          # card size, and the supersample factor


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT), size * S)


def tracked(draw: ImageDraw.ImageDraw, xy, text: str, f, fill, tracking: float) -> None:
    """Draw text with letter-spacing, returning the right edge."""
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=f, fill=fill)
        x += draw.textlength(ch, font=f) + tracking * S
    return x


def room(draw: ImageDraw.ImageDraw, ox: float, oy: float, k: float) -> None:
    """The elevation from index.html, at 600x380, mapped by (ox, oy, k)."""
    def p(x, y):
        return (ox + x * k) * S, (oy + y * k) * S

    def line(pts, width=1.5, fill=INK):
        draw.line([p(x, y) for x, y in pts], fill=fill, width=max(1, round(width * k * S)),
                  joint="curve")

    line([(40, 62), (560, 62)], 1)
    line([(40, 62), (40, 320)], 1)
    line([(560, 62), (560, 320)], 1)
    line([(18, 320), (582, 320)], 2.5)
    line([(18, 327), (582, 327)], 0.5, LINE)

    # door
    line([(474, 150), (540, 150), (540, 320), (474, 320), (474, 150)])
    line([(481, 158), (533, 158), (533, 312), (481, 312), (481, 158)], 0.7, LINE)
    cx, cy = p(506, 238)
    draw.ellipse([cx - 4.5 * k * S, cy - 4.5 * k * S, cx + 4.5 * k * S, cy + 4.5 * k * S],
                 fill=INK)
    line([(506, 243), (506, 252)], 0.9)

    # notice board
    line([(200, 100), (318, 100), (318, 188), (200, 188), (200, 100)])
    for y in (120, 134, 148, 162):
        line([(214, y), (304, y)], 0.7, LINE)
    cx, cy = p(259, 112)
    draw.ellipse([cx - 3 * k * S, cy - 3 * k * S, cx + 3 * k * S, cy + 3 * k * S], fill=ACCENT)

    # ladder (and what is left of it)
    line([(50, 316), (150, 96)])
    line([(80, 316), (180, 96)])
    for x1, y1, x2 in ((70.9, 270, 100.9), (93.6, 220, 123.6),
                       (116.4, 170, 146.4), (139.1, 120, 169.1)):
        line([(x1, y1), (x2, y1)], 1.1)

    # scale
    cx, cy = p(330, 284)
    r = 24 * k * S
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=INK, width=max(1, round(1.5 * k * S)))
    line([(330, 284), (342, 270)], 1.3)
    line([(304, 318), (356, 318)], 2)
    line([(317, 309), (304, 318)], 0.9)
    line([(343, 309), (356, 318)], 0.9)

    # window
    line([(374, 76), (456, 76), (456, 132), (374, 132), (374, 76)])
    line([(415, 76), (415, 132)], 0.8, LINE)
    line([(374, 104), (456, 104)], 0.8, LINE)
    for x1, y1, x2, y2 in ((382, 138, 336, 208), (402, 140, 358, 206), (422, 140, 380, 204)):
        # a dashed shaft of light: short segments along the same direction
        steps = 4
        for i in range(steps):
            t0, t1 = i / steps, (i + 0.6) / steps
            line([(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0),
                  (x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1)], 0.6, LINE)

    # reading stand
    line([(238, 318), (238, 294)], 1)
    line([(258, 318), (258, 294)], 1)
    line([(244, 318), (253, 318)], 1)
    line([(226, 294), (270, 294), (264, 274), (232, 274), (226, 294)])


def main() -> int:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "og.png")
    img = Image.new("RGB", (W * S, H * S), BG)
    draw = ImageDraw.Draw(img)

    # paper grain
    rng = random.Random(20251225)
    dots = Image.new("RGBA", img.size, (0, 0, 0, 0))
    dd = ImageDraw.Draw(dots)
    for _ in range(26000):
        x, y = rng.randrange(img.size[0]), rng.randrange(img.size[1])
        dd.point((x, y), fill=(23, 23, 26, rng.choice((5, 7, 9))))
    img = Image.alpha_composite(img.convert("RGBA"), dots).convert("RGB")
    draw = ImageDraw.Draw(img)

    # the room, right side
    room(draw, 636, 176, 0.92)

    # a measuring bar under the room: the page's own weight, stated as a gauge
    bx0, bx1, by = 636 * S, (636 + 600 * 0.62) * S, (176 + 380 * 0.92 + 46) * S
    draw.line([(bx0, by), (bx1, by)], fill=LINE, width=max(1, round(1 * S)))
    draw.line([(bx0, by - 6 * S), (bx0, by + 6 * S)], fill=INK, width=max(1, round(1.2 * S)))
    draw.line([(bx1, by - 6 * S), (bx1, by + 6 * S)], fill=INK, width=max(1, round(1.2 * S)))
    tracked(draw, (bx0, by - 34 * S), "0 B", font(15), DIM, 0.06)
    label = "96.5 KB / gzip 28.5 KB — 実測"
    tw = sum(draw.textlength(c, font=font(15)) + 0.06 * S for c in label)
    tracked(draw, (bx1 - tw, by - 34 * S), label, font(15), DIM, 0.06)

    # type, left column
    x = 80 * S
    tracked(draw, (x, 92 * S), "軽すぎる脱出ゲーム", font(21), DIM, 0.22)
    draw.line([(x, 148 * S), (x + 56 * S, 148 * S)], fill=ACCENT, width=max(1, round(3 * S)))

    tracked(draw, (x, 186 * S), "かるすぎる", font(74), INK, 0.10)
    tracked(draw, (x, 286 * S), "部屋", font(74), INK, 0.10)

    tracked(draw, (x, 412 * S), "一枚の紙を、三つの読み方で。", font(26), INK, 0.05)
    tracked(draw, (x, 456 * S), "七つの終わりと、そのあとの部屋。", font(26), INK, 0.05)
    tracked(draw, (x, 516 * S), "※ 重さは、実測です。音を聴くと、重くなります。", font(17), DIM, 0.04)

    # footer
    draw.line([(80 * S, 566 * S), ((W - 80) * S, 566 * S)], fill=LINE, width=max(1, round(1 * S)))
    tracked(draw, (x, 586 * S), "toolight — かるすぎる部屋", font(15), DIM, 0.08)
    right = "toolight-smoky.vercel.app"
    tw = sum(draw.textlength(c, font=font(15)) + 0.08 * S for c in right)
    tracked(draw, ((W - 80) * S - tw, 586 * S), right, font(15), DIM, 0.08)

    img = img.resize((W, H), Image.LANCZOS)
    img.save(out, optimize=True)
    print(f"{out} {out.stat().st_size} B")
    return 0


if __name__ == "__main__":
    sys.exit(main())
