from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from process_assets import remove_green_screen  # noqa: E402

RAW_ANIM_DIR = ROOT / "scripts" / "raw_assets" / "anim"
OUT_CATS_DIR = ROOT / "public" / "assets" / "cats"
ACTIONS = ("walk", "run", "jump")


def strip_tiny_components(rgba: Image.Image, min_ratio: float = 0.002) -> Image.Image:
    """Remove tiny isolated alpha islands (< min_ratio of total pixels) so specks never skew bbox."""
    arr = np.array(rgba, dtype=np.uint8)
    mask = arr[:, :, 3] > 24
    h, w = mask.shape
    total_area = h * w
    min_pixels = max(25, int(total_area * min_ratio))

    visited = np.zeros((h, w), dtype=bool)
    keep = np.zeros((h, w), dtype=bool)

    ys, xs = np.where(mask)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        q = deque([(sy, sx)])
        visited[sy, sx] = True
        comp: list[tuple[int, int]] = []
        while q:
            cy, cx = q.popleft()
            comp.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))
        if len(comp) >= min_pixels:
            for cy, cx in comp:
                keep[cy, cx] = True

    arr[~keep, 3] = 0
    return Image.fromarray(arr, mode="RGBA")


def split_2x2_quadrants(img: Image.Image) -> list[Image.Image]:
    """Split a 2x2 grid into [TL, TR, BL, BR] with slight outer/seam margin trim."""
    w, h = img.size
    mx, my = w // 2, h // 2
    seam_x = max(2, int(round(w * 0.006)))
    seam_y = max(2, int(round(h * 0.006)))
    return [
        img.crop((0, 0, mx - seam_x, my - seam_y)),
        img.crop((mx + seam_x, 0, w, my - seam_y)),
        img.crop((0, my + seam_y, mx - seam_x, h)),
        img.crop((mx + seam_x, my + seam_y, w, h)),
    ]


def build_checkerboard_preview(strip: Image.Image, tile: int = 24) -> Image.Image:
    w, h = strip.size
    bg = Image.new("RGBA", (w, h), (235, 232, 224, 255))
    draw = ImageDraw.Draw(bg)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            if ((x // tile) + (y // tile)) % 2 == 1:
                draw.rectangle((x, y, x + tile - 1, y + tile - 1), fill=(212, 208, 198, 255))
    # Subtle cell dividers on preview only
    cell_w = w // 4
    for i in range(1, 4):
        draw.line((i * cell_w, 0, i * cell_w, h), fill=(180, 120, 80, 140), width=2)
    return Image.alpha_composite(bg, strip).convert("RGB")


def process_action_sheet(
    breed: str,
    action: str,
    raw_path: Path,
    out_dir: Path,
    preview_dir: Path | None = None,
    frame_size: int = 512,
) -> Path:
    img = Image.open(raw_path).convert("RGBA")
    quads = split_2x2_quadrants(img)

    cropped_frames: list[Image.Image] = []
    max_cw = 1
    max_ch = 1

    for idx, q in enumerate(quads):
        clean = remove_green_screen(
            q,
            green_bias_thresh=22.0,
            dist_thresh=105.0,
            remove_enclosed_green=True,
        )
        clean = strip_tiny_components(clean)
        alpha = np.array(clean.split()[-1])
        ys, xs = np.where(alpha > 20)
        if len(xs) == 0 or len(ys) == 0:
            raise ValueError(f"Empty foreground in {raw_path.name} quadrant {idx}")
        bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
        cropped = clean.crop(bbox)
        cropped_frames.append(cropped)
        max_cw = max(max_cw, cropped.width)
        max_ch = max(max_ch, cropped.height)

    side_pad = 24
    top_pad = 28
    bottom_pad = 32  # 32 / 512 = 6.25% matching SPRITE_BOTTOM_PAD_RATIO (~0.064)
    max_w = frame_size - side_pad * 2
    max_h = frame_size - top_pad - bottom_pad
    shared_scale = min(max_w / max_cw, max_h / max_ch)

    strip = Image.new("RGBA", (frame_size * len(cropped_frames), frame_size), (0, 0, 0, 0))
    for idx, cf in enumerate(cropped_frames):
        nw = max(1, int(round(cf.width * shared_scale)))
        nh = max(1, int(round(cf.height * shared_scale)))
        resized = cf.resize((nw, nh), Image.Resampling.LANCZOS)

        px = idx * frame_size + (frame_size - nw) // 2
        if action == "jump" and idx in (1, 2):
            py = (frame_size - nh) // 2
        else:
            py = frame_size - bottom_pad - nh

        strip.paste(resized, (px, py), resized)

    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{action}.webp"
    strip.save(out_path, "WEBP", quality=88, method=6)

    if preview_dir is not None:
        preview_dir.mkdir(parents=True, exist_ok=True)
        preview = build_checkerboard_preview(strip)
        prefix = f"kitten_{breed}" if raw_path.stem.startswith("kitten_") else breed
        preview.save(preview_dir / f"{prefix}_{action}_preview.png", "PNG")

    return out_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Process 2x2 locomotion sprite sheets to horizontal WebP strips.")
    parser.add_argument("--breed", default="tabby", help="Cat breed folder name (default: tabby)")
    parser.add_argument("--kitten", action="store_true", help="Process kitten_* raw sheets into <breed>/kitten/anim/")
    parser.add_argument("--preview-dir", default=None, help="Optional directory for checkerboard PNG previews")
    args = parser.parse_args()

    breed = args.breed
    out_dir = OUT_CATS_DIR / breed / "kitten" / "anim" if args.kitten else OUT_CATS_DIR / breed / "anim"
    preview_dir = Path(args.preview_dir) if args.preview_dir else None
    stem_prefix = f"kitten_{breed}" if args.kitten else breed

    for action in ACTIONS:
        raw_path = None
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            cand = RAW_ANIM_DIR / f"{stem_prefix}_{action}{ext}"
            if cand.exists():
                raw_path = cand
                break
        if not raw_path:
            raise FileNotFoundError(f"Missing raw sprite sheet for {stem_prefix}_{action} in {RAW_ANIM_DIR}")
        out_path = process_action_sheet(
            breed=breed,
            action=action,
            raw_path=raw_path,
            out_dir=out_dir,
            preview_dir=preview_dir,
        )
        print(f"Generated {out_path} ({out_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
