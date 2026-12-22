#!/usr/bin/env python3
"""
Record authentic gameplay clips from the built 《寵貓的日子 Neko Biyori》 dist/
using Playwright (channel="chrome") and extract crisp 30fps JPEG frame sequences.

Usage:
  python promo-studio/capture_gameplay.py --probe
  python promo-studio/capture_gameplay.py --all
  python promo-studio/capture_gameplay.py --only mobile_pet,desktop_world
"""

from __future__ import annotations

import argparse
import base64
import functools
import http.server
import json
import os
import shutil
import socketserver
import subprocess
import threading
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT / "dist"
TMP_DIR = ROOT / "promo-studio" / ".tmp"
RAW_VID_DIR = TMP_DIR / "raw_videos"
FRAMES_DIR = TMP_DIR / "frames"

MOBILE_VP = {"width": 430, "height": 932}
DESKTOP_VP = {"width": 1280, "height": 720}

ALL_ACCESSORIES = [
    "straw-hat",
    "beret-hat",
    "sakura-clip",
    "flower-wreath",
    "crown-mini",
    "red-bandana",
    "gold-bell",
    "bow-tie",
    "knit-scarf",
    "cape-cloak",
    "round-glasses",
    "star-sunglasses",
]

ALL_FURNITURE = [
    "cardboard-box",
    "succulent-pot",
    "yarn-basket",
    "scratch-post",
    "plush-cushion",
]

ALL_ROOMS = [
    "warm-wood",
    "taiwan-retro",
    "cat-cafe",
    "sunlit-conservatory",
]


def make_golden_save(
    active_room: str = "warm-wood",
    weather: str = "clear",
    equipped: list[str] | None = None,
    active_breed: str = "orange",
    active_name: str = "布丁",
    lamp_on: bool = True,
) -> dict[str, Any]:
    now_ms = int(time.time() * 1000)
    day_ms = 86_400_000
    today_str = time.strftime("%Y-%m-%d")

    return {
        "version": 1,
        "fishCoins": 980,
        "totalFishEarned": 1620,
        "activeCatId": "cat-pudding",
        "cats": [
            {
                "id": "cat-pudding",
                "breed": active_breed,
                "name": active_name,
                "adoptedAt": now_ms - 18 * day_ms,
                "updatedAt": now_ms - 60_000,
                "lastSimulatedAt": now_ms,
                "lastFedAt": now_ms - 30 * 60_000,
                "lastPettedAt": now_ms - 10 * 60_000,
                "recentSnackBoost": 20,
                "stats": {
                    "hunger": 84,
                    "mood": 92,
                    "cleanliness": 94,
                    "energy": 90,
                },
                "intimacyXp": 1180,
                "appearanceOverride": "auto",
                "claimedIntimacyLevel": 5,
                "claimedStarlightCount": 0,
                "equippedAccessories": list(equipped or []),
                "gifts": [
                    {
                        "id": "gift-clover",
                        "name": "四葉幸運草",
                        "emoji": "🍀",
                        "description": "在窗台陽光下撿到的幸運草。",
                        "receivedAt": now_ms - 3 * day_ms,
                        "fromCatId": "cat-flower",
                        "fromCatName": "小花",
                    }
                ],
            },
            {
                "id": "cat-flower",
                "breed": "calico",
                "name": "小花",
                "adoptedAt": now_ms - 14 * day_ms,
                "updatedAt": now_ms - 120_000,
                "lastSimulatedAt": now_ms,
                "lastFedAt": now_ms - 60 * 60_000,
                "lastPettedAt": now_ms - 60 * 60_000,
                "recentSnackBoost": 0,
                "stats": {
                    "hunger": 88,
                    "mood": 90,
                    "cleanliness": 92,
                    "energy": 86,
                },
                "intimacyXp": 360,
                "appearanceOverride": "auto",
                "claimedIntimacyLevel": 3,
                "claimedStarlightCount": 0,
                "equippedAccessories": ["sakura-clip"],
                "gifts": [],
            },
            {
                "id": "cat-tiger",
                "breed": "tabby",
                "name": "阿虎",
                "adoptedAt": now_ms - 6 * day_ms,
                "updatedAt": now_ms - 120_000,
                "lastSimulatedAt": now_ms,
                "lastFedAt": now_ms - 90 * 60_000,
                "lastPettedAt": now_ms - 90 * 60_000,
                "recentSnackBoost": 0,
                "stats": {
                    "hunger": 85,
                    "mood": 88,
                    "cleanliness": 91,
                    "energy": 92,
                },
                "intimacyXp": 160,
                "appearanceOverride": "auto",
                "claimedIntimacyLevel": 2,
                "claimedStarlightCount": 0,
                "equippedAccessories": ["red-bandana"],
                "gifts": [],
            },
        ],
        "unlockedAccessories": ALL_ACCESSORIES,
        "unlockedFurniture": ALL_FURNITURE,
        "placedFurniture": ["plush-cushion", "yarn-basket", "succulent-pot", "cardboard-box"],
        "unlockedRooms": ALL_ROOMS,
        "activeRoom": active_room,
        "showCompanions": True,
        "weather": weather,
        "companionDays": 12,
        "lastVisitDateKey": today_str,
        "dailyProgress": {
            "dateKey": today_str,
            "completedIds": ["interact"],
            "claimedIds": [],
        },
        "ownerNickname": "溫馨貓奴",
        "houseCode": "NEKO-DEMO",
        "hasCustomizedHouseCode": True,
        "houseGreeting": "歡迎來窗邊小屋坐坐，一起摸摸貓咪放鬆吧！",
        "housePublic": False,
        "diary": [
            {
                "id": "d1",
                "catId": "cat-pudding",
                "catName": "布丁",
                "breed": "orange",
                "timestamp": now_ms - 1800_000,
                "timeOfDay": "afternoon",
                "tag": "午後日光",
                "content": "布丁在軟綿坐墊上瞇眼打呼嚕，陽光剛好灑滿牠的圓臉龐。",
            }
        ],
        "lampOn": lamp_on,
        "lastUpdatedAt": now_ms,
    }


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        pass


