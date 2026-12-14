import React, { useMemo } from 'react';
import type { WeatherMode } from '../data/types';
import { getWindowGlassProjection } from '../engine/roomProjection';

interface WindowWeatherOverlayProps {
  weather: WeatherMode;
  paused: boolean;
  stageWidth: number;
  stageHeight: number;
}

const RAIN_STREAKS = Array.from({ length: 24 }, (_, i) => ({
  left: `${2 + ((i * 4.1) % 94)}%`,
  top: `${-8 + ((i * 11.3) % 68)}%`,
  dur: `${0.75 + (i % 5) * 0.12}s`,
  delay: `${(i % 7) * 0.16}s`,
  height: 16 + (i % 4) * 6,
}));

const SAKURA_PETALS = Array.from({ length: 14 }, (_, i) => ({
  left: `${4 + ((i * 6.8) % 88)}%`,
  top: `${-5 + ((i * 9.7) % 60)}%`,
  dur: `${4.2 + (i % 4) * 0.8}s`,
  delay: `${(i % 6) * 0.65}s`,
  size: 9 + (i % 3) * 2.5,
}));

const FIREFLY_ORBS = Array.from({ length: 14 }, (_, i) => ({
  left: `${6 + ((i * 6.9) % 86)}%`,
  top: `${16 + ((i * 11.1) % 70)}%`,
  dur: `${3.4 + (i % 5) * 0.75}s`,
  delay: `${(i % 6) * 0.5}s`,
  size: 4.5 + (i % 3) * 2,
}));

export const WindowWeatherOverlay: React.FC<WindowWeatherOverlayProps> = ({
  weather,
  paused,
  stageWidth,
  stageHeight,
}) => {
  const projection = useMemo(
    () => getWindowGlassProjection(stageWidth, stageHeight),
    [stageWidth, stageHeight],
  );

  if (weather === 'clear' || stageWidth <= 0 || stageHeight <= 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[4] overflow-hidden"
      style={{ clipPath: projection.clipPolygonCss }}
    >
      <div
        className="absolute overflow-hidden"
        style={{
          left: `${projection.bounds.leftPct}%`,
          top: `${projection.bounds.topPct}%`,
          width: `${projection.bounds.widthPct}%`,
          height: `${projection.bounds.heightPct}%`,
        }}
      >
        {weather === 'rain' && (
          <>
            <div className="absolute inset-0 bg-[#5C738F]/20 transition-colors duration-700" />
            {!paused &&
              RAIN_STREAKS.map((r, idx) => (
                <span
                  key={idx}
                  className="nb-rain-streak absolute w-[1.5px] rounded-full bg-gradient-to-b from-white/0 via-[#DCEBFF]/80 to-white/10"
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
    </div>
  );
};
