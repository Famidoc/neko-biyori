from __future__ import annotations

import os
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "scripts" / "raw_assets"
OUT_ROOMS = ROOT / "public" / "assets" / "rooms"
OUT_ITEMS = ROOT / "public" / "assets" / "items"
OUT_CATS = ROOT / "public" / "assets" / "cats"
OUT_ICONS = ROOT / "public" / "icons"

BREEDS = ["tabby", "orange", "calico", "tortoiseshell", "tuxedo", "white", "black"]
POSES = ["idle", "happy", "eating", "sleeping", "playful"]
ITEMS = ["cardboard-box", "scratch-post", "succulent-pot", "yarn-basket", "plush-cushion"]
ROOMS = ["morning", "afternoon", "evening", "night"]
EXTRA_ROOM_THEMES = ["taiwan-retro", "cat-cafe", "sunlit-conservatory"]


def find_raw(folder: Path, stem: str) -> Path | None:
    for ext in (".png", ".webp", ".jpg", ".jpeg"):
        p = folder / f"{stem}{ext}"
        if p.exists():
            return p
    return None


def remove_green_screen(
    img: Image.Image,
    green_bias_thresh: float = 24.0,
    dist_thresh: float = 95.0,
    remove_enclosed_green: bool = False,
) -> Image.Image:
    """
    Flood-fill green screen removal from the 4 outer edges so internal green
    pixels (like succulents inside a pot) are never touched.
    """
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w, _ = arr.shape

    # Sample median background RGB from corners
    corners = np.concatenate([
        arr[:20, :20, :3].reshape(-1, 3),
        arr[:20, -20:, :3].reshape(-1, 3),
        arr[-20:, :20, :3].reshape(-1, 3),
        arr[-20:, -20:, :3].reshape(-1, 3),
    ], axis=0)
    bg_rgb = np.median(corners, axis=0)

    rgb = arr[:, :, :3]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    green_excess = g - np.maximum(r, b)
    dist = np.linalg.norm(rgb - bg_rgb[None, None, :], axis=2)

    # Candidate background pixels: strongly green & reasonably close to corner green
    is_bg_cand = (green_excess > green_bias_thresh) & (dist < dist_thresh)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    # Seed from all 4 edges
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if is_bg_cand[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    if remove_enclosed_green:
        visited |= (green_excess > 34.0) & (dist < 135.0)

    alpha = np.where(visited, 0.0, 255.0).astype(np.float32)

    # Compute 2px boundary band around removed background for feathering + green despill
    fg_mask = ~visited
    bg_pil = Image.fromarray((visited.astype(np.uint8) * 255), mode="L")
    # Dilate background by 2px into foreground to locate boundary pixels
    dilated1 = np.array(bg_pil.filter(ImageFilter.MaxFilter(3))) > 128
    dilated2 = np.array(bg_pil.filter(ImageFilter.MaxFilter(5))) > 128

    edge_ring_1 = dilated1 & fg_mask
    edge_ring_2 = dilated2 & fg_mask

    # Soften alpha on 1px outer ring where green spill still exists
    ring1_green = np.clip((green_excess - 4.0) / 36.0, 0.0, 1.0)
    alpha[edge_ring_1] = np.clip(255.0 * (1.0 - 0.72 * ring1_green[edge_ring_1]), 45.0, 255.0)

    # Slight feathering on 2px ring
    ring2_only = edge_ring_2 & (~edge_ring_1)
    ring2_green = np.clip((green_excess - 10.0) / 40.0, 0.0, 1.0)
    alpha[ring2_only] = np.clip(255.0 * (1.0 - 0.35 * ring2_green[ring2_only]), 140.0, 255.0)

    # Green despill ONLY on the 2px edge ring (preserves interior colors like succulents!)
    despill_mask = edge_ring_2 & (g > np.maximum(r, b))
    max_g = (r + b) * 0.52 + 6.0
    arr[:, :, 1][despill_mask] = np.minimum(g[despill_mask], max_g[despill_mask])
    arr[:, :, 3] = alpha

    # Clean tiny isolated 1-2px specks
    out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGBA")
    return out


def standardize_canvas(
    rgba: Image.Image,
    canvas_size: int,
    bottom_pad: int,
    side_pad: int,
    top_pad: int,
) -> Image.Image:
    """Crop transparent margins and place cleanly centered & bottom-aligned."""
    alpha = np.array(rgba.split()[-1])
    ys, xs = np.where(alpha > 20)
    if len(xs) == 0 or len(ys) == 0:
        raise ValueError("Empty foreground after background removal")
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    cropped = rgba.crop(bbox)

    max_w = canvas_size - side_pad * 2
    max_h = canvas_size - top_pad - bottom_pad
    cw, ch = cropped.size
    scale = min(max_w / cw, max_h / ch)
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    px = (canvas_size - nw) // 2
    py = canvas_size - bottom_pad - nh
    canvas.paste(resized, (px, py), resized)
    return canvas


def build_room_theme_variants(raw_path: Path, out_dir: Path, theme_id: str) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    generated: list[Path] = []
    base = Image.open(raw_path).convert("RGB")
    tw, th = 1600, 900
    bw, bh = base.size
    scale = max(tw / bw, th / bh)
    rw, rh = int(round(bw * scale)), int(round(bh * scale))
    base_resized = base.resize((rw, rh), Image.Resampling.LANCZOS)
    left = (rw - tw) // 2
    top = (rh - th) // 2
    base_16_9 = base_resized.crop((left, top, left + tw, top + th))

    # Afternoon
    aft_path = out_dir / "afternoon.webp"
    base_16_9.save(aft_path, "WEBP", quality=85, method=6)
    generated.append(aft_path)

    arr_base = np.array(base_16_9, dtype=np.float32)

    # Morning: fresh pale-gold & soft mist-blue morning light
    morn_raw = find_raw(RAW_DIR / "rooms", "morning") if theme_id == "warm-wood" else None
    if morn_raw:
        morn_img = Image.open(morn_raw).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
    else:
        arr = arr_base.copy()
        arr = arr * 0.96 + 12.0
        arr[:, :, 0] *= 0.96
        arr[:, :, 1] *= 1.00
        arr[:, :, 2] *= 1.08
        yy, xx = np.mgrid[0:th, 0:tw]
        beam = np.exp(-(((xx - tw * 0.34) / (tw * 0.28)) ** 2 + ((yy - th * 0.32) / (th * 0.35)) ** 2))
        arr[:, :, 0] += beam * 22.0
        arr[:, :, 1] += beam * 20.0
        arr[:, :, 2] += beam * 12.0
        morn_img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
        morn_img = ImageEnhance.Color(morn_img).enhance(0.95)
    morn_path = out_dir / "morning.webp"
    morn_img.save(morn_path, "WEBP", quality=85, method=6)
    generated.append(morn_path)

    # Evening: rich tangerine-amber sunset glow
    eve_raw = find_raw(RAW_DIR / "rooms", "evening") if theme_id == "warm-wood" else None
    if eve_raw:
        eve_img = Image.open(eve_raw).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
    else:
        arr = arr_base.copy()
        arr[:, :, 0] = arr[:, :, 0] * 1.08 + 10.0
        arr[:, :, 1] = arr[:, :, 1] * 0.87 + 4.0
        arr[:, :, 2] = arr[:, :, 2] * 0.70 + 8.0
        yy, xx = np.mgrid[0:th, 0:tw]
        sunset_glow = np.exp(-(((xx - tw * 0.42) / (tw * 0.40)) ** 2 + ((yy - th * 0.50) / (th * 0.45)) ** 2))
        arr[:, :, 0] += sunset_glow * 26.0
        arr[:, :, 1] += sunset_glow * 10.0
        eve_img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
        eve_img = ImageEnhance.Contrast(eve_img).enhance(1.06)
    eve_path = out_dir / "evening.webp"
    eve_img.save(eve_path, "WEBP", quality=85, method=6)
    generated.append(eve_path)

    # Night: quiet deep indigo moonlight + warm corner bedside lamp
    night_raw = find_raw(RAW_DIR / "rooms", "night") if theme_id == "warm-wood" else None
    if night_raw:
        night_img = Image.open(night_raw).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
    else:
        arr = arr_base.copy()
        lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
        yy, xx = np.mgrid[0:th, 0:tw]
        in_window = (xx > tw * 0.215) & (xx < tw * 0.568) & (yy > th * 0.14) & (yy < th * 0.56)
        sky_mask = in_window & (lum > 188) & (arr[:, :, 2] >= arr[:, :, 0] - 12)

        arr[:, :, 0] = arr[:, :, 0] * 0.34 + 6.0
        arr[:, :, 1] = arr[:, :, 1] * 0.38 + 10.0
        arr[:, :, 2] = arr[:, :, 2] * 0.58 + 26.0

        arr[sky_mask, 0] = 22.0
        arr[sky_mask, 1] = 30.0
        arr[sky_mask, 2] = 68.0

        lamp_cx, lamp_cy = int(tw * 0.855), int(th * 0.585)
        dist_lamp = np.sqrt(((xx - lamp_cx) / (tw * 0.22)) ** 2 + ((yy - lamp_cy) / (th * 0.34)) ** 2)
        lamp_glow = np.exp(-dist_lamp ** 2 * 1.4)
        arr[:, :, 0] += lamp_glow * 125.0
        arr[:, :, 1] += lamp_glow * 82.0
        arr[:, :, 2] += lamp_glow * 24.0

        moon_glow = np.exp(-(((xx - tw * 0.42) / (tw * 0.20)) ** 2 + ((yy - th * 0.68) / (th * 0.22)) ** 2))
        arr[:, :, 0] += moon_glow * 14.0
        arr[:, :, 1] += moon_glow * 18.0
        arr[:, :, 2] += moon_glow * 34.0

        night_pil = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), mode="RGB")
        draw = ImageDraw.Draw(night_pil, "RGBA")

        rng = np.random.default_rng(42)
        for _ in range(36):
            sx = int(rng.integers(int(tw * 0.23), int(tw * 0.57)))
            sy = int(rng.integers(int(th * 0.16), int(th * 0.40)))
            if sky_mask[sy, sx]:
                r_star = int(rng.integers(1, 3))
                draw.ellipse((sx - r_star, sy - r_star, sx + r_star, sy + r_star), fill=(255, 248, 215, 210))

        mx, my = int(tw * 0.335), int(th * 0.205)
        if sky_mask[my, mx]:
            draw.ellipse((mx - 16, my - 16, mx + 16, my + 16), fill=(255, 240, 185, 235))
            draw.ellipse((mx - 9, my - 19, mx + 20, my + 12), fill=(22, 30, 68, 255))

        lx, ly = lamp_cx, lamp_cy
        draw.line((lx, ly + 46, lx, ly + 112), fill=(62, 42, 30, 230), width=6)
        draw.ellipse((lx - 26, ly + 106, lx + 26, ly + 120), fill=(72, 48, 34, 235))
        draw.rounded_rectangle(
            (lx - 34, ly - 50, lx + 34, ly + 48),
            radius=16,
            fill=(255, 234, 178, 235),
            outline=(110, 74, 48, 220),
            width=3,
        )
        draw.ellipse((lx - 20, ly - 24, lx + 20, ly + 20), fill=(255, 248, 220, 165))

        night_img = night_pil
    night_path = out_dir / "night.webp"
    night_img.save(night_path, "WEBP", quality=85, method=6)
    generated.append(night_path)

    return generated