class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def start_static_server(directory: Path) -> tuple[ThreadedHTTPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(directory))
    server = ThreadedHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    return server, port


def inject_local_state(
    page: Page,
    save_data: dict[str, Any],
    time_override: str = "afternoon",
) -> None:
    payload = {
        "neko-biyori:save:v1": json.dumps(save_data, ensure_ascii=False),
        "neko-biyori:time-override": time_override,
        "neko-biyori:muted": "true",
        "neko_biyori_guide_viewed_v1": "1",
        "neko_biyori_visitor_welcome_dismissed_v1": "1",
    }
    js = "const data = " + json.dumps(payload, ensure_ascii=False) + ";\n"
    js += """
    for (const [k, v] of Object.entries(data)) {
      try { window.localStorage.setItem(k, v); } catch (e) {}
    }
    """
    page.add_init_script(js)


def wait_stage_ready(page: Page, url: str) -> None:
    page.goto(url, wait_until="load", timeout=25_000)
    page.wait_for_selector('img[src*="assets/rooms"]', state="attached", timeout=15_000)
    page.evaluate(
        """async () => {
          try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2000))]); } catch {}
          const imgs = Array.from(document.querySelectorAll('img[src*="assets/rooms"], img[src*="assets/items"]'));
          await Promise.all(imgs.map(img => img.complete && img.naturalWidth > 0 ? Promise.resolve() : new Promise(r => {
            img.addEventListener('load', r, { once: true });
            img.addEventListener('error', r, { once: true });
            setTimeout(r, 4000);
          })));
        }"""
    )
    time.sleep(1.1)


def get_primary_cat_box(page: Page) -> dict[str, float] | None:
    """Find the largest visible cat sprite (the main active cat) on stage."""
    return page.evaluate(
        """() => {
          const imgs = Array.from(document.querySelectorAll('img[src*="/assets/cats/"]'));
          let best = null;
          let bestArea = 0;
          for (const img of imgs) {
            const r = img.getBoundingClientRect();
            const area = r.width * r.height;
            if (r.width >= 60 && r.height >= 60 && area > bestArea && r.y >= 40 && r.y < window.innerHeight - 60) {
              bestArea = area;
              best = { x: r.x, y: r.y, width: r.width, height: r.height };
            }
          }
          return best;
        }"""
    )


