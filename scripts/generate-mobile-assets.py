#!/usr/bin/env python3
"""Generate Expo mobile icons and Google Play Store graphics for Ciężary.

Uses the exact 45-degree diagonal amber/steel dumbbell motif from icons/icon.svg
rendered with Pillow supersampling for crisp anti-aliased edges.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "mobile" / "assets"
STORE_DIR = ROOT / "mobile" / "store-assets"

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def make_radial_bg(size: int, center_rgb=(34, 38, 45), edge_rgb=(17, 19, 21), cy_ratio=0.46) -> Image.Image:
    """Create a smooth dark-iron radial gradient matching #22262d -> #111315."""
    small = 256
    img = Image.new("RGBA", (small, small))
    pixels = img.load()
    cx = small * 0.5
    cy = small * cy_ratio
    max_r = small * 0.62
    for y in range(small):
        for x in range(small):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5 / max_r
            t = min(max(d, 0.0), 1.0)
            # ease-out slightly for richer center glow
            t = t * t * (3 - 2 * t)
            r = int(center_rgb[0] * (1 - t) + edge_rgb[0] * t)
            g = int(center_rgb[1] * (1 - t) + edge_rgb[1] * t)
            b = int(center_rgb[2] * (1 - t) + edge_rgb[2] * t)
            pixels[x, y] = (r, g, b, 255)
    return img.resize((size, size), Image.Resampling.LANCZOS)


def make_feature_bg(width: int, height: int) -> Image.Image:
    """Create a wide dark-iron radial gradient background for the Play banner."""
    sw, sh = 320, 156
    img = Image.new("RGBA", (sw, sh))
    pixels = img.load()
    cx = sw * 0.24
    cy = sh * 0.5
    max_r = sw * 0.72
    center_rgb = (40, 44, 52)
    edge_rgb = (14, 16, 19)
    for y in range(sh):
        for x in range(sw):
            dx = (x - cx) * 0.85
            dy = (y - cy) * 1.45
            d = (dx * dx + dy * dy) ** 0.5 / max_r
            t = min(max(d, 0.0), 1.0)
            t = t * t * (3 - 2 * t)
            r = int(center_rgb[0] * (1 - t) + edge_rgb[0] * t)
            g = int(center_rgb[1] * (1 - t) + edge_rgb[1] * t)
            b = int(center_rgb[2] * (1 - t) + edge_rgb[2] * t)
            # Subtle warm amber ambient glow behind the dumbbell
            glow_d = ((x - sw * 0.19) ** 2 + (y - sh * 0.5) ** 2) ** 0.5 / (sh * 0.78)
            glow = max(0.0, 1.0 - glow_d) ** 2.2 * 0.20
            r = min(255, int(r + 245 * glow))
            g = min(255, int(g + 158 * glow))
            b = min(255, int(b + 11 * glow))
            pixels[x, y] = (r, g, b, 255)
    return img.resize((width, height), Image.Resampling.LANCZOS)


