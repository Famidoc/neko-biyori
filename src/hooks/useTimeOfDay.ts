import { useEffect, useState } from 'react';
import type { TimeOfDay, TimeOverride } from '../data/types';
import { resolveTimeOfDay } from '../engine/timeOfDay';

const TIME_OVERRIDE_KEY = 'neko-biyori:time-override';

export function useTimeOfDay(): {
  timeOfDay: TimeOfDay;
  override: TimeOverride;
  setOverride: (next: TimeOverride) => void;
} {
  const [override, setOverrideState] = useState<TimeOverride>(() => {
    try {
      const saved = localStorage.getItem(TIME_OVERRIDE_KEY);
      if (
        saved === 'auto' ||
        saved === 'morning' ||
        saved === 'afternoon' ||
        saved === 'evening' ||
        saved === 'night'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'auto';
  });

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const setOverride = (next: TimeOverride) => {
    setOverrideState(next);
    try {
      localStorage.setItem(TIME_OVERRIDE_KEY, next);
    } catch {
      // ignore
    }
  };

  return {
    timeOfDay: resolveTimeOfDay(override, now),
    override,
    setOverride,
  };
}
