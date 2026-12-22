#!/usr/bin/env python3
"""
Synthesize an original 54.0s Japanese healing soundtrack + scene-synced SFX
for 《寵貓的日子 Neko Biyori》 Promo Video #1 (方案 1).

Outputs: promo-studio/.tmp/promo_audio.wav (44.1kHz, 16-bit PCM, stereo)
"""

from __future__ import annotations

import math
import os
import wave
import numpy as np

SR = 44100
DURATION = 54.0
N = int(SR * DURATION)

rng = np.random.default_rng(20261222)


def note_freq(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_stereo(mix_l: np.ndarray, mix_r: np.ndarray, start_s: float, mono: np.ndarray, gain: float = 1.0, pan: float = 0.0) -> None:
    """Mix mono signal at start_s with equal-power pan in [-1, 1]."""
    i0 = int(start_s * SR)
    if i0 >= N:
        return
    i1 = min(N, i0 + len(mono))
    seg = mono[: i1 - i0]
    angle = (pan + 1.0) * 0.25 * math.pi
    gl = gain * math.cos(angle)
    gr = gain * math.sin(angle)
    mix_l[i0:i1] += seg * gl
    mix_r[i0:i1] += seg * gr


def felt_piano_note(midi: float, dur: float, vel: float = 1.0) -> np.ndarray:
    """Warm, soft felt piano tone with gentle hammer thump and mellow overtones."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = note_freq(midi)
    # Soft pitch drift (imperceptible warmth)
    f_env = f * (1.0 + 0.0012 * np.exp(-t * 25.0))
    phase = 2.0 * math.pi * np.cumsum(f_env) / SR

    # Fundamental + muted harmonics (felt damps highs)
    sig = (
        1.00 * np.sin(phase) * np.exp(-t * 1.15)
        + 0.36 * np.sin(2.0 * phase + 0.15) * np.exp(-t * 2.1)
        + 0.13 * np.sin(3.0 * phase + 0.35) * np.exp(-t * 3.4)
        + 0.045 * np.sin(4.0 * phase + 0.7) * np.exp(-t * 5.2)
    )
    # Tiny soft felt hammer noise burst
    noise_len = min(n, int(0.032 * SR))
    hammer = rng.normal(0.0, 1.0, noise_len) * np.exp(-np.arange(noise_len) / (0.008 * SR))
    # One-pole lowpass for felt muffling
    for k in range(1, noise_len):
        hammer[k] = 0.78 * hammer[k - 1] + 0.22 * hammer[k]
    sig[:noise_len] += hammer * 0.08

    # Attack / release envelope
    att = np.minimum(1.0, t / 0.018)
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.08))
    return sig * att * rel * vel * 0.24


def music_box_note(midi: float, dur: float, vel: float = 1.0) -> np.ndarray:
    """Delicate crystal music-box / celesta chime."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = note_freq(midi)
    sig = (
        1.00 * np.sin(2.0 * math.pi * f * t) * np.exp(-t * 2.2)
        + 0.28 * np.sin(2.0 * math.pi * f * 2.0 * t + 0.2) * np.exp(-t * 3.8)
        + 0.12 * np.sin(2.0 * math.pi * f * 3.01 * t + 0.5) * np.exp(-t * 6.5)
        + 0.06 * np.sin(2.0 * math.pi * f * 5.4 * t) * np.exp(-t * 14.0)
    )
    att = np.minimum(1.0, t / 0.004)
    rel = np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.05))
    return sig * att * rel * vel * 0.16


