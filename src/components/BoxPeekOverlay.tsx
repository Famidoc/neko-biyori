import React from 'react';
import { CAT_ANCHORS } from '../data/catAnchors';
import type { CatBreedId } from '../data/types';

interface BoxPeekOverlayProps {
  breed: CatBreedId;
  boxLeftPct: number;
  boxBottomPct: number;
  isHidingWidth: boolean;
}

/**
 * Renders the front flaps + front wall of cardboard-box.webp above the cat sprite
 * with tiny paws gripping the rim so the cat appears genuinely tucked inside the box.
 */
export const BoxPeekOverlay: React.FC<BoxPeekOverlayProps> = ({
  breed,
  boxLeftPct,
  boxBottomPct,
  isHidingWidth,
}) => {
  const palette = CAT_ANCHORS[breed].pawPalette;

  return (
    <div
      aria-hidden="true"
      style={{
        left: `${boxLeftPct}%`,
        bottom: `${boxBottomPct}%`,
      }}
      className={`pointer-events-none absolute z-[22] -translate-x-1/2 ${
        isHidingWidth
          ? 'w-[48%] max-w-[260px]'
          : 'w-[19%] max-w-[175px] sm:w-[15%]'
      }`}
    >
      <img
        src="./assets/items/cardboard-box.webp"
        alt=""
        draggable={false}
        className="h-full w-full"
        style={{
          clipPath: 'polygon(6% 58%, 19% 51%, 50% 60%, 81% 50%, 94% 56%, 94% 96%, 6% 96%)',
        }}
      />
      {/* Cute little paws gripping the front cardboard rim */}
      <svg
        viewBox="0 0 512 512"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {[
          { cx: 196, cy: 292, rot: -12 },
          { cx: 316, cy: 292, rot: 12 },
        ].map((p, idx) => (
          <g
            key={idx}
            transform={`translate(${p.cx}, ${p.cy}) rotate(${p.rot})`}
          >
            <ellipse
              cx="0"
              cy="4"
              rx="22"
              ry="16"
              fill={palette.tip}
              stroke="#4E342E"
              strokeWidth="4"
            />
            <line
              x1="-7"
              y1="8"
              x2="-6"
              y2="18"
              stroke="#4E342E"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <line
              x1="7"
              y1="8"
              x2="6"
              y2="18"
              stroke="#4E342E"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>
    </div>
  );
};
