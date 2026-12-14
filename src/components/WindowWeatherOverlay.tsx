import React from 'react';
import type { WeatherMode } from '../data/types';

interface WindowWeatherOverlayProps {
  weather: WeatherMode;
  paused: boolean;
}

const RAIN_STREAKS = Array.from({ length: 22 }, (_, i) => ({
  left: `${8 + ((i * 4.3) % 72)}%`,
  top: `${10 + ((i * 7.1) % 34)}%`,
  dur: `${0.85 + (i % 5) * 0.14}s`,
  delay: `${(i % 7) * 0.18}s`,
  height: 18 + (i % 4) * 7,
}));

const SAKURA_PETALS = Array.from({ length: 14 }, (_, i) => ({
  left: `${10 + ((i * 6.4) % 78)}%`,
  top: `${8 + ((i * 5.3) % 28)}%`,
  dur: `${4.6 + (i % 4) * 0.9}s`,
  delay: `${(i % 6) * 0.7}s`,
  size: 10 + (i % 3) * 3,
}));

const FIREFLY_ORBS = Array.from({ length: 14 }, (_, i) => ({
  left: `${14 + ((i * 5.8) % 72)}%`,
  top: `${24 + ((i * 6.7) % 44)}%`,
  dur: `${3.6 + (i % 5) * 0.8}s`,
  delay: `${(i % 6) * 0.55}s`,
  size: 5 + (i % 3) * 2,
}));

export const WindowWeatherOverlay: React.FC<WindowWeatherOverlayProps> = ({
  weather,
  paused,
}) => {
  if (weather === 'clear') return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[4] overflow-hidden"
    >
      {weather === 'rain' && (
        <>
          <div className="absolute inset-0 bg-[#5C738F]/16 transition-colors duration-700" />
          {!paused &&
            RAIN_STREAKS.map((r, idx) => (
              <span
                key={idx}
                className="nb-rain-streak absolute w-[1.5px] rounded-full bg-gradient-to-b from-white/0 via-[#DCEBFF]/75 to-white/10"
                style={
                  {
                    left: r.left,
                    top: r.top,
                    height: `${r.height}px`,
                    '--dur': r.dur,
                    '--delay': r.delay,
                  } as React.CSSProperties
                }
              />
            ))}
        </>
      )}

      {weather === 'sakura' &&
        !paused &&
        SAKURA_PETALS.map((p, idx) => (
          <svg
            key={idx}
            viewBox="0 0 20 20"
            width={p.size}
            height={p.size}
            className="nb-sakura-petal absolute drop-shadow-[0_1px_1px_rgba(120,60,75,0.2)]"
            style={
              {
                left: p.left,
                top: p.top,
                '--dur': p.dur,
                '--delay': p.delay,
              } as React.CSSProperties
            }
          >
            <path
              d="M10 1 C14 5, 18 9, 14 16 C12 18, 10 15, 10 15 C10 15, 8 18, 6 16 C2 9, 6 5, 10 1 Z"
              fill="#F7B7C8"
              stroke="#D98CA3"
              strokeWidth="1"
            />
          </svg>
        ))}

      {weather === 'fireflies' &&
        !paused &&
        FIREFLY_ORBS.map((f, idx) => (
          <span
            key={idx}
            className="nb-firefly-orb absolute rounded-full bg-[#FFF099] shadow-[0_0_10px_#FFE066]"
            style={
              {
                left: f.left,
                top: f.top,
                width: f.size,
                height: f.size,
                '--dur': f.dur,
                '--delay': f.delay,
              } as React.CSSProperties
            }
          />
        ))}
    </div>
  );
};
