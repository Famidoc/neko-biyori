#!/usr/bin/env python3
"""
Render Promo Video #3 Part B (20.0s Gameplay Finale + Handmade Pop-up CTA)
and seamlessly crossfade with Part A (32.6s 3D Pop-up Book MP4) -> final 52.0s MP4!

Outputs:
  - promo-videos/neko-biyori-promo3-9x16.mp4 (1080x1920, 30fps, 52.0s, yuv420p tv)
  - promo-videos/neko-biyori-promo3-16x9.mp4 (1920x1080, 30fps, 52.0s, yuv420p tv)

Usage:
  python promo-studio/render_promo3.py --preview
  python promo-studio/render_promo3.py --render both --workers 4
"""

from __future__ import annotations

import argparse
import concurrent.futures
import http.server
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
PREVIEW_DIR = TMP_DIR / "previews_p3"
OUT_DIR = ROOT / "promo-videos"
TAIL_AUDIO = TMP_DIR / "p3_tail_audio.wav"

FPS = 30
TAIL_DUR = 20.0
TAIL_FRAMES = int(FPS * TAIL_DUR)  # 600 frames
PREVIEW_TIMES = [0.9, 3.0, 5.4, 7.8, 10.2, 15.5]


class PromoHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path: str) -> str:
        clean = path.split("?", 1)[0].split("#", 1)[0]
        if clean == "/composer_p3_tail.html":
            return str(STUDIO_DIR / "composer_p3_tail.html")
        if clean.startswith("/tmp/"):
            return str(TMP_DIR / clean[len("/tmp/") :])
        if clean.startswith("/dist/"):
            return str(DIST_DIR / clean[len("/dist/") :])
        return str(STUDIO_DIR / clean.lstrip("/"))

    def log_message(self, format: str, *args: Any) -> None:
        pass


class ThreadedServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    request_queue_size = 128
    allow_reuse_address = True

    def handle_error(self, request: Any, client_address: Any) -> None:
        pass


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
    url = f"http://127.0.0.1:{port}/composer_p3_tail.html?format={fmt}"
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
            info = page.evaluate("() => window.initComposer()")
            print(f"  [{fmt}] preloaded: {info}")
            for t in PREVIEW_TIMES:
                page.evaluate("(t) => window.renderAt(t)", t)
                out = PREVIEW_DIR / f"p3b_{fmt}_{t:04.1f}s.jpg"
                page.screenshot(path=str(out), type="jpeg", quality=92)
                print(f"  [preview] {out.name}")
            ctx.close()
            browser.close()
    finally:
        srv.shutdown()


def render_segment_worker(args: tuple[str, int, int, int, str]) -> str:
    fmt, start_f, end_f, worker_id, seg_out_str = args
    vp = format_vp(fmt)
    seg_out = Path(seg_out_str)
    srv, port = start_server()
    url = f"http://127.0.0.1:{port}/composer_p3_tail.html?format={fmt}"

    ffmpeg_cmd = [
        "ffmpeg", "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(FPS), "-i", "-",
        "-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "17",
        "-pix_fmt", "yuv420p", "-color_range", "tv", "-an", str(seg_out),
    ]
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    assert proc.stdin is not None

    t0 = time.time()
    wrote = False
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                channel="chrome", headless=True,
                args=["--disable-gpu-sandbox", "--no-sandbox", "--ignore-gpu-blocklist"],
            )
            ctx = browser.new_context(viewport=vp, device_scale_factor=1, locale="zh-TW")
            page = ctx.new_page()
            page.goto(url, wait_until="domcontentloaded", timeout=20_000)
            page.wait_for_function("() => typeof window.initComposer === 'function'", timeout=10_000)
            page.evaluate("() => window.initComposer()")
            for f in range(start_f, end_f):
                page.evaluate("(t) => window.renderAt(t)", f / FPS)
                proc.stdin.write(page.screenshot(type="jpeg", quality=92))
                wrote = True
                if (f - start_f) % 60 == 0 and f > start_f:
                    done = f - start_f
                    print(f"    [p3b {fmt} w{worker_id}] {done}/{end_f - start_f}", flush=True)
            ctx.close()
            browser.close()
    finally:
        srv.shutdown()
        if proc.stdin and not proc.stdin.closed:
            proc.stdin.close()
        ret = proc.wait()
        if wrote and ret != 0:
            raise RuntimeError(f"FFmpeg segment {worker_id} failed ({ret})")
    print(f"  [p3b {fmt} w{worker_id}] DONE in {time.time() - t0:.1f}s", flush=True)
    return str(seg_out)