def build_rooms() -> list[Path]:
    generated: list[Path] = []
    afternoon_raw = find_raw(RAW_DIR / "rooms", "afternoon")
    if not afternoon_raw:
        raise FileNotFoundError("Missing scripts/raw_assets/rooms/afternoon.jpg")
    generated.extend(build_room_theme_variants(afternoon_raw, OUT_ROOMS, "warm-wood"))

    for theme_id in EXTRA_ROOM_THEMES:
        theme_raw = find_raw(RAW_DIR / "rooms", f"{theme_id}-afternoon")
        if theme_raw:
            generated.extend(
                build_room_theme_variants(theme_raw, OUT_ROOMS / theme_id, theme_id)
            )
    return generated


def build_items() -> list[Path]:
    OUT_ITEMS.mkdir(parents=True, exist_ok=True)
    generated: list[Path] = []
    for item_id in ITEMS:
        raw = find_raw(RAW_DIR / "items", item_id)
        if not raw:
            raise FileNotFoundError(f"Missing raw item: {item_id}")
        img = Image.open(raw)
        rgba = remove_green_screen(img)
        std = standardize_canvas(rgba, canvas_size=512, bottom_pad=32, side_pad=36, top_pad=36)
        out_path = OUT_ITEMS / f"{item_id}.webp"
        std.save(out_path, "WEBP", quality=88, method=6)
        generated.append(out_path)
    return generated


