"""Generates the GTU QOS GAMES studio logo as scalable SVG assets and the path data used by the game's opening.

    python scripts/make_studio_logo.py

Writes
  frontend/public/brand/gtu-qos-games-logo.svg     full lock-up on black (emblem, GTU QOS GAMES, PRESENTS), text converted to outlines
  frontend/public/brand/gtu-qos-games-emblem.svg   the square GQ emblem alone, transparent background
  frontend/src/art/studioLogoData.ts               the same geometry as constants for <StudioLogo/>

The emblem is original artwork: a rounded square filled with the Vice City Classic gradient (cyan, purple, pink), a heavy slanted "GQ" built from
geometric strokes (not a font and not traced from any existing mark) and a small five-pointed star below the letters. Only the two lines of lettering
come from fonts (Orbitron 800 and Rajdhani 700, both SIL OFL, bundled through @fontsource); they are converted to outlines so that the SVG renders the
same everywhere without the fonts installed. The design is inspired by the minimalist square-emblem convention of game-studio logos, it does not copy
any studio's mark.
"""
from __future__ import annotations

import math
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "frontend" / "node_modules" / "@fontsource"
ORBITRON = FONTS / "orbitron" / "files" / "orbitron-latin-800-normal.woff"
RAJDHANI = FONTS / "rajdhani" / "files" / "rajdhani-latin-700-normal.woff"

INK = "#14092E"
CYAN, PURPLE, PINK = "#01CDFE", "#B967FF", "#FF71CE"


def outline(font_path: Path, text: str, size: float, tracking: float, cx: float, baseline: float) -> tuple[str, float]:
    """SVG path data of `text`, horizontally centred on cx, plus its width. tracking = extra space between letters (px)."""
    f = TTFont(str(font_path))
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
    k = size / upm
    names = [cmap[ord(c)] for c in text]
    adv = [gs[n].width * k + tracking for n in names]
    total = sum(adv) - tracking
    x = cx - total / 2
    pen = SVGPathPen(gs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    for n, a in zip(names, adv):
        # font units are y-up: flip y; the glyph origin goes to (x, baseline)
        gs[n].draw(TransformPen(pen, (k, 0, 0, -k, x, baseline)))
        x += a
    return pen.getCommands(), total


def star(cx: float, cy: float, r: float) -> str:
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = r if i % 2 == 0 else r * 0.40
        pts.append(f"{cx + rad * math.cos(ang):.2f},{cy + rad * math.sin(ang):.2f}")
    return " ".join(pts)


# ---- emblem geometry (viewBox 0 0 240 240) ---------------------------------------------------------------------------------------------------
E = 240
SQ = dict(x=8, y=8, w=224, h=224, rx=36)
RX, RY, SW = 25, 39, 21  # letter ellipse radii and stroke width
GX, QX, LY = 82, 160, 104  # letter centres
SKEW = -11  # degrees: the heavy italic slant
# G: an open ellipse from the upper right round the left to the right-middle, then the inner bar
a0 = math.radians(-38)
g_start = (RX * math.cos(a0), RY * math.sin(a0))
G_PATH = f"M{g_start[0]:.2f} {g_start[1]:.2f} A{RX} {RY} 0 1 0 {RX} 0 L{RX - 22} 0"
Q_TAIL = "M6 24 L34 52"
STAR_C, STAR_R = (120, 195), 14


def emblem_body(uid: str = "") -> str:
    return (
        f'<defs><linearGradient id="gq{uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{CYAN}"/><stop offset=".5" stop-color="{PURPLE}"/><stop offset="1" stop-color="{PINK}"/></linearGradient>'
        f'<linearGradient id="gloss{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".30"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>'
        f'<rect x="{SQ["x"]}" y="{SQ["y"]}" width="{SQ["w"]}" height="{SQ["h"]}" rx="{SQ["rx"]}" fill="url(#gq{uid})"/>'
        f'<rect x="{SQ["x"]}" y="{SQ["y"]}" width="{SQ["w"]}" height="{SQ["h"]}" rx="{SQ["rx"]}" fill="url(#gloss{uid})"/>'
        f'<g fill="none" stroke="{INK}" stroke-width="{SW}" stroke-linejoin="round" stroke-linecap="butt" transform="translate(0 {LY}) skewX({SKEW})">'
        f'<g transform="translate({GX} 0)"><path d="{G_PATH}"/></g>'
        f'<g transform="translate({QX} 0)"><ellipse rx="{RX}" ry="{RY}"/><path d="{Q_TAIL}"/></g></g>'
        f'<polygon points="{star(*STAR_C, STAR_R)}" fill="{INK}"/>'
    )


# ---- lock-up (viewBox 0 0 720 640) --------------------------------------------------------------------------------------------------------------
W, H = 720, 530
EM_X, EM_Y = (W - E) / 2, 44
TITLE, TITLE_W = outline(ORBITRON, "GTU QOS GAMES", 50, 7, W / 2, 392)
PRES, PRES_W = outline(RAJDHANI, "PRESENTS", 26, 17, W / 2, 462)


def logo_svg() -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-label="GTU QOS GAMES presents">'
        f'<title>GTU QOS GAMES presents</title><rect width="{W}" height="{H}" fill="#000"/>'
        f'<g transform="translate({EM_X} {EM_Y})">{emblem_body()}</g>'
        f'<path d="{TITLE}" fill="#fff"/><path d="{PRES}" fill="#fff" fill-opacity=".72"/></svg>\n'
    )


def emblem_svg() -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {E} {E}" role="img" aria-label="GTU QOS GAMES emblem: GQ"><title>GTU QOS GAMES emblem</title>{emblem_body()}</svg>\n'


def ts_data() -> str:
    return (
        "// GENERATED by scripts/make_studio_logo.py: do not edit by hand.\n"
        f"export const LOGO_W = {W}, LOGO_H = {H}, EMBLEM = {E}, EMBLEM_X = {EM_X}, EMBLEM_Y = {EM_Y};\n"
        f"export const SQUARE = {{ x: {SQ['x']}, y: {SQ['y']}, width: {SQ['w']}, height: {SQ['h']}, rx: {SQ['rx']} }};\n"
        f"export const LETTER = {{ rx: {RX}, ry: {RY}, stroke: {SW}, gx: {GX}, qx: {QX}, y: {LY}, skew: {SKEW}, g: \"{G_PATH}\", qTail: \"{Q_TAIL}\" }};\n"
        f"export const STAR = \"{star(*STAR_C, STAR_R)}\";\n"
        f"export const TITLE_PATH = \"{TITLE}\";\n"
        f"export const PRESENTS_PATH = \"{PRES}\";\n"
        f"export const INK = \"{INK}\";\n"
    )


def main() -> None:
    out = ROOT / "frontend" / "public" / "brand"
    out.mkdir(parents=True, exist_ok=True)
    (out / "gtu-qos-games-logo.svg").write_text(logo_svg(), encoding="utf8")
    (out / "gtu-qos-games-emblem.svg").write_text(emblem_svg(), encoding="utf8")
    (ROOT / "frontend" / "src" / "art" / "studioLogoData.ts").write_text(ts_data(), encoding="utf8")
    print(f"title {TITLE_W:.0f} px wide, presents {PRES_W:.0f} px wide (canvas {W} px)")


if __name__ == "__main__":
    main()
