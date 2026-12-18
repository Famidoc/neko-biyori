import React, { useEffect, useRef, useState } from 'react';
import { getCatAnchor, type PawPalette } from '../data/catAnchors';
import {
  getCatLocomotionSheet,
  hasLocomotionSheets,
  resolveLocomotionFrameIndex,
  type CatLocomotionKind,
} from '../data/catAnimations';
import type { CatMicroAction } from '../data/catBehaviors';
import { getCatSpritePath } from '../data/growth';
import type { CatBreedId, CatPose } from '../data/types';

interface AnimatedCatProps {
  breed: CatBreedId;
  pose: CatPose;
  alt: string;
  isKitten?: boolean;
  microAction: CatMicroAction;
  locomotionProgressRef?: React.RefObject<number>;
  highFiveReady: boolean;
  tailExcited: boolean;
  isAirplaneEars: boolean;
  isSleeping: boolean;
  paused: boolean;
}

const imageCache = new Map<string, HTMLImageElement>();
const imageListeners = new Map<string, Set<() => void>>();

function getOrLoadCatImage(src: string, onLoad: () => void): HTMLImageElement | null {
  const cached = imageCache.get(src);
  if (cached) {
    if (cached.complete) {
      if (cached.naturalWidth > 0) return cached;
      // Broken/evicted image from previous attempt: drop and retry
      imageCache.delete(src);
      imageListeners.delete(src);
    } else {
      let listeners = imageListeners.get(src);
      if (!listeners) {
        listeners = new Set();
        imageListeners.set(src, listeners);
      }
      listeners.add(onLoad);
      return null;
    }
  }

  let listeners = imageListeners.get(src);
  if (!listeners) {
    listeners = new Set();
    imageListeners.set(src, listeners);
  }
  listeners.add(onLoad);

  const img = new Image();
  img.onload = () => {
    const cbs = imageListeners.get(src);
    imageListeners.delete(src);
    cbs?.forEach((cb) => cb());
  };
  img.onerror = () => {
    imageCache.delete(src);
    imageListeners.delete(src);
  };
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
  isKitten = false,
  microAction,
  locomotionProgressRef,
  highFiveReady,
  tailExcited,
  isAirplaneEars,
  isSleeping,
  paused,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [imgReadyTick, setImgReadyTick] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [canvasFallback, setCanvasFallback] = useState(false);
  const [hasPaintedCanvas, setHasPaintedCanvas] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);
  const paintedRef = useRef(false);
  const canvasSize =
    typeof window !== 'undefined' && window.innerWidth < 640 ? 512 : 768;

  // Store live props in a ref so the 60fps RAF loop doesn't tear down on prop tweaks
  const stateRef = useRef({
    breed,
    pose,
    isKitten,
    microAction,
    highFiveReady,
    tailExcited,
    isAirplaneEars,
    isSleeping,
  });
  stateRef.current = {
    breed,
    pose,
    isKitten,
    microAction,
    highFiveReady,
    tailExcited,
    isAirplaneEars,
    isSleeping,
  };
  const progressHolderRef = useRef(locomotionProgressRef);
  progressHolderRef.current = locomotionProgressRef;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const src = getCatSpritePath(breed, pose, isKitten);
  const loadedImg = getOrLoadCatImage(src, () => setImgReadyTick((t) => t + 1));

  useEffect(() => {
    if (!loadedImg) {
      paintedRef.current = false;
      setHasPaintedCanvas(false);
    }
  }, [src, loadedImg]);

  useEffect(() => {
    paintedRef.current = false;
    setHasPaintedCanvas(false);
  }, [canvasKey]);

  // Recover cleanly if mobile OS evicts 2D canvas backing store while app is backgrounded
  useEffect(() => {
    if (paused || reducedMotion || canvasFallback || !loadedImg) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setCanvasFallback(true);
    };
    const handleContextRestored = () => {
      setCanvasFallback(false);
      setCanvasKey((k) => k + 1);
    };
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const ctx = canvasRef.current?.getContext('2d') as
        | (CanvasRenderingContext2D & { isContextLost?: () => boolean })
        | null
        | undefined;
      if (!ctx || ctx.isContextLost?.()) {
        setCanvasFallback(false);
        setCanvasKey((k) => k + 1);
      }
    };

    canvas.addEventListener('contextlost', handleContextLost);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('contextrestored', handleContextRestored);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      canvas.removeEventListener('contextlost', handleContextLost);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('contextrestored', handleContextRestored);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [canvasKey, canvasFallback, paused, reducedMotion, loadedImg]);

  // Eagerly preload all 5 poses (and lazy-load locomotion sheets if available) for current breed & growth appearance
  useEffect(() => {
    const poses: CatPose[] = ['idle', 'happy', 'eating', 'sleeping', 'playful'];
    poses.forEach((p) => {
      getOrLoadCatImage(getCatSpritePath(breed, p, isKitten), () =>
        setImgReadyTick((t) => t + 1),
      );
    });
    if (hasLocomotionSheets(breed, isKitten)) {
      (['walk', 'run', 'jump'] as const).forEach((kind) => {
        const spec = getCatLocomotionSheet(breed, kind, isKitten);
        if (spec) {
          getOrLoadCatImage(spec.src, () => setImgReadyTick((t) => t + 1));
        }
      });
    }
  }, [breed, isKitten]);

  useEffect(() => {
    if (paused || reducedMotion || canvasFallback || !loadedImg) return;

    let cancelled = false;
    let rafId = 0;
    const twitchSchedule = { nextAt: performance.now() + 2600, until: 0, side: 'left' as 'left' | 'right' };

    const markPainted = () => {
      if (!cancelled && !paintedRef.current) {
        paintedRef.current = true;
        setHasPaintedCanvas(true);
      }
    };

    const renderFrame = (now: number) => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      const st = stateRef.current;
      const curSrc = getCatSpritePath(st.breed, st.pose, st.isKitten);
      const img = getOrLoadCatImage(curSrc, () => setImgReadyTick((t) => t + 1));

      if (canvas && img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const ctx = canvas.getContext('2d') as
          | (CanvasRenderingContext2D & { isContextLost?: () => boolean })
          | null;
        if (!ctx || ctx.isContextLost?.()) {
          setCanvasFallback(true);
          return;
        }
        try {
          const S = 768;
          const scale = canvasSize / S;
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          ctx.clearRect(0, 0, S, S);

          const locoKind: CatLocomotionKind | null =
            st.microAction === 'walking'
              ? 'walk'
              : st.microAction === 'running'
                ? 'run'
                : st.microAction === 'jumping'
                  ? 'jump'
                  : null;

          if (locoKind && !st.isSleeping) {
            const sheetSpec = getCatLocomotionSheet(st.breed, locoKind, st.isKitten);
            if (sheetSpec) {
              const sheetImg = getOrLoadCatImage(sheetSpec.src, () =>
                setImgReadyTick((t) => t + 1),
              );
              if (sheetImg && sheetImg.naturalWidth > 0) {
                const frameIdx = resolveLocomotionFrameIndex(
                  sheetSpec,
                  now / 1000,
                  progressHolderRef.current?.current ?? 0,
                );
                const drawW = S * sheetSpec.scaleBoost;
                const drawH = S * sheetSpec.scaleBoost;
                const dx = (S - drawW) / 2;
                const dy = S - drawH;
                ctx.drawImage(
                  sheetImg,
                  frameIdx * sheetSpec.frameWidth,
                  0,
                  sheetSpec.frameWidth,
                  sheetSpec.frameHeight,
                  dx,
                  dy,
                  drawW,
                  drawH,
                );
                markPainted();
                if (!cancelled) {
                  rafId = requestAnimationFrame(renderFrame);
                }
                return;
              }
            }
          }

          if (st.pose === 'sleeping' || st.isSleeping) {
            ctx.drawImage(img, 0, 0, S, S);
            markPainted();
            if (!cancelled) {
              rafId = requestAnimationFrame(renderFrame);
            }
            return;
          }

          const anchor = getCatAnchor(st.breed, st.isKitten);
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

          // 1. EARS REGION (avoid slicing upper eye edge on big-eyed kittens)
          const earSplitY = st.isKitten
            ? Math.max(115, Math.min(185, Math.round(Math.min(anchor.leftEye[1], anchor.rightEye[1]) - 42)))
            : 152;
          const drawEarHalf = (leftHalf: boolean) => {
            const sx = leftHalf ? 0 : headMidX;
            const sw = leftHalf ? headMidX : S - headMidX;
            const pivotX = leftHalf ? headMidX - 58 : headMidX + 58;
            const pivotY = earSplitY - 4;
            let rot = 0;
            let scaleY = 1;
            if (st.isAirplaneEars) {
              rot = leftHalf ? -0.14 : 0.14;
              scaleY = 0.88;
            } else if (st.microAction === 'sniff') {
              rot = leftHalf ? 0.05 : -0.05;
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

          // 2. MAIN UPPER BODY & HEAD (y: earSplitY..pawTopY, excluding outer tail area)
          const isScratching = st.microAction === 'scratch-post';
          const pawTopY = isScratching ? 555 : 605;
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

          // Middle torso (y: tailTopY..pawTopY) excluding outer tail side
          const bodyX0 = anchor.tailSide === 'left' ? anchor.tailRootX : 0;
          const bodyX1 = anchor.tailSide === 'left' ? S : anchor.tailRootX;
          ctx.drawImage(
            img,
            bodyX0,
            tailTopY,
            bodyX1 - bodyX0,
            pawTopY - tailTopY,
            bodyX0,
            tailTopY,
            bodyX1 - bodyX0,
            pawTopY - tailTopY,
          );

          // 3. SEAMLESS ANIMATED REAL WATERCOLOR TAIL
          const tailFreq = st.tailExcited
            ? 11.5
            : st.microAction === 'running'
              ? 8.5
              : st.pose === 'playful' || st.microAction === 'walking' || isScratching
                ? 6.4
                : st.microAction === 'sniff'
                  ? 4.5
                  : st.isSleeping
                    ? 1.4
                    : 3.1;
          const tailAmp = st.tailExcited
            ? 24
            : st.pose === 'playful' || st.pose === 'happy' || isScratching
              ? 14
              : st.microAction === 'sniff'
                ? 11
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
              const srcW = Math.min(sw + 0.8, img.naturalWidth - sx);
              if (srcW > 0) {
                ctx.drawImage(
                  img,
                  sx,
                  tailTopY,
                  srcW,
                  S - tailTopY,
                  sx + swayX,
                  tailTopY + wave,
                  srcW,
                  S - tailTopY,
                );
              }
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
                const srcW = Math.min(cw + 0.8, img.naturalWidth - sx);
                const srcH = Math.min(ch + 0.8, img.naturalHeight - sy);
                if (srcW > 0 && srcH > 0) {
                  ctx.drawImage(
                    img,
                    sx,
                    sy,
                    srcW,
                    srcH,
                    sx + dx,
                    sy + dy,
                    srcW,
                    srcH,
                  );
                }
              }
            }
          }

          // 5. ALTERNATING REAL FRONT PAWS (y: pawTopY..S) during walking, running, kneading, or scratching post
          const pawX0 = anchor.tailSide === 'left' ? anchor.tailRootX : 0;
          const pawX1 = anchor.tailSide === 'left' ? S : anchor.tailRootX;
          const isRunning = st.microAction === 'running';
          const isStepping =
            st.microAction === 'walking' ||
            isRunning ||
            st.microAction === 'knead' ||
            isScratching;

          if (!isStepping) {
            ctx.drawImage(
              img,
              pawX0,
              pawTopY,
              pawX1 - pawX0,
              S - pawTopY,
              pawX0,
              pawTopY,
              pawX1 - pawX0,
              S - pawTopY,
            );
          } else {
            const stepSpeed = isScratching
              ? 15
              : isRunning
                ? 19
                : st.microAction === 'walking'
                  ? 14
                  : 7.5;
            const stepAmp = isScratching
              ? 30
              : isRunning
                ? 24
                : st.microAction === 'walking'
                  ? 20
                  : 14;
            const liftL = Math.max(0, Math.sin(tSec * stepSpeed)) * stepAmp;
            const liftR = Math.max(0, -Math.sin(tSec * stepSpeed)) * stepAmp;
            const reachL = isScratching ? liftL * 0.42 : 0;
            const reachR = isScratching ? liftR * 0.42 : 0;
            const split = anchor.pawSplitX;

            // Left paw side
            ctx.save();
            ctx.translate(-reachL, -liftL);
            ctx.drawImage(
              img,
              pawX0,
              pawTopY,
              split - pawX0,
              S - pawTopY,
              pawX0,
              pawTopY,
              split - pawX0,
              S - pawTopY,
            );
            ctx.restore();

            // Right paw side
            ctx.save();
            ctx.translate(-reachR, -liftR);
            ctx.drawImage(
              img,
              split,
              pawTopY,
              pawX1 - split,
              S - pawTopY,
              split,
              pawTopY,
              pawX1 - split,
              S - pawTopY,
            );
            ctx.restore();
          }

          // 6. ARTICULATED RAISED WATERCOLOR PAWS & ACTION ACCENTS
          const [lpx, lpy] = anchor.leftPawPos;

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
          } else if (isScratching) {
            // Delicate sisal claw streaks & specs in front of reaching real paws (no floating extra paw stubs)
            const swipe = Math.abs(Math.sin(tSec * 15));
            const arcX = lpx - 86;
            const arcY = lpy + 28;
            ctx.save();
            ctx.globalAlpha = 0.45 + 0.45 * swipe;
            ctx.strokeStyle = '#FFF5DE';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            for (let i = -1; i <= 1; i++) {
              const offsetY = i * 18 + (swipe - 0.5) * 14;
              ctx.beginPath();
              ctx.moveTo(arcX + 10, arcY + offsetY - 12);
              ctx.quadraticCurveTo(arcX - 18, arcY + offsetY + 4, arcX - 2, arcY + offsetY + 26);
              ctx.stroke();
            }
            ctx.fillStyle = '#E8B872';
            ctx.beginPath();
            ctx.arc(arcX - 22, arcY - 20 + swipe * 10, 4, 0, Math.PI * 2);
            ctx.arc(arcX - 16, arcY + 34 - swipe * 8, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (st.microAction === 'sniff') {
            // Delicate pulsing scent/breath wisps in front of nose toward succulent pot
            const noseX = anchor.leftEye[0] - 26;
            const noseY = anchor.leftEye[1] + 44;
            const pulse = 0.5 + 0.5 * Math.sin(tSec * 7.2);
            ctx.save();
            ctx.globalAlpha = 0.4 + 0.48 * pulse;
            ctx.strokeStyle = '#7AA86E';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            for (let i = 0; i < 3; i++) {
              const dy = (i - 1) * 18;
              const drift = pulse * 14 + i * 4;
              ctx.beginPath();
              ctx.moveTo(noseX - drift * 0.4, noseY + dy);
              ctx.quadraticCurveTo(
                noseX - 18 - drift,
                noseY + dy - 10,
                noseX - 32 - drift,
                noseY + dy - 2,
              );
              ctx.stroke();
            }
            ctx.fillStyle = '#A8D08D';
            ctx.beginPath();
            ctx.arc(noseX - 42 - pulse * 12, noseY - 22, 4, 0, Math.PI * 2);
            ctx.arc(noseX - 36 - pulse * 10, noseY + 20, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          markPainted();
        } catch {
          setCanvasFallback(true);
          return;
        }
      }

      if (!cancelled) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame(performance.now());
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [paused, reducedMotion, canvasFallback, canvasSize, canvasKey, loadedImg, imgReadyTick]);

  if (paused || reducedMotion || !loadedImg || canvasFallback) {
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
    <div className="relative h-full w-full">
      {!hasPaintedCanvas && (
        <img
          src={src}
          alt={alt}
          fetchPriority="high"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
      )}
      <canvas
        key={canvasKey}
        ref={canvasRef}
        width={canvasSize}
        height={canvasSize}
        aria-label={alt}
        className={`pointer-events-none h-full w-full object-contain ${
          hasPaintedCanvas ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
