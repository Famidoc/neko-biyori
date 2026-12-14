import React from 'react';
import { CAT_ANCHORS } from '../data/catAnchors';
import type { CatBreedId, CatPose } from '../data/types';

interface AccessoryOverlayProps {
  breed: CatBreedId;
  pose: CatPose;
  equipped: string[];
  hasNightEyes: boolean;
}

export const AccessoryOverlay: React.FC<AccessoryOverlayProps> = ({
  breed,
  pose,
  equipped,
  hasNightEyes,
}) => {
  const anchor = CAT_ANCHORS[breed];
  const [nx, ny] = anchor.neck;
  const [hx, hy] = anchor.hat;

  // Match subtle pose offsets from asset pipeline
  const poseTransform =
    pose === 'sleeping'
      ? 'translate(0, 34) scale(1, 0.91)'
      : pose === 'eating'
        ? 'rotate(3.2, 384, 700)'
        : pose === 'playful'
          ? 'translate(0, -14) rotate(-3.8, 384, 680)'
          : '';

  return (
    <svg
      viewBox="0 0 768 768"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <g transform={poseTransform}>
        {/* Neck accessories */}
        {equipped.includes('red-bandana') && (
          <g transform={`translate(${nx}, ${ny})`}>
            <path
              d="M -86 -10 Q 0 24 86 -10 L 92 10 Q 0 42 -92 10 Z"
              fill="#B93F3B"
              stroke="#4E342E"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path
              d="M -68 6 Q 0 28 68 6 L 14 78 Q 0 90 -14 78 Z"
              fill="#D9534F"
              stroke="#4E342E"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <path
              d="M -38 22 L 22 46 M 38 22 L -22 46 M -20 44 L 16 60"
              stroke="rgba(255,248,240,0.65)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        )}

        {equipped.includes('gold-bell') && (
          <g transform={`translate(${nx}, ${ny})`}>
            <path
              d="M -82 -8 Q 0 28 82 -8"
              fill="none"
              stroke="#9E4739"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <path
              d="M -82 -8 Q 0 28 82 -8"
              fill="none"
              stroke="#4E342E"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="0" cy="24" r="18" fill="#F5C451" stroke="#5D4037" strokeWidth="4.5" />
            <circle cx="-5" cy="18" r="4" fill="#FFF7D6" />
            <path d="M -9 28 L 9 28" stroke="#5D4037" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="0" cy="31" r="3.5" fill="#5D4037" />
          </g>
        )}

        {equipped.includes('bow-tie') && (
          <g transform={`translate(${nx}, ${ny + 10})`}>
            <path
              d="M 0 0 L -50 -24 L -44 24 Z M 0 0 L 50 -24 L 44 24 Z"
              fill="#6D9DC5"
              stroke="#4E342E"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="0" r="13" fill="#89B6D9" stroke="#4E342E" strokeWidth="4.5" />
          </g>
        )}

        {equipped.includes('knit-scarf') && (
          <g transform={`translate(${nx}, ${ny})`}>
            <rect
              x="-86"
              y="-14"
              width="172"
              height="40"
              rx="20"
              fill="#EFE2CE"
              stroke="#5D4037"
              strokeWidth="4.5"
            />
            <rect
              x="22"
              y="18"
              width="42"
              height="68"
              rx="14"
              fill="#E5D3B8"
              stroke="#5D4037"
              strokeWidth="4.5"
            />
            <path
              d="M -56 -12 L -56 24 M -20 -10 L -20 26 M 16 -10 L 16 26 M 52 -12 L 52 24"
              stroke="#C9B294"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Head accessory */}
        {equipped.includes('straw-hat') && (
          <g transform={`translate(${hx}, ${hy}) rotate(${anchor.headTiltDeg - 4})`}>
            <ellipse
              cx="0"
              cy="18"
              rx="105"
              ry="26"
              fill="#EBD09B"
              stroke="#5D4037"
              strokeWidth="4.5"
            />
            <path
              d="M -62 12 C -58 -42 58 -42 62 12 Z"
              fill="#F2DDA9"
              stroke="#5D4037"
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M -60 4 Q 0 18 60 4"
              fill="none"
              stroke="#B85D43"
              strokeWidth="11"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Black cat glowing night eyes egg */}
        {hasNightEyes && (
          <g>
            <ellipse
              cx={anchor.leftEye[0]}
              cy={anchor.leftEye[1]}
              rx="16"
              ry="14"
              fill="#FFE474"
              opacity="0.92"
            />
            <ellipse
              cx={anchor.rightEye[0]}
              cy={anchor.rightEye[1]}
              rx="16"
              ry="14"
              fill="#FFE474"
              opacity="0.92"
            />
            <ellipse cx={anchor.leftEye[0]} cy={anchor.leftEye[1]} rx="5" ry="11" fill="#322316" />
            <ellipse cx={anchor.rightEye[0]} cy={anchor.rightEye[1]} rx="5" ry="11" fill="#322316" />
          </g>
        )}
      </g>
    </svg>
  );
};