def draw_dumbbell_layer(size: int, scale: float = 1.0, monochrome: bool = False) -> Image.Image:
    """Draw the diagonal 45-degree dumbbell centered on a transparent canvas."""
    ss = 2  # supersampling factor
    canvas_size = size * ss
    layer = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    def pt(v: float) -> float:
        return (v / 512.0) * canvas_size

    if monochrome:
        handle_col = (255, 255, 255, 255)
        grip_col = (255, 255, 255, 255)
        knurl_col = (255, 255, 255, 255)
        cap_col = (255, 255, 255, 255)
        plate_main = (255, 255, 255, 255)
        plate_outer = (255, 255, 255, 255)
        shine_main = None
        shine_outer = None
    else:
        handle_col = (229, 231, 235, 255)
        grip_col = (209, 213, 219, 255)
        knurl_col = (156, 163, 175, 255)
        cap_col = (203, 213, 225, 255)
        plate_main = (245, 158, 11, 255)
        plate_outer = (217, 119, 6, 255)
        shine_main = (251, 191, 36, 166)
        shine_outer = (245, 158, 11, 178)

    # Handle & end-caps (matching icons/icon.svg coordinates)
    d.rounded_rectangle([pt(184), pt(238), pt(328), pt(274)], radius=pt(6), fill=handle_col)
    d.rectangle([pt(218), pt(238), pt(294), pt(274)], fill=grip_col)
    if not monochrome:
        for kx in (230, 243, 256, 269, 282):
            d.line([(pt(kx), pt(240)), (pt(kx), pt(272))], fill=knurl_col, width=max(1, int(pt(3))))
    d.rounded_rectangle([pt(82), pt(240), pt(102), pt(272)], radius=pt(7), fill=cap_col)
    d.rounded_rectangle([pt(410), pt(240), pt(430), pt(272)], radius=pt(7), fill=cap_col)

    # Left stacked weight plates
    d.rounded_rectangle([pt(140), pt(176), pt(186), pt(336)], radius=pt(16), fill=plate_main)
    if shine_main:
        d.rounded_rectangle([pt(150), pt(192), pt(158), pt(320)], radius=pt(4), fill=shine_main)
    d.rounded_rectangle([pt(100), pt(202), pt(134), pt(310)], radius=pt(13), fill=plate_outer)
    if shine_outer:
        d.rounded_rectangle([pt(108), pt(216), pt(114), pt(296)], radius=pt(3), fill=shine_outer)

    # Right stacked weight plates
    d.rounded_rectangle([pt(326), pt(176), pt(372), pt(336)], radius=pt(16), fill=plate_main)
    if shine_main:
        d.rounded_rectangle([pt(354), pt(192), pt(362), pt(320)], radius=pt(4), fill=shine_main)
    d.rounded_rectangle([pt(378), pt(202), pt(412), pt(310)], radius=pt(13), fill=plate_outer)
    if shine_outer:
        d.rounded_rectangle([pt(398), pt(216), pt(404), pt(296)], radius=pt(3), fill=shine_outer)

    rotated = layer.rotate(45, resample=Image.Resampling.BICUBIC)
    if scale != 1.0:
        new_dim = max(1, int(round(canvas_size * scale)))
        scaled = rotated.resize((new_dim, new_dim), Image.Resampling.LANCZOS)
        out = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
        offset = (canvas_size - new_dim) // 2
        out.paste(scaled, (offset, offset), scaled)
        rotated = out

    return rotated.resize((size, size), Image.Resampling.LANCZOS)


def compose_full_icon(size: int, rounded_corners: bool = False) -> Image.Image:
    bg = make_radial_bg(size)
    fg = draw_dumbbell_layer(size, scale=1.0, monochrome=False)
    combined = Image.alpha_composite(bg, fg)
    if not rounded_corners:
        return combined.convert("RGB")
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    r = int(size * 0.218)
    md.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(combined, (0, 0), mask)
    return out