VERIFIED_EYE_COORDS: dict[str, tuple[tuple[int, int], tuple[int, int]]] = {
    "tabby": ((317, 204), (416, 224)),
    "orange": ((280, 196), (375, 206)),
    "calico": ((227, 192), (326, 184)),
    "tortoiseshell": ((271, 198), (368, 210)),
    "tuxedo": ((221, 206), (328, 216)),
    "white": ((227, 192), (326, 184)),
    "black": ((254, 202), (359, 206)),
}


def synthesize_white_idle(calico_idle: Image.Image) -> Image.Image:
    """
    Create pure white cat from standardized calico_idle RGBA:
    - Preserve thin dark-sepia ink outlines, pink inner ears, pink nose, and eye pupils
    - Turn ALL orange & dark charcoal fur patches into soft warm-ivory white watercolor fur
    - Shift only the eye irises (tightly around calico's exact eye centers) to sky-blue
    """
    arr = np.array(calico_idle, dtype=np.float32)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    fg = a > 20

    maxc = np.maximum(np.maximum(r, g), b)
    minc = np.minimum(np.minimum(r, g), b)
    sat = np.where(maxc > 1, (maxc - minc) / np.maximum(maxc, 1.0), 0.0)
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    # Tight circular masks around the two eyes of calico (iris radius ~15.5px)
    h, w = a.shape
    yy, xx = np.mgrid[0:h, 0:w]
    (lx, ly), (rx, ry) = VERIFIED_EYE_COORDS["calico"]
    d_left = np.sqrt((xx - lx) ** 2 + (yy - ly) ** 2)
    d_right = np.sqrt((xx - rx) ** 2 + (yy - ry) ** 2)
    in_iris_ring = (d_left <= 15.5) | ((d_right <= 14.0) & (yy >= ry - 8))
    in_eye_guard = (d_left <= 17.5) | ((d_right <= 15.5) & (yy >= ry - 9))

    # Shift ONLY iris pixels inside the 15.5px eye circles to serene sky-blue
    is_iris = in_iris_ring & fg & (sat > 0.20) & (lum > 62) & (lum < 215)
    # Keep pupil/eye-outline dark pixels inside eyes untouched
    is_eye_dark = in_eye_guard & fg & (lum <= 68)

    # Detect pink inner ears & nose (warm coral-pink, outside eye area)
    is_pink = fg & (~in_eye_guard) & (r > 175) & (r - g > 22) & (b > 115) & (g < 195) & (r - b < 90)

    # Distance from transparent edge: outer 5px keeps dark ink silhouette, interior converts cleanly to ivory
    fg_alpha_pil = Image.fromarray((a > 20).astype(np.uint8) * 255)
    eroded_fg = np.array(fg_alpha_pil.filter(ImageFilter.MinFilter(9))) > 128
    is_outer_outline = fg & (~eroded_fg) & (lum < 95)

    # Everything inside the cat body/tail/head (except eyes, pink nose/ears, outer outline) -> ivory white
    is_fur = fg & (~is_outer_outline) & (~is_pink) & (~in_eye_guard)

    # Gentle watercolor ivory shading mapped from original luminance
    shade = np.clip((lum - 35.0) / 210.0, 0.0, 1.0)
    target_r = 236.0 + shade * 16.0
    target_g = 234.0 + shade * 17.0
    target_b = 232.0 + shade * 17.0

    arr[:, :, 0][is_fur] = target_r[is_fur]
    arr[:, :, 1][is_fur] = target_g[is_fur]
    arr[:, :, 2][is_fur] = target_b[is_fur]

    # Soften outer outline gently on white cat
    arr[:, :, 0][is_outer_outline] = np.maximum(r[is_outer_outline], 88.0)
    arr[:, :, 1][is_outer_outline] = np.maximum(g[is_outer_outline], 74.0)
    arr[:, :, 2][is_outer_outline] = np.maximum(b[is_outer_outline], 64.0)

    # Apply sky-blue iris
    arr[:, :, 0][is_iris] = lum[is_iris] * 0.65
    arr[:, :, 1][is_iris] = np.clip(lum[is_iris] * 0.98 + 20.0, 0, 245)
    arr[:, :, 2][is_iris] = np.clip(lum[is_iris] * 1.22 + 42.0, 0, 252)

    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def synthesize_white_kitten_sleeping(adult_white: Image.Image) -> Image.Image:
    """
    Derive pure white baby kitten sleeping sprite from the standardized adult white
    sleeping sprite via a smooth continuous inverse-bilinear warp:
    - Compacts the body/tail behind the neck horizontally (~0.78x)
    - Enlarges the baby head/ears vertically (~1.14x) with zero seams
    - Re-standardizes onto the 768x768 canvas so kitten proportions align with other breeds
    """
    arr = np.array(adult_white.convert("RGBA"), dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # Smooth horizontal body compaction behind the neck (x > 370)
    t_body = np.clip((xx - 340.0) / 60.0, 0.0, 1.0)
    w_body = 0.5 - 0.5 * np.cos(np.pi * t_body)
    sx = xx + w_body * ((xx - 370.0) * (1.0 / 0.78 - 1.0))

    # Smooth vertical head/ears enlargement (x < 390, y < 540)
    wx = 0.5 + 0.5 * np.cos(np.pi * np.clip((xx - 350.0) / 70.0, 0.0, 1.0))
    wy = 0.5 + 0.5 * np.cos(np.pi * np.clip((yy - 500.0) / 80.0, 0.0, 1.0))
    sy = yy + wx * wy * ((540.0 - yy) * (1.0 - 1.0 / 1.14))

    sx = np.clip(sx, 0.0, w - 1.001)
    sy = np.clip(sy, 0.0, h - 1.001)
    x0 = np.floor(sx).astype(np.int32)
    y0 = np.floor(sy).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = (sx - x0)[:, :, None]
    fy = (sy - y0)[:, :, None]

    warped = (
        arr[y0, x0] * (1.0 - fx) * (1.0 - fy)
        + arr[y0, x1] * fx * (1.0 - fy)
        + arr[y1, x0] * (1.0 - fx) * fy
        + arr[y1, x1] * fx * fy
    )
    warped_img = Image.fromarray(np.clip(warped, 0, 255).astype(np.uint8))
    return standardize_canvas(warped_img, canvas_size=768, bottom_pad=48, side_pad=64, top_pad=48)


def detect_eyes(rgba: Image.Image) -> tuple[tuple[int, int], tuple[int, int]]:
    """
    Locate left & right eye centers on standardized 768x768 cat idle image
    by finding the two dark pupil centroids inside the upper head band.
    """
    arr = np.array(rgba)
    h, w, _ = arr.shape
    rgb = arr[:, :, :3].astype(np.float32)
    a = arr[:, :, 3]
    lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]

    # Restrict search to upper-middle head area where eyes sit on standardized cats
    y0, y1 = int(h * 0.22), int(h * 0.41)
    x0, x1 = int(w * 0.26), int(w * 0.66)

    # Pupils are very dark compact blobs surrounded by brighter iris/fur
    sub_lum = lum[y0:y1, x0:x1]
    sub_a = a[y0:y1, x0:x1] > 180
    # Use iris saturation + dark pupil heuristic
    maxc = rgb[y0:y1, x0:x1].max(axis=2)
    minc = rgb[y0:y1, x0:x1].min(axis=2)
    sat = np.where(maxc > 1, (maxc - minc) / maxc, 0.0)
    # Eye pixels: either saturated iris (amber/blue) or dark pupil near iris
    eye_score = ((sat > 0.24) & (sub_lum > 55) & (sub_lum < 210)) | ((sub_lum < 42) & sub_a)

    # Split left half and right half around head center x
    fg_head_xs = np.where(a[y0:y1, :] > 128)[1]
    head_cx = int(np.median(fg_head_xs)) if len(fg_head_xs) else w // 2

    def find_eye_center(side_left: bool) -> tuple[int, int]:
        sx0 = max(x0, head_cx - 125) if side_left else max(x0, head_cx + 8)
        sx1 = min(x1, head_cx - 8) if side_left else min(x1, head_cx + 125)
        best_score = -1.0
        best_pt = (head_cx - 46 if side_left else head_cx + 46, int(h * 0.31))
        # Slide 26x22 window to locate densest iris+pupil cluster
        for cy in range(y0 + 14, y1 - 14, 2):
            for cx in range(sx0 + 14, sx1 - 14, 2):
                patch = eye_score[cy - y0 - 11:cy - y0 + 11, cx - x0 - 13:cx - x0 + 13]
                lum_patch = sub_lum[cy - y0 - 7:cy - y0 + 7, cx - x0 - 7:cx - x0 + 7]
                # Reward cluster with both dark pupil center and surrounding bright iris/highlight
                score = float(patch.sum()) + float((lum_patch < 48).sum()) * 1.4
                if score > best_score:
                    best_score = score
                    best_pt = (cx, cy)
        return best_pt

    return find_eye_center(True), find_eye_center(False)


