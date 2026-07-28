from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "resources" / "open-path-demo.gif"
WIDTH, HEIGHT = 1200, 675
FPS = 12
SECONDS = 10


def font(name: str, size: int):
    return ImageFont.truetype(Path("C:/Windows/Fonts") / name, size)


UI_14 = font("segoeui.ttf", 14)
UI_16 = font("segoeui.ttf", 16)
UI_18 = font("segoeui.ttf", 18)
UI_22 = font("segoeui.ttf", 22)
UI_28 = font("segoeui.ttf", 28)
UI_BOLD_14 = font("segoeuib.ttf", 14)
UI_BOLD_16 = font("segoeuib.ttf", 16)
UI_BOLD_18 = font("segoeuib.ttf", 18)
UI_BOLD_22 = font("segoeuib.ttf", 22)
CODE_16 = font("consola.ttf", 16)
CODE_18 = font("consola.ttf", 18)
CODE_BOLD_18 = font("consolab.ttf", 18)

BG = "#0d1117"
SURFACE = "#161b22"
SURFACE_2 = "#1f2630"
BORDER = "#30363d"
TEXT = "#e6edf3"
MUTED = "#8b949e"
BLUE = "#58a6ff"
CYAN = "#39c5cf"
GREEN = "#3fb950"
AMBER = "#d29922"
PURPLE = "#bc8cff"


def clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def ease(value: float) -> float:
    value = clamp(value)
    return value * value * (3 - 2 * value)


def phase(now: float, start: float, end: float) -> float:
    return ease((now - start) / (end - start))


def rgba(hex_color: str, alpha: int):
    color = hex_color.lstrip("#")
    return tuple(int(color[i : i + 2], 16) for i in (0, 2, 4)) + (alpha,)


def text(draw, xy, value, text_font, fill=TEXT, anchor=None):
    draw.text(xy, value, font=text_font, fill=fill, anchor=anchor)


