import React, { useEffect, useRef, useState } from 'react';
import { CAT_ANCHORS, type PawPalette } from '../data/catAnchors';
import type { CatMicroAction } from '../data/catBehaviors';
import type { CatBreedId, CatPose } from '../data/types';

interface AnimatedCatProps {
  breed: CatBreedId;
  pose: CatPose;
  alt: string;
  microAction: CatMicroAction;
  highFiveReady: boolean;
  tailExcited: boolean;
  isAirplaneEars: boolean;
  isSleeping: boolean;
  paused: boolean;
}

const imageCache = new Map<string, HTMLImageElement>();

function getOrLoadCatImage(src: string, onLoad: () => void): HTMLImageElement | null {
  const cached = imageCache.get(src);
  if (cached) {
    if (cached.complete && cached.naturalWidth > 0) return cached;
    return null;
  }
  const img = new Image();
  img.onload = onLoad;
  img.src = src;
  imageCache.set(src, img);
  return null;
}

function drawWatercolorPaw(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad: number,
  scale: number,
  palette: PawPalette,
  showBeans: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft drop shadow behind raised paw
  ctx.fillStyle = 'rgba(56, 36, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(3, 6, 30, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Forearm & rounded paw silhouette
  ctx.fillStyle = palette.fur;
  ctx.strokeStyle = '#4E342E';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-22, 62);
  ctx.quadraticCurveTo(-28, 18, -28, -4);
  ctx.bezierCurveTo(-30, -34, 30, -34, 28, -4);
  ctx.quadraticCurveTo(28, 18, 22, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stripe accent on forearm
  ctx.strokeStyle = palette.stripe;
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(-16, 28);
  ctx.quadraticCurveTo(-4, 24, 14, 30);
  ctx.moveTo(-14, 44);
  ctx.quadraticCurveTo(-2, 40, 12, 46);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Mitten tip
  ctx.fillStyle = palette.tip;
  ctx.beginPath();
  ctx.ellipse(0, -6, 24, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  if (showBeans) {
    // Cute central pad & 3 toe beans
    ctx.fillStyle = palette.pad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    [
      [-12, -11],
      [0, -16],
      [12, -11],
    ].forEach(([bx, by]) => {
      ctx.beginPath();
      ctx.ellipse(bx, by, 4.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    // Toe divider lines when facing downward/sideways
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-8, -22);
    ctx.lineTo(-7, -12);
    ctx.moveTo(8, -22);
    ctx.lineTo(7, -12);
    ctx.stroke();
  }

  ctx.restore();
}

export const AnimatedCat: React.FC<AnimatedCatProps> = ({
  breed,
  pose,
  alt,
  microAction,
  highFiveReady,
  tailExcited,
  isAirplaneEars,
  isSleeping,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imgReadyTick, setImgReadyTick] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Store live props in a ref so the 60fps RAF loop doesn't tear down on prop tweaks
  const stateRef = useRef({
    breed,
    pose,
    microAction,
    highFiveReady,
    tailExcited,
    isAirplaneEars,
    isSleeping,
  });
  stateRef.current = {
    breed,
    pose,
    microAction,
    highFiveReady,
    tailExcited,
    isAirplaneEars,
    isSleeping,
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const src = `./assets/cats/${breed}/${pose}.webp`;
  const loadedImg = getOrLoadCatImage(src, () => setImgReadyTick((t) => t + 1));

  useEffect(() => {
    if (paused || reducedMotion) return;

    let rafId = 0;
    const twitchSchedule = { nextAt: performance.now() + 2600, until: 0, side: 'left' as 'left' | 'right' };

    const renderFrame = (now: number) => {
      const canvas = canvasRef.current;
      const st = stateRef.current;
      const curSrc = `./assets/cats/${st.breed}/${st.pose}.webp`;
      const img = getOrLoadCatImage(curSrc, () => setImgReadyTick((t) => t + 1));

      if (canvas && img) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const S = 768;
          ctx.clearRect(0, 0, S, S);

          const anchor = CAT_ANCHORS[st.breed];
          const tSec = now / 1000;
          const headMidX = (anchor.leftEye[0] + anchor.rightEye[0]) / 2;

          // Periodic natural ear twitch every ~3.5-6s
          if (!st.isSleeping && now > twitchSchedule.nextAt) {
            twitchSchedule.until = now + 380;
            twitchSchedule.nextAt = now + 3400 + Math.random() * 2800;
            twitchSchedule.side = Math.random() > 0.5 ? 'left' : 'right';
          }
          const isTwitching = now < twitchSchedule.until;
          const twitchAmt = isTwitching
            ? Math.sin(((twitchSchedule.until - now) / 380) * Math.PI * 2) * 0.08
            : 0;

          // 1. EARS REGION (y: 0..152) with ear twitch or airplane-ears
          const earSplitY = 152;
          const drawEarHalf = (leftHalf: boolean) => {
            const sx = leftHalf ? 0 : headMidX;
            const sw = leftHalf ? headMidX : S - headMidX;
            const pivotX = leftHalf ? headMidX - 58 : headMidX + 58;
            const pivotY = 148;
            let rot = 0;
            let scaleY = 1;
            if (st.isAirplaneEars) {
              rot = leftHalf ? -0.14 : 0.14;
              scaleY = 0.88;
            } else if (
              isTwitching &&
              ((leftHalf && twitchSchedule.side === 'left') ||
                (!leftHalf && twitchSchedule.side === 'right'))
            ) {
              rot = leftHalf ? -twitchAmt : twitchAmt;
            }
            ctx.save();
            ctx.translate(pivotX, pivotY);
            ctx.rotate(rot);
            ctx.scale(1, scaleY);
            ctx.translate(-pivotX, -pivotY);
            ctx.drawImage(img, sx, 0, sw, earSplitY, sx, 0, sw, earSplitY);
            ctx.restore();
          };
          drawEarHalf(true);
          drawEarHalf(false);

          // 2. MAIN UPPER BODY & HEAD (y: earSplitY..605, excluding outer tail area)
          const lowerSplitY = 605;
          const tailTopY = anchor.tailSide === 'left' ? 445 : 535;

          // Head & torso above tailTopY
          ctx.drawImage(
            img,
            0,
            earSplitY,
            S,
            tailTopY - earSplitY,
            0,
            earSplitY,
            S,
            tailTopY - earSplitY,
          );

          // Middle torso (y: tailTopY..lowerSplitY) excluding outer tail side
          const bodyX0 = anchor.tailSide === 'left' ? anchor.tailRootX : 0;
          const bodyX1 = anchor.tailSide === 'left' ? S : anchor.tailRootX;
          ctx.drawImage(
            img,
            bodyX0,
            tailTopY,
            bodyX1 - bodyX0,
            lowerSplitY - tailTopY,
            bodyX0,
            tailTopY,
            bodyX1 - bodyX0,
            lowerSplitY - tailTopY,
          );

          // 3. SEAMLESS ANIMATED REAL WATERCOLOR TAIL
          const tailFreq = st.tailExcited
            ? 11.5
            : st.pose === 'playful' || st.microAction === 'walking'
              ? 6.4
              : st.isSleeping
                ? 1.4
                : 3.1;
          const tailAmp = st.tailExcited
            ? 24
            : st.pose === 'playful' || st.pose === 'happy'
              ? 14
              : st.isSleeping
                ? 4
                : 9;

          if (anchor.tailSide === 'left') {
            const strips = 16;
            const xStart = 64;
            const totalW = anchor.tailRootX - xStart;
            const sw = totalW / strips;
            for (let i = 0; i < strips; i++) {
              const sx = xStart + i * sw;
              const t = (anchor.tailRootX - (sx + sw * 0.5)) / totalW;
              const wave = Math.sin(tSec * tailFreq - t * 2.3) * tailAmp * Math.pow(t, 1.3);
              const swayX = Math.cos(tSec * tailFreq - t * 2.0) * (tailAmp * 0.25) * t;
              ctx.drawImage(
                img,
                sx,
                tailTopY,
                sw + 0.8,
                S - tailTopY,
                sx + swayX,
                tailTopY + wave,
                sw + 0.8,
                S - tailTopY,
              );
            }
          } else {
            // 2D bilinear grid over the real curled tail (u=0 at inner paw edge, v=0 at y=535) -> zero seams & zero extra shadows
            const cols = 10;
            const rows = 6;
            const xEnd = 700;
            const totalW = xEnd - anchor.tailRootX;
            const totalH = S - tailTopY;
            const cw = totalW / cols;
            const ch = totalH / rows;
            for (let r = 0; r < rows; r++) {
              const sy = tailTopY + r * ch;
              const v = (r + 0.5) / rows;
              for (let c = 0; c < cols; c++) {
                const sx = anchor.tailRootX + c * cw;
                const u = (c + 0.5) / cols;
                const weight = Math.pow(u, 1.1) * Math.pow(v, 0.85);
                const dy = Math.sin(tSec * tailFreq - u * 1.9) * (tailAmp * 0.72) * weight;
                const dx = Math.cos(tSec * tailFreq - v * 1.4) * (tailAmp * 0.65) * weight;
                ctx.drawImage(
                  img,
                  sx,
                  sy,
                  cw + 0.8,
                  ch + 0.8,
                  sx + dx,
                  sy + dy,
                  cw + 0.8,
                  ch + 0.8,
                );
              }
            }
          }

          // 5. ALTERNATING FRONT PAWS (y: lowerSplitY..S) during walking or kneading
          const pawX0 = anchor.tailSide === 'left' ? anchor.tailRootX : 0;
          const pawX1 = anchor.tailSide === 'left' ? S : anchor.tailRootX;
          const isStepping = st.microAction === 'walking' || st.microAction === 'knead';

          if (!isStepping) {
            ctx.drawImage(
              img,
              pawX0,
              lowerSplitY,
              pawX1 - pawX0,
              S - lowerSplitY,
              pawX0,
              lowerSplitY,
              pawX1 - pawX0,
              S - lowerSplitY,
            );
          } else {
            const stepSpeed = st.microAction === 'walking' ? 14 : 7.5;
            const stepAmp = st.microAction === 'walking' ? 20 : 14;
            const liftL = Math.max(0, Math.sin(tSec * stepSpeed)) * stepAmp;
            const liftR = Math.max(0, -Math.sin(tSec * stepSpeed)) * stepAmp;
            const split = anchor.pawSplitX;

            // Left paw side
            ctx.save();
            ctx.translate(0, -liftL);
            ctx.drawImage(
              img,
              pawX0,
              lowerSplitY,
              split - pawX0,
              S - lowerSplitY,
              pawX0,
              lowerSplitY,
              split - pawX0,
              S - lowerSplitY,
            );
            ctx.restore();

            // Right paw side
            ctx.save();
            ctx.translate(0, -liftR);
            ctx.drawImage(
              img,
              split,
              lowerSplitY,
              pawX1 - split,
              S - lowerSplitY,
              split,
              lowerSplitY,
              pawX1 - split,
              S - lowerSplitY,
            );
            ctx.restore();
          }

          // 6. ARTICULATED RAISED WATERCOLOR PAWS FOR INTERACTIVE ACTIONS
          const [lpx, lpy] = anchor.leftPawPos;
          const [rpx, rpy] = anchor.rightPawPos;

          if (st.highFiveReady) {
            // Left paw raised high waving toe beans toward owner!
            const bob = Math.sin(tSec * 5.2) * 0.08;
            drawWatercolorPaw(
              ctx,
              lpx - 52,
              lpy - 118 + Math.sin(tSec * 5.2) * 8,
              -0.42 + bob,
              1.05,
              anchor.pawPalette,
              true,
            );
          } else if (st.microAction === 'highfive') {
            // Slap forward & down celebration
            drawWatercolorPaw(
              ctx,
              lpx - 56,
              lpy - 84,
              -0.18,
              1.1,
              anchor.pawPalette,
              true,
            );
          } else if (st.microAction === 'call-wave') {
            const wave = Math.sin(tSec * 12) * 0.28;
            drawWatercolorPaw(
              ctx,
              lpx - 44,
              lpy - 106,
              -0.38 + wave,
              1.0,
              anchor.pawPalette,
              true,
            );
          } else if (st.microAction === 'groom') {
            // Paw lifted beside cheek rubbing in small circle
            const cx = anchor.leftEye[0] - 24 + Math.cos(tSec * 8.5) * 12;
            const cy = anchor.leftEye[1] + 54 + Math.sin(tSec * 8.5) * 10;
            drawWatercolorPaw(
              ctx,
              cx,
              cy,
              0.35 + Math.sin(tSec * 8.5) * 0.14,
              0.92,
              anchor.pawPalette,
              false,
            );
          } else if (st.microAction === 'scratch-post') {
            // Alternating left & right clawing paws!
            const dyL = Math.sin(tSec * 16) * 24;
            const dyR = -Math.sin(tSec * 16) * 24;
            drawWatercolorPaw(ctx, lpx - 18, lpy - 56 + dyL, 0.25, 0.92, anchor.pawPalette, false);
            drawWatercolorPaw(ctx, rpx + 12, rpy - 52 + dyR, 0.22, 0.92, anchor.pawPalette, false);
          } else if (st.pose === 'playful' && st.microAction === 'jumping') {
            // Playful swatting paw during pounce
            drawWatercolorPaw(
              ctx,
              lpx - 46,
              lpy - 72,
              -0.55 + Math.sin(tSec * 14) * 0.2,
              0.98,
              anchor.pawPalette,
              true,
            );
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [paused, reducedMotion, imgReadyTick]);

  if (paused || reducedMotion || !loadedImg) {
    return (
      <img
        src={src}
        alt={alt}
        fetchPriority="high"
        draggable={false}
        className="pointer-events-none h-full w-full object-contain"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={768}
      height={768}
      aria-label={alt}
      className="pointer-events-none h-full w-full object-contain"
    />
  );
};