def add_blush(img: Image.Image, left_eye: tuple[int, int], right_eye: tuple[int, int], intensity: float = 1.0) -> Image.Image:
    out = img.copy()
    overlay = Image.new("RGBA", out.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay, "RGBA")
    for (ex, ey), dx in ((left_eye, -12), (right_eye, 14)):
        bx, by = ex + dx, ey + 34
        alpha = int(110 * intensity)
        draw.ellipse((bx - 22, by - 12, bx + 22, by + 12), fill=(242, 138, 132, alpha))
    overlay = overlay.filter(ImageFilter.GaussianBlur(8))
    # Mask blush strictly to existing cat foreground alpha
    ov_arr = np.array(overlay)
    cat_a = np.array(out)[:, :, 3]
    ov_arr[:, :, 3] = np.minimum(ov_arr[:, :, 3], cat_a)
    return Image.alpha_composite(out, Image.fromarray(ov_arr, "RGBA"))


def paint_closed_eyes(
    img: Image.Image,
    left_eye: tuple[int, int],
    right_eye: tuple[int, int],
    happy: bool,
    breed: str,
    eye_scale: float = 1.0,
) -> Image.Image:
    """
    Smoothly replace open eyes with surrounding fur tone and draw expressive
    hand-drawn ink smiling arcs (happy) or peaceful sleeping arcs (sleeping).
    """
    out = img.copy()
    arr = np.array(out, dtype=np.float32)
    h, w, _ = arr.shape
    yy, xx = np.mgrid[0:h, 0:w]

    rng = np.random.default_rng(7)
    rx_cov = 26.0 * eye_scale
    ry_cov = 21.0 * eye_scale
    for ex, ey in (left_eye, right_eye):
        # Sample surrounding fur ring (favoring brighter cheek/brow fur around eye)
        dist = np.sqrt(((xx - ex) / rx_cov) ** 2 + ((yy - ey) / ry_cov) ** 2)
        ring = (dist >= 1.15) & (dist <= 1.60) & (arr[:, :, 3] > 200)
        if ring.any():
            fur_samples = arr[ring, :3]
            fur_rgb = np.percentile(fur_samples, 62, axis=0)
        else:
            fur_rgb = np.array([210.0, 185.0, 155.0])

        # Soft elliptical blend over the open eye with gentle watercolor texture
        inner = dist < 1.10
        blend = np.clip(1.0 - np.maximum(0.0, (dist - 0.78) / 0.32), 0.0, 1.0)
        grain = rng.normal(0.0, 5.5, size=(h, w))
        for c in range(3):
            textured = np.clip(fur_rgb[c] + grain, 0.0, 255.0)
            arr[:, :, c][inner] = arr[:, :, c][inner] * (1 - blend[inner]) + textured[inner] * blend[inner]

    closed = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(closed, "RGBA")

    ink_color = (52, 36, 26, 245) if breed != "black" else (245, 224, 175, 220)
    highlight_color = (255, 240, 210, 90) if breed == "black" else (88, 60, 44, 180)
    arc_rx = int(round(18 * eye_scale))
    arc_ry_top = int(round(10 * eye_scale))
    arc_ry_bot = int(round(16 * eye_scale))

    for ex, ey in (left_eye, right_eye):
        if happy:
            # Happy crescent upward arch (◠)
            bbox = (ex - arc_rx, ey - arc_ry_top, ex + arc_rx, ey + arc_ry_bot)
            draw.arc(bbox, start=195, end=345, fill=ink_color, width=5)
            draw.line((ex + arc_rx - 2, ey + 2, ex + arc_rx + 3, ey - 2), fill=highlight_color, width=3)
        else:
            # Sleeping downward peaceful eyelid curve (◡)
            bbox = (ex - arc_rx, ey - int(round(8 * eye_scale)), ex + arc_rx, ey + int(round(14 * eye_scale)))
            draw.arc(bbox, start=15, end=165, fill=ink_color, width=5)
            draw.line((ex + arc_rx - 2, ey + 4, ex + arc_rx + 3, ey + 6), fill=highlight_color, width=2)

    return closed


