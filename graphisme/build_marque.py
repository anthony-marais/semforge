#!/usr/bin/env python3
"""Build the Semforge mark masters from the brief's geometry, snapped to a 24 grid."""

from __future__ import annotations

import shutil
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
MARQUE = ROOT / "marque"
FAVICON = ROOT / "favicon"
PUBLIC = ROOT.parent / "control-plane" / "public"
FONT_PATH = (
    ROOT.parent
    / "control-plane/node_modules/geist/dist/fonts/geist-sans/Geist-Medium.ttf"
)

INK = "#111428"
IVORY = "#FAFAF4"
BG_DARK = "#101013"
UPEM = 1000
TRACKING = -40  # -0.04 em
WORD = "Semforge"
BASE = 21
BARS = ((3, 8), (8, 13), (13, 10), (18, 18))

GRADIENT = """<linearGradient id="eclat" gradientUnits="userSpaceOnUse" x1="19.5" y1="21" x2="19.5" y2="3">
      <stop offset="0" stop-color="#3D2BFF"/>
      <stop offset="0.5" stop-color="#C026D3"/>
      <stop offset="1" stop-color="#FF2438"/>
    </linearGradient>"""


class CmdPen(BasePen):
    def __init__(self, glyph_set) -> None:
        super().__init__(glyph_set)
        self.cmds: list[str] = []

    def _moveTo(self, pt) -> None:
        self.cmds.append(f"M{pt[0]:.3f} {pt[1]:.3f}")

    def _lineTo(self, pt) -> None:
        self.cmds.append(f"L{pt[0]:.3f} {pt[1]:.3f}")

    def _curveToOne(self, p1, p2, p3) -> None:
        self.cmds.append(
            f"C{p1[0]:.3f} {p1[1]:.3f} {p2[0]:.3f} {p2[1]:.3f} {p3[0]:.3f} {p3[1]:.3f}"
        )

    def _closePath(self) -> None:
        self.cmds.append("Z")

    def d(self) -> str:
        return "".join(self.cmds)


def load_font():
    font = TTFont(FONT_PATH)
    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()
    placed: list[tuple[object, float]] = []
    cursor = 0.0
    for index, char in enumerate(WORD):
        glyph = glyph_set[cmap[ord(char)]]
        placed.append((glyph, cursor))
        cursor += glyph.width
        if index < len(WORD) - 1:
            cursor += TRACKING
    bounds = BoundsPen(glyph_set)
    for glyph, origin in placed:
        transform = TransformPen(bounds, (1, 0, 0, 1, origin, 0))
        glyph.draw(transform)
    return glyph_set, placed, bounds.bounds, cursor


def wordmark_path(placed, ink_bounds, scale: float, origin_x: float, top: float) -> str:
    min_x, min_y, _max_x, max_y = ink_bounds
    pen = CmdPen(None)
    for glyph, glyph_origin in placed:
        dx = origin_x + (glyph_origin - min_x) * scale
        dy = top + max_y * scale
        transform = TransformPen(pen, (scale, 0, 0, -scale, dx, dy))
        glyph.draw(transform)
    return pen.d()


def svg_doc(body: str, viewbox: str, width: str, height: str, title: str) -> str:
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}" width="{width}" height="{height}" role="img" aria-labelledby="title">
  <title id="title">{title}</title>
  {body}
