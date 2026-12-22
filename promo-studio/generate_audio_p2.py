#!/usr/bin/env python3
"""
Synthesize an original 54.0s Japanese storybook cinematic soundtrack + scene-synced SFX
for 《寵貓的日子 Neko Biyori》 Promo Video #2 (方案 2：2.5D Motion Graphics).

Instrumentation:
  - Warm nylon acoustic guitar fingerpicking arpeggios
  - Soft felt piano melody
  - Lush cello / warm string pad swells
  - Crystal music-box high sparkles
  - Scene-synced foley: morning breeze & gentle birdsong (M1), wooden chimes (M2),
    warm cat purr (M3), soft rain & sakura windchime (M4), polaroid shutter & paper whoosh (M5)

Outputs: promo-studio/.tmp/promo2_audio.wav (44.1kHz, 16-bit PCM, stereo)
"""

from __future__ import annotations

import math
import os
import wave
import numpy as np

SR = 44100
DURATION = 54.0
N = int(SR * DURATION)

rng = np.random.default_rng(20261223)


def note_freq(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_stereo(
    mix_l: np.ndarray,
    mix_r: np.ndarray,
    start_s: float,
    mono: np.ndarray,
    gain: float = 1.0,
    pan: float = 0.0,
) -> None:
    i0 = int(start_s * SR)
    if i0 >= N or i0 < 0:
        return
    i1 = min(N, i0 + len(mono))
    seg = mono[: i1 - i0]
    angle = (pan + 1.0) * 0.25 * math.pi
    mix_l[i0:i1] += seg * (gain * math.cos(angle))
    mix_r[i0:i1] += seg * (gain * math.sin(angle))


def simple_lowpass(x: np.ndarray, alpha: float = 0.16) -> np.ndarray:
    y = np.empty_like(x)
    prev = 0.0
    for i in range(len(x)):
        prev += alpha * (x[i] - prev)
        y[i] = prev
    return y


def nylon_guitar_note(midi: float, dur: float = 2.4, vel: float = 1.0) -> np.ndarray:
    """Warm plucked nylon acoustic guitar tone."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = note_freq(midi)
    # Subtle plucked pitch bend settling
    f_env = f * (1.0 + 0.0028 * np.exp(-t * 32.0))
    phase = 2.0 * math.pi * np.cumsum(f_env) / SR
    sig = (
        1.00 * np.sin(phase) * np.exp(-t * 1.45)
        + 0.42 * np.sin(2.0 * phase + 0.25) * np.exp(-t * 2.55)
        + 0.20 * np.sin(3.0 * phase + 0.6) * np.exp(-t * 4.2)
        + 0.09 * np.sin(4.0 * phase + 1.1) * np.exp(-t * 6.5)
        + 0.03 * np.sin(5.0 * phase) * np.exp(-t * 10.0)
    )
    pluck_len = min(n, int(0.02 * SR))
    pluck = rng.normal(0.0, 1.0, pluck_len) * np.exp(-np.arange(pluck_len) / (0.005 * SR))
    pluck = simple_lowpass(pluck, 0.25)
    sig[:pluck_len] += pluck * 0.14
    att = np.minimum(1.0, t / 0.009)
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.08))
    return sig * att * rel * vel * 0.21


def felt_piano_note(midi: float, dur: float, vel: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = note_freq(midi)
    phase = 2.0 * math.pi * f * t
    sig = (
        1.00 * np.sin(phase) * np.exp(-t * 1.08)
        + 0.34 * np.sin(2.0 * phase + 0.12) * np.exp(-t * 2.0)
        + 0.11 * np.sin(3.0 * phase + 0.3) * np.exp(-t * 3.3)
        + 0.04 * np.sin(4.0 * phase + 0.6) * np.exp(-t * 5.0)
    )
    h_len = min(n, int(0.028 * SR))
    hammer = simple_lowpass(rng.normal(0.0, 1.0, h_len) * np.exp(-np.arange(h_len) / (0.007 * SR)), 0.22)
    sig[:h_len] += hammer * 0.075
    att = np.minimum(1.0, t / 0.016)
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.09))
    return sig * att * rel * vel * 0.25


def string_swell(midis: list[float], dur: float, vel: float = 1.0) -> np.ndarray:
    """Lush warm cello/string ensemble swell."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    for idx, m in enumerate(midis):
        f = note_freq(m)
        vib = 1.0 + 0.0022 * np.sin(2.0 * math.pi * (4.6 + idx * 0.2) * t) * np.minimum(1.0, t / 1.0)
        phase = 2.0 * math.pi * np.cumsum(f * vib) / SR
        voice = (
            0.70 * np.sin(phase)
            + 0.26 * np.sin(2.0 * phase + 0.3)
            + 0.10 * np.sin(3.0 * phase + 0.7)
            + 0.04 * np.sin(4.0 * phase)
        )
        sig += voice
    sig /= max(1, len(midis))
    att = np.sin(np.minimum(1.0, t / 1.05) * math.pi * 0.5)
    rel = np.sin(np.minimum(1.0, np.maximum(0.0, (dur - t) / 1.15)) * math.pi * 0.5)
    return sig * att * rel * vel * 0.15


def music_box_sparkle(midi: float, dur: float = 1.7, vel: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = note_freq(midi)
    sig = (
        1.00 * np.sin(2.0 * math.pi * f * t) * np.exp(-t * 2.4)
        + 0.26 * np.sin(2.0 * math.pi * f * 2.0 * t + 0.2) * np.exp(-t * 4.2)
        + 0.10 * np.sin(2.0 * math.pi * f * 3.01 * t) * np.exp(-t * 7.2)
    )
    att = np.minimum(1.0, t / 0.004)
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.05))
    return sig * att * rel * vel * 0.14