def draw_ceramic_bowl() -> Image.Image:
    """Create a hand-drawn watercolor Japanese ceramic kibble bowl with golden fish kibble."""
    bowl = Image.new("RGBA", (260, 150), (0, 0, 0, 0))
    draw = ImageDraw.Draw(bowl, "RGBA")
    ink = (72, 48, 34, 245)

    # Kibble mound inside bowl
    draw.ellipse((46, 28, 214, 78), fill=(212, 146, 78, 255), outline=ink, width=3)
    # Individual crispy kibbles / fish bites
    kibble_pts = [(85, 42), (112, 36), (138, 40), (165, 44), (102, 52), (130, 50), (155, 53), (120, 44)]
    for kx, ky in kibble_pts:
        draw.ellipse((kx - 10, ky - 6, kx + 10, ky + 6), fill=(228, 166, 92, 255), outline=(120, 74, 42, 220), width=2)

    # Ceramic bowl outer body (warm cream & soft terracotta rim)
    draw.chord((32, 34, 228, 134), start=0, end=180, fill=(246, 236, 220, 255), outline=ink, width=4)
    # Foot base
    draw.rounded_rectangle((78, 114, 182, 134), radius=6, fill=(226, 210, 188, 255), outline=ink, width=3)
    # Decorative terracotta band & tiny paw mark
    draw.arc((36, 44, 224, 108), start=12, end=168, fill=(214, 128, 104, 220), width=6)
    # Rim ellipse
    draw.arc((32, 30, 228, 82), start=0, end=180, fill=ink, width=4)
    draw.ellipse((124, 86, 136, 96), fill=(214, 128, 104, 230))
    return bowl


def add_playful_sparkles(img: Image.Image, left_eye: tuple[int, int], right_eye: tuple[int, int]) -> Image.Image:
    out = img.copy()
    draw = ImageDraw.Draw(out, "RGBA")
    for ex, ey in (left_eye, right_eye):
        draw.ellipse((ex - 5, ey - 6, ex + 1, ey), fill=(255, 255, 255, 245))
        draw.ellipse((ex + 3, ey + 2, ex + 7, ey + 6), fill=(255, 250, 225, 220))
    return out


