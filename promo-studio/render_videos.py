#!/usr/bin/env python3
"""
High-speed multi-process master renderer for 《寵貓的日子 Neko Biyori》 Promo Video #1.

Usage:
  python promo-studio/render_videos.py --preview
  python promo-studio/render_videos.py --render 9x16
  python promo-studio/render_videos.py --render 16x9
  python promo-studio/render_videos.py --render both
"""

from __future__ import annotations

import argparse
import concurrent.futures
import http.server
import os
import shutil
import socketserver
import subprocess
import threading
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
STUDIO_DIR = ROOT / "promo-studio"
DIST_DIR = ROOT / "dist"
TMP_DIR = STUDIO_DIR / ".tmp"
PREVIEW_DIR = TMP_DIR / "previews"
OUT_DIR = ROOT / "promo-videos"
AUDIO_PATH = TMP_DIR / "promo_audio.wav"

FPS = 30
DURATION = 54.0
TOTAL_FRAMES = int(FPS * DURATION)  # 1620 frames
PREVIEW_TIMES = [2.5, 8.5, 16.5, 24.5, 32.5, 41.5, 50.0]


class PromoHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path: str) -> str:
        clean = path.split("?", 1)[0].split("#", 1)[0]
        if clean == "/composer.html":
            return str(STUDIO_DIR / "composer.html")
        if clean.startswith("/tmp/"):
            return str(TMP_DIR / clean[len("/tmp/") :])
        if clean.startswith("/dist/"):
            return str(DIST_DIR / clean[len("/dist/") :])
        return str(STUDIO_DIR / clean.lstrip("/"))

    def log_message(self, format: str, *args: Any) -> None:
        pass


class ThreadedServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def start_server() -> tuple[ThreadedServer, int]:
    srv = ThreadedServer(("127.0.0.1", 0), PromoHandler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, port


def format_vp(fmt: str) -> dict[str, int]:
    return {"width": 1920, "height": 1080} if fmt == "16x9" else {"width": 1080, "height": 1920}


def render_previews(fmt: str) -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    srv, port = start_server()
    vp = format_vp(fmt)
    url = f"http://127.0.0.1:{port}/composer.html?format={fmt}"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                channel="chrome",
                headless=True,
                args=["--disable-gpu-sandbox", "--no-sandbox", "--ignore-gpu-blocklist"],
            )
            ctx = browser.new_context(viewport=vp, device_scale_factor=1, locale="zh-TW")
            page = ctx.new_page()
            page.goto(url, wait_until="domcontentloaded", timeout=20_000)
            page.wait_for_function("() => typeof window.initComposer === 'function'", timeout=10_000)
            page.evaluate("() => window.initComposer()")
            for t in PREVIEW_TIMES:
                page.evaluate(f"(t) => window.renderAt(t)", t)
                out = PREVIEW_DIR / f"preview_{fmt}_{t:04.1f}s.jpg"
                page.screenshot(path=str(out), type="jpeg", quality=90)
                print(f"  [preview] {out.name}")
            ctx.close()
            browser.close()
    finally:
        srv.shutdown()


def render_segment_worker(args: tuple[str, int, int, int, str, int]) -> str:
    fmt, start_f, end_f, worker_id, seg_out_str, port = args
    vp = format_vp(fmt)
    url = f"http://127.0.0.1:{port}/composer.html?format={fmt}"
    seg_out = Path(seg_out_str)

    ffmpeg_cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "image2pipe",
        "-vcodec",
        "mjpeg",
        "-r",
        str(FPS),
        "-i",
        "-",
        "-vf",
        "format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-color_range",
        "tv",
        "-an",
        str(seg_out),
    ]
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    assert proc.stdin is not None

    t0 = time.time()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                channel="chrome",
                headless=True,
                args=["--disable-gpu-sandbox", "--no-sandbox", "--ignore-gpu-blocklist"],
            )
            ctx = browser.new_context(viewport=vp, device_scale_factor=1, locale="zh-TW")
            page = ctx.new_page()
            page.goto(url, wait_until="domcontentloaded", timeout=20_000)
            page.wait_for_function("() => typeof window.initComposer === 'function'", timeout=10_000)
            page.evaluate("() => window.initComposer()")

            for f in range(start_f, end_f):
                t = f / FPS
                page.evaluate("(t) => window.renderAt(t)", t)
                jpg = page.screenshot(type="jpeg", quality=92)
                proc.stdin.write(jpg)
                if (f - start_f) % 90 == 0 and f > start_f:
                    elapsed = time.time() - t0
                    done = f - start_f
                    fps_real = done / max(0.01, elapsed)
                    print(f"    [{fmt} w{worker_id}] {done}/{end_f - start_f} frames ({fps_real:.1f} f/s)", flush=True)

            ctx.close()
            browser.close()
    finally:
        proc.stdin.close()
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"FFmpeg segment {worker_id} failed with code {ret}")

    elapsed = time.time() - t0
    print(f"  [{fmt} w{worker_id}] DONE frames {start_f}..{end_f - 1} in {elapsed:.1f}s", flush=True)
    return str(seg_out)


def render_video(fmt: str, workers: int = 4) -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    seg_dir = TMP_DIR / f"segs_{fmt}"
    if seg_dir.exists():
        shutil.rmtree(seg_dir, ignore_errors=True)
    seg_dir.mkdir(parents=True, exist_ok=True)

    srv, port = start_server()
    t_start = time.time()
    try:
        chunk = (TOTAL_FRAMES + workers - 1) // workers
        tasks: list[tuple[str, int, int, int, str, int]] = []
        for wi in range(workers):
            sf = wi * chunk
            ef = min(TOTAL_FRAMES, sf + chunk)
            if sf >= ef:
                continue
            seg_path = seg_dir / f"seg_{wi:02d}.mp4"
            tasks.append((fmt, sf, ef, wi, str(seg_path), port))

        print(f"Rendering {fmt} ({TOTAL_FRAMES} frames across {len(tasks)} workers)...")
        with concurrent.futures.ProcessPoolExecutor(max_workers=len(tasks)) as ex:
            seg_paths = list(ex.map(render_segment_worker, tasks))

        concat_file = seg_dir / "concat.txt"
        concat_file.write_text(
            "\n".join(f"file '{Path(sp).as_posix()}'" for sp in seg_paths),
            encoding="utf-8",
        )

        final_out = OUT_DIR / f"neko-biyori-promo1-{fmt}.mp4"
        cmd = [
            "ffmpeg",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_file),
            "-i",
            str(AUDIO_PATH),
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "44100",
            "-ac",
            "2",
            "-shortest",
            "-movflags",
            "+faststart",
            str(final_out),
        ]
        subprocess.run(cmd, check=True)
        size_mb = final_out.stat().st_size / (1024 * 1024)
        print(f"DONE {final_out} ({size_mb:.2f} MB) in {time.time() - t_start:.1f}s")
        return final_out
    finally:
        srv.shutdown()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--render", choices=["9x16", "16x9", "both"], default=None)
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()

    if args.preview:
        for fmt in ("9x16", "16x9"):
            print(f"Rendering previews for {fmt}...")
            render_previews(fmt)

    if args.render in ("9x16", "both"):
        render_video("9x16", workers=args.workers)
    if args.render in ("16x9", "both"):
        render_video("16x9", workers=args.workers)


if __name__ == "__main__":
    main()
