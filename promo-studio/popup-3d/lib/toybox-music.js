// 陽光繪本玩具箱配樂引擎（支援即時網頁播放 ＋ OfflineAudioContext 離線無損輸出）
// 內含馬林巴木琴、鐵琴/鐘琴、烏克麗麗掃弦、撥弦低音與柔和木質打擊樂，以及旁白自動閃避 (Ducking) 接口。

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const DEFAULTS = {
  bpm: 112,
  gain: 0.62,
  dry: 0.88,
  wet: 0.24,
  reverbDuration: 1.25,
  seed: 2026,
  swing: 0.04,
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function toDest(ctx, node, dest, pan) {
  if (typeof ctx.createStereoPanner !== 'function') {
    node.connect(dest);
    return;
  }
  const p = ctx.createStereoPanner();
  p.pan.value = clamp(pan || 0, -1, 1);
  node.connect(p);
  p.connect(dest);
}

/** 溫暖清脆的馬林巴木琴（主旋律擔當） */
export function scheduleMarimba(ctx, dest, midi, when = 0, { vel = 0.26, pan = 0, dur = 0.65 } = {}) {
  const f0 = midiToHz(midi);
  const t0 = Math.max(0, when);
  const v0 = Math.max(0.0005, vel);
  const d0 = Math.max(0.14, dur);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2800, t0);
  lp.Q.value = 0.6;
  toDest(ctx, lp, dest, pan);

  // 基頻正弦（溫潤木頭共鳴）
  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.setValueAtTime(f0, t0);
  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(0.0001, t0);
  g1.gain.linearRampToValueAtTime(v0, t0 + 0.006);
  g1.gain.exponentialRampToValueAtTime(0.0004, t0 + d0);
  o1.connect(g1);
  g1.connect(lp);
  o1.start(t0);
  o1.stop(t0 + d0 + 0.03);

  // 4 倍泛音極短敲擊瞬態（標準木琴音條特性）
  const o2 = ctx.createOscillator();
  o2.type = 'sine';
  o2.frequency.setValueAtTime(f0 * 4, t0);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.0001, t0);
  g2.gain.linearRampToValueAtTime(v0 * 0.24, t0 + 0.002);
  g2.gain.exponentialRampToValueAtTime(0.0003, t0 + 0.055);
  o2.connect(g2);
  g2.connect(lp);
  o2.start(t0);
  o2.stop(t0 + 0.07);
}

/** 清亮童趣的鐘琴／鐵琴（閃亮點綴與站點花彩） */
export function scheduleGlockenspiel(ctx, dest, midi, when = 0, { vel = 0.14, pan = 0, dur = 1.15 } = {}) {
  const f0 = midiToHz(midi);
  const t0 = Math.max(0, when);
  const v0 = Math.max(0.0005, vel);
  const d0 = Math.max(0.25, dur);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(4200, t0);
  lp.Q.value = 0.5;
  toDest(ctx, lp, dest, pan);

  for (const [mult, amp, dFrac] of [[1, 1.0, 1.0], [2.756, 0.22, 0.28], [5.4, 0.06, 0.09]]) {
    const fh = f0 * mult;
    if (fh > ctx.sampleRate * 0.42) continue;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fh, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0004, v0 * amp), t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0003, t0 + d0 * dFrac);
    osc.connect(g);
    g.connect(lp);
    osc.start(t0);
    osc.stop(t0 + d0 * dFrac + 0.03);
  }
}

