import { useCallback, useState } from 'react';
import type { AmbientAudioMode } from '../data/types';
import { soundEngine } from '../engine/sound';

const AMBIENT_ORDER: AmbientAudioMode[] = ['off', 'musicbox', 'rain', 'both'];

export function useAudio() {
  const [muted, setMutedState] = useState(() => soundEngine.isMuted());
  const [vibrateEnabled, setVibrateState] = useState(() => soundEngine.isVibrateEnabled());
  const [ambientMode, setAmbientState] = useState<AmbientAudioMode>(() =>
    soundEngine.getAmbientMode(),
  );

  const toggleMute = useCallback(() => {
    const next = !soundEngine.isMuted();
    soundEngine.setMuted(next);
    setMutedState(next);
  }, []);

  const toggleVibrate = useCallback(() => {
    const next = !soundEngine.isVibrateEnabled();
    soundEngine.setVibrateEnabled(next);
    setVibrateState(next);
  }, []);

  const cycleAmbientMode = useCallback(() => {
    const idx = AMBIENT_ORDER.indexOf(soundEngine.getAmbientMode());
    const next = AMBIENT_ORDER[(idx + 1) % AMBIENT_ORDER.length];
    soundEngine.setAmbientMode(next);
    setAmbientState(next);
    return next;
  }, []);

  return {
    muted,
    vibrateEnabled,
    ambientMode,
    toggleMute,
    toggleVibrate,
    cycleAmbientMode,
    sound: soundEngine,
  };
}