def schroeder_reverb(l: np.ndarray, r: np.ndarray, wet: float = 0.29) -> tuple[np.ndarray, np.ndarray]:
    out_l = np.zeros_like(l)
    out_r = np.zeros_like(r)
    for d, g in zip([1721, 2347, 3119, 3989], [0.48, 0.43, 0.38, 0.33]):
        buf = np.zeros_like(l)
        buf[d:] = l[:-d] * g
        if 2 * d < len(l):
            buf[2 * d :] += l[: -2 * d] * (g * g * 0.72)
        if 3 * d < len(l):
            buf[3 * d :] += l[: -3 * d] * (g * g * g * 0.5)
        out_l += buf
    for d, g in zip([1861, 2473, 3299, 4157], [0.48, 0.43, 0.38, 0.33]):
        buf = np.zeros_like(r)
        buf[d:] = r[:-d] * g
        if 2 * d < len(r):
            buf[2 * d :] += r[: -2 * d] * (g * g * 0.72)
        if 3 * d < len(r):
            buf[3 * d :] += r[: -3 * d] * (g * g * g * 0.5)
        out_r += buf
    out_l *= 0.36
    out_r *= 0.36
    return (1.0 - wet * 0.32) * l + wet * out_l, (1.0 - wet * 0.32) * r + wet * out_r


# === SFX ===
def sfx_morning_bird(start_freq: float = 2150.0) -> np.ndarray:
    """Gentle distant morning sparrow chirp."""
    dur = 0.38
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    for t0, f0, f1, d in [(0.0, start_freq, start_freq * 1.28, 0.095), (0.14, start_freq * 1.06, start_freq * 1.38, 0.115)]:
        m = (t >= t0) & (t < t0 + d)
        lt = t[m] - t0
        p = lt / d
        f = f0 + (f1 - f0) * np.sin(p * math.pi * 0.7)
        ph = 2.0 * math.pi * np.cumsum(f) / SR
        env = np.sin(p * math.pi) ** 1.4
        sig[m] += np.sin(ph) * env * 0.045
    return sig


def sfx_soft_breeze(dur: float = 4.6) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    noise = simple_lowpass(rng.normal(0.0, 1.0, n), 0.045)
    swell = 0.55 + 0.45 * np.sin(2.0 * math.pi * 0.35 * t)
    env = np.sin(np.minimum(1.0, t / 1.1) * math.pi * 0.5) * np.sin(
        np.minimum(1.0, np.maximum(0.0, (dur - t) / 1.2)) * math.pi * 0.5
    )
    return noise * swell * env * 0.18