/** 輕快撥弦烏克麗麗掃弦（微錯拍 14ms 營造真實指彈感） */
export function scheduleUkuleleChord(ctx, dest, midis = [], when = 0, { vel = 0.095, pan = 0, dur = 0.42, strum = 0.014 } = {}) {
  const t0 = Math.max(0, when);
  const v0 = Math.max(0.0004, vel);
  const d0 = Math.max(0.12, dur);

  midis.forEach((m, idx) => {
    const wt = t0 + idx * strum;
    const f0 = midiToHz(m);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, wt);
    lp.frequency.exponentialRampToValueAtTime(clamp(f0 * 2.1, 700, 1800), wt + d0 * 0.8);
    toDest(ctx, lp, dest, clamp(pan + (idx - 1.5) * 0.06, -0.8, 0.8));

    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.setValueAtTime(f0, wt);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(f0 * 2, wt);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, wt);
    g1.gain.linearRampToValueAtTime(v0, wt + 0.006);
    g1.gain.exponentialRampToValueAtTime(0.0004, wt + d0);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, wt);
    g2.gain.linearRampToValueAtTime(v0 * 0.25, wt + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0004, wt + d0 * 0.45);

    o1.connect(g1);
    o2.connect(g2);
    g1.connect(lp);
    g2.connect(lp);
    o1.start(wt);
    o2.start(wt);
    o1.stop(wt + d0 + 0.03);
    o2.stop(wt + d0 + 0.03);
  });
}

/** 彈性圓潤的撥弦低音 (Pizzicato Bass) */
export function schedulePizzBass(ctx, dest, midi, when = 0, { vel = 0.22, pan = -0.15, dur = 0.46 } = {}) {
  const f0 = midiToHz(midi);
  const t0 = Math.max(0, when);
  const v0 = Math.max(0.0005, vel);
  const d0 = Math.max(0.15, dur);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(980, t0);
  lp.frequency.exponentialRampToValueAtTime(320, t0 + d0 * 0.7);
  toDest(ctx, lp, dest, pan);

  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.setValueAtTime(f0, t0);
  const o2 = ctx.createOscillator();
  o2.type = 'triangle';
  o2.frequency.setValueAtTime(f0, t0);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v0, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0004, t0 + d0);

  const g2 = ctx.createGain();
  g2.gain.value = 0.28;

  o1.connect(g);
  o2.connect(g2);
  g2.connect(g);
  g.connect(lp);
  o1.start(t0);
  o2.start(t0);
  o1.stop(t0 + d0 + 0.03);
  o2.stop(t0 + d0 + 0.03);
}

/** 柔和木魚與沙鈴節奏點綴 */
export function scheduleWoodPerc(ctx, dest, kind = 'wood', when = 0, { vel = 0.06, pan = 0.1, seed = 101 } = {}) {
  const t0 = Math.max(0, when);
  const v0 = Math.max(0.0003, vel);

  if (kind === 'shaker') {
    const sr = ctx.sampleRate;
    const len = Math.max(64, Math.ceil(0.048 * sr));
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const r = mulberry32((seed + Math.round(t0 * 1000)) >>> 0);
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const env = Math.sin(Math.PI * u) * (1 - u);
      d[i] = (r() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, t0);
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.value = v0 * 0.72;
    src.connect(bp);
    bp.connect(g);
    toDest(ctx, g, dest, pan);
    src.start(t0);
    return;
  }

  // 圓潤木魚聲
  const o1 = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  o1.type = 'sine';
  o2.type = 'sine';
  o1.frequency.setValueAtTime(760, t0);
  o1.frequency.exponentialRampToValueAtTime(640, t0 + 0.038);
  o2.frequency.setValueAtTime(1140, t0);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v0, t0 + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0003, t0 + 0.055);
  const g2 = ctx.createGain();
  g2.gain.value = 0.25;

  o1.connect(g);
  o2.connect(g2);
  g2.connect(g);
  toDest(ctx, g, dest, pan);
  o1.start(t0);
  o2.start(t0);
  o1.stop(t0 + 0.065);
  o2.stop(t0 + 0.065);
}