def warm_pad_chord(midis: list[float], dur: float, vel: float = 1.0) -> np.ndarray:
    """Soft breathing sine-triangle pad chord."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    sig = np.zeros(n, dtype=np.float64)
    for idx, m in enumerate(midis):
        f = note_freq(m)
        det = 1.0 + (idx - 1.5) * 0.0014
        trem = 0.92 + 0.08 * np.sin(2.0 * math.pi * (0.28 + idx * 0.06) * t)
        tone = 0.78 * np.sin(2.0 * math.pi * f * det * t) + 0.22 * np.sin(2.0 * math.pi * f * 2.0 * t)
        sig += tone * trem
    sig /= max(1, len(midis))
    att = np.sin(np.minimum(1.0, t / 0.9) * math.pi * 0.5)
    rel = np.sin(np.minimum(1.0, np.maximum(0.0, (dur - t) / 1.1)) * math.pi * 0.5)
    return sig * att * rel * vel * 0.14


def simple_lowpass(x: np.ndarray, alpha: float = 0.18) -> np.ndarray:
    y = np.empty_like(x)
    prev = 0.0
    for i in range(len(x)):
        prev = prev + alpha * (x[i] - prev)
        y[i] = prev
    return y


def schroeder_reverb(l: np.ndarray, r: np.ndarray, wet: float = 0.26) -> tuple[np.ndarray, np.ndarray]:
    """Lightweight lush stereo reverb via parallel feedback delays."""
    out_l = np.zeros_like(l)
    out_r = np.zeros_like(r)
    delays_l = [1553, 2111, 2879, 3697]
    delays_r = [1667, 2239, 3011, 3847]
    decays = [0.46, 0.42, 0.37, 0.32]

    for d, g in zip(delays_l, decays):
        buf = np.zeros_like(l)
        buf[d:] = l[:-d] * g
        if 2 * d < len(l):
            buf[2 * d :] += l[: -2 * d] * (g * g * 0.72)
        if 3 * d < len(l):
            buf[3 * d :] += l[: -3 * d] * (g * g * g * 0.5)
        out_l += buf

    for d, g in zip(delays_r, decays):
        buf = np.zeros_like(r)
        buf[d:] = r[:-d] * g
        if 2 * d < len(r):
            buf[2 * d :] += r[: -2 * d] * (g * g * 0.72)
        if 3 * d < len(r):
            buf[3 * d :] += r[: -3 * d] * (g * g * g * 0.5)
        out_r += buf

    out_l = out_l * 0.38
    out_r = out_r * 0.38
    return (1.0 - wet * 0.35) * l + wet * out_l, (1.0 - wet * 0.35) * r + wet * out_r


# === SFX Generators ===
def sfx_cat_purr(dur: float = 2.6) -> np.ndarray:
    """Gentle warm cat purr (inhale/exhale breathing modulation)."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    breath = 0.45 + 0.55 * (0.5 - 0.5 * np.cos(2.0 * math.pi * 0.72 * t))
    mod = 0.55 + 0.45 * np.sin(2.0 * math.pi * 25.0 * t)
    hum = 0.65 * np.sin(2.0 * math.pi * 54.0 * t) + 0.35 * np.sin(2.0 * math.pi * 108.0 * t)
    rumble = simple_lowpass(rng.normal(0.0, 0.35, n), 0.08)
    env = np.minimum(1.0, t / 0.25) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.4))
    return (hum + rumble) * mod * breath * env * 0.17