def smooth_pet_cat(page: Page, duration_s: float = 3.2, zone: str = "head") -> None:
    t_end = time.time() + duration_s
    step = 0
    while time.time() < t_end:
        box = get_primary_cat_box(page)
        if not box:
            time.sleep(0.15)
            continue
        cx = box["x"] + box["width"] * 0.5
        if zone == "head":
            cy = box["y"] + box["height"] * 0.28
        elif zone == "belly":
            cy = box["y"] + box["height"] * 0.72
        else:
            cy = box["y"] + box["height"] * 0.50

        dx = (18 if step % 2 == 0 else -18)
        dy = (6 if (step // 2) % 2 == 0 else -6)
        tx, ty = cx + dx, cy + dy
        if step % 3 == 0:
            page.mouse.move(tx, ty, steps=5)
            page.mouse.down()
            page.mouse.move(cx - dx, cy + dy, steps=8)
            page.mouse.up()
        else:
            page.mouse.click(tx, ty)
        step += 1
        time.sleep(0.28)


def extract_frames(video_path: Path, clip_id: str, trim_start: float = 0.7, max_dur: float = 12.0) -> int:
    out_dir = FRAMES_DIR / clip_id
    if out_dir.exists():
        shutil.rmtree(out_dir, ignore_errors=True)
    out_dir.mkdir(parents=True, exist_ok=True)
    for old_f in out_dir.glob("*.jpg"):
        try:
            old_f.unlink()
        except OSError:
            pass

    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(video_path),
        "-ss",
        f"{trim_start:.2f}",
        "-t",
        f"{max_dur:.2f}",
        "-vf",
        "fps=30",
        "-q:v",
        "2",
        str(out_dir / "%04d.jpg"),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    count = len(list(out_dir.glob("*.jpg")))
    # Check resolution of first frame
    first = out_dir / "0001.jpg"
    res = ""
    if first.exists():
        out = subprocess.check_output(
            ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(first)],
            text=True,
        ).strip()
        res = out
    print(f"  [frames] {clip_id}: {count} frames @ {res}")
    return count


class ScreencastRecorder:
    """Capture crisp real-time frames directly via Chrome DevTools Protocol (no ms-playwright ffmpeg needed)."""

    def __init__(self, page: Page, tmp_dir: Path, quality: int = 86, max_width: int = 1280, max_height: int = 1920) -> None:
        self.page = page
        self.tmp_dir = tmp_dir
        self.quality = quality
        self.max_width = max_width
        self.max_height = max_height
        self.cdp = page.context.new_cdp_session(page)
        self.frames: list[tuple[float, Path]] = []
        self._lock = threading.Lock()
        self._running = False
        self._idx = 0
        if self.tmp_dir.exists():
            shutil.rmtree(self.tmp_dir, ignore_errors=True)
        self.tmp_dir.mkdir(parents=True, exist_ok=True)
        for old_f in self.tmp_dir.glob("*.jpg"):
            try:
                old_f.unlink()
            except OSError:
                pass

    def _on_frame(self, params: dict[str, Any]) -> None:
        if not self._running:
            return
        sid = params.get("sessionId")
        data_b64 = params.get("data", "")
        meta = params.get("metadata", {}) or {}
        ts = float(meta.get("timestamp") or time.time())
        try:
            self.cdp.send("Page.screencastFrameAck", {"sessionId": sid})
        except Exception:
            pass
        if not data_b64:
            return
        with self._lock:
            self._idx += 1
            fp = self.tmp_dir / f"raw_{self._idx:05d}.jpg"
            fp.write_bytes(base64.b64decode(data_b64))
            self.frames.append((ts, fp))

    def start(self) -> None:
        self._running = True
        self.cdp.on("Page.screencastFrame", self._on_frame)
        self.cdp.send(
            "Page.startScreencast",
            {
                "format": "jpeg",
                "quality": self.quality,
                "maxWidth": self.max_width,
                "maxHeight": self.max_height,
                "everyNthFrame": 1,
            },
        )

    def stop(self) -> list[tuple[float, Path]]:
        if self._running:
            self._running = False
            try:
                self.cdp.send("Page.stopScreencast")
            except Exception:
                pass
        with self._lock:
            return list(self.frames)


def resample_to_30fps(frames: list[tuple[float, Path]], clip_id: str, target_dur: float | None = None, fps: int = 30) -> int:
    """Resample timestamped CDP screencast frames to a steady 30fps JPEG sequence."""
    out_dir = FRAMES_DIR / clip_id
    if out_dir.exists():
        shutil.rmtree(out_dir, ignore_errors=True)
    out_dir.mkdir(parents=True, exist_ok=True)
    for old_f in out_dir.glob("*.jpg"):
        try:
            old_f.unlink()
        except OSError:
            pass
    if not frames:
        print(f"  [WARN] {clip_id}: 0 frames captured!")
        return 0

    t0 = frames[0][0]
    t_last = frames[-1][0]
    span = max(0.2, t_last - t0)
    dur = target_dur if target_dur is not None else span
    # Never stretch excessively if short
    total_out = max(1, int(round(min(span + 0.15, dur) * fps)))

    src_i = 0
    n_src = len(frames)
    for out_i in range(total_out):
        target_t = t0 + (out_i / fps)
        while src_i + 1 < n_src and frames[src_i + 1][0] <= target_t:
            src_i += 1
        shutil.copy2(frames[src_i][1], out_dir / f"{out_i + 1:04d}.jpg")

    first = out_dir / "0001.jpg"
    res = ""
    if first.exists():
        res = subprocess.check_output(
            ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(first)],
            text=True,
        ).strip()
    print(f"  [frames] {clip_id}: {n_src} raw -> {total_out} @ 30fps ({res}), span={span:.2f}s")
    return total_out