/** 明亮清透玩具箱工作室殘響（單位能量歸一化） */
export function makeToyboxHallIR(ctx, { duration = 1.25, seed = 2026, preDelay = 0.012, lpHz = 3400 } = {}) {
  const sr = ctx.sampleRate;
  const n = Math.max(1, Math.ceil(duration * sr));
  const ir = ctx.createBuffer(2, n, sr);
  const preN = Math.round(preDelay * sr);
  const aLp = 1 - Math.exp((-2 * Math.PI * lpHz) / sr);
  const taps = [
    [0.011, 0.25, -0.4],
    [0.019, 0.21, 0.45],
    [0.031, 0.16, -0.55],
    [0.046, 0.12, 0.55],
    [0.064, 0.08, -0.3],
  ];

  for (let ch = 0; ch < 2; ch++) {
    const r = mulberry32((seed * 1013 + ch * 4999) >>> 0);
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = preN; i < n; i++) {
      const t = (i - preN) / sr;
      const env = Math.exp(-t / (duration * 0.26)) * Math.min(1, t / 0.025);
      lp += aLp * ((r() * 2 - 1) - lp);
      d[i] += lp * env * 0.22;
    }
    for (const [t, g, pan] of taps) {
      const idx = Math.round(t * sr);
      if (idx > 1 && idx + 1 < n) {
        const gg = g * Math.min(1, ch ? 1 + pan : 1 - pan);
        d[idx - 1] += gg * 0.25;
        d[idx] += gg * 0.5;
        d[idx + 1] += gg * 0.25;
      }
    }
    const fade = Math.round(0.06 * sr);
    for (let i = Math.max(0, n - fade); i < n; i++) d[i] *= (n - i) / fade;
    let e = 0;
    for (let i = 0; i < n; i++) e += d[i] * d[i];
    const k = e > 0 ? 1 / Math.sqrt(e) : 1;
    for (let i = 0; i < n; i++) d[i] *= k;
  }
  return ir;
}

function buildMusicBus(ctx, dest, opts = {}) {
  const gain = opts.gain ?? DEFAULTS.gain;
  const dry = opts.dry ?? DEFAULTS.dry;
  const wet = opts.wet ?? DEFAULTS.wet;
  const reverbDuration = opts.reverbDuration ?? DEFAULTS.reverbDuration;
  const seed = opts.seed ?? DEFAULTS.seed;
  const lightweight = !!opts.lightweight;

  const bus = ctx.createGain();
  const dryG = ctx.createGain();
  dryG.gain.value = lightweight ? 1.0 : dry;

  const pre = ctx.createGain();
  pre.gain.value = 0.52;
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(4097);
  const k = 0.72;
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 2048 - 1) * 2;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a <= k ? a : k + (1 - k) * Math.tanh((a - k) / (1 - k)));
  }
  shaper.curve = curve;

  const duck = ctx.createGain();
  duck.gain.value = 1.0;

  const master = ctx.createGain();
  master.gain.value = gain;

  bus.connect(dryG);
  dryG.connect(pre);
  if (!lightweight) {
    const wetG = ctx.createGain();
    wetG.gain.value = wet;
    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = makeToyboxHallIR(ctx, { duration: reverbDuration, seed });
    bus.connect(conv);
    conv.connect(wetG);
    wetG.connect(pre);
  }
  pre.connect(shaper);
  shaper.connect(duck);
  duck.connect(master);
  master.connect(dest);

  return { bus, duck, master };
}

const tempo = (score) => 60 / (score.bpm > 0 ? score.bpm : DEFAULTS.bpm);
const barBeats = (bar) => Math.max(0.25, Number(bar.beats) > 0 ? Number(bar.beats) : 4);

function swingBeat(b, swingAmt) {
  const frac = b - Math.floor(b);
  if (Math.abs(frac - 0.5) < 0.08) return b + swingAmt;
  return b;
}

