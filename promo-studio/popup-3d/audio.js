// Felt-piano + harp + warm arrival bells score for Neko Biyori 3D Pop-up Book (32.6s)
import { renderScoreOffline, FeltPianoPlayer } from 'papercraft/lib/paper-music.js';

export const SCORE = {
  bpm: 76,
  gain: 0.62,
  dry: 0.84,
  wet: 0.34,
  reverbDuration: 2.3,
  seed: 2026,
  startOffset: 0.15,
  fadeIn: 0.35,
  fadeOut: 0.65,
  chordVel: 0.16,
  bassVel: 0.22,
  melodyVel: 0.28,
  bars: [
    // Cmaj7 -> Am7 -> Fmaj7 -> G6 -> Em7 -> Am7 -> Dm9 -> G11 (gentle storybook warmth)
    { beats: 4, chord: [60, 64, 67, 71], bass: [[0, 48]], melody: [[0, 76], [1.5, 79], [2.5, 81], [3.5, 79]] },
    { beats: 4, chord: [57, 60, 64, 67], bass: [[0, 45]], melody: [[0, 76], [1.5, 74], [2.5, 72]] },
    { beats: 4, chord: [53, 57, 60, 64], bass: [[0, 41]], melody: [[0, 74], [1.0, 76], [2.0, 79], [3.0, 76]] },
    { beats: 4, chord: [55, 59, 62, 67], bass: [[0, 43]], melody: [[0, 74], [2.0, 72], [3.0, 74]] },
    { beats: 4, chord: [52, 59, 62, 67], bass: [[0, 40]], melody: [[0, 76], [1.0, 79], [2.0, 84], [3.5, 81]] },
    { beats: 4, chord: [57, 60, 64, 69], bass: [[0, 45]], melody: [[0, 79], [1.5, 76], [2.5, 74]] },
    { beats: 4, chord: [50, 57, 60, 64], bass: [[0, 50]], melody: [[0, 74], [1.0, 77], [2.0, 79], [3.0, 81]] },
    { beats: 4, chord: [55, 59, 62, 65], bass: [[0, 43]], melody: [[0, 79], [2.0, 76], [3.0, 74]] },
  ],
  flourishes: [
    // Station 1 pop-up bloom
    { t: 0.45, notes: [60, 64, 67, 72, 76], step: 0.08, vel: 0.14, pan: -0.2 },
    // Station 2 Taiwan Retro pop-up
    { t: 7.2, notes: [62, 65, 69, 74, 77], step: 0.075, vel: 0.13, pan: -0.1 },
    // Station 3 Cat Cafe Dusk pop-up
    { t: 14.7, notes: [64, 67, 71, 76, 79], step: 0.075, vel: 0.14, pan: 0.1 },
    // Station 4 Sunlit Conservatory Night pop-up
    { t: 22.7, notes: [60, 64, 67, 71, 74, 79], step: 0.085, vel: 0.15, pan: 0.2 },
  ],
  bells: [
    { t: 0.65, midi: 84, vel: 0.10, pan: -0.15, dur: 2.6 },
    { t: 7.45, midi: 81, vel: 0.10, pan: 0.0, dur: 2.5 },
    { t: 14.95, midi: 83, vel: 0.10, pan: 0.12, dur: 2.5 },
    { t: 22.95, midi: 88, vel: 0.11, pan: 0.18, dur: 3.0 },
    { t: 29.8, midi: 79, vel: 0.09, pan: 0.0, dur: 2.8 },
  ],
};

export function renderPopupMusic(seconds, sampleRate = 48000, from = 0) {
  return renderScoreOffline(SCORE, seconds, { sampleRate, from });
}

export function createLivePlayer() {
  return new FeltPianoPlayer(SCORE);
}