def sfx_wood_chime(midi: float = 84.0) -> np.ndarray:
    n = int(0.42 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = note_freq(midi)
    sig = (np.sin(2.0 * math.pi * f * t) + 0.25 * np.sin(2.0 * math.pi * f * 2.75 * t)) * np.exp(-t * 11.5)
    return sig * np.minimum(1.0, t / 0.004) * 0.085


def sfx_cat_purr(dur: float = 2.6) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    breath = 0.42 + 0.58 * (0.5 - 0.5 * np.cos(2.0 * math.pi * 0.7 * t))
    mod = 0.55 + 0.45 * np.sin(2.0 * math.pi * 25.0 * t)
    hum = 0.65 * np.sin(2.0 * math.pi * 54.0 * t) + 0.35 * np.sin(2.0 * math.pi * 108.0 * t)
    rumble = simple_lowpass(rng.normal(0.0, 0.32, n), 0.08)
    env = np.minimum(1.0, t / 0.3) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.45))
    return (hum + rumble) * mod * breath * env * 0.17


def sfx_soft_rain(dur: float = 3.2) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    white = rng.normal(0.0, 1.0, n)
    b0 = b1 = b2 = 0.0
    rain = np.empty(n, dtype=np.float64)
    for i in range(n):
        w = white[i]
        b0 = 0.996 * b0 + w * 0.030
        b1 = 0.982 * b1 + w * 0.036
        b2 = 0.945 * b2 + w * 0.050
        rain[i] = (b0 + b1 + b2 + w * 0.022) * 0.46
    env = np.sin(np.minimum(1.0, t / 0.6) * math.pi * 0.5) * np.sin(
        np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.8)) * math.pi * 0.5
    )
    return rain * env * 0.16


def sfx_sakura_windchime() -> np.ndarray:
    n = int(1.5 * SR)
    sig = np.zeros(n, dtype=np.float64)
    for dt, m in [(0.0, 88), (0.13, 93), (0.28, 95), (0.46, 100)]:
        tone = music_box_sparkle(m, 0.95, 0.58)
        i0 = int(dt * SR)
        i1 = min(n, i0 + len(tone))
        sig[i0:i1] += tone[: i1 - i0]
    return sig * 0.65