def record_clip(
    browser: Any,
    base_url: str,
    clip_id: str,
    viewport: dict[str, int],
    save_data: dict[str, Any],
    time_override: str,
    action_fn: Any,
    trim_start: float = 0.0,
    max_dur: float = 12.0,
    dsf: float = 2.0,
) -> None:
    vid_dir = RAW_VID_DIR / clip_id
    ctx = browser.new_context(
        viewport=viewport,
        device_scale_factor=dsf,
        locale="zh-TW",
    )
    page = ctx.new_page()
    inject_local_state(page, save_data, time_override=time_override)

    t0 = time.time()
    wait_stage_ready(page, base_url)
    load_elapsed = time.time() - t0
    print(f"  [rec] {clip_id}: loaded in {load_elapsed:.2f}s (dsf={dsf})")

    max_w = int(viewport["width"] * dsf)
    max_h = int(viewport["height"] * dsf)
    rec = ScreencastRecorder(page, vid_dir, quality=92, max_width=max_w, max_height=max_h)
    rec.start()
    page.wait_for_timeout(120)
    action_fn(page)
    page.wait_for_timeout(350)
    raw_frames = rec.stop()
    ctx.close()

    resample_to_30fps(raw_frames, clip_id, target_dur=max_dur)


# === Clip Actions ===
def act_probe(page: Page) -> None:
    page.wait_for_timeout(1600)


def click_visible(page: Page, selector: str, timeout: int = 3000) -> bool:
    loc = page.locator(f"{selector}:visible").first
    try:
        if loc.count() > 0 and loc.is_visible():
            loc.click(timeout=timeout)
            return True
    except Exception:
        pass
    return False


def ensure_mobile_dock_open(page: Page) -> None:
    if page.get_by_role("button", name="餵乾乾").count() > 0:
        if page.get_by_role("button", name="餵乾乾").first.is_visible():
            return
    toggle = page.locator("button", has_text="互動・選單").first
    if toggle.count() > 0 and toggle.is_visible():
        toggle.click()
        page.wait_for_timeout(320)


def act_mobile_pet(page: Page) -> None:
    # Let viewers admire the cozy room first
    page.wait_for_timeout(550)
    # Pet head & chin directly via RoomStage semantic hit-zone button (bursts hearts & purr bubbles!)
    head_btn = page.locator('button[aria-label="摸摸貓咪頭頂與下巴"]').first
    if head_btn.count() > 0:
        for _ in range(6):
            try:
                head_btn.click(force=True, timeout=2000)
            except Exception:
                pass
            page.wait_for_timeout(440)
    else:
        smooth_pet_cat(page, duration_s=2.6, zone="head")

    # Pet belly (Lv.5 unlocked belly trust!)
    belly_btn = page.locator('button[aria-label="摸摸貓咪肚子"]').first
    if belly_btn.count() > 0:
        for _ in range(3):
            try:
                belly_btn.click(force=True, timeout=2000)
            except Exception:
                pass
            page.wait_for_timeout(450)
    else:
        smooth_pet_cat(page, duration_s=1.4, zone="belly")

    # Open mobile dock -> tap quick feed -> immediately collapse dock so eating animation is unobstructed!
    ensure_mobile_dock_open(page)
    feed_btn = page.get_by_role("button", name="餵乾乾")
    if feed_btn.count() > 0:
        feed_btn.first.click()
        page.wait_for_timeout(120)
    hide_btn = page.locator('button:has-text("收合"):visible').first
    if hide_btn.count() > 0:
        try:
            hide_btn.click(timeout=1500)
        except Exception:
            pass
    page.wait_for_timeout(2400)