function scheduleBarEvents(ctx, bus, bar, barStart, beatSec, swingAmt, r, stopBefore, seed) {
  // 1. 烏克麗麗掃弦伴奏
  for (const [b, midis, v = 0.085, dur = 0.36] of bar.ukulele || []) {
    const wt = barStart + swingBeat(b, swingAmt) * beatSec + (r() - 0.5) * 0.006;
    if (wt < stopBefore) {
      scheduleUkuleleChord(ctx, bus, midis, wt, { vel: v * (0.94 + r() * 0.12), pan: -0.22, dur });
    }
  }
  // 2. 撥弦低音
  for (const [b, m, v = 0.21, dur = 0.44] of bar.bass || []) {
    const wt = barStart + swingBeat(b, swingAmt) * beatSec + (r() - 0.5) * 0.005;
    if (wt < stopBefore) {
      schedulePizzBass(ctx, bus, m, wt, { vel: v, pan: -0.14, dur });
    }
  }
  // 3. 馬林巴木琴主旋律
  for (const [b, m, v = 0.25, dur = 0.62] of bar.marimba || []) {
    const wt = barStart + swingBeat(b, swingAmt) * beatSec + (r() - 0.5) * 0.007;
    if (wt < stopBefore) {
      scheduleMarimba(ctx, bus, m, wt, { vel: v * (0.94 + r() * 0.12), pan: 0.12, dur });
    }
  }
  // 4. 鐘琴點綴
  for (const [b, m, v = 0.11, dur = 1.05] of bar.glock || []) {
    const wt = barStart + swingBeat(b, swingAmt) * beatSec;
    if (wt < stopBefore) {
      scheduleGlockenspiel(ctx, bus, m, wt, { vel: v, pan: 0.25, dur });
    }
  }
  // 5. 柔和木魚與沙鈴
  for (const [b, kind, v = 0.05] of bar.perc || []) {
    const wt = barStart + swingBeat(b, swingAmt) * beatSec;
    if (wt < stopBefore) {
      scheduleWoodPerc(ctx, bus, kind, wt, { vel: v, pan: kind === 'shaker' ? 0.28 : -0.26, seed });
    }
  }
}

/** 離線無損輸出（供 capture.py --audio 使用） */
export async function renderToyboxScoreOffline(score = {}, durationSec = 10, { sampleRate = 48000, from = 0 } = {}) {
  const start = Math.max(0, Number(from) || 0);
  const dur = start + Math.max(0.1, durationSec);
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * sampleRate), sampleRate);
  const { bus, master } = buildMusicBus(ctx, ctx.destination, score);

  const beatSec = tempo(score);
  const swingAmt = score.swing ?? DEFAULTS.swing;
  const seed = score.seed ?? DEFAULTS.seed;
  const r = mulberry32(seed ^ 0x9e3779b9);

  const fadeIn = Math.min(score.fadeIn ?? 0.25, dur * 0.2);
  const fadeOut = Math.min(score.fadeOut ?? 1.4, dur * 0.35);
  const g0 = score.gain ?? DEFAULTS.gain;
  master.gain.setValueAtTime(fadeIn > 0.01 ? 0.0001 : g0, 0);
  if (fadeIn > 0.01) master.gain.linearRampToValueAtTime(g0, fadeIn);
  if (fadeOut > 0.05) {
    master.gain.setValueAtTime(g0, Math.max(fadeIn, dur - fadeOut));
    master.gain.linearRampToValueAtTime(0.0001, dur);
  }

  if (Array.isArray(score.bars) && score.bars.length) {
    let t = score.startOffset ?? 0.12;
    let barIdx = 0;
    const stopBefore = dur - Math.min(0.45, fadeOut * 0.35);
    while (t < stopBefore) {
      const bar = score.bars[barIdx % score.bars.length];
      scheduleBarEvents(ctx, bus, bar, t, beatSec, swingAmt, r, stopBefore, seed + barIdx * 31);
      t += barBeats(bar) * beatSec;
      barIdx++;
    }
  }

  if (Array.isArray(score.flourishes)) {
    for (const fl of score.flourishes) {
      const step = fl.step ?? 0.065;
      const vel = fl.vel ?? 0.13;
      const pan = fl.pan ?? 0;
      (fl.notes || []).forEach((m, idx) => {
        const wt = fl.t + idx * step;
        if (wt >= 0 && wt < dur - 0.05) {
          scheduleGlockenspiel(ctx, bus, m, wt, {
            vel: vel * (0.92 + idx * 0.04),
            pan: clamp(pan + (idx - 1.5) * 0.09, -0.7, 0.7),
            dur: 0.95,
          });
        }
      });
    }
  }

  if (Array.isArray(score.bells)) {
    for (const bl of score.bells) {
      if (bl.t >= 0 && bl.t < dur - 0.05) {
        scheduleGlockenspiel(ctx, bus, bl.midi, bl.t, {
          vel: bl.vel ?? 0.13,
          pan: bl.pan ?? 0,
          dur: bl.dur ?? 1.4,
        });
      }
    }
  }

  const full = await ctx.startRendering();
  if (start <= 0) return full;

  const n0 = Math.min(full.length - 1, Math.round(start * sampleRate));
  const n = full.length - n0;
  const fadeN = Math.min(n, Math.round(0.02 * sampleRate));
  const out = new AudioBuffer({ numberOfChannels: full.numberOfChannels, length: n, sampleRate });
  for (let ch = 0; ch < full.numberOfChannels; ch++) {
    const d = out.getChannelData(ch);
    d.set(full.getChannelData(ch).subarray(n0));
    for (let i = 0; i < fadeN; i++) d[i] *= i / fadeN;
  }
  return out;
}