</svg>
"""


def symbol_body(mode: str) -> str:
    muted = {
        "couleur-clair": INK,
        "couleur-sombre": IVORY,
        "encre": INK,
        "ivoire": IVORY,
        "mono": "currentColor",
        "mono-ivoire": IVORY,
    }[mode]
    defs = f"<defs>{GRADIENT}</defs>" if mode.startswith("couleur") else ""
    rects: list[str] = []
    for index, (x, height) in enumerate(BARS):
        y = BASE - height
        if mode == "mono":
            fill = "currentColor"
            opacity = ""
        elif mode == "mono-ivoire":
            fill = IVORY
            opacity = ""
        elif index < 3:
            fill = muted
            opacity = ' opacity="0.42"'
        elif mode.startswith("couleur"):
            fill = "url(#eclat)"
            opacity = ""
        else:
            fill = muted
            opacity = ""
        rects.append(
            f'<rect x="{x}" y="{y}" width="3" height="{height}" rx="1.5" fill="{fill}"{opacity}/>'
        )
    return defs + "".join(rects)


def write_symbols() -> None:
    titles = {
        "couleur-clair": "Semforge, symbole couleur sur fond clair",
        "couleur-sombre": "Semforge, symbole couleur sur #101013",
        "encre": "Semforge, symbole encre",
        "ivoire": "Semforge, symbole ivoire",
        "mono": "Semforge, symbole une couleur",
    }
    names = {
        "couleur-clair": "symbole-couleur.svg",
        "couleur-sombre": "symbole-couleur-sombre.svg",
        "encre": "symbole-encre.svg",
        "ivoire": "symbole-ivoire.svg",
        "mono": "symbole-mono.svg",
    }
    for mode, name in names.items():
        doc = svg_doc(symbol_body(mode), "0 0 24 24", "24", "24", titles[mode])
        (MARQUE / name).write_text(doc, encoding="utf-8")
    (FAVICON / "favicon.svg").write_text(favicon_svg(), encoding="utf-8")


def write_wordmarks(placed, ink_bounds) -> tuple[float, float]:
    scale = 1.0
    min_x, min_y, max_x, max_y = ink_bounds
    width = (max_x - min_x) * scale
    height = (max_y - min_y) * scale
    path = wordmark_path(placed, ink_bounds, scale, 0, 0)
    for color, name, title in (
        (INK, "wordmark-encre.svg", "Semforge, wordmark encre"),
        (IVORY, "wordmark-ivoire.svg", "Semforge, wordmark ivoire"),
    ):
        body = f'<path fill="{color}" d="{path}"/>'
        doc = svg_doc(body, f"0 0 {width:.3f} {height:.3f}", f"{width:.3f}", f"{height:.3f}", title)
        (MARQUE / name).write_text(doc, encoding="utf-8")
    return width, height


def write_lockups(placed, ink_bounds) -> tuple[str, float]:
    mark = 32
    scale = 15 / UPEM
    min_x, min_y, max_x, max_y = ink_bounds
    ink_h = (max_y - min_y) * scale
    ink_w = (max_x - min_x) * scale
    top = (mark - ink_h) / 2
    text_x = mark + 8
    path = wordmark_path(placed, ink_bounds, scale, text_x, top)
    total_w = text_x + ink_w
    specs = (
        ("couleur-clair", INK, "lockup-couleur.svg", "Semforge, lockup couleur"),
        ("couleur-sombre", IVORY, "lockup-couleur-sombre.svg", "Semforge, lockup couleur sur #101013"),
        ("encre", INK, "lockup-encre.svg", "Semforge, lockup encre"),
        ("ivoire", IVORY, "lockup-ivoire.svg", "Semforge, lockup ivoire"),
        ("mono", "currentColor", "lockup-mono.svg", "Semforge, lockup une couleur"),
    )
    for mode, word_fill, name, title in specs:
        body = (
            f'<svg x="0" y="0" width="{mark}" height="{mark}" viewBox="0 0 24 24">'
            f"{symbol_body(mode)}</svg>"
            f'<path fill="{word_fill}" d="{path}"/>'
        )
        doc = svg_doc(body, f"0 0 {total_w:.3f} {mark}", f"{total_w:.3f}", str(mark), title)
        (MARQUE / name).write_text(doc, encoding="utf-8")
    print(f"lockup {total_w:.2f} x {mark}, word ink {ink_w:.2f} x {ink_h:.2f}")
    return path, total_w


def grid_sheet(lockup_path: str, lockup_w: float) -> str:
    unit = 14
    ox, oy = 88, 168
    parts = [
        '<rect width="1280" height="1040" fill="#F5F6FC"/>',
        '<text x="64" y="56" fill="#111428" font-family="Liberation Sans, sans-serif" font-size="22" font-weight="700">Grille — Semforge</text>',
        '<text x="64" y="82" fill="#484C5E" font-family="Liberation Sans, sans-serif" font-size="14">ViewBox 0 0 24 24. Barre 3, intervalle 2, rayon 1,5. Baseline y = 21. Zone de protection = 3.</text>',
    ]
    parts.append(
        f'<rect x="{ox - 3 * unit}" y="{oy - 3 * unit}" width="{30 * unit}" height="{30 * unit}" fill="none" stroke="#3D2BFF" stroke-dasharray="4 4" stroke-width="1"/>'
    )
    parts.append(
        f'<rect x="{ox}" y="{oy}" width="{24 * unit}" height="{24 * unit}" fill="#FDFDFF" stroke="#DCDDE9"/>'
    )
    for step in range(25):
        stroke = "#C2C2D4" if step % 3 == 0 else "#E8E9F2"
        parts.append(
            f'<line x1="{ox + step * unit}" y1="{oy}" x2="{ox + step * unit}" y2="{oy + 24 * unit}" stroke="{stroke}" stroke-width="1"/>'
        )
        parts.append(
            f'<line x1="{ox}" y1="{oy + step * unit}" x2="{ox + 24 * unit}" y2="{oy + step * unit}" stroke="{stroke}" stroke-width="1"/>'
        )
    parts.append(
        f'<svg x="{ox}" y="{oy}" width="{24 * unit}" height="{24 * unit}" viewBox="0 0 24 24">{symbol_body("couleur-clair")}</svg>'
    )
    for x, _height in BARS:
        parts.append(
            f'<text x="{ox + (x + 1.5) * unit}" y="{oy + 24 * unit + 22}" text-anchor="middle" fill="#484C5E" font-family="Liberation Sans, sans-serif" font-size="12">{x:g}</text>'
        )
    parts.append(
        f'<text x="{ox}" y="600" fill="#484C5E" font-family="Liberation Sans, sans-serif" font-size="13">Repos. Hauteurs 8, 13, 10, 18. Au survol : 13, 7, 16, 15.</text>'
    )
    parts.append(
        f'<text x="{ox}" y="622" fill="#666878" font-family="Liberation Sans, sans-serif" font-size="13">Trait tireté : zone de protection d’une barre. Ne rien poser dedans.</text>'
    )

    # Hover sample
    hx, hy = 760, 150
    parts.append(
        f'<text x="{hx}" y="{hy - 16}" fill="#111428" font-family="Liberation Sans, sans-serif" font-size="14" font-weight="700">Survol</text>'
    )
    parts.append(
        f'<rect x="{hx}" y="{hy}" width="120" height="120" fill="#FDFDFF" stroke="#DCDDE9"/>'
    )
    hover = ((3, 13), (8, 7), (13, 16), (18, 15))
    hover_rects = []
    for index, (x, height) in enumerate(hover):
        y = BASE - height
        if index < 3:
            hover_rects.append(
                f'<rect x="{x}" y="{y}" width="3" height="{height}" rx="1.5" fill="{INK}" opacity="0.42"/>'
            )
        else:
            hover_rects.append(
                f'<rect x="{x}" y="{y}" width="3" height="{height}" rx="1.5" fill="url(#eclat)"/>'
            )
    parts.append(
        f'<svg x="{hx}" y="{hy}" width="120" height="120" viewBox="0 0 24 24"><defs>{GRADIENT}</defs>{"".join(hover_rects)}</svg>'
    )

    # Minimum sizes
    parts.append(
        '<text x="760" y="330" fill="#111428" font-family="Liberation Sans, sans-serif" font-size="14" font-weight="700">Minimum</text>'
    )
    parts.append(
        '<text x="760" y="352" fill="#484C5E" font-family="Liberation Sans, sans-serif" font-size="13">Symbole 16 px, dessin pixel, éclat sur la barre signature.</text>'
    )
    cells = ((1, 6), (5, 10), (9, 8), (13, 14))
    zoom = 8
    zx, zy = 760, 368
    muted = "#{:02X}{:02X}{:02X}".format(*mix(IVORY_RGB, 0.42))
    parts.append(f'<rect x="{zx}" y="{zy}" width="{16 * zoom}" height="{16 * zoom}" fill="{BG_DARK}"/>')
    parts.append(
        f'<defs><linearGradient id="eclat-pixel" gradientUnits="userSpaceOnUse" x1="{zx + 14 * zoom}" y1="{zy + 15 * zoom}" x2="{zx + 14 * zoom}" y2="{zy + zoom}">'
        f'<stop offset="0" stop-color="#3D2BFF"/><stop offset="0.5" stop-color="#C026D3"/><stop offset="1" stop-color="#FF2438"/>'
        f"</linearGradient></defs>"
    )
    for index, (x, height) in enumerate(cells):
        y = 15 - height
        fill = muted if index < 3 else "url(#eclat-pixel)"
        parts.append(
            f'<rect x="{zx + x * zoom}" y="{zy + y * zoom}" width="{2 * zoom}" height="{height * zoom}" rx="{zoom}" fill="{fill}"/>'
        )
    parts.append(
        f'<text x="{zx + 16 * zoom + 16}" y="{zy + 28}" fill="#484C5E" font-family="Liberation Sans, sans-serif" font-size="13">16 px agrandi ×8</text>'
    )
    parts.append(
        f'<text x="{zx + 16 * zoom + 16}" y="{zy + 48}" fill="#666878" font-family="Liberation Sans, sans-serif" font-size="13">Barres x = 1, 5, 9, 13. Largeur 2.</text>'
    )

    parts.append(
        f'<svg x="760" y="530" width="{lockup_w * 24 / 32:.2f}" height="24" viewBox="0 0 {lockup_w:.3f} 32">'
        f'<svg x="0" y="0" width="32" height="32" viewBox="0 0 24 24">{symbol_body("encre")}</svg>'
        f'<path fill="{INK}" d="{lockup_path}"/>'
        f"</svg>"
    )
    parts.append(
        '<text x="760" y="574" fill="#484C5E" font-family="Liberation Sans, sans-serif" font-size="13">Lockup minimum : symbole 24 px. En dessous, le symbole seul.</text>'
    )

    # Version row
    parts.append(
        '<text x="64" y="660" fill="#111428" font-family="Liberation Sans, sans-serif" font-size="14" font-weight="700">Versions</text>'
    )
    versions = (
        (64, "#FDFDFF", "#111428", "couleur-clair", "Couleur, fond clair"),
        (340, BG_DARK, IVORY, "couleur-sombre", "Couleur, fond sombre"),
        (616, "#FDFDFF", "#111428", "encre", "Encre seule"),
        (892, BG_DARK, IVORY, "mono-ivoire", "Une couleur, petit format"),
    )
    for x, ground, _label, mode, caption in versions:
        parts.append(f'<rect x="{x}" y="680" width="220" height="160" rx="8" fill="{ground}" stroke="#DCDDE9"/>')
        parts.append(
            f'<svg x="{x + 86}" y="700" width="48" height="48" viewBox="0 0 24 24">{symbol_body(mode)}</svg>'
        )
        parts.append(
            f'<text x="{x + 110}" y="818" text-anchor="middle" fill="#666878" font-family="Liberation Sans, sans-serif" font-size="13">{caption}</text>'
        )
    parts.append(
        '<text x="64" y="900" fill="#484C5E" font-family="Liberation Sans, sans-serif" font-size="14">Le vecteur tombe sur des pixels entiers à 24 px (largeur de barre 3, intervalle 2). À 16 et 32 px, utiliser le dessin pixel, avec l’éclat sur la dernière barre.</text>'
    )
    parts.append(
        '<text x="64" y="980" fill="#666878" font-family="Liberation Sans, sans-serif" font-size="13">Ancien pas abandonné : x = 1,5 / 7,2 / 12,9 / 18,6, largeur 3,1. Hauteurs conservées.</text>'
    )
    return svg_doc("".join(parts), "0 0 1280 1040", "1280", "1040", "Grille Semforge")


PIXEL_BARS = ((1, 6), (5, 10), (9, 8), (13, 14))
BG_RGB = (0x10, 0x10, 0x13)
IVORY_RGB = (0xFA, 0xFA, 0xF4)
ECLAT_STOPS = (
    (0.0, (0x3D, 0x2B, 0xFF)),
    (0.5, (0xC0, 0x26, 0xD3)),
    (1.0, (0xFF, 0x24, 0x38)),
)


def mix(foreground: tuple[int, int, int], alpha: float, background: tuple[int, int, int] = BG_RGB) -> tuple[int, int, int]:
    return tuple(round(foreground[channel] * alpha + background[channel] * (1 - alpha)) for channel in range(3))


def eclat_color(position: float) -> tuple[int, int, int]:
    position = min(1.0, max(0.0, position))
    for (start, start_color), (end, end_color) in zip(ECLAT_STOPS, ECLAT_STOPS[1:]):
        if position <= end:
            span = end - start
            blend = 0 if span == 0 else (position - start) / span
            return tuple(round(start_color[channel] + (end_color[channel] - start_color[channel]) * blend) for channel in range(3))
    return ECLAT_STOPS[-1][1]


def favicon_svg() -> str:
    muted = mix(IVORY_RGB, 0.42)
    muted_hex = "#{:02X}{:02X}{:02X}".format(*muted)
    bars = []
    for index, (x, height) in enumerate(PIXEL_BARS):
        y = 15 - height
        if index < 3:
            bars.append(f'<rect x="{x}" y="{y}" width="2" height="{height}" rx="1" fill="{muted_hex}"/>')
        else:
            bars.append(f'<rect x="{x}" y="{y}" width="2" height="{height}" rx="1" fill="url(#eclat)"/>')
    gradient = """<linearGradient id="eclat" gradientUnits="userSpaceOnUse" x1="14" y1="15" x2="14" y2="1">
      <stop offset="0" stop-color="#3D2BFF"/>
      <stop offset="0.5" stop-color="#C026D3"/>
      <stop offset="1" stop-color="#FF2438"/>
    </linearGradient>"""
    body = f'<rect width="16" height="16" fill="{BG_DARK}"/><defs>{gradient}</defs>{"".join(bars)}'
    return svg_doc(body, "0 0 16 16", "16", "16", "Semforge")


def paint_signature(image: Image.Image, box: list[int], radius: int) -> None:
    x0, y0, x1, y1 = box
    width = x1 - x0 + 1
    height = y1 - y0 + 1
    gradient = Image.new("RGB", (width, height))
    pixels = gradient.load()
    for row in range(height):
        color = eclat_color(1 - (row + 0.5) / height)
        for column in range(width):
            pixels[column, row] = color
    mask = Image.new("L", (width, height), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, width - 1, height - 1), radius=radius, fill=255)
    image.paste(gradient, (x0, y0), mask)


def pixel_tile(size: int) -> Image.Image:
    factor = size // 16
    image = Image.new("RGB", (size, size), BG_RGB)
    draw = ImageDraw.Draw(image)
    muted = mix(IVORY_RGB, 0.42)
    for index, (x, height) in enumerate(PIXEL_BARS):
        y = 15 - height
        box = [
            x * factor,
            y * factor,
            (x + 2) * factor - 1,
            (y + height) * factor - 1,
        ]
        radius = max(factor, 1)
        if index < 3:
            draw.rounded_rectangle(box, radius=radius, fill=muted)
        else:
            paint_signature(image, box, radius)
    return image


def save_pixel_tiles() -> None:
    tiles = {16: pixel_tile(16), 32: pixel_tile(32)}
    tiles[16].save(FAVICON / "favicon-16.png")
    tiles[32].save(FAVICON / "favicon-32.png")
    tiles[16].save(
        FAVICON / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32)],
        append_images=[tiles[32]],
    )
    (FAVICON / "favicon.svg").write_text(favicon_svg(), encoding="utf-8")
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for name in ("favicon.svg", "favicon-16.png", "favicon-32.png", "favicon.ico"):
        shutil.copyfile(FAVICON / name, PUBLIC / name)


def main() -> None:
    MARQUE.mkdir(parents=True, exist_ok=True)
    FAVICON.mkdir(parents=True, exist_ok=True)
    _glyph_set, placed, ink_bounds, advance = load_font()
    print("ink bounds", tuple(round(v, 2) for v in ink_bounds), "advance", round(advance, 2))
    write_symbols()
    write_wordmarks(placed, ink_bounds)
    lockup_path, lockup_w = write_lockups(placed, ink_bounds)
    (MARQUE / "grille.svg").write_text(grid_sheet(lockup_path, lockup_w), encoding="utf-8")
    save_pixel_tiles()
    print("wrote masters")


if __name__ == "__main__":
    main()
