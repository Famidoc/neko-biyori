import { useCallback, useState } from 'react';
import { soundEngine } from '../engine/sound';

export function useAudio() {
  const [muted, setMutedState] = useState(() => soundEngine.isMuted());
  const [vibrateEnabled, setVibrateState] = useState(() => soundEngine.isVibrateEnabled());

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

  return {
    muted,
    vibrateEnabled,
    toggleMute,
    toggleVibrate,
    sound: soundEngine,
  };
}
