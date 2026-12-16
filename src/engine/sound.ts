import type { AmbientAudioMode } from '../data/types';

const MUTE_KEY = 'neko-biyori:muted';
const VIBRATE_KEY = 'neko-biyori:vibrate';
const AMBIENT_KEY = 'neko-biyori:ambient';

// Gentle Japanese pentatonic healing sequence (C5, D5, E5, G5, A5, C6, A5, G5, E5, D5)
const MUSICBOX_NOTES = [
  523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private vibrateEnabled = true;
  private ambientMode: AmbientAudioMode = 'off';
  private rainNodes: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private musicBoxTimer: number | null = null;
  private musicBoxStep = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = localStorage.getItem(MUTE_KEY) === 'true';
        this.vibrateEnabled = localStorage.getItem(VIBRATE_KEY) !== 'false';
        const savedAmbient = localStorage.getItem(AMBIENT_KEY) as AmbientAudioMode | null;
        if (
          savedAmbient === 'off' ||
          savedAmbient === 'musicbox' ||
          savedAmbient === 'rain' ||
          savedAmbient === 'both'
        ) {
          this.ambientMode = savedAmbient;
        }
      } catch {
        // Ignore storage errors
      }
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  unlock(): void {
    this.getContext();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    try {
      localStorage.setItem(MUTE_KEY, String(next));
    } catch {
      // ignore
    }
    this.syncAmbientPlayback();
  }

  getAmbientMode(): AmbientAudioMode {
    return this.ambientMode;
  }

  setAmbientMode(mode: AmbientAudioMode): void {
    this.ambientMode = mode;
    try {
      localStorage.setItem(AMBIENT_KEY, mode);
    } catch {
      // ignore
    }
    this.syncAmbientPlayback();
  }

  private stopRainLoop(): void {
    if (!this.rainNodes || !this.ctx) {
      this.rainNodes = null;
      return;
    }
    const { source, gain } = this.rainNodes;
    this.rainNodes = null;
    try {
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.15);
      source.stop(now + 0.55);
    } catch {
      // ignore
    }
  }

  private startRainLoop(ctx: AudioContext): void {
    if (this.rainNodes) return;
    const len = Math.floor(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Warm pink-ish noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.04) * 0.65;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(180, ctx.currentTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(860, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0005, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 0.6);

    source.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    source.start(ctx.currentTime);

    this.rainNodes = { source, gain };
  }

  private playMusicBoxNote(ctx: AudioContext, freq: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.038, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.85);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 1.9);
    overtone.stop(now + 1.9);
  }

  private stopMusicBoxLoop(): void {
    if (this.musicBoxTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicBoxTimer);
      this.musicBoxTimer = null;
    }
  }

  private startMusicBoxLoop(): void {
    if (this.musicBoxTimer !== null || typeof window === 'undefined') return;
    const playStep = () => {
      const ctx = this.getContext();
      if (!ctx) return;
      const freq = MUSICBOX_NOTES[this.musicBoxStep % MUSICBOX_NOTES.length];
      this.musicBoxStep += 1;
      this.playMusicBoxNote(ctx, freq);
    };
    playStep();
    this.musicBoxTimer = window.setInterval(playStep, 1550);
  }

  private syncAmbientPlayback(): void {
    if (this.muted || this.ambientMode === 'off') {
      this.stopRainLoop();
      this.stopMusicBoxLoop();
      return;
    }
    const ctx = this.getContext();
    if (!ctx) return;

    if (this.ambientMode === 'rain' || this.ambientMode === 'both') {
      this.startRainLoop(ctx);
    } else {
      this.stopRainLoop();
    }

    if (this.ambientMode === 'musicbox' || this.ambientMode === 'both') {
      this.startMusicBoxLoop();
    } else {
      this.stopMusicBoxLoop();
    }
  }

  isVibrateEnabled(): boolean {
    return this.vibrateEnabled;
  }

  setVibrateEnabled(next: boolean): void {
    this.vibrateEnabled = next;
    try {
      localStorage.setItem(VIBRATE_KEY, String(next));
    } catch {
      // ignore
    }
  }

  triggerPurrVibration(strong = false): void {
    if (!this.vibrateEnabled || typeof navigator === 'undefined' || !navigator.vibrate) {
      return;
    }
    try {
      navigator.vibrate(strong ? [35, 35, 50, 35, 35] : [25, 30, 35]);
    } catch {
      // Graceful fallback
    }
  }

  playPurr(loud = false): void {
    this.triggerPurrVibration(loud);
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Audible warm purr fundamental + harmonic (phone/laptop speakers can reproduce 54Hz/108Hz cleanly)
    const oscLow = ctx.createOscillator();
    const oscWarm = ctx.createOscillator();
    const warmGain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscLow.type = 'sawtooth';
    oscLow.frequency.setValueAtTime(54, now);
    oscWarm.type = 'triangle';
    oscWarm.frequency.setValueAtTime(108, now);
    warmGain.gain.setValueAtTime(0.45, now);

    // Gentle 24Hz feline purr flutter
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(loud ? 0.08 : 0.05, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, now);

    const peak = loud ? 0.18 : 0.12;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.12);
    gain.gain.setValueAtTime(peak * 0.9, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    oscLow.connect(filter);
    oscWarm.connect(warmGain);
    warmGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    oscLow.start(now);
    oscWarm.start(now);
    lfo.start(now);
    oscLow.stop(now + 0.8);
    oscWarm.stop(now + 0.8);
    lfo.stop(now + 0.8);
  }

  playMeow(pitchScale = 1.0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const base = 560 * pitchScale;
    const fScale = Math.sqrt(pitchScale);

    // Glottal voice: rich sawtooth + warm triangle with natural feline "m-i-a-o-w" pitch sweep
    const oscMain = ctx.createOscillator();
    const oscSub = ctx.createOscillator();
    const subGain = ctx.createGain();
    const vibrato = ctx.createOscillator();
    const vibratoGain = ctx.createGain();

    oscMain.type = 'sawtooth';
    oscSub.type = 'triangle';
    subGain.gain.setValueAtTime(0.45, now);

    const setMeowContour = (param: AudioParam) => {
      param.setValueAtTime(base * 0.86, now);
      param.exponentialRampToValueAtTime(base * 1.32, now + 0.1);
      param.exponentialRampToValueAtTime(base * 1.16, now + 0.24);
      param.exponentialRampToValueAtTime(base * 0.76, now + 0.46);
    };
    setMeowContour(oscMain.frequency);
    setMeowContour(oscSub.frequency);

    vibrato.type = 'sine';
    vibrato.frequency.setValueAtTime(6.5, now);
    vibratoGain.gain.setValueAtTime(14 * pitchScale, now);
    vibrato.connect(vibratoGain);
    vibratoGain.connect(oscMain.frequency);
    vibratoGain.connect(oscSub.frequency);

    // Dual parallel vocal-tract formants (F1 + F2) for unmistakable cat vowel sweep
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.setValueAtTime(3.2, now);
    f1.frequency.setValueAtTime(520 * fScale, now);
    f1.frequency.exponentialRampToValueAtTime(920 * fScale, now + 0.13);
    f1.frequency.exponentialRampToValueAtTime(580 * fScale, now + 0.45);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.setValueAtTime(4.0, now);
    f2.frequency.setValueAtTime(1750 * fScale, now);
    f2.frequency.exponentialRampToValueAtTime(2350 * fScale, now + 0.12);
    f2.frequency.exponentialRampToValueAtTime(1200 * fScale, now + 0.45);

    const f1Gain = ctx.createGain();
    f1Gain.gain.setValueAtTime(0.75, now);
    const f2Gain = ctx.createGain();
    f2Gain.gain.setValueAtTime(0.42, now);

    // Soft breathy onset puff
    const breathLen = Math.floor(ctx.sampleRate * 0.08);
    const breathBuf = ctx.createBuffer(1, breathLen, ctx.sampleRate);
    const breathData = breathBuf.getChannelData(0);
    for (let i = 0; i < breathLen; i++) {
      breathData[i] = (Math.random() * 2 - 1) * (1 - i / breathLen);
    }
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = breathBuf;
    const breathFilter = ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.setValueAtTime(1800 * fScale, now);
    breathFilter.Q.setValueAtTime(1.5, now);
    const breathGain = ctx.createGain();
    breathGain.gain.setValueAtTime(0.055, now);
    breathGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.24, now + 0.06);
    masterGain.gain.setValueAtTime(0.21, now + 0.2);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    oscMain.connect(f1);
    oscMain.connect(f2);
    oscSub.connect(subGain);
    subGain.connect(f1);
    subGain.connect(f2);

    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f1Gain.connect(masterGain);
    f2Gain.connect(masterGain);

    breathSrc.connect(breathFilter);
    breathFilter.connect(breathGain);
    breathGain.connect(masterGain);

    masterGain.connect(ctx.destination);

    oscMain.start(now);
    oscSub.start(now);
    vibrato.start(now);
    breathSrc.start(now);

    oscMain.stop(now + 0.5);
    oscSub.stop(now + 0.5);
    vibrato.stop(now + 0.5);
  }

  playEat(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [0, 0.12, 0.24].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340 + idx * 45, now + offset);
      osc.frequency.exponentialRampToValueAtTime(190, now + offset + 0.07);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.09, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  }

  playCoin(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.001, now + i * 0.07);
      gain.gain.linearRampToValueAtTime(0.09, now + i * 0.07 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.24);
    });
  }

  playShutter(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.07);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  playPop(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playHighFive(): void {
    this.triggerPurrVibration(true);
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Soft crisp pat + cheerful chime
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.05);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    const chime = ctx.createOscillator();
    const cGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1046.5, now + 0.05);
    cGain.gain.setValueAtTime(0.001, now + 0.05);
    cGain.gain.linearRampToValueAtTime(0.08, now + 0.065);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    chime.connect(cGain);
    cGain.connect(ctx.destination);
    chime.start(now + 0.05);
    chime.stop(now + 0.3);
  }

  playBounce(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(390, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playScratch(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.16, 0.32].forEach((offset) => {
      const bufferSize = Math.floor(ctx.sampleRate * 0.08);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.4));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now + offset);
      filter.Q.setValueAtTime(1.8, now + offset);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + offset);
    });
  }

  playCall(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.linearRampToValueAtTime(0.07, now + i * 0.08 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.18);
    });
  }

  playDoorbell(): void {
    if (this.muted || typeof window === 'undefined') return;
    if (this.vibrateEnabled && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate([20, 45, 25]);
      } catch {
        // Graceful fallback
      }
    }
    const ctx = this.getContext();
    if (!ctx) return;

    const scheduleChime = (audioCtx: AudioContext) => {
      const now = audioCtx.currentTime;
      const notes = [
        { freq: 659.25, offset: 0, duration: 0.62 },
        { freq: 783.99, offset: 0.13, duration: 0.65 },
        { freq: 1046.5, offset: 0.27, duration: 0.9 },
      ];
      for (const note of notes) {
        const start = now + note.offset;
        const osc = audioCtx.createOscillator();
        const overtone = audioCtx.createOscillator();
        const overGain = audioCtx.createGain();
        const gain = audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, start);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(note.freq * 2, start);
        overGain.gain.setValueAtTime(0.22, start);

        gain.gain.setValueAtTime(0.0005, start);
        gain.gain.linearRampToValueAtTime(0.095, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0005, start + note.duration);

        osc.connect(gain);
        overtone.connect(overGain);
        overGain.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + note.duration + 0.04);
        overtone.stop(start + note.duration + 0.04);
      }
    };

    if (ctx.state === 'suspended') {
      void ctx.resume()
        .then(() => {
          if (!this.muted && ctx.state === 'running') {
            scheduleChime(ctx);
          }
        })
        .catch(() => undefined);
    } else {
      scheduleChime(ctx);
    }
  }
}

export const soundEngine = new SoundEngine();
