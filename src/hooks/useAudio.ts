import { useCallback, useEffect, useState } from 'react';
import type { AmbientAudioMode } from '../data/types';
import { soundEngine } from '../engine/sound';

const AMBIENT_ORDER: AmbientAudioMode[] = ['off', 'musicbox', 'rain', 'both'];

export function useAudio() {
  const [muted, setMutedState] = useState(() => soundEngine.isMuted());
  const [vibrateEnabled, setVibrateState] = useState(() => soundEngine.isVibrateEnabled());
  const [ambientMode, setAmbientState] = useState<AmbientAudioMode>(() =>
    soundEngine.getAmbientMode(),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleUnlock = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { once: true, passive: true });
    window.addEventListener('keydown', handleUnlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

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