def play_toy_minigame_loop(page: Page, dur_s: float = 5.5) -> None:
    canvas = page.locator("canvas").first
    canvas.wait_for(state="visible", timeout=5000)
    box = canvas.bounding_box()
    if not box:
        page.wait_for_timeout(int(dur_s * 1000))
        return

    import math

    cx = box["x"] + box["width"] * 0.5
    cy = box["y"] + box["height"] * 0.52
    rx = box["width"] * 0.30
    ry = box["height"] * 0.25

    t_start = time.time()
    page.mouse.move(cx, cy)
    page.mouse.down()
    while time.time() - t_start < dur_s:
        e = time.time() - t_start
        # Figure-eight pattern so cat chases & triggers combo pounces!
        x = cx + rx * math.sin(e * 2.1)
        y = cy + ry * math.sin(e * 4.2) * 0.72
        page.mouse.move(x, y)
        page.wait_for_timeout(32)
    page.mouse.up()


def act_mobile_play(page: Page) -> None:
    page.wait_for_timeout(350)
    ensure_mobile_dock_open(page)
    play_btn = page.get_by_role("button", name="逗貓玩")
    if play_btn.count() > 0:
        play_btn.first.click()
        page.wait_for_timeout(550)
        start_btn = page.get_by_role("button", name="開始 30 秒追逐！")
        if start_btn.count() > 0:
            start_btn.first.click()
            page.wait_for_timeout(250)
            play_toy_minigame_loop(page, dur_s=5.0)
        # Close modal to show throw ball
        if not click_visible(page, 'button[aria-label*="關閉"]'):
            page.keyboard.press("Escape")
        page.wait_for_timeout(350)
    ensure_mobile_dock_open(page)
    ball_btn = page.get_by_role("button", name="丟球")
    if ball_btn.count() > 0:
        ball_btn.first.click()
    page.wait_for_timeout(1850)


def act_desktop_play(page: Page) -> None:
    page.wait_for_timeout(500)
    btn = page.get_by_role("button", name="逗貓棒遊戲")
    if btn.count() > 0:
        btn.first.click()
        page.wait_for_timeout(650)
        start_btn = page.get_by_role("button", name="開始 30 秒追逐！")
        if start_btn.count() > 0:
            start_btn.first.click()
            page.wait_for_timeout(350)
            play_toy_minigame_loop(page, dur_s=6.0)
        if not click_visible(page, 'button[aria-label*="關閉"]'):
            page.keyboard.press("Escape")
        page.wait_for_timeout(350)
    # Collapse sidebar for wide room view + throw ball
    click_visible(page, 'button[aria-label="收合側邊資訊欄"]')
    page.wait_for_timeout(300)
    ball_btn = page.get_by_role("button", name="丟球")
    if ball_btn.count() > 0:
        ball_btn.first.click()
    page.wait_for_timeout(1800)


def act_mobile_dress(page: Page) -> None:
    page.wait_for_timeout(300)
    ensure_mobile_dock_open(page)
    shop_btn = page.get_by_role("button", name="商店")
    if shop_btn.count() > 0:
        shop_btn.first.click()
        page.wait_for_timeout(450)
        acc_tab = page.get_by_role("button", name="🎀 時尚穿搭")
        if acc_tab.count() > 0:
            acc_tab.first.click()
            page.wait_for_timeout(450)

        # Equip straw-hat (head), bow-tie (neck), round-glasses (face)
        for idx, target_name in enumerate(["夏日編織小草帽", "英倫格紋蝴蝶結", "文青古銅圓框眼鏡"]):
            card = page.locator("div.rounded-2xl", has=page.locator(f"h3:has-text('{target_name}')")).first
            if card.count() > 0:
                card.scroll_into_view_if_needed()
                page.wait_for_timeout(220)
                wear_btn = card.get_by_role("button", name="立即穿戴")
                if wear_btn.count() > 0:
                    wear_btn.first.click()
                    page.wait_for_timeout(650)
        # Scroll back up briefly so fitting room mirror shows full combo clearly
        page.evaluate(
            """() => {
              const d = document.querySelector('[role="dialog"] .overflow-y-auto, [role="dialog"]');
              if (d) d.scrollTop = 0;
            }"""
        )
        page.wait_for_timeout(750)

        # Close shop to show dressed-up cat on full stage!
        if not click_visible(page, 'button[aria-label*="關閉"]'):
            page.keyboard.press("Escape")
        page.wait_for_timeout(250)
        # Hide dock so full dressed-up cat shines
        click_visible(page, 'button[aria-label*="收合"]')
        page.wait_for_timeout(2200)


