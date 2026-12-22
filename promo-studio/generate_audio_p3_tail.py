#!/usr/bin/env python3
"""
Synthesize 20.6s same-key (C major, 76 BPM) felt-piano + harp tail soundtrack
for Promo Video #3 Part B (實機高光串剪 + 手工立體書結尾 CTA).

Designed to crossfade seamlessly (d=0.6s) after the 32.6s 3D pop-up book Part A!
Total final duration = 32.6 + 20.0 - 0.6 = 52.0s.

Outputs: promo-studio/.tmp/p3_tail_audio.wav (48kHz, 16-bit PCM, stereo)
"""

from __future__ import annotations

import math
import os
import wave
import numpy as np

SR = 48000
DURATION = 20.6
N = int(SR * DURATION)

rng = np.random.default_rng(20261224)


def note_freq(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_stereo(mix_l: np.ndarray, mix_r: np.ndarray, start_s: float, mono: np.ndarray, gain: float = 1.0, pan: float = 0.0) -> None:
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


def felt_piano_note(midi: float, dur: float, vel: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = note_freq(midi)
    phase = 2.0 * math.pi * f * t
    sig = (
        1.00 * np.sin(phase) * np.exp(-t * 1.1)
        + 0.34 * np.sin(2.0 * phase + 0.12) * np.exp(-t * 2.05)
        + 0.12 * np.sin(3.0 * phase + 0.32) * np.exp(-t * 3.4)
        + 0.04 * np.sin(4.0 * phase + 0.65) * np.exp(-t * 5.2)
    )
    h_len = min(n, int(0.028 * SR))
    hammer = simple_lowpass(rng.normal(0.0, 1.0, h_len) * np.exp(-np.arange(h_len) / (0.007 * SR)), 0.22)
    sig[:h_len] += hammer * 0.075
    att = np.minimum(1.0, t / 0.016)
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.09))
    return sig * att * rel * vel * 0.26


def harp_pluck(midi: float, dur: float = 1.9, vel: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = note_freq(midi)
    sig = (
        1.00 * np.sin(2.0 * math.pi * f * t) * np.exp(-t * 2.0)
        + 0.32 * np.sin(2.0 * math.pi * f * 2.0 * t + 0.18) * np.exp(-t * 3.6)
        + 0.10 * np.sin(2.0 * math.pi * f * 3.0 * t) * np.exp(-t * 6.0)
    )
    att = np.minimum(1.0, t / 0.006)
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.06))
    return sig * att * rel * vel * 0.17