def build_cats() -> list[Path]:
    generated: list[Path] = []
    idle_imgs: dict[str, Image.Image] = {}
    eye_coords: dict[str, tuple[tuple[int, int], tuple[int, int]]] = {}

    # Pass 1: Process all idle cats first
    for breed in BREEDS:
        out_dir = OUT_CATS / breed
        out_dir.mkdir(parents=True, exist_ok=True)
        raw = find_raw(RAW_DIR / "cats", f"{breed}_idle")
        if raw:
            img = Image.open(raw)
            if breed == "tuxedo":
                img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            rgba = remove_green_screen(img)
            std = standardize_canvas(rgba, canvas_size=768, bottom_pad=48, side_pad=64, top_pad=48)
        elif breed == "white":
            std = synthesize_white_idle(idle_imgs["calico"])
        else:
            raise FileNotFoundError(f"Missing idle cat image for {breed}")

        idle_imgs[breed] = std
        eye_coords[breed] = VERIFIED_EYE_COORDS[breed]
        print(f"  [eye-coords] {breed}: left={eye_coords[breed][0]}, right={eye_coords[breed][1]}")

        out_path = out_dir / "idle.webp"
        std.save(out_path, "WEBP", quality=88, method=4)
        generated.append(out_path)

    bowl = draw_ceramic_bowl()

    # Pass 2: Build or process the 4 expression/pose variants per breed
    for breed in BREEDS:
        out_dir = OUT_CATS / breed
        base = idle_imgs[breed]
        le, re = eye_coords[breed]

        for pose in ("happy", "eating", "sleeping", "playful"):
            out_path = out_dir / f"{pose}.webp"
            if raw := find_raw(RAW_DIR / "cats", f"{breed}_{pose}"):
                rgba = remove_green_screen(Image.open(raw))
                pose_img = standardize_canvas(rgba, canvas_size=768, bottom_pad=48, side_pad=64, top_pad=48)
            elif pose == "happy":
                pose_img = paint_closed_eyes(base, le, re, happy=True, breed=breed)
                pose_img = add_blush(pose_img, le, re, intensity=1.0)
            elif pose == "sleeping":
                pose_img = paint_closed_eyes(base, le, re, happy=False, breed=breed)
                # Slightly squash vertically & lower to feel curled up resting
                w, h = pose_img.size
                squashed = pose_img.resize((w, int(round(h * 0.91))), Image.Resampling.LANCZOS)
                canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
                canvas.paste(squashed, (0, h - squashed.height), squashed)
                pose_img = ImageEnhance.Brightness(canvas).enhance(0.95)
            elif pose == "eating":
                happy_face = add_blush(paint_closed_eyes(base, le, re, happy=True, breed=breed), le, re, intensity=0.85)
                # Gentle forward lean (-3.5 deg) around bottom center
                tilted = happy_face.rotate(3.2, resample=Image.Resampling.BICUBIC, center=(384, 700))
                pose_img = tilted.copy()
                # Place Japanese ceramic bowl neatly in front of paws
                bowl_scaled = bowl.resize((210, 122), Image.Resampling.LANCZOS)
                pose_img.alpha_composite(bowl_scaled, dest=(228, 616))
            else:  # playful
                sparkled = add_playful_sparkles(add_blush(base, le, re, intensity=0.7), le, re)
                tilted = sparkled.rotate(-3.8, resample=Image.Resampling.BICUBIC, center=(384, 680))
                canvas = Image.new("RGBA", (768, 768), (0, 0, 0, 0))
                canvas.paste(tilted, (0, -14), tilted)
                pose_img = canvas

            pose_img.save(out_path, "WEBP", quality=88, method=4)
            generated.append(out_path)

    return generated


