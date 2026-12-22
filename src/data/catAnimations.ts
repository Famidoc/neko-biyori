import type { CatBreedId } from './types';

export type CatLocomotionKind = 'walk' | 'run' | 'jump';

export interface LocomotionSheetSpec {
  src: string;
  frames: number;
  fps: number;
  loop: boolean;
  frameWidth: number;
  frameHeight: number;
  scaleBoost: number;
}

const ADULT_LOCOMOTION_BREEDS = new Set<CatBreedId>([
  'tabby',
  'orange',
  'calico',
  'tortoiseshell',
  'tuxedo',
  'white',
  'black',
]);
const KITTEN_LOCOMOTION_BREEDS = new Set<CatBreedId>([
  'tabby',
  'orange',
  'calico',
  'tortoiseshell',
  'tuxedo',
  'white',
  'black',
]);

function buildAdultSheets(breed: CatBreedId): Record<CatLocomotionKind, LocomotionSheetSpec> {
  return {
    walk: {
      src: `./assets/cats/${breed}/anim/walk.webp`,
      frames: 4,
      fps: 7.5,
      loop: true,
      frameWidth: 512,
      frameHeight: 512,
      scaleBoost: 1.12,
    },
    run: {
      src: `./assets/cats/${breed}/anim/run.webp`,
      frames: 4,
      fps: 10.5,
      loop: true,
      frameWidth: 512,
      frameHeight: 512,
      scaleBoost: 1.16,
    },
    jump: {
      src: `./assets/cats/${breed}/anim/jump.webp`,
      frames: 4,
      fps: 6,
      loop: false,
      frameWidth: 512,
      frameHeight: 512,
      scaleBoost: 1.14,
    },
  };
}

function buildKittenSheets(breed: CatBreedId): Record<CatLocomotionKind, LocomotionSheetSpec> {
  return {
    walk: {
      src: `./assets/cats/${breed}/kitten/anim/walk.webp`,
      frames: 4,
      fps: 8.5,
      loop: true,
      frameWidth: 512,
      frameHeight: 512,
      scaleBoost: 1.08,
    },
    run: {
      src: `./assets/cats/${breed}/kitten/anim/run.webp`,
      frames: 4,
      fps: 11.5,
      loop: true,
      frameWidth: 512,
      frameHeight: 512,
      scaleBoost: 1.12,
    },
    jump: {
      src: `./assets/cats/${breed}/kitten/anim/jump.webp`,
      frames: 4,
      fps: 6,
      loop: false,
      frameWidth: 512,
      frameHeight: 512,
      scaleBoost: 1.1,
    },
  };
}

const SHEET_CACHE = new Map<string, Record<CatLocomotionKind, LocomotionSheetSpec>>();

export function getCatLocomotionSheet(
  breed: CatBreedId,
  kind: CatLocomotionKind,
  isKitten = false,
): LocomotionSheetSpec | null {
  const enabled = isKitten
    ? KITTEN_LOCOMOTION_BREEDS.has(breed)
    : ADULT_LOCOMOTION_BREEDS.has(breed);
  if (!enabled) return null;

  const key = `${breed}:${isKitten ? 'kitten' : 'adult'}`;
  let sheets = SHEET_CACHE.get(key);
  if (!sheets) {
    sheets = isKitten ? buildKittenSheets(breed) : buildAdultSheets(breed);
    SHEET_CACHE.set(key, sheets);
  }
  return sheets[kind];
}

export function hasLocomotionSheets(breed: CatBreedId, isKitten = false): boolean {
  return getCatLocomotionSheet(breed, 'walk', isKitten) !== null;
}

export function resolveLocomotionFrameIndex(
  spec: Pick<LocomotionSheetSpec, 'frames' | 'fps' | 'loop'>,
  elapsedSec: number,
  progress = 0,
): number {
  if (spec.frames <= 1) return 0;
  if (spec.loop) {
    return Math.floor(Math.max(0, elapsedSec) * spec.fps) % spec.frames;
  }
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.16) return 0;
  if (p < 0.5) return Math.min(1, spec.frames - 1);
  if (p < 0.82) return Math.min(2, spec.frames - 1);
  return spec.frames - 1;
}

export interface JumpArcInput {
  startX: number;
  startBottom: number;
  startScale: number;
  endX: number;
  endBottom: number;
  endScale: number;
  progress: number;
  arcHeightPct?: number;
}

export interface JumpArcPoint {
  xPct: number;
  bottomPct: number;
  scale: number;
  airborneFactor: number;
  liftPct: number;
}

export function evaluateJumpArc({
  startX,
  startBottom,
  startScale,
  endX,
  endBottom,
  endScale,
  progress,
  arcHeightPct,
}: JumpArcInput): JumpArcPoint {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.16) {
    return {
      xPct: startX,
      bottomPct: startBottom,
      scale: startScale,
      airborneFactor: 0,
      liftPct: 0,
    };
  }
  if (p >= 0.86) {
    return {
      xPct: endX,
      bottomPct: endBottom,
      scale: endScale,
      airborneFactor: 0,
      liftPct: 0,
    };
  }
  const u = (p - 0.16) / 0.7;
  const baseY = startBottom + (endBottom - startBottom) * u;
  const peakExtra =
    arcHeightPct ??
    Math.max(13, Math.min(20, 12 + Math.abs(endBottom - startBottom) * 0.25));
  const airborneFactor = 4 * u * (1 - u);
  const liftPct = airborneFactor * peakExtra;
  return {
    xPct: startX + (endX - startX) * u,
    bottomPct: baseY + liftPct,
    scale: startScale + (endScale - startScale) * u,
    airborneFactor,
    liftPct,
  };
}