def rounded(draw, box, radius=8, fill=SURFACE, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def line_icon(draw, kind: str, x: int, y: int, color: str, width: int = 2):
    if kind == "file":
        draw.rounded_rectangle((x, y, x + 18, y + 22), 2, outline=color, width=width)
        draw.line((x + 12, y, x + 18, y + 6, x + 12, y + 6, x + 12, y), fill=color, width=width)
    elif kind == "folder":
        draw.line((x, y + 5, x + 7, y + 5, x + 10, y + 9, x + 22, y + 9), fill=color, width=width)
        draw.rounded_rectangle((x, y + 5, x + 22, y + 21), 3, outline=color, width=width)
    elif kind == "terminal":
        draw.line((x, y + 4, x + 6, y + 10, x, y + 16), fill=color, width=width)
        draw.line((x + 9, y + 16, x + 19, y + 16), fill=color, width=width)
    elif kind == "search":
        draw.ellipse((x, y, x + 14, y + 14), outline=color, width=width)
        draw.line((x + 11, y + 12, x + 20, y + 21), fill=color, width=width)
    elif kind == "arrow":
        draw.line((x, y + 10, x + 17, y + 10), fill=color, width=width)
        draw.line((x + 12, y + 5, x + 17, y + 10, x + 12, y + 15), fill=color, width=width)
    elif kind == "window":
        draw.rounded_rectangle((x, y, x + 22, y + 19), 2, outline=color, width=width)
        draw.line((x, y + 5, x + 22, y + 5), fill=color, width=width)


def draw_brand(draw):
    rounded(draw, (38, 24, 70, 56), 7, "#15324a", "#235b83")
    draw.line((49, 33, 42, 40, 49, 47), fill=BLUE, width=3)
    draw.line((59, 33, 66, 40, 59, 47), fill=CYAN, width=3)
    text(draw, (84, 23), "Open Path", UI_BOLD_22)
    text(draw, (84, 52), "Open files and folders from editor text", UI_14, MUTED)


def draw_key(draw, x: int, y: int, label: str, width: int):
    rounded(draw, (x, y, x + width, y + 32), 6, SURFACE_2, "#48515d")
    text(draw, (x + width / 2, y + 15), label, UI_BOLD_14, TEXT, "mm")


def draw_editor(draw, target: str, mode: str, cursor_alpha: float, select: float):
    x1, y1, x2, y2 = 38, 80, 1162, 365
    rounded(draw, (x1, y1, x2, y2), 10, SURFACE, BORDER)
    draw.rounded_rectangle((x1, y1, x2, y1 + 38), 10, fill="#1c222b")
    draw.rectangle((x1, y1 + 28, x2, y1 + 38), fill="#1c222b")

    draw.ellipse((54, 95, 63, 104), fill="#ff5f57")
    draw.ellipse((70, 95, 79, 104), fill="#febc2e")
    draw.ellipse((86, 95, 95, 104), fill="#28c840")
    text(draw, (119, 91), "paths.txt", UI_14, "#c7d0da")
    text(draw, (1043, 91), "UTF-8", UI_14, MUTED)

    draw.rectangle((38, 118, 1162, 148), fill="#11161d")
    text(draw, (56, 126), "project", UI_14, MUTED)
    text(draw, (110, 126), ">", UI_14, "#56606d")
    text(draw, (126, 126), "source", UI_14, MUTED)
    text(draw, (179, 126), ">", UI_14, "#56606d")
    text(draw, (195, 126), "paths.txt", UI_14, "#c7d0da")

    for idx, y in enumerate((175, 211, 247, 283), start=1):
        text(draw, (66, y), str(idx), CODE_16, "#58616c", "ra")
    text(draw, (87, 175), "# Open a target directly from this line", CODE_18, "#7ee787")
    prefix = "-f " if mode == "file" else "set IP_ROOT "
    text(draw, (87, 211), prefix, CODE_18, PURPLE)
    prefix_width = draw.textlength(prefix, font=CODE_18)
    target_x = 87 + prefix_width

    variable = "$PROJECT_ROOT"
    variable_width = draw.textlength(variable, font=CODE_BOLD_18)
    if select > 0:
        selection_width = variable_width + (draw.textlength(target, font=CODE_18) - variable_width) * clamp((select - 0.35) / 0.65)
        draw.rounded_rectangle(
            (target_x - 3, 207, target_x + selection_width + 3, 235),
            3,
            fill="#234f75",
        )
    text(draw, (target_x, 211), variable, CODE_BOLD_18, "#79c0ff")
    text(draw, (target_x + variable_width, 211), target[len(variable) :], CODE_18, TEXT)

    caret_x = target_x + draw.textlength(target, font=CODE_18) + 2
    if cursor_alpha > 0:
        draw.line((caret_x, 208, caret_x, 233), fill=rgba(TEXT, int(255 * cursor_alpha)), width=2)

    text(draw, (87, 283), "// Place cursor on the path and press", CODE_18, "#7ee787")
    hint_x = 507
    draw_key(draw, hint_x, 278, "Ctrl", 50)
    text(draw, (563, 294), "+", UI_BOLD_16, MUTED, "mm")
    draw_key(draw, 576, 278, "Enter", 64)


def draw_pipeline(draw, active_step: int, progress: float, mode: str):
    steps = [
        ("terminal", "Read target"),
        ("arrow", "Resolve env"),
        ("search", "Inspect path"),
        ("file" if mode == "file" else "window", "Open target"),
    ]
    centers = [165, 455, 745, 1035]
    y = 430
    draw.line((165, y, 1035, y), fill="#2a323d", width=4)

    if active_step > 0:
        end_index = min(active_step, 3)
        end_x = centers[end_index - 1] + (centers[end_index] - centers[end_index - 1]) * progress if active_step <= 3 else centers[3]
        draw.line((165, y, int(end_x), y), fill=CYAN, width=4)

    for index, ((kind, label), cx) in enumerate(zip(steps, centers)):
        done = index < active_step
        current = index == active_step
        color = GREEN if done else CYAN if current else "#596370"
        fill = "#143225" if done else "#15313a" if current else SURFACE
        rounded(draw, (cx - 27, y - 27, cx + 27, y + 27), 10, fill, color, 2)
        line_icon(draw, kind, cx - 10, y - 10, color)
        text(draw, (cx, y + 45), label, UI_BOLD_16 if current or done else UI_16, color, "mm")
        text(draw, (cx, y + 69), str(index + 1), UI_14, MUTED, "mm")


def draw_resolve_card(draw, target: str, resolved: str, reveal: float):
    if reveal <= 0:
        return
    alpha = int(255 * reveal)
    layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    top = int(520 + (1 - reveal) * 16)
    rounded(d, (108, top, 1092, top + 112), 9, rgba(SURFACE_2, alpha), rgba("#3b4653", alpha))
    text(d, (132, top + 17), "ENVIRONMENT RESOLVED", UI_BOLD_14, rgba(CYAN, alpha))
    text(d, (132, top + 47), "$PROJECT_ROOT", CODE_BOLD_18, rgba("#79c0ff", alpha))
    line_icon(d, "arrow", 304, top + 49, rgba(MUTED, alpha))
    text(d, (340, top + 47), "/home/developer/projects/sample-app", CODE_16, rgba(TEXT, alpha))
    text(d, (132, top + 80), "Result", UI_14, rgba(MUTED, alpha))
    display = resolved if len(resolved) < 95 else "..." + resolved[-92:]
    text(d, (196, top + 79), display, CODE_16, rgba("#c9d1d9", alpha))
    draw._image.paste(layer, (0, 0), layer)


def draw_result(draw, mode: str, reveal: float):
    if reveal <= 0:
        return
    alpha = int(255 * reveal)
    layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    if mode == "file":
        left = int(212 + (1 - reveal) * 24)
        top, right, bottom = 515, 988, 630
        rounded(d, (left, top, right, bottom), 10, rgba("#10271d", alpha), rgba(GREEN, alpha), 2)
        d.ellipse((left + 26, top + 28, left + 66, top + 68), fill=rgba(GREEN, alpha))
        d.line((left + 38, top + 48, left + 46, top + 56, left + 58, top + 39), fill=rgba("#ffffff", alpha), width=3)
        text(d, (left + 86, top + 24), "File detected", UI_BOLD_18, rgba(GREEN, alpha))
        text(d, (left + 86, top + 51), "Button.tsx opened in the current window", UI_18, rgba(TEXT, alpha))
        text(d, (left + 86, top + 79), "Environment expansion happened before path classification", UI_14, rgba(MUTED, alpha))
    else:
        left, top, right, bottom = 226, 503, 974, 640
        offset = int((1 - reveal) * 22)
        rounded(d, (left + 18 + offset, top, right + 18 + offset, bottom), 9, rgba("#121820", alpha), rgba("#3b4653", alpha))
        rounded(d, (left, top + 16 - offset, right, bottom + 16 - offset), 9, rgba("#14231d", alpha), rgba(GREEN, alpha), 2)
        d.rectangle((left, top + 16 - offset, right, top + 46 - offset), fill=rgba("#1e2b25", alpha))
        line_icon(d, "folder", left + 28, top + 73 - offset, rgba(GREEN, alpha))
        text(d, (left + 66, top + 67 - offset), "Folder detected", UI_BOLD_18, rgba(GREEN, alpha))
        text(d, (left + 66, top + 94 - offset), "assets opened in a new VS Code window", UI_18, rgba(TEXT, alpha))
    draw._image.paste(layer, (0, 0), layer)


def draw_scene_badge(draw, mode: str):
    label = "FILE" if mode == "file" else "FOLDER"
    color = BLUE if mode == "file" else AMBER
    icon = "file" if mode == "file" else "folder"
    width = 112 if mode == "file" else 132
    rounded(draw, (1010, 30, 1010 + width, 58), 14, "#17212b", color)
    line_icon(draw, icon, 1024, 33, color)
    text(draw, (1054, 43), label, UI_BOLD_14, color, "lm")


def make_frame(now: float):
    image = Image.new("RGB", (WIDTH, HEIGHT), BG)
    draw = ImageDraw.Draw(image)
    draw_brand(draw)

    second_scene = now >= 5.0
    local = now - 5.0 if second_scene else now
    mode = "folder" if second_scene else "file"
    target = (
        "$PROJECT_ROOT/assets"
        if mode == "folder"
        else "$PROJECT_ROOT/src/components/Button.tsx"
    )
    resolved = (
        "/home/developer/projects/sample-app/assets"
        if mode == "folder"
        else "/home/developer/projects/sample-app/src/components/Button.tsx"
    )

    cursor_alpha = 0.35 + 0.65 * (0.5 + 0.5 * math.sin(now * math.pi * 3))
    selection = phase(local, 0.55, 1.15)
    draw_editor(draw, target, mode, cursor_alpha, selection)
    draw_scene_badge(draw, mode)

    if local < 1.35:
        active_step = 0
        pipeline_progress = phase(local, 0.9, 1.35)
    elif local < 2.45:
        active_step = 1
        pipeline_progress = phase(local, 1.35, 2.45)
    elif local < 3.35:
        active_step = 2
        pipeline_progress = phase(local, 2.45, 3.35)
    else:
        active_step = 3
        pipeline_progress = phase(local, 3.35, 4.0)
    draw_pipeline(draw, active_step, pipeline_progress, mode)

    resolve_reveal = phase(local, 1.45, 2.1) * (1 - phase(local, 3.05, 3.4))
    result_reveal = phase(local, 3.35, 4.05)
    draw_resolve_card(draw, target, resolved, resolve_reveal)
    draw_result(draw, mode, result_reveal)

    if 4.65 < local < 5.0:
        fade = phase(local, 4.65, 5.0)
        veil = Image.new("RGBA", (WIDTH, HEIGHT), rgba(BG, int(255 * fade)))
        image.paste(veil, (0, 0), veil)
    return image


def main():
    frames = [make_frame(index / FPS) for index in range(FPS * SECONDS)]
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    frames[0].save(
        OUTPUT,
        save_all=True,
        append_images=frames[1:],
        duration=round(1000 / FPS),
        loop=0,
        optimize=True,
        disposal=2,
    )
    print(f"GIF: {OUTPUT}")


if __name__ == "__main__":
    main()