def build_kittens(check_sheet_path: Path | None = None) -> list[Path]:
    """
    Process 7 kitten masters -> 35 WebP sprites under public/assets/cats/{breed}/kitten/{pose}.webp
    and print exact measured anchors for KITTEN_ANCHORS in src/data/catAnchors.ts.
    """
    generated: list[Path] = []
    bowl = draw_ceramic_bowl()
    bowl_kitten = bowl.resize((176, 102), Image.Resampling.LANCZOS)

    KITTEN_EYE_OVERRIDES: dict[str, tuple[tuple[int, int], tuple[int, int]]] = {
        "tuxedo": ((244, 256), (369, 259)),
        "black": ((261, 256), (389, 271)),
    }
    sheet_tiles: list[Image.Image] = []

    for breed in BREEDS:
        raw = find_raw(RAW_DIR / "cats", f"kitten_{breed}_idle")
        if not raw:
            raise FileNotFoundError(f"Missing raw kitten image: kitten_{breed}_idle")

        img = Image.open(raw)
        rgba = remove_green_screen(img)
        std = standardize_canvas(rgba, canvas_size=768, bottom_pad=48, side_pad=64, top_pad=48)

        arr = np.array(std)
        h, w, _ = arr.shape
        rgb = arr[:, :, :3].astype(np.float32)
        a = arr[:, :, 3]
        lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]

        # Locate head center and eyes in kitten upper-mid head region (y: 0.24..0.50, x: 0.20..0.80)
        y0, y1 = int(h * 0.24), int(h * 0.50)
        x0, x1 = int(w * 0.20), int(w * 0.80)
        fg_head_xs = np.where(a[y0:y1, :] > 128)[1]
        head_cx = int(np.median(fg_head_xs)) if len(fg_head_xs) else w // 2

        sub_lum = lum[y0:y1, x0:x1]
        sub_a = a[y0:y1, x0:x1] > 180
        maxc = rgb[y0:y1, x0:x1].max(axis=2)
        minc = rgb[y0:y1, x0:x1].min(axis=2)
        sat = np.where(maxc > 1, (maxc - minc) / maxc, 0.0)
        eye_score = ((sat > 0.20) & (sub_lum > 45) & (sub_lum < 215)) | ((sub_lum < 44) & sub_a)

        def find_k_eye(side_left: bool) -> tuple[int, int]:
            sx0 = max(x0, head_cx - 145) if side_left else max(x0, head_cx + 10)
            sx1 = min(x1, head_cx - 10) if side_left else min(x1, head_cx + 145)
            best_score = -1.0
            best_pt = (head_cx - 56 if side_left else head_cx + 56, int(h * 0.36))
            for cy in range(y0 + 16, y1 - 16, 2):
                for cx in range(sx0 + 16, sx1 - 16, 2):
                    patch = eye_score[cy - y0 - 13:cy - y0 + 13, cx - x0 - 15:cx - x0 + 15]
                    lum_patch = sub_lum[cy - y0 - 9:cy - y0 + 9, cx - x0 - 9:cx - x0 + 9]
                    score = float(patch.sum()) + float((lum_patch < 48).sum()) * 1.5
                    if score > best_score:
                        best_score = score
                        best_pt = (cx, cy)
            return best_pt

        if breed in KITTEN_EYE_OVERRIDES:
            le, re = KITTEN_EYE_OVERRIDES[breed]
        else:
            le, re = find_k_eye(True), find_k_eye(False)

        eye_mid_x = int(round((le[0] + re[0]) / 2))
        eye_mid_y = int(round((le[1] + re[1]) / 2))
        hat_pt = (eye_mid_x, max(72, eye_mid_y - 118))
        neck_pt = (eye_mid_x + 6, min(460, eye_mid_y + 138))
        tilt_deg = round(float(np.degrees(np.arctan2(re[1] - le[1], re[0] - le[0]))), 1)
        tail_side = "left" if breed in ("tabby", "orange") else "right"
        tail_root_x = 278 if tail_side == "left" else 448
        paw_split_x = eye_mid_x + 10
        left_paw = (paw_split_x - 46, 560)
        right_paw = (paw_split_x + 46, 560)

        print(
            f"  [kitten-anchor] {breed}: leftEye={le}, rightEye={re}, hat={hat_pt}, "
            f"neck={neck_pt}, tilt={tilt_deg}, tail={tail_side}@{tail_root_x}, pawSplit={paw_split_x}"
        )

        out_dir = OUT_CATS / breed / "kitten"
        out_dir.mkdir(parents=True, exist_ok=True)
        idle_path = out_dir / "idle.webp"
        std.save(idle_path, "WEBP", quality=88, method=4)
        generated.append(idle_path)

        for pose in ("happy", "eating", "sleeping", "playful"):
            out_path = out_dir / f"{pose}.webp"
            if raw_pose := find_raw(RAW_DIR / "cats", f"kitten_{breed}_{pose}"):
                rgba_pose = remove_green_screen(Image.open(raw_pose), remove_enclosed_green=True)
                pose_img = standardize_canvas(rgba_pose, canvas_size=768, bottom_pad=48, side_pad=64, top_pad=48)
            elif pose == "sleeping" and breed == "white" and (OUT_CATS / "white" / "sleeping.webp").exists():
                pose_img = synthesize_white_kitten_sleeping(Image.open(OUT_CATS / "white" / "sleeping.webp"))
            elif pose == "happy":
                pose_img = paint_closed_eyes(std, le, re, happy=True, breed=breed, eye_scale=1.55)
                pose_img = add_blush(pose_img, le, re, intensity=1.0)
            elif pose == "sleeping":
                pose_img = paint_closed_eyes(std, le, re, happy=False, breed=breed, eye_scale=1.55)
                w_im, h_im = pose_img.size
                squashed = pose_img.resize((w_im, int(round(h_im * 0.91))), Image.Resampling.LANCZOS)
                canvas = Image.new("RGBA", (w_im, h_im), (0, 0, 0, 0))
                canvas.paste(squashed, (0, h_im - squashed.height), squashed)
                pose_img = ImageEnhance.Brightness(canvas).enhance(0.95)
            elif pose == "eating":
                happy_face = add_blush(
                    paint_closed_eyes(std, le, re, happy=True, breed=breed, eye_scale=1.55),
                    le,
                    re,
                    intensity=0.85,
                )
                tilted = happy_face.rotate(3.2, resample=Image.Resampling.BICUBIC, center=(384, 700))
                pose_img = tilted.copy()
                pose_img.alpha_composite(bowl_kitten, dest=(238, 646))
            else:  # playful
                sparkled = add_playful_sparkles(add_blush(std, le, re, intensity=0.75), le, re)
                tilted = sparkled.rotate(-3.8, resample=Image.Resampling.BICUBIC, center=(384, 680))
                canvas = Image.new("RGBA", (768, 768), (0, 0, 0, 0))
                canvas.paste(tilted, (0, -14), tilted)
                pose_img = canvas

            pose_img.save(out_path, "WEBP", quality=88, method=4)
            generated.append(out_path)

        if check_sheet_path is not None:
            tile = Image.new("RGBA", (384, 384), (247, 239, 229, 255))
            thumb = std.resize((384, 384), Image.Resampling.LANCZOS)
            tile.alpha_composite(thumb)
            d = ImageDraw.Draw(tile, "RGBA")
            for pt, color in (
                (le, (255, 60, 60, 255)),
                (re, (255, 60, 60, 255)),
                (hat_pt, (40, 120, 255, 255)),
                (neck_pt, (40, 180, 90, 255)),
                (left_paw, (220, 130, 20, 255)),
                (right_paw, (220, 130, 20, 255)),
            ):
                px, py = pt[0] // 2, pt[1] // 2
                d.ellipse((px - 5, py - 5, px + 5, py + 5), fill=color)
            d.text((10, 10), f"{breed} (tilt {tilt_deg})", fill=(60, 40, 25, 255))
            sheet_tiles.append(tile)

    if check_sheet_path is not None and sheet_tiles:
        check_sheet_path.parent.mkdir(parents=True, exist_ok=True)
        cols = 4
        rows = 2
        sheet = Image.new("RGBA", (384 * cols, 384 * rows), (247, 239, 229, 255))
        for idx, tile in enumerate(sheet_tiles):
            r, c = divmod(idx, cols)
            sheet.alpha_composite(tile, dest=(c * 384, r * 384))
        sheet.convert("RGB").save(check_sheet_path, "PNG")
        print(f"Saved anchor verification sheet to {check_sheet_path}")

    return generated