/** 互動網頁版即時播放器（含旁白閃避 Ducking 接口與車站閃亮鈴聲） */
export class ToyboxMusicPlayer {
  constructor(score = {}) {
    this.score = { ...DEFAULTS, bars: [], ...score };
    this.ctx = null;
    this.chain = null;
    this.running = false;
    this.muted = false;
    this.barIdx = 0;
    this.nextBarAt = 0;
    this._timer = null;
    this._rng = mulberry32(this.score.seed ?? 2026);
  }

  unlock(sharedCtx = null) {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = sharedCtx || (() => {
          try { return new AC({ sampleRate: 48000 }); } catch { return new AC(); }
        })();
        this.chain = buildMusicBus(this.ctx, this.ctx.destination, this.score);
        if (this.muted) this.chain.master.gain.value = 0;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume()?.catch?.(() => {});
      return this.ctx;
    } catch {
      return null;
    }
  }

  start() {
    if (this.running || !this.score.bars?.length) return;
    try {
      const ctx = this.unlock();
      if (!ctx || !this.chain) return;
      this.running = true;
      const { score } = this;
      const g = this.chain.master.gain;
      g.cancelScheduledValues(ctx.currentTime);
      g.setTargetAtTime(this.muted ? 0 : score.gain, ctx.currentTime, 0.05);

      this.barIdx = 0;
      this.nextBarAt = ctx.currentTime + 0.12;
      const swingAmt = score.swing ?? DEFAULTS.swing;

      const tick = () => {
        if (!this.running) return;
        const beatSec = tempo(score);
        const now = ctx.currentTime;
        if (this.nextBarAt < now) this.nextBarAt = now + 0.05;
        while (this.nextBarAt < now + 1.4) {
          const bar = score.bars[this.barIdx % score.bars.length];
          scheduleBarEvents(
            ctx,
            this.chain.bus,
            bar,
            this.nextBarAt,
            beatSec,
            swingAmt,
            this._rng,
            Infinity,
            (score.seed ?? 2026) + this.barIdx * 31,
          );
          this.nextBarAt += barBeats(bar) * beatSec;
          this.barIdx++;
        }
        this._timer = setTimeout(tick, 320);
      };
      tick();
    } catch {
      this.running = false;
    }
  }

  stop() {
    this.running = false;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    if (!this.ctx || !this.chain) return;
    const now = this.ctx.currentTime;
    this.chain.master.gain.cancelScheduledValues(now);
    this.chain.master.gain.setTargetAtTime(0, now, 0.05);
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.ctx && this.chain) {
      this.chain.master.gain.setTargetAtTime(this.muted ? 0 : this.score.gain, this.ctx.currentTime, 0.05);
    }
  }

  /** 預留旁白語音軌自動降音（Ducking）接口 */
  setDucking(active, level = 0.28) {
    if (!this.ctx || !this.chain) return;
    this.chain.duck.gain.setTargetAtTime(active ? clamp(level, 0.08, 1.0) : 1.0, this.ctx.currentTime, 0.08);
  }

  /** 站點閃亮鐘琴花彩 */
  chime(notes = [72, 76, 79, 84], { vel = 0.12, step = 0.06 } = {}) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + 0.02;
    notes.forEach((m, i) => {
      scheduleGlockenspiel(this.ctx, this.chain.bus, m, t0 + i * step, {
        vel,
        pan: clamp((i - 1.5) * 0.16, -0.65, 0.65),
        dur: 0.95,
      });
    });
  }
}
