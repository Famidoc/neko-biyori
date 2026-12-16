import React, { useId } from 'react';
import { getCatPoseAnchor } from '../data/catAnchors';
import type { CatBreedId, CatPose } from '../data/types';

interface AccessoryOverlayProps {
  breed: CatBreedId;
  pose: CatPose;
  equipped: string[];
  hasNightEyes: boolean;
  isKitten?: boolean;
}

const INK = '#4E342E';

function renderAccessoryArtwork(
  accId: string,
  uid: string,
  eyeGeom?: {
    lx: number;
    ly: number;
    rx: number;
    ry: number;
    mx: number;
    my: number;
    dist: number;
    angleDeg: number;
  },
) {
  switch (accId) {
    case 'red-bandana':
      return (
        <g filter={`url(#${uid}-shadow)`}>
          <path
            d="M -92 -12 Q 0 26 92 -12 L 98 12 Q 0 46 -98 12 Z"
            fill={`url(#${uid}-red-grad)`}
            stroke={INK}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M -72 6 Q 0 32 72 6 L 18 82 Q 0 96 -18 82 Z"
            fill={`url(#${uid}-gingham)`}
            stroke={INK}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Stitching & natural fold shadow */}
          <path
            d="M -60 12 Q 0 34 60 12 L 12 76 Q 0 85 -12 76 Z"
            fill="none"
            stroke="#FFF4E6"
            strokeOpacity="0.65"
            strokeWidth="2.5"
            strokeDasharray="6 5"
            strokeLinejoin="round"
          />
          <path
            d="M -18 22 Q 0 30 22 20"
            fill="none"
            stroke="#6E1E1B"
            strokeOpacity="0.35"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      );

    case 'gold-bell':
      return (
        <g filter={`url(#${uid}-shadow)`}>
          <path
            d="M -86 -10 Q 0 28 86 -10"
            fill="none"
            stroke="#7B2E26"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M -86 -10 Q 0 28 86 -10"
            fill="none"
            stroke={INK}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M -78 -6 Q 0 28 78 -6"
            fill="none"
            stroke="#E5B78A"
            strokeWidth="2"
            strokeDasharray="5 6"
            strokeLinecap="round"
          />
          {/* Small brass buckle loop */}
          <rect
            x="-12"
            y="8"
            width="24"
            height="12"
            rx="5"
            fill={`url(#${uid}-gold)`}
            stroke={INK}
            strokeWidth="3"
          />
          {/* Glossy 3D golden bell */}
          <circle
            cx="0"
            cy="32"
            r="21"
            fill={`url(#${uid}-gold)`}
            stroke={INK}
            strokeWidth="4"
          />
          <ellipse cx="-7" cy="24" rx="5.5" ry="4" fill="#FFFBE0" opacity="0.9" />
          <path
            d="M -11 38 L 11 38"
            stroke={INK}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="0" cy="40" r="4.5" fill={INK} />
        </g>
      );

    case 'bow-tie':
      return (
        <g filter={`url(#${uid}-shadow)`} transform="translate(0, 10)">
          {/* Ribbon collar strap */}
          <path
            d="M -80 -14 Q 0 14 80 -14"
            fill="none"
            stroke="#4F799E"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Left & Right pleated wings */}
          <path
            d="M 0 0 C -26 -24 -64 -34 -68 -14 C -72 6 -66 28 -48 26 C -26 24 -10 10 0 0 Z"
            fill={`url(#${uid}-blue-plaid)`}
            stroke={INK}
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <path
            d="M 0 0 C 26 -24 64 -34 68 -14 C 72 6 66 28 48 26 C 26 24 10 10 0 0 Z"
            fill={`url(#${uid}-blue-plaid)`}
            stroke={INK}
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          {/* Inner pleat folds */}
          <path
            d="M -18 -2 L -46 -6 M -18 4 L -44 10 M 18 -2 L 46 -6 M 18 4 L 44 10"
            stroke="#365775"
            strokeOpacity="0.45"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Center knot */}
          <rect
            x="-14"
            y="-14"
            width="28"
            height="28"
            rx="10"
            fill="#88B4D9"
            stroke={INK}
            strokeWidth="4.2"
          />
          <ellipse cx="-4" cy="-5" rx="4" ry="2.5" fill="#EBF5FC" opacity="0.7" />
        </g>
      );

    case 'knit-scarf':
      return (
        <g filter={`url(#${uid}-shadow)`}>
          {/* Trailing scarf tail */}
          <g transform="translate(30, 14) rotate(-8)">
            <rect
              x="-20"
              y="0"
              width="46"
              height="74"
              rx="14"
              fill={`url(#${uid}-knit)`}
              stroke={INK}
              strokeWidth="4.2"
            />
            <path
              d="M -8 10 Q 4 22 -8 34 Q 4 46 -8 58 M 12 10 Q 0 22 12 34 Q 0 46 12 58"
              fill="none"
              stroke="#B89E7E"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Fringe tassels */}
            <path
              d="M -12 74 L -14 88 M -2 75 L -2 90 M 8 75 L 8 90 M 18 74 L 20 88"
              stroke={INK}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
          {/* Main cozy neck wrap */}
          <path
            d="M -90 -16 Q 0 18 90 -16 Q 98 6 88 26 Q 0 54 -88 26 Q -98 6 -90 -16 Z"
            fill={`url(#${uid}-knit)`}
            stroke={INK}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Cable-knit diagonal ribs */}
          <path
            d="M -62 -6 C -54 8 -60 22 -52 30 M -28 2 C -20 16 -26 30 -18 38 M 8 4 C 16 18 10 32 18 38 M 44 -2 C 52 12 46 24 54 32"
            fill="none"
            stroke="#B89E7E"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      );

    case 'cape-cloak':
      return (
        <g filter={`url(#${uid}-shadow)`}>
          {/* Little Red Riding Hood tartan cape body */}
          <path
            d="M -84 -10 Q 0 24 84 -10 L 122 86 Q 0 118 -122 86 Z"
            fill={`url(#${uid}-gingham)`}
            stroke={INK}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Draping cape fold lines */}
          <path
            d="M -46 18 L -66 86 M 46 18 L 66 86"
            stroke="#6B1D1A"
            strokeOpacity="0.35"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Fluffy cream fur collar trim */}
          <path
            d="M -92 -12 C -70 16 -34 26 0 26 C 34 26 70 16 92 -12 C 98 4 86 24 64 28 C 44 38 22 40 0 36 C -22 40 -44 38 -64 28 C -86 24 -98 4 -92 -12 Z"
            fill="#FFF7EB"
            stroke={INK}
            strokeWidth="4"
            strokeLinejoin="round"
          />
          {/* Golden ribbon tie */}
          <path
            d="M 0 26 L -22 52 M 0 26 L 22 52"
            stroke="#D99B38"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <circle cx="0" cy="26" r="8" fill="#F2C14E" stroke={INK} strokeWidth="3.2" />
        </g>
      );

    case 'straw-hat':
      return (
        <g filter={`url(#${uid}-shadow)`}>
          {/* Hat brim */}
          <ellipse
            cx="0"
            cy="18"
            rx="114"
            ry="30"
            fill={`url(#${uid}-straw)`}
            stroke={INK}
            strokeWidth="4.5"
          />
          <ellipse
            cx="0"
            cy="20"
            rx="94"
            ry="20"
            fill="none"
            stroke="#C79E59"
            strokeWidth="2.5"
            strokeDasharray="10 6"
          />
          {/* Crown */}
          <path
            d="M -66 14 C -62 -46 62 -46 66 14 Z"
            fill={`url(#${uid}-straw)`}
            stroke={INK}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <path
            d="M -52 -10 Q 0 2 52 -10"
            fill="none"
            stroke="#C79E59"
            strokeWidth="2.5"
            strokeDasharray="8 6"
          />
          {/* Terracotta ribbon + little white daisy */}
          <path
            d="M -64 4 Q 0 20 64 4 L 66 14 Q 0 28 -66 14 Z"
            fill="#C75C46"
            stroke={INK}
            strokeWidth="3.2"
          />
          <g transform="translate(52, 6)">
            <circle cx="-6" cy="-4" r="5" fill="#FFFDF9" stroke={INK} strokeWidth="1.8" />
            <circle cx="6" cy="-4" r="5" fill="#FFFDF9" stroke={INK} strokeWidth="1.8" />
            <circle cx="-5" cy="5" r="5" fill="#FFFDF9" stroke={INK} strokeWidth="1.8" />
            <circle cx="5" cy="5" r="5" fill="#FFFDF9" stroke={INK} strokeWidth="1.8" />
            <circle cx="0" cy="0" r="4.5" fill="#F5C451" stroke={INK} strokeWidth="1.8" />
          </g>
        </g>
      );

    case 'beret-hat':
      return (
        <g filter={`url(#${uid}-shadow)`} transform="translate(6, -6) rotate(-8)">
          {/* Little beret stem */}
          <path
            d="M 4 -42 Q 10 -56 18 -54"
            fill="none"
            stroke={INK}
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Slouchy caramel wool beret */}
          <path
            d="M -78 16 C -106 -14 -72 -48 6 -46 C 84 -44 108 -10 80 18 C 46 32 -44 32 -78 16 Z"
            fill={`url(#${uid}-caramel)`}
            stroke={INK}
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          {/* Soft wool drape creases */}
          <path
            d="M -46 -18 Q -10 -28 32 -22 M 24 -4 Q 52 2 64 12"
            fill="none"
            stroke="#8A4B24"
            strokeOpacity="0.4"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Dark leather rim band */}
          <path
            d="M -72 14 Q 0 28 72 14"
            fill="none"
            stroke="#593522"
            strokeWidth="8"
            strokeLinecap="round"
          />
        </g>
      );

    case 'sakura-clip':
      return (
        <g filter={`url(#${uid}-shadow)`} transform="translate(66, 20) rotate(14)">
          {/* Green leaf */}
          <path
            d="M -18 4 C -42 -12 -46 14 -20 18 Z"
            fill="#88B57B"
            stroke={INK}
            strokeWidth="3.2"
          />
          {/* Secondary tiny blossom */}
          <g transform="translate(-18, 12) scale(0.7)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <path
                key={deg}
                transform={`rotate(${deg})`}
                d="M 0 0 C -10 -14 -8 -28 0 -24 C 8 -28 10 -14 0 0 Z"
                fill="#FAD0D9"
                stroke={INK}
                strokeWidth="3.5"
              />
            ))}
            <circle cx="0" cy="0" r="5.5" fill="#F5C451" />
          </g>
          {/* Primary sakura blossom */}
          <g transform="translate(8, -2)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <path
                key={deg}
                transform={`rotate(${deg})`}
                d="M 0 0 C -12 -16 -9 -32 0 -27 C 9 -32 12 -16 0 0 Z"
                fill={`url(#${uid}-sakura)`}
                stroke={INK}
                strokeWidth="3.4"
              />
            ))}
            <circle cx="0" cy="0" r="6.5" fill="#F7C752" stroke={INK} strokeWidth="2.2" />
          </g>
        </g>
      );

    case 'flower-wreath':
      return (
        <g filter={`url(#${uid}-shadow)`} transform="translate(0, 10)">
          {/* Woven leafy vine */}
          <path
            d="M -86 12 Q 0 -16 86 12"
            fill="none"
            stroke="#5D8252"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M -68 2 C -78 -14 -56 -20 -52 -4 M 68 2 C 78 -14 56 -20 52 -4 M -18 -8 C -26 -24 -4 -26 0 -10"
            fill="#84B374"
            stroke={INK}
            strokeWidth="2.8"
          />
          {/* Blueberries */}
          <circle cx="-30" cy="0" r="6.5" fill="#6F8EC4" stroke={INK} strokeWidth="2.4" />
          <circle cx="32" cy="1" r="6.5" fill="#6F8EC4" stroke={INK} strokeWidth="2.4" />
          {/* Three daisies */}
          {[
            { x: -52, y: 2, s: 0.9 },
            { x: 0, y: -6, s: 1.15 },
            { x: 54, y: 3, s: 0.9 },
          ].map((fl, idx) => (
            <g key={idx} transform={`translate(${fl.x}, ${fl.y}) scale(${fl.s})`}>
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <ellipse
                  key={deg}
                  transform={`rotate(${deg})`}
                  cx="0"
                  cy="-11"
                  rx="5.5"
                  ry="9"
                  fill="#FFFDF8"
                  stroke={INK}
                  strokeWidth="2.2"
                />
              ))}
              <circle cx="0" cy="0" r="7" fill="#F6C344" stroke={INK} strokeWidth="2.2" />
            </g>
          ))}
        </g>
      );

    case 'crown-mini':
      return (
        <g filter={`url(#${uid}-shadow)`} transform="translate(0, 8)">
          <path
            d="M -44 18 L -52 -24 L -22 -4 L 0 -36 L 22 -4 L 52 -24 L 44 18 Z"
            fill={`url(#${uid}-gold)`}
            stroke={INK}
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <rect
            x="-46"
            y="10"
            width="92"
            height="14"
            rx="6"
            fill="#E2A42B"
            stroke={INK}
            strokeWidth="3.8"
          />
          {/* Pearl tips */}
          <circle cx="-52" cy="-26" r="6.5" fill="#FFFDF7" stroke={INK} strokeWidth="2.8" />
          <circle cx="0" cy="-38" r="7.5" fill="#FFFDF7" stroke={INK} strokeWidth="2.8" />
          <circle cx="52" cy="-26" r="6.5" fill="#FFFDF7" stroke={INK} strokeWidth="2.8" />
          {/* Center ruby & side sapphires */}
          <ellipse cx="0" cy="4" rx="8" ry="10" fill="#D94848" stroke={INK} strokeWidth="2.5" />
          <ellipse cx="-2" cy="1" rx="2.5" ry="3.5" fill="#FFD2D2" />
          <circle cx="-26" cy="8" r="4.5" fill="#5D92C9" stroke={INK} strokeWidth="2" />
          <circle cx="26" cy="8" r="4.5" fill="#5D92C9" stroke={INK} strokeWidth="2" />
        </g>
      );

    case 'starlight-wreath':
      return (
        <g filter={`url(#${uid}-shadow)`} transform="translate(0, 8)">
          {/* Curved golden laurel band */}
          <path
            d="M -86 14 Q 0 -18 86 14"
            fill="none"
            stroke="#C98A24"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M -86 14 Q 0 -18 86 14"
            fill="none"
            stroke={INK}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Golden laurel leaf pairs */}
          {[
            { x: -64, y: 8, deg: -32 },
            { x: -34, y: -1, deg: -16 },
            { x: 34, y: -1, deg: 16 },
            { x: 64, y: 8, deg: 32 },
          ].map((leaf, idx) => (
            <g key={idx} transform={`translate(${leaf.x}, ${leaf.y}) rotate(${leaf.deg})`}>
              <ellipse
                cx="-8"
                cy="-6"
                rx="13"
                ry="6"
                transform="rotate(-24)"
                fill={`url(#${uid}-gold)`}
                stroke={INK}
                strokeWidth="2.5"
              />
              <ellipse
                cx="8"
                cy="6"
                rx="12"
                ry="5.5"
                transform="rotate(20)"
                fill={`url(#${uid}-gold)`}
                stroke={INK}
                strokeWidth="2.5"
              />
            </g>
          ))}
          {/* Center and side 4-point twinkling stars */}
          {[
            { x: 0, y: -16, s: 1.05 },
            { x: -48, y: -2, s: 0.72 },
            { x: 48, y: -2, s: 0.72 },
          ].map((st, idx) => (
            <g key={idx} transform={`translate(${st.x}, ${st.y}) scale(${st.s})`}>
              <path
                d="M 0 -18 Q 3 -4 16 0 Q 3 4 0 18 Q -3 4 -16 0 Q -3 -4 0 -18 Z"
                fill="#FFF4B8"
                stroke={INK}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <circle cx="0" cy="0" r="3.2" fill="#FFFDF5" />
            </g>
          ))}
          {/* Ivory pearl accents */}
          <circle cx="-22" cy="-5" r="4.5" fill="#FFFDF7" stroke={INK} strokeWidth="2.2" />
          <circle cx="22" cy="-5" r="4.5" fill="#FFFDF7" stroke={INK} strokeWidth="2.2" />
        </g>
      );

    case 'round-glasses': {
      const r = eyeGeom ? Math.max(28, eyeGeom.dist * 0.34) : 32;
      const lx = eyeGeom ? -eyeGeom.dist / 2 : -44;
      const rx = eyeGeom ? eyeGeom.dist / 2 : 44;
      return (
        <g
          filter={`url(#${uid}-shadow)`}
          transform={
            eyeGeom
              ? `translate(${eyeGeom.mx}, ${eyeGeom.my}) rotate(${eyeGeom.angleDeg})`
              : 'translate(0, 0)'
          }
        >
          {/* Nose bridge */}
          <path
            d={`M ${lx + r} -4 Q 0 -14 ${rx - r} -4`}
            fill="none"
            stroke="#9C6B3B"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Left & Right round lenses */}
          {[lx, rx].map((cx, i) => (
            <g key={i}>
              <circle
                cx={cx}
                cy="0"
                r={r}
                fill="rgba(232, 246, 255, 0.24)"
                stroke="#7A4F2B"
                strokeWidth="5.5"
              />
              <circle cx={cx} cy="0" r={r - 2.5} fill="none" stroke="#D9A86C" strokeWidth="2" />
              <path
                d={`M ${cx - r * 0.55} ${-r * 0.25} L ${cx - r * 0.12} ${-r * 0.65}`}
                stroke="rgba(255,255,255,0.75)"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      );
    }

    case 'star-sunglasses': {
      const w = eyeGeom ? Math.max(36, eyeGeom.dist * 0.41) : 40;
      const h = w * 0.72;
      const lx = eyeGeom ? -eyeGeom.dist / 2 : -46;
      const rx = eyeGeom ? eyeGeom.dist / 2 : 46;
      return (
        <g
          filter={`url(#${uid}-shadow)`}
          transform={
            eyeGeom
              ? `translate(${eyeGeom.mx}, ${eyeGeom.my}) rotate(${eyeGeom.angleDeg})`
              : 'translate(0, 0)'
          }
        >
          {/* Cream frame bridge */}
          <path
            d={`M ${lx + w * 0.6} -8 Q 0 -16 ${rx - w * 0.6} -8`}
            fill="none"
            stroke="#FFF6E8"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d={`M ${lx + w * 0.6} -8 Q 0 -16 ${rx - w * 0.6} -8`}
            fill="none"
            stroke={INK}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {[lx, rx].map((cx, i) => (
            <g key={i}>
              <rect
                x={cx - w}
                y={-h * 0.85}
                width={w * 2}
                height={h * 1.75}
                rx={h * 0.68}
                fill="#FFF6E8"
                stroke={INK}
                strokeWidth="4"
              />
              <rect
                x={cx - w + 6}
                y={-h * 0.85 + 6}
                width={w * 2 - 12}
                height={h * 1.75 - 12}
                rx={h * 0.52}
                fill={`url(#${uid}-amber-lens)`}
                stroke={INK}
                strokeWidth="2.5"
              />
              <path
                d={`M ${cx - w * 0.5} ${-h * 0.3} L ${cx - w * 0.05} ${-h * 0.62}`}
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      );
    }

    default:
      return null;
  }
}

const AccessoryDefs: React.FC<{ uid: string }> = ({ uid }) => (
  <defs>
    <filter id={`${uid}-shadow`} x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#3B2414" floodOpacity="0.24" />
    </filter>
    <linearGradient id={`${uid}-red-grad`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#DE564E" />
      <stop offset="100%" stopColor="#AC342E" />
    </linearGradient>
    <pattern id={`${uid}-gingham`} width="22" height="22" patternUnits="userSpaceOnUse">
      <rect width="22" height="22" fill="#D4463E" />
      <rect width="11" height="22" fill="#B52E28" fillOpacity="0.45" />
      <rect width="22" height="11" fill="#FFF2E6" fillOpacity="0.28" />
      <rect width="11" height="11" fill="#F29F8F" fillOpacity="0.25" />
    </pattern>
    <pattern id={`${uid}-blue-plaid`} width="18" height="18" patternUnits="userSpaceOnUse">
      <rect width="18" height="18" fill="#6395C2" />
      <rect width="9" height="18" fill="#46739E" fillOpacity="0.45" />
      <rect width="18" height="9" fill="#DCECF9" fillOpacity="0.3" />
    </pattern>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFE68C" />
      <stop offset="50%" stopColor="#F0B93A" />
      <stop offset="100%" stopColor="#C4831D" />
    </linearGradient>
    <linearGradient id={`${uid}-straw`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#F7E2AF" />
      <stop offset="100%" stopColor="#DFBA73" />
    </linearGradient>
    <linearGradient id={`${uid}-caramel`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#DC8E55" />
      <stop offset="100%" stopColor="#AC5E2F" />
    </linearGradient>
    <linearGradient id={`${uid}-knit`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#F5EAD8" />
      <stop offset="100%" stopColor="#DFCCB0" />
    </linearGradient>
    <linearGradient id={`${uid}-sakura`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE9EF" />
      <stop offset="100%" stopColor="#F29DB3" />
    </linearGradient>
    <linearGradient id={`${uid}-amber-lens`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#5C3D2E" stopOpacity="0.92" />
      <stop offset="100%" stopColor="#9E6234" stopOpacity="0.78" />
    </linearGradient>
  </defs>
);

export const AccessoryOverlay: React.FC<AccessoryOverlayProps> = ({
  breed,
  pose,
  equipped,
  hasNightEyes,
  isKitten = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const anchor = getCatPoseAnchor(breed, isKitten, pose);
  const [nx, ny] = anchor.neck;
  const [hx, hy] = anchor.hat;
  const [lx, ly] = anchor.leftEye;
  const [rx, ry] = anchor.rightEye;

  const dx = rx - lx;
  const dy = ry - ly;
  const eyeGeom = {
    lx,
    ly,
    rx,
    ry,
    mx: (lx + rx) / 2,
    my: (ly + ry) / 2,
    dist: Math.hypot(dx, dy),
    angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
  };

  // Match exact Pillow pose transforms in SVG CW coordinates (Pillow rotates CCW, SVG rotates CW)
  const poseTransform =
    pose === 'eating'
      ? 'rotate(-3.2, 384, 700)'
      : pose === 'playful'
        ? 'translate(0, -14) rotate(3.8, 384, 680)'
        : '';

  const neckIds = ['cape-cloak', 'knit-scarf', 'red-bandana', 'gold-bell', 'bow-tie'];
  const headIds = [
    'straw-hat',
    'beret-hat',
    'sakura-clip',
    'flower-wreath',
    'crown-mini',
    'starlight-wreath',
  ];
  const faceIds = ['round-glasses', 'star-sunglasses'];

  return (
    <svg
      viewBox="0 0 768 768"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <AccessoryDefs uid={uid} />
      <g transform={poseTransform}>
        {/* Neck slot */}
        {neckIds
          .filter((id) => equipped.includes(id))
          .map((id) => (
            <g
              key={id}
              transform={`translate(${nx}, ${ny})${pose === 'sleeping' ? ' scale(0.86)' : ''}`}
            >
              {renderAccessoryArtwork(id, uid)}
            </g>
          ))}

        {/* Head slot */}
        {headIds
          .filter((id) => equipped.includes(id))
          .map((id) => (
            <g
              key={id}
              transform={`translate(${hx}, ${hy}) rotate(${anchor.headTiltDeg - 4})`}
            >
              {renderAccessoryArtwork(id, uid)}
            </g>
          ))}

        {/* Face slot (glasses aligned to eyes) */}
        {faceIds
          .filter((id) => equipped.includes(id))
          .map((id) => (
            <g key={id}>{renderAccessoryArtwork(id, uid, eyeGeom)}</g>
          ))}

        {/* Black cat glowing night eyes egg */}
        {hasNightEyes && (
          <g>
            <ellipse
              cx={lx}
              cy={ly}
              rx="16"
              ry="14"
              fill="#FFE474"
              opacity="0.92"
            />
            <ellipse
              cx={rx}
              cy={ry}
              rx="16"
              ry="14"
              fill="#FFE474"
              opacity="0.92"
            />
            <ellipse cx={lx} cy={ly} rx="5" ry="11" fill="#322316" />
            <ellipse cx={rx} cy={ry} rx="5" ry="11" fill="#322316" />
          </g>
        )}
      </g>
    </svg>
  );
};

export const AccessoryPreview: React.FC<{ id: string; className?: string }> = ({
  id,
  className = 'h-16 w-16',
}) => {
  const uid = useId().replace(/:/g, '');
  const isNeck = ['red-bandana', 'gold-bell', 'bow-tie', 'knit-scarf', 'cape-cloak'].includes(id);
  const viewBox =
    id === 'cape-cloak'
      ? '-135 -30 270 155'
      : isNeck
        ? '-115 -35 230 135'
        : id === 'round-glasses' || id === 'star-sunglasses'
          ? '-115 -55 230 110'
          : id === 'sakura-clip'
            ? '-20 -45 140 120'
            : '-125 -60 250 115';

  return (
    <svg viewBox={viewBox} className={className} aria-hidden="true">
      <AccessoryDefs uid={uid} />
      {renderAccessoryArtwork(id, uid)}
    </svg>
  );
};