def build_icons() -> list[Path]:
    OUT_ICONS.mkdir(parents=True, exist_ok=True)
    raw = find_raw(RAW_DIR, "app-icon")
    if not raw:
        raise FileNotFoundError("Missing scripts/raw_assets/app-icon.jpg")
    icon_src = Image.open(raw).convert("RGBA")
    outputs = [
        (OUT_ICONS / "icon-192.png", 192),
        (OUT_ICONS / "icon-512.png", 512),
        (OUT_ICONS / "apple-touch-icon.png", 180),
    ]
    paths: list[Path] = []
    for path, size in outputs:
        resized = icon_src.resize((size, size), Image.Resampling.LANCZOS)
        resized.save(path, "PNG", optimize=True)
        paths.append(path)
    return paths


def verify_outputs(paths: list[Path]) -> None:
    print("\n=== Asset Quality Verification ===")
    errors = []
    for p in paths:
        size_kb = p.stat().st_size / 1024.0
        with Image.open(p) as im:
            w, h = im.size
            if im.mode == "RGBA" and "icons" not in str(p):
                arr = np.array(im)
                corners = [arr[0, 0, 3], arr[0, -1, 3], arr[-1, 0, 3], arr[-1, -1, 3]]
                fg_ratio = float((arr[:, :, 3] > 20).mean())
                if any(c != 0 for c in corners):
                    errors.append(f"{p.name}: non-zero corner alpha {corners}")
                if not (0.10 <= fg_ratio <= 0.85):
                    errors.append(f"{p.name}: unexpected foreground ratio {fg_ratio:.2%}")
                print(f"  OK {p.relative_to(ROOT)} | {w}x{h} | {size_kb:.1f} KB | fg={fg_ratio:.1%}")
            else:
                print(f"  OK {p.relative_to(ROOT)} | {w}x{h} | {size_kb:.1f} KB")
    if errors:
        raise RuntimeError("Asset verification failed:\n" + "\n".join(errors))
    print(f"All {len(paths)} assets verified cleanly!")


def build_sleeping() -> list[Path]:
    """Process all 14 raw sleeping sprites (7 adult + 7 kitten) into WebP."""
    generated: list[Path] = []
    for breed in BREEDS:
        raw_adult = find_raw(RAW_DIR / "cats", f"{breed}_sleeping")
        if not raw_adult:
            raise FileNotFoundError(f"Missing raw adult sleeping sprite: {breed}_sleeping")
        rgba_adult = remove_green_screen(Image.open(raw_adult), remove_enclosed_green=True)
        std_adult = standardize_canvas(rgba_adult, canvas_size=768, bottom_pad=48, side_pad=64, top_pad=48)
        out_adult = OUT_CATS / breed / "sleeping.webp"
        out_adult.parent.mkdir(parents=True, exist_ok=True)
        std_adult.save(out_adult, "WEBP", quality=88, method=4)
        generated.append(out_adult)

        raw_kitten = find_raw(RAW_DIR / "cats", f"kitten_{breed}_sleeping")
        if raw_kitten:
            rgba_kitten = remove_green_screen(Image.open(raw_kitten), remove_enclosed_green=True)
            std_kitten = standardize_canvas(rgba_kitten, canvas_size=768, bottom_pad=48, side_pad=64, top_pad=48)
        elif breed == "white":
            std_kitten = synthesize_white_kitten_sleeping(std_adult)
        else:
            raise FileNotFoundError(f"Missing raw kitten sleeping sprite: kitten_{breed}_sleeping")
        out_kitten = OUT_CATS / breed / "kitten" / "sleeping.webp"
        out_kitten.parent.mkdir(parents=True, exist_ok=True)
        std_kitten.save(out_kitten, "WEBP", quality=88, method=4)
        generated.append(out_kitten)
    return generated


def main() -> None:
    import sys

    args = sys.argv[1:]
    rooms_only = "--rooms-only" in args
    kittens_only = "--kittens-only" in args
    sleeping_only = "--sleeping-only" in args
    sheet_arg = next((a.split("=", 1)[1] for a in args if a.startswith("--sheet=")), None)
    sheet_path = Path(sheet_arg) if sheet_arg else None

    all_paths: list[Path] = []
    if sleeping_only:
        print("Building 14 sleeping sprites (7 adult + 7 kitten)...")
        all_paths.extend(build_sleeping())
    elif kittens_only:
        print("Building 7 kitten breeds x 5 poses...")
        all_paths.extend(build_kittens(check_sheet_path=sheet_path))
    elif rooms_only:
        print("Building room backgrounds...")
        all_paths.extend(build_rooms())
    else:
        print("Building room backgrounds...")
        all_paths.extend(build_rooms())
        print("Building furniture items...")
        all_paths.extend(build_items())
        print("Building 7 breeds x 5 poses...")
        all_paths.extend(build_cats())
        print("Building 7 kitten breeds x 5 poses...")
        all_paths.extend(build_kittens(check_sheet_path=sheet_path))
        print("Building PWA icons...")
        all_paths.extend(build_icons())
    verify_outputs(all_paths)


if __name__ == "__main__":
    main()