def run_world_clip(
    browser: Any,
    base_url: str,
    clip_id: str,
    viewport: dict[str, int],
    collapse_sidebar: bool = False,
) -> None:
    """Stitch 4 authentic room+time+weather live sub-clips seamlessly into 1 frame sequence."""
    scenes = [
        ("warm-wood", "morning", "clear", True, ["straw-hat"], "orange", "布丁", 2.25),
        ("taiwan-retro", "afternoon", "rain", True, ["red-bandana"], "calico", "小花", 2.25),
        ("cat-cafe", "evening", "sakura", True, ["beret-hat", "bow-tie"], "tuxedo", "歐蕾", 2.25),
        ("sunlit-conservatory", "night", "fireflies", False, ["flower-wreath"], "black", "墨墨", 2.35),
    ]
    out_dir = FRAMES_DIR / clip_id
    if out_dir.exists():
        shutil.rmtree(out_dir, ignore_errors=True)
    out_dir.mkdir(parents=True, exist_ok=True)
    for old_f in out_dir.glob("*.jpg"):
        try:
            old_f.unlink()
        except OSError:
            pass

    global_frame = 1
    for idx, (room, tod, weather, lamp_on, eq, breed, name, seg_dur) in enumerate(scenes):
        sub_id = f"{clip_id}_s{idx}"
        save = make_golden_save(
            active_room=room,
            weather=weather,
            equipped=eq,
            active_breed=breed,
            active_name=name,
            lamp_on=lamp_on,
        )

        def sub_action(page: Page, dur: float = seg_dur) -> None:
            if collapse_sidebar:
                col_btn = page.locator('button[aria-label="收合側邊資訊欄"]')
                if col_btn.count() > 0:
                    col_btn.first.click()
                    page.wait_for_timeout(300)
            page.wait_for_timeout(int(dur * 1000))

        vid_dir = RAW_VID_DIR / sub_id
        dsf = 1.0 if collapse_sidebar else 2.0
        ctx = browser.new_context(
            viewport=viewport,
            device_scale_factor=dsf,
            locale="zh-TW",
        )
        page = ctx.new_page()
        inject_local_state(page, save, time_override=tod)
        wait_stage_ready(page, base_url)
        if collapse_sidebar:
            col_btn = page.locator('button[aria-label="收合側邊資訊欄"]')
            if col_btn.count() > 0:
                col_btn.first.click()
                page.wait_for_timeout(350)

        max_w = int(viewport["width"] * dsf)
        max_h = int(viewport["height"] * dsf)
        rec = ScreencastRecorder(page, vid_dir, quality=92, max_width=max_w, max_height=max_h)
        rec.start()
        page.wait_for_timeout(int(seg_dur * 1000))
        raw_frames = rec.stop()
        ctx.close()

        resample_to_30fps(raw_frames, sub_id, target_dur=seg_dur)
        sub_frames = sorted((FRAMES_DIR / sub_id).glob("*.jpg"))
        for f in sub_frames:
            shutil.copy2(f, out_dir / f"{global_frame:04d}.jpg")
            global_frame += 1
        shutil.rmtree(FRAMES_DIR / sub_id, ignore_errors=True)

    print(f"  [stitched] {clip_id}: {global_frame - 1} total frames")