def render_and_mux(fmt: str, workers: int = 4) -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    part_a = TMP_DIR / f"p3_partA_{fmt}.mp4"
    if not part_a.exists():
        raise FileNotFoundError(f"Missing Part A 3D video: {part_a}")

    seg_dir = TMP_DIR / f"segs_p3b_{fmt}"
    if seg_dir.exists():
        shutil.rmtree(seg_dir, ignore_errors=True)
    seg_dir.mkdir(parents=True, exist_ok=True)

    t0 = time.time()
    chunk = (TAIL_FRAMES + workers - 1) // workers
    tasks = []
    for wi in range(workers):
        sf = wi * chunk
        ef = min(TAIL_FRAMES, sf + chunk)
        if sf < ef:
            tasks.append((fmt, sf, ef, wi, str(seg_dir / f"seg_{wi:02d}.mp4")))

    print(f"Rendering promo3 Part B ({fmt}, {TAIL_FRAMES} frames, {len(tasks)} workers)...")
    with concurrent.futures.ProcessPoolExecutor(max_workers=len(tasks)) as ex:
        seg_paths = list(ex.map(render_segment_worker, tasks))

    concat_txt = seg_dir / "concat.txt"
    concat_txt.write_text("\n".join(f"file '{Path(sp).as_posix()}'" for sp in seg_paths), encoding="utf-8")

    part_b = TMP_DIR / f"p3_partB_{fmt}.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_txt),
        "-i", str(TAIL_AUDIO),
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-shortest", str(part_b),
    ], check=True)

    # Seamless crossfade (0.6s) between 32.6s 3D Pop-up Book & 20.0s Gameplay Finale -> 52.0s total!
    w, h = (1920, 1080) if fmt == "16x9" else (1080, 1920)
    final_out = OUT_DIR / f"neko-biyori-promo3-{fmt}.mp4"
    fc = (
        f"[0:v]fps=30,settb=1/15360,scale={w}:{h},setsar=1,format=yuv420p[v0];"
        f"[1:v]fps=30,settb=1/15360,scale={w}:{h},setsar=1,format=yuv420p[v1];"
        f"[v0][v1]xfade=transition=fade:duration=0.6:offset=32.0[vout];"
        f"[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a0];"
        f"[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a1];"
        f"[a0][a1]acrossfade=d=0.6:c1=tri:c2=tri[aout]"
    )
    subprocess.run([
        "ffmpeg", "-y", "-i", str(part_a), "-i", str(part_b),
        "-filter_complex", fc,
        "-map", "[vout]", "-map", "[aout]",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-color_range", "tv",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-t", "52.0", "-movflags", "+faststart",
        str(final_out),
    ], check=True)

    size_mb = final_out.stat().st_size / (1024 * 1024)
    print(f"DONE {final_out} ({size_mb:.2f} MB) in {time.time() - t0:.1f}s")
    return final_out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--render", choices=["9x16", "16x9", "both"], default=None)
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()

    if args.preview:
        for fmt in ("9x16", "16x9"):
            print(f"Rendering promo3 Part B previews for {fmt}...")
            render_previews(fmt)

    if args.render in ("9x16", "both"):
        render_and_mux("9x16", workers=args.workers)
    if args.render in ("16x9", "both"):
        render_and_mux("16x9", workers=args.workers)


if __name__ == "__main__":
    main()