def generate_feature_graphic() -> Image.Image:
    w, h = 1024, 500
    bg = make_feature_bg(w, h)

    # Translucent diagonal technical grid lines via RGBA overlay
    grid_overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(grid_overlay)
    for x in range(-200, w + 200, 72):
        gdraw.line([(x, 0), (x + 180, h)], fill=(255, 255, 255, 10), width=1)
    bg = Image.alpha_composite(bg, grid_overlay)

    # Left rounded badge containing the dumbbell
    badge_size = 248
    badge_x = 76
    badge_y = (h - badge_size) // 2
    badge_bg = make_radial_bg(badge_size, center_rgb=(38, 42, 50), edge_rgb=(17, 19, 21))
    badge_fg = draw_dumbbell_layer(badge_size, scale=0.96, monochrome=False)
    badge = Image.alpha_composite(badge_bg, badge_fg)

    mask = Image.new("L", (badge_size, badge_size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, badge_size - 1, badge_size - 1], radius=54, fill=255
    )
    bg.paste(badge, (badge_x, badge_y), mask)

    ui_overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(ui_overlay)
    draw.rounded_rectangle(
        [badge_x, badge_y, badge_x + badge_size, badge_y + badge_size],
        radius=54,
        outline=(245, 158, 11, 115),
        width=3,
    )

    # Typography on right side
    tx = 376
    font_kicker = ImageFont.truetype(FONT_BOLD, 20)
    font_title = ImageFont.truetype(FONT_BOLD, 88)
    font_sub = ImageFont.truetype(FONT_REG, 30)
    font_pill = ImageFont.truetype(FONT_BOLD, 21)

    draw.text((tx, 108), "PL.SOFTICA.CIEZARY", font=font_kicker, fill=(245, 158, 11, 235))
    draw.text((tx, 140), "Ciężary", font=font_title, fill=(243, 244, 246, 255))
    draw.text((tx, 250), "Ściąga treningowa na siłownię", font=font_sub, fill=(197, 202, 211, 255))

    # Crisp feature pills
    pills = [
        ("100% offline", True),
        ("Bez reklam", False),
        ("Plan A / B / C", False),
    ]
    px = tx
    py = 324
    for label, accent in pills:
        bbox = draw.textbbox((0, 0), label, font=font_pill)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        pw = tw + 36
        ph = 48
        if accent:
            fill = (245, 158, 11, 40)
            outline = (245, 158, 11, 150)
            text_fill = (251, 191, 36, 255)
        else:
            fill = (34, 38, 44, 220)
            outline = (255, 255, 255, 42)
            text_fill = (229, 231, 235, 255)
        draw.rounded_rectangle([px, py, px + pw, py + ph], radius=24, fill=fill, outline=outline, width=2)
        draw.text((px + 18, py + (ph - th) // 2 - bbox[1]), label, font=font_pill, fill=text_fill)
        px += pw + 14

    # Bottom accent bar
    draw.rectangle([0, h - 6, w, h], fill=(245, 158, 11, 220))

    bg = Image.alpha_composite(bg, ui_overlay)
    return bg.convert("RGB")


def main() -> None:
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    STORE_DIR.mkdir(parents=True, exist_ok=True)

    # Full app icon (opaque RGB for Play/Expo)
    icon_1024 = compose_full_icon(1024, rounded_corners=False)
    icon_1024.save(ASSETS_DIR / "icon.png", format="PNG", optimize=True)

    # Play Store icon 512x512
    play_icon = compose_full_icon(512, rounded_corners=False)
    play_icon.save(STORE_DIR / "play-icon-512.png", format="PNG", optimize=True)

    # Android adaptive icon layers (foreground scaled to ~66% safe zone)
    adaptive_fg = draw_dumbbell_layer(1024, scale=0.68, monochrome=False)
    adaptive_fg.save(ASSETS_DIR / "android-icon-foreground.png", format="PNG", optimize=True)

    adaptive_bg = make_radial_bg(1024).convert("RGB")
    adaptive_bg.save(ASSETS_DIR / "android-icon-background.png", format="PNG", optimize=True)

    adaptive_mono = draw_dumbbell_layer(1024, scale=0.68, monochrome=True)
    adaptive_mono.save(ASSETS_DIR / "android-icon-monochrome.png", format="PNG", optimize=True)

    # Splash icon (centered dumbbell on transparent canvas)
    splash = draw_dumbbell_layer(1024, scale=0.72, monochrome=False)
    splash.save(ASSETS_DIR / "splash-icon.png", format="PNG", optimize=True)

    # Favicon 48x48
    favicon = compose_full_icon(48, rounded_corners=True)
    favicon.save(ASSETS_DIR / "favicon.png", format="PNG", optimize=True)

    # Play Store feature graphic 1024x500
    feature = generate_feature_graphic()
    feature.save(STORE_DIR / "feature-graphic-1024x500.png", format="PNG", optimize=True)

    print("Generated mobile assets in mobile/assets/ and mobile/store-assets/")


if __name__ == "__main__":
    main()