def warm_pad(midis: list[float], dur: float, vel: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    for idx, m in enumerate(midis):
        f = note_freq(m)
        sig += 0.78 * np.sin(2.0 * math.pi * f * t) + 0.22 * np.sin(2.0 * math.pi * f * 2.0 * t)
    sig /= max(1, len(midis))
    att = np.sin(np.minimum(1.0, t / 0.85) * math.pi * 0.5)
    rel = np.sin(np.minimum(1.0, np.maximum(0.0, (dur - t) / 1.1)) * math.pi * 0.5)
    return sig * att * rel * vel * 0.14


def schroeder_reverb(l: np.ndarray, r: np.ndarray, wet: float = 0.29) -> tuple[np.ndarray, np.ndarray]:
    out_l = np.zeros_like(l)
    out_r = np.zeros_like(r)
    for d, g in zip([1873, 2551, 3389, 4337], [0.47, 0.42, 0.37, 0.32]):
        buf = np.zeros_like(l)
        buf[d:] = l[:-d] * g
        if 2 * d < len(l):
            buf[2 * d :] += l[: -2 * d] * (g * g * 0.72)
        out_l += buf
    for d, g in zip([2011, 2693, 3541, 4513], [0.47, 0.42, 0.37, 0.32]):
        buf = np.zeros_like(r)
        buf[d:] = r[:-d] * g
        if 2 * d < len(r):
            buf[2 * d :] += r[: -2 * d] * (g * g * 0.72)
        out_r += buf
    out_l *= 0.38
    out_r *= 0.38
    return (1.0 - wet * 0.33) * l + wet * out_l, (1.0 - wet * 0.33) * r + wet * out_r


def sfx_paper_turn() -> np.ndarray:
    n = int(0.42 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    noise = simple_lowpass(rng.normal(0.0, 1.0, n), 0.12)
    env = np.sin(np.minimum(1.0, t / 0.42) * math.pi) ** 1.5
    return noise * env * 0.16


def sfx_purr(dur: float = 2.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    breath = 0.45 + 0.55 * (0.5 - 0.5 * np.cos(2.0 * math.pi * 0.72 * t))
    mod = 0.55 + 0.45 * np.sin(2.0 * math.pi * 25.0 * t)
    hum = 0.65 * np.sin(2.0 * math.pi * 54.0 * t) + 0.35 * np.sin(2.0 * math.pi * 108.0 * t)
    env = np.minimum(1.0, t / 0.25) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.35))
    return hum * mod * breath * env * 0.16


def sfx_pop(f0: float = 680.0) -> np.ndarray:
    n = int(0.11 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = f0 * (1.0 + 0.8 * np.exp(-t * 36.0))
    return np.sin(2.0 * math.pi * np.cumsum(f) / SR) * np.minimum(1.0, t / 0.005) * np.exp(-t * 28.0) * 0.15


def sfx_shutter() -> np.ndarray:
    n = int(0.24 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    c1 = rng.normal(0.0, 1.0, n) * np.exp(-t * 95.0)
    t2 = np.maximum(0.0, t - 0.055)
    c2 = np.where(t >= 0.055, rng.normal(0.0, 0.8, n) * np.exp(-t2 * 78.0), 0.0)
    return (c1 * 0.55 + c2 * 0.45) * 0.20


def main() -> None:
    mix_l = np.zeros(N, dtype=np.float64)
    mix_r = np.zeros(N, dtype=np.float64)

    beat = 60.0 / 76.0  # matches Part A popup-3d 76 BPM!
    bar = beat * 4.0    # ~3.158s

    # C major bright resolution progression across 20.6s
    bars = [
        (48, [60, 64, 67, 71], [(0.0, 76), (1.5, 79), (2.5, 81)]),  # Cmaj7
        (41, [53, 57, 60, 64], [(0.0, 79), (1.5, 76), (2.5, 74)]),  # Fmaj7
        (45, [57, 60, 64, 67], [(0.0, 76), (1.0, 79), (2.5, 84)]),  # Am7
        (43, [55, 59, 62, 67], [(0.0, 79), (1.5, 76), (2.5, 74)]),  # G6
    ]
    for b, (bass, chord, mel) in enumerate(bars):
        t0 = b * bar
        add_stereo(mix_l, mix_r, t0, warm_pad([m - 12 for m in chord], bar + 0.6, 0.65), gain=0.82, pan=0.0)
        add_stereo(mix_l, mix_r, t0, felt_piano_note(bass, bar + 0.5, 0.90), gain=0.90, pan=-0.18)
        for i, m in enumerate(chord):
            add_stereo(mix_l, mix_r, t0 + i * 0.08, felt_piano_note(m, 2.2, 0.62), gain=0.78, pan=-0.28 + i * 0.18)
        for i, m in enumerate(chord):
            add_stereo(mix_l, mix_r, t0 + (bar * 0.5) + i * 0.1, harp_pluck(m + 12, 1.6, 0.55), gain=0.68, pan=0.22 - i * 0.1)
        for bo, m in mel:
            add_stereo(mix_l, mix_r, t0 + bo * beat, felt_piano_note(m, 2.0, 0.92), gain=0.92, pan=0.14)

    # Final glowing Cmaj9 cadence for End Card CTA (12.8s -> 20.6s)
    add_stereo(mix_l, mix_r, 12.6, warm_pad([48, 55, 60, 64, 71, 74], 8.0, 0.78), gain=0.86, pan=0.0)
    for idx, m in enumerate([48, 55, 60, 64, 67, 71, 74]):
        add_stereo(mix_l, mix_r, 12.6 + idx * 0.095, felt_piano_note(m, 7.6 - idx * 0.12, 0.80), gain=0.92, pan=-0.3 + idx * 0.1)
    for idx, m in enumerate([72, 76, 79, 83, 86, 91]):
        add_stereo(mix_l, mix_r, 13.4 + idx * 0.11, harp_pluck(m, 3.6, 0.62), gain=0.74, pan=-0.22 + idx * 0.08)

    mix_l, mix_r = schroeder_reverb(mix_l, mix_r, wet=0.29)

    # Scene-synced subtle foley (Part B local seconds):
    # 0.2s paper turn transition from 3D book -> live app
    add_stereo(mix_l, mix_r, 0.2, sfx_paper_turn(), gain=0.9, pan=0.0)
    # 2.0s petting purr
    add_stereo(mix_l, mix_r, 2.0, sfx_purr(2.0), gain=0.95, pan=-0.05)
    # 4.3s toy pop
    add_stereo(mix_l, mix_r, 4.3, sfx_pop(740), gain=0.72, pan=0.1)
    add_stereo(mix_l, mix_r, 5.1, sfx_pop(840), gain=0.72, pan=-0.1)
    # 6.8s dress-up pop
    add_stereo(mix_l, mix_r, 6.8, sfx_pop(690), gain=0.68, pan=0.08)
    # 9.6s polaroid shutter
    add_stereo(mix_l, mix_r, 9.6, sfx_shutter(), gain=0.88, pan=0.0)
    # 11.5s paper turn into End Card CTA
    add_stereo(mix_l, mix_r, 11.5, sfx_paper_turn(), gain=0.85, pan=0.0)

    # Fade in 0.4s (crossfades with Part A), warm fade-out 2.8s
    t_all = np.arange(N, dtype=np.float64) / SR
    env = np.minimum(1.0, t_all / 0.4) * (np.minimum(1.0, np.maximum(0.0, (DURATION - t_all) / 2.8)) ** 1.35)
    mix_l *= env
    mix_r *= env

    stereo = np.stack([mix_l, mix_r], axis=1)
    stereo = np.tanh(stereo * 1.15) / math.tanh(1.15)
    peak = float(np.max(np.abs(stereo)))
    if peak > 0:
        stereo *= 0.84 / peak

    out_dir = os.path.join(os.getcwd(), "promo-studio", ".tmp")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "p3_tail_audio.wav")

    pcm = np.clip(stereo * 32767.0, -32767, 32767).astype(np.int16)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    print(f"Promo3 tail audio generated: {out_path} ({os.path.getsize(out_path)} bytes), peak={peak:.3f}")


if __name__ == "__main__":
    main()