def act_mobile_social(page: Page) -> None:
    page.wait_for_timeout(600)
    # 1. Take a live polaroid photo!
    cam_btn = page.locator('button[aria-label="拍一張拍立得"]').first
    if cam_btn.count() > 0:
        cam_btn.click()
        page.wait_for_timeout(3200)
    # Dismiss preview if visible
    click_visible(page, 'button[aria-label="關閉拍立得預覽"]')
    page.wait_for_timeout(300)

    # 2. Open FriendsModal -> enter NPC neighbor house
    friends_btn = page.locator('button[aria-label="貓友串門子"]').first
    if friends_btn.count() > 0:
        friends_btn.click()
        page.wait_for_timeout(850)
        visit_btn = page.locator("button", has_text="進去串門子").first
        if visit_btn.count() > 0:
            visit_btn.scroll_into_view_if_needed()
            page.wait_for_timeout(350)
            visit_btn.click()
            page.wait_for_timeout(1600)

    # 3. Send blessing paw print (+5 fish)
    bless_btn = page.locator("button", has_text="送零食留貓掌印").first
    if bless_btn.count() > 0:
        bless_btn.click()
        page.wait_for_timeout(750)
        preset_btn = page.locator("button", has_text="來串門子嚕貓囉").first
        if preset_btn.count() > 0:
            preset_btn.click()
            page.wait_for_timeout(1800)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--probe", action="store_true")
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--only", type=str, default="")
    args = parser.parse_args()

    RAW_VID_DIR.mkdir(parents=True, exist_ok=True)
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)

    server, port = start_static_server(DIST_DIR)
    base_url = f"http://127.0.0.1:{port}/"
    print(f"Serving dist/ at {base_url}")

    only_set = set(x.strip() for x in args.only.split(",") if x.strip())

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                channel="chrome",
                headless=True,
                args=[
                    "--disable-gpu-sandbox",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--no-sandbox",
                ],
            )

            if args.probe:
                record_clip(
                    browser,
                    base_url,
                    "probe_mobile",
                    MOBILE_VP,
                    make_golden_save(equipped=["straw-hat", "red-bandana"]),
                    "afternoon",
                    act_probe,
                    trim_start=0.6,
                    max_dur=1.5,
                )
            else:
                want = lambda name: args.all or (name in only_set)

                if want("mobile_pet"):
                    record_clip(
                        browser,
                        base_url,
                        "mobile_pet",
                        MOBILE_VP,
                        make_golden_save("warm-wood", "clear", []),
                        "afternoon",
                        act_mobile_pet,
                        max_dur=9.0,
                    )

                if want("mobile_play"):
                    record_clip(
                        browser,
                        base_url,
                        "mobile_play",
                        MOBILE_VP,
                        make_golden_save("warm-wood", "clear", ["red-bandana"]),
                        "afternoon",
                        act_mobile_play,
                        max_dur=9.5,
                    )

                if want("mobile_dress"):
                    record_clip(
                        browser,
                        base_url,
                        "mobile_dress",
                        MOBILE_VP,
                        make_golden_save("warm-wood", "clear", []),
                        "afternoon",
                        act_mobile_dress,
                        max_dur=9.0,
                    )

                if want("mobile_world"):
                    run_world_clip(browser, base_url, "mobile_world", MOBILE_VP, collapse_sidebar=False)

                if want("mobile_social"):
                    record_clip(
                        browser,
                        base_url,
                        "mobile_social",
                        MOBILE_VP,
                        make_golden_save("warm-wood", "clear", ["straw-hat", "gold-bell"]),
                        "afternoon",
                        act_mobile_social,
                        max_dur=10.5,
                    )

                if want("desktop_play"):
                    record_clip(
                        browser,
                        base_url,
                        "desktop_play",
                        DESKTOP_VP,
                        make_golden_save("warm-wood", "clear", ["red-bandana"]),
                        "afternoon",
                        act_desktop_play,
                        max_dur=9.5,
                        dsf=1.0,
                    )

                if want("desktop_world"):
                    run_world_clip(browser, base_url, "desktop_world", DESKTOP_VP, collapse_sidebar=True)

            browser.close()
    finally:
        server.shutdown()

    # Write frames_meta.json with exact counts for composer.html
    meta: dict[str, int] = {}
    for d in sorted(FRAMES_DIR.iterdir()):
        if d.is_dir() and d.name != "probe_mobile":
            meta[d.name] = len(list(d.glob("*.jpg")))
    meta_path = TMP_DIR / "frames_meta.json"
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Saved {meta_path}: {meta}")


if __name__ == "__main__":
    main()