def sfx_polaroid_shutter() -> np.ndarray:
    n = int(0.24 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    c1 = rng.normal(0.0, 1.0, n) * np.exp(-t * 95.0)
    t2 = np.maximum(0.0, t - 0.052)
    c2 = np.where(t >= 0.052, rng.normal(0.0, 0.8, n) * np.exp(-t2 * 78.0), 0.0)
    body = np.sin(2.0 * math.pi * 190.0 * t) * np.exp(-t * 46.0) * 0.3
    return (c1 * 0.55 + c2 * 0.45 + body) * 0.21


def sfx_paper_whoosh() -> np.ndarray:
    n = int(0.32 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    noise = simple_lowpass(rng.normal(0.0, 1.0, n), 0.14)
    env = np.sin(np.minimum(1.0, t / 0.32) * math.pi) ** 1.7
    return noise * env * 0.13


def main() -> None:
    mix_l = np.zeros(N, dtype=np.float64)
    mix_r = np.zeros(N, dtype=np.float64)

    # Warm storybook waltz/ballad feel: 84 BPM (bar = 2.857s)
    beat = 60.0 / 84.0
    bar = beat * 4.0

    # F major -> C major lyrical progression (nostalgic Ghibli storybook feel!)
    progression = [
        # (guitar_bass, guitar_arp, string_chord, melody)
        (48, [55, 60, 64, 67], [48, 60, 64, 71], [(0.0, 76, 1.6), (2.0, 79, 1.2), (3.0, 81, 0.9)]),  # Cmaj7
        (45, [52, 57, 60, 64], [45, 57, 60, 67], [(0.0, 79, 1.1), (1.0, 76, 1.0), (2.0, 72, 1.8)]),  # Am7
        (41, [48, 57, 60, 64], [41, 53, 57, 64], [(0.0, 74, 1.4), (1.5, 76, 0.9), (2.5, 79, 1.2)]),  # Fmaj7
        (43, [50, 55, 59, 62], [43, 55, 59, 67], [(0.0, 74, 1.8), (2.0, 72, 1.0), (3.0, 74, 1.0)]),  # G6
        (40, [52, 55, 59, 62], [40, 52, 59, 64], [(0.0, 76, 1.2), (1.0, 79, 1.0), (2.0, 83, 1.6)]),  # Em7
        (45, [52, 57, 60, 67], [45, 57, 60, 64], [(0.0, 81, 1.3), (1.5, 79, 0.9), (2.5, 76, 1.4)]),  # Am7
        (50, [53, 57, 60, 64], [50, 57, 60, 69], [(0.0, 74, 1.1), (1.0, 77, 1.0), (2.0, 79, 1.5)]),  # Dm9
        (43, [50, 55, 60, 65], [43, 55, 60, 67], [(0.0, 79, 1.5), (2.0, 76, 1.0), (3.0, 74, 1.0)]),  # G11->G
    ]

    num_bars = 17  # 17 * 2.857s = 48.57s, followed by Fmaj7 -> Cmaj9 warm ending cadence
    for b in range(num_bars):
        t0 = b * bar
        if t0 >= 47.0:
            break
        bass, arp, str_ch, mel = progression[b % len(progression)]

        # Emotional energy arc across M1..M6
        if t0 < 5.5:
            e = 0.72
        elif t0 < 17.5:
            e = 0.88
        elif t0 < 25.0:
            e = 1.02  # emotional growth swell!
        elif t0 < 36.0:
            e = 0.95  # scenic four-rooms wonder
        elif t0 < 45.5:
            e = 0.92  # warm polaroid memories
        else:
            e = 0.78

        # Nylon acoustic guitar fingerpicking (gentle 8-note pattern per bar)
        pattern = [bass, arp[1], arp[2], arp[3], arp[0], arp[2], arp[1], arp[3]]
        step = bar / 8.0
        for idx, m in enumerate(pattern):
            nt = t0 + idx * step
            if nt >= 47.2:
                break
            g_vel = (0.85 if idx == 0 else 0.56) * e
            pan = -0.32 + 0.14 * (idx % 4)
            add_stereo(mix_l, mix_r, nt, nylon_guitar_note(m, 2.3, g_vel), gain=0.88, pan=pan)

        # Warm cello/string swell (enters gently from bar 1, blooms during M3 growth!)
        if b >= 1:
            s_vel = (0.82 if 17.5 <= t0 < 36.0 else 0.52) * e
            add_stereo(mix_l, mix_r, t0, string_swell(str_ch, bar + 0.8, s_vel), gain=0.86, pan=0.0)

        # Soft felt piano melody
        if b >= 1:
            for b_off, midi, d_beats in mel:
                nt = t0 + b_off * beat
                if nt >= 46.8:
                    continue
                add_stereo(
                    mix_l,
                    mix_r,
                    nt,
                    felt_piano_note(midi, max(1.2, d_beats * beat + 0.85), 0.88 * e),
                    gain=0.92,
                    pan=0.14,
                )
                # Music-box sparkle accent in M2 & M4
                if (5.5 <= nt < 17.5 or 25.0 <= nt < 36.0) and d_beats >= 1.2:
                    add_stereo(
                        mix_l,
                        mix_r,
                        nt + 0.03,
                        music_box_sparkle(midi + 12, 1.5, 0.42),
                        gain=0.58,
                        pan=0.35,
                    )

    # Final storybook cadence: Fmaj7 (46.8s) -> Cmaj9 (49.3s) fading warmly to 54.0s
    add_stereo(mix_l, mix_r, 46.6, string_swell([41, 53, 57, 64], 3.4, 0.72), gain=0.85, pan=0.0)
    for idx, m in enumerate([41, 53, 57, 60, 64, 69]):
        add_stereo(mix_l, mix_r, 46.6 + idx * 0.09, nylon_guitar_note(m, 3.2, 0.68), gain=0.84, pan=-0.28 + idx * 0.1)

    add_stereo(mix_l, mix_r, 49.0, string_swell([48, 55, 60, 64, 71, 74], 5.0, 0.82), gain=0.86, pan=0.0)
    for idx, m in enumerate([48, 55, 60, 64, 67, 71, 74]):
        add_stereo(mix_l, mix_r, 49.0 + idx * 0.095, felt_piano_note(m, 5.0 - idx * 0.1, 0.76), gain=0.90, pan=-0.3 + idx * 0.1)
    add_stereo(mix_l, mix_r, 49.75, music_box_sparkle(84, 3.6, 0.70), gain=0.72, pan=0.22)

    mix_l, mix_r = schroeder_reverb(mix_l, mix_r, wet=0.29)

    # === Scene-Synced SFX ===
    # M1 Morning breeze & birdsong (0.0 - 5.5s)
    add_stereo(mix_l, mix_r, 0.05, sfx_soft_breeze(4.8), gain=0.82, pan=0.0)
    add_stereo(mix_l, mix_r, 0.65, sfx_morning_bird(2120.0), gain=0.85, pan=-0.28)
    add_stereo(mix_l, mix_r, 2.35, sfx_morning_bird(2360.0), gain=0.68, pan=0.32)

    # M2 7 Cat Breed transitions (5.5 - 17.5s, every 1.714s)
    chime_scale = [76, 79, 81, 83, 84, 86, 88]
    for i in range(7):
        ct = 5.55 + i * (12.0 / 7.0)
        add_stereo(mix_l, mix_r, ct, sfx_wood_chime(chime_scale[i]), gain=0.75, pan=-0.2 + i * 0.065)

    # M3 Growth & purring warmth (17.5 - 25.0s)
    add_stereo(mix_l, mix_r, 18.4, sfx_cat_purr(2.7), gain=1.0, pan=-0.1)
    add_stereo(mix_l, mix_r, 21.6, sfx_cat_purr(2.6), gain=0.92, pan=0.1)

    # M4 Four rooms & weather (25.0 - 36.0s)
    add_stereo(mix_l, mix_r, 25.1, sfx_morning_bird(2240.0), gain=0.62, pan=-0.25)
    add_stereo(mix_l, mix_r, 27.65, sfx_soft_rain(3.15), gain=0.95, pan=0.0)
    add_stereo(mix_l, mix_r, 30.55, sfx_sakura_windchime(), gain=0.75, pan=0.18)
    add_stereo(mix_l, mix_r, 33.35, sfx_wood_chime(88.0), gain=0.65, pan=-0.15)

    # M5 Polaroid shutters & paper whooshes (36.0 - 45.5s)
    for dt, pan in [(36.55, -0.22), (38.35, 0.22), (40.15, -0.18), (41.95, 0.18)]:
        add_stereo(mix_l, mix_r, dt - 0.08, sfx_paper_whoosh(), gain=0.78, pan=pan)
        add_stereo(mix_l, mix_r, dt, sfx_polaroid_shutter(), gain=0.82, pan=pan)

    # M6 End card gentle windchime
    add_stereo(mix_l, mix_r, 45.85, sfx_sakura_windchime(), gain=0.58, pan=0.0)

    # Master gentle fade-in (0.45s) & fade-out (2.8s)
    t_all = np.arange(N, dtype=np.float64) / SR
    env = np.minimum(1.0, t_all / 0.45) * (np.minimum(1.0, np.maximum(0.0, (DURATION - t_all) / 2.8)) ** 1.35)
    mix_l *= env
    mix_r *= env

    stereo = np.stack([mix_l, mix_r], axis=1)
    stereo = np.tanh(stereo * 1.15) / math.tanh(1.15)
    peak = float(np.max(np.abs(stereo)))
    if peak > 0:
        stereo *= 0.84 / peak

    out_dir = os.path.join(os.getcwd(), "promo-studio", ".tmp")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "promo2_audio.wav")

    pcm = np.clip(stereo * 32767.0, -32767, 32767).astype(np.int16)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    print(f"Promo2 audio generated: {out_path} ({os.path.getsize(out_path)} bytes), peak={peak:.3f}")


if __name__ == "__main__":
    main()