def sfx_pop(pitch: float = 680.0) -> np.ndarray:
    n = int(0.11 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    f = pitch * (1.0 + 0.85 * np.exp(-t * 36.0))
    phase = 2.0 * math.pi * np.cumsum(f) / SR
    env = np.minimum(1.0, t / 0.005) * np.exp(-t * 28.0)
    return np.sin(phase) * env * 0.16


def sfx_coin_ding(base: float = 1046.5) -> np.ndarray:
    n = int(0.45 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    s1 = np.sin(2.0 * math.pi * base * t) * np.exp(-t * 9.0)
    s2_mask = np.maximum(0.0, t - 0.065)
    s2 = np.where(t >= 0.065, np.sin(2.0 * math.pi * base * 1.498 * s2_mask) * np.exp(-s2_mask * 7.5), 0.0)
    return (s1 * 0.7 + s2 * 0.8) * 0.12


def sfx_camera_shutter() -> np.ndarray:
    n = int(0.24 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    click1 = rng.normal(0.0, 1.0, n) * np.exp(-t * 95.0)
    click2_t = np.maximum(0.0, t - 0.055)
    click2 = np.where(t >= 0.055, rng.normal(0.0, 0.85, n) * np.exp(-click2_t * 75.0), 0.0)
    body = np.sin(2.0 * math.pi * 195.0 * t) * np.exp(-t * 45.0) * 0.35
    return (click1 * 0.55 + click2 * 0.45 + body) * 0.24


def sfx_doorbell() -> np.ndarray:
    """Gentle Japanese café / home doorway chime (G5 -> E5 -> C5)."""
    n = int(1.6 * SR)
    sig = np.zeros(n, dtype=np.float64)
    for start, midi in [(0.0, 79), (0.28, 76), (0.58, 72)]:
        tone = music_box_note(midi, 0.95, 0.95)
        i0 = int(start * SR)
        i1 = min(n, i0 + len(tone))
        sig[i0:i1] += tone[: i1 - i0]
    return sig * 0.75


def sfx_soft_rain(dur: float = 4.2) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float64) / SR
    # Pink-ish gentle rain outside the window
    white = rng.normal(0.0, 1.0, n)
    b0 = b1 = b2 = 0.0
    rain = np.empty(n, dtype=np.float64)
    for i in range(n):
        w = white[i]
        b0 = 0.996 * b0 + w * 0.032
        b1 = 0.982 * b1 + w * 0.038
        b2 = 0.945 * b2 + w * 0.052
        rain[i] = (b0 + b1 + b2 + w * 0.025) * 0.48
    fade = np.sin(np.minimum(1.0, t / 0.8) * math.pi * 0.5) * np.sin(
        np.minimum(1.0, np.maximum(0.0, (dur - t) / 1.0)) * math.pi * 0.5
    )
    return rain * fade * 0.14


def sfx_wind_chime() -> np.ndarray:
    n = int(1.3 * SR)
    sig = np.zeros(n, dtype=np.float64)
    for dt, midi in [(0.0, 88), (0.14, 91), (0.31, 96)]:
        tone = music_box_note(midi, 0.85, 0.65)
        i0 = int(dt * SR)
        i1 = min(n, i0 + len(tone))
        sig[i0:i1] += tone[: i1 - i0]
    return sig * 0.58


def main() -> None:
    mix_l = np.zeros(N, dtype=np.float64)
    mix_r = np.zeros(N, dtype=np.float64)

    # Cozy tempo: 92 BPM (~0.652s per beat, ~2.608s per bar)
    beat = 60.0 / 92.0
    bar = beat * 4.0

    # Warm C major / Ghibli-inspired progression cycling across 54s
    chords = [
        # (bass, [chord tones])
        (48, [60, 64, 67, 71]),  # Cmaj7
        (45, [57, 60, 64, 67]),  # Am7
        (41, [57, 60, 64, 69]),  # Fmaj7
        (43, [55, 59, 62, 67]),  # G6
        (52, [59, 62, 67, 71]),  # Em7
        (45, [57, 60, 64, 72]),  # Am7(addC)
        (50, [57, 60, 64, 69]),  # Dm9
        (43, [55, 59, 62, 69]),  # G9sus/G
    ]

    melody_patterns = [
        [(0.0, 76, 1.4), (1.5, 79, 0.8), (2.0, 81, 1.0), (3.0, 79, 1.2)],
        [(0.0, 76, 1.1), (1.0, 74, 0.9), (2.0, 72, 1.6)],
        [(0.0, 74, 1.2), (1.5, 76, 0.8), (2.0, 79, 1.0), (3.0, 76, 1.2)],
        [(0.0, 74, 1.8), (2.5, 72, 0.8), (3.0, 74, 1.0)],
        [(0.0, 76, 1.0), (1.0, 79, 1.0), (2.0, 84, 1.5), (3.5, 81, 0.8)],
        [(0.0, 79, 1.2), (1.5, 76, 0.8), (2.0, 74, 1.0), (3.0, 72, 1.1)],
        [(0.0, 74, 1.0), (1.0, 76, 1.0), (2.0, 79, 1.2), (3.0, 81, 1.0)],
        [(0.0, 79, 1.4), (2.0, 76, 0.9), (3.0, 74, 1.1)],
    ]

    # Build 20 bars (~52.17s) + warm final Cmaj9 chord tail
    total_bars = 19
    for b in range(total_bars):
        t0 = b * bar
        if t0 >= DURATION - 3.5:
            break
        bass, tones = chords[b % len(chords)]

        # Energy curve following our storyboard:
        # S1 intro gentle -> S2 cozy -> S3 playful lift -> S4 bright -> S5 dreamy -> S6 warm -> S7 resolved
        if t0 < 4.5:
            energy = 0.72
        elif t0 < 12.5:
            energy = 0.84
        elif t0 < 20.5:
            energy = 1.02
        elif t0 < 28.0:
            energy = 0.95
        elif t0 < 36.5:
            energy = 0.86
        elif t0 < 45.5:
            energy = 0.92
        else:
            energy = 0.78

        # Pad warmth
        pad = warm_pad_chord([m - 12 for m in tones[:3]] + [tones[0]], bar + 0.9, 0.68 * energy)
        add_stereo(mix_l, mix_r, t0, pad, gain=0.92, pan=0.0)

        # Felt piano bass + gentle arpeggio
        bass_note = felt_piano_note(bass, bar + 0.6, 0.92 * energy)
        add_stereo(mix_l, mix_r, t0, bass_note, gain=0.88, pan=-0.18)

        arp_steps = [0, 1, 2, 3, 2, 1, 2, 3] if 12.0 <= t0 < 28.0 else [0, 1, 2, 3]
        step_dur = bar / len(arp_steps)
        for s_idx, tone_idx in enumerate(arp_steps):
            nt = t0 + s_idx * step_dur
            if nt >= DURATION - 2.6:
                continue
            pan = -0.35 + 0.7 * (s_idx / max(1, len(arp_steps) - 1))
            p_note = felt_piano_note(tones[tone_idx], 1.75, (0.58 if s_idx > 0 else 0.72) * energy)
            add_stereo(mix_l, mix_r, nt, p_note, gain=0.76, pan=pan)

        # Crystal music box melody
        if b >= 1:
            pat = melody_patterns[b % len(melody_patterns)]
            for beat_off, midi, d_beats in pat:
                nt = t0 + beat_off * beat
                if nt >= DURATION - 3.0:
                    continue
                mbox = music_box_note(midi, max(1.1, d_beats * beat + 0.7), 0.85 * energy)
                add_stereo(mix_l, mix_r, nt, mbox, gain=0.86, pan=0.22)
                # Subtle octave sparkle during S3 playful & S4 dress-up
                if 12.5 <= nt < 28.0 and d_beats >= 1.0:
                    sp = music_box_note(midi + 12, 1.0, 0.35)
                    add_stereo(mix_l, mix_r, nt + 0.02, sp, gain=0.55, pan=-0.28)

    # Final warm Cmaj9 ending chord at 46.8s & 49.4s
    for start_t, notes, g in [
        (46.8, [48, 60, 64, 67, 71, 74], 0.92),
        (49.2, [60, 67, 71, 74, 76], 0.78),
    ]:
        pad = warm_pad_chord([48, 55, 60, 64, 71, 74], DURATION - start_t, 0.78)
        add_stereo(mix_l, mix_r, start_t, pad, gain=0.82 * g, pan=0.0)
        for idx, m in enumerate(notes):
            nt = start_t + idx * 0.085
            tone = felt_piano_note(m, DURATION - nt + 0.2, 0.78 * g)
            add_stereo(mix_l, mix_r, nt, tone, gain=0.88, pan=-0.3 + idx * 0.12)
        chime = music_box_note(84, 3.6, 0.85 * g)
        add_stereo(mix_l, mix_r, start_t + 0.55, chime, gain=0.72, pan=0.2)

    # Lush gentle room reverb on music bed
    mix_l, mix_r = schroeder_reverb(mix_l, mix_r, wet=0.27)

    # === Scene-Synced SFX ===
    # S1 Intro gentle sparkle
    add_stereo(mix_l, mix_r, 0.35, sfx_wind_chime(), gain=0.65, pan=0.1)

    # S2 Petting & purring (4.5 - 12.5s)
    add_stereo(mix_l, mix_r, 5.2, sfx_cat_purr(2.7), gain=1.0, pan=-0.05)
    add_stereo(mix_l, mix_r, 8.6, sfx_cat_purr(2.4), gain=0.92, pan=0.05)
    add_stereo(mix_l, mix_r, 6.0, sfx_pop(640), gain=0.55, pan=-0.2)
    add_stereo(mix_l, mix_r, 7.6, sfx_pop(760), gain=0.52, pan=0.2)
    add_stereo(mix_l, mix_r, 10.6, sfx_coin_ding(987.77), gain=0.58, pan=0.0)

    # S3 Toy Minigame combos (12.5 - 20.5s)
    for dt, p in [(14.0, 680), (15.1, 760), (16.2, 840), (17.3, 920), (18.9, 700)]:
        add_stereo(mix_l, mix_r, dt, sfx_pop(p), gain=0.72, pan=0.18 if int(dt * 10) % 2 else -0.18)
    add_stereo(mix_l, mix_r, 17.8, sfx_coin_ding(1046.5), gain=0.7, pan=0.1)

    # S4 Dress-up pops (20.5 - 28.0s)
    for dt, p in [(22.0, 620), (23.3, 710), (24.6, 800), (25.8, 880)]:
        add_stereo(mix_l, mix_r, dt, sfx_pop(p), gain=0.68, pan=0.08)
    add_stereo(mix_l, mix_r, 26.2, sfx_coin_ding(1174.66), gain=0.62, pan=-0.1)

    # S5 Room & weather transitions (28.0 - 36.5s)
    add_stereo(mix_l, mix_r, 28.3, sfx_wind_chime(), gain=0.55, pan=-0.15)
    add_stereo(mix_l, mix_r, 30.1, sfx_soft_rain(3.6), gain=0.85, pan=0.0)
    add_stereo(mix_l, mix_r, 32.3, sfx_pop(650), gain=0.5, pan=-0.1)
    add_stereo(mix_l, mix_r, 34.4, sfx_wind_chime(), gain=0.6, pan=0.2)

    # S6 Polaroid shutter + Neighbor doorway chime (36.5 - 45.5s)
    add_stereo(mix_l, mix_r, 37.9, sfx_camera_shutter(), gain=0.92, pan=0.0)
    add_stereo(mix_l, mix_r, 41.2, sfx_doorbell(), gain=0.78, pan=0.12)
    add_stereo(mix_l, mix_r, 43.4, sfx_coin_ding(1046.5), gain=0.68, pan=-0.08)

    # S7 End card gentle chime
    add_stereo(mix_l, mix_r, 45.9, sfx_wind_chime(), gain=0.58, pan=0.0)

    # Master gentle fade-in (0.4s) & fade-out (2.6s)
    t_all = np.arange(N, dtype=np.float64) / SR
    fade_in = np.minimum(1.0, t_all / 0.4)
    fade_out = np.minimum(1.0, np.maximum(0.0, (DURATION - t_all) / 2.6)) ** 1.35
    master_env = fade_in * fade_out
    mix_l *= master_env
    mix_r *= master_env

    # Soft limiter & normalize peak to -1.5 dBFS (~0.84)
    stereo = np.stack([mix_l, mix_r], axis=1)
    stereo = np.tanh(stereo * 1.15) / math.tanh(1.15)
    peak = float(np.max(np.abs(stereo)))
    if peak > 0:
        stereo *= 0.84 / peak

    out_dir = os.path.join(os.getcwd(), "promo-studio", ".tmp")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "promo_audio.wav")

    pcm = np.clip(stereo * 32767.0, -32767, 32767).astype(np.int16)
    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())

    print(f"Audio generated: {out_path} ({os.path.getsize(out_path)} bytes), peak={peak:.3f}")


if __name__ == "__main__":
    main()
