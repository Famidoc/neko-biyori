import type { FurniturePlacement } from '../data/types';

export const ROOM_IMG_WIDTH = 1600;
export const ROOM_IMG_HEIGHT = 900;
export const SPRITE_BOTTOM_PAD_RATIO = 0.0625;
export const SUCCULENT_POT_IMG_X = 665;
export const DEFAULT_CAT_SILL_IMG_X = 805;
export const OPEN_SILL_MIN_IMG_X = 365;
export const OPEN_SILL_MAX_IMG_X = 895;

export interface CoverTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface StagePoint {
  xPct: number;
  bottomPct: number;
  stageX: number;
  stageY: number;
  scale: number;
}

export interface RoomImgPoint {
  imgX: number;
  imgY: number;
}

export function getCoverTransform(stageW: number, stageH: number): CoverTransform {
  const w = Math.max(1, stageW);
  const h = Math.max(1, stageH);
  const scale = Math.max(w / ROOM_IMG_WIDTH, h / ROOM_IMG_HEIGHT);
  const offsetX = (w - ROOM_IMG_WIDTH * scale) / 2;
  const offsetY = (h - ROOM_IMG_HEIGHT * scale) / 2;
  return { scale, offsetX, offsetY };
}

export function roomImgToStage(
  imgX: number,
  imgY: number,
  stageW: number,
  stageH: number,
): StagePoint {
  const w = Math.max(1, stageW);
  const h = Math.max(1, stageH);
  const { scale, offsetX, offsetY } = getCoverTransform(w, h);
  const stageX = offsetX + imgX * scale;
  const stageY = offsetY + imgY * scale;
  return {
    xPct: (stageX / w) * 100,
    bottomPct: ((h - stageY) / h) * 100,
    stageX,
    stageY,
    scale,
  };
}

export function stageToRoomImg(
  xPct: number,
  bottomPct: number,
  stageW: number,
  stageH: number,
): RoomImgPoint {
  const w = Math.max(1, stageW);
  const h = Math.max(1, stageH);
  const { scale, offsetX, offsetY } = getCoverTransform(w, h);
  const stageX = (xPct / 100) * w;
  const stageY = h - (bottomPct / 100) * h;
  return {
    imgX: (stageX - offsetX) / scale,
    imgY: (stageY - offsetY) / scale,
  };
}

export function getWindowsillSurfaceImgY(
  imgX: number,
  kind: 'cat' | 'pot' = 'cat',
): number {
  return (kind === 'cat' ? 585 : 582) - 0.063 * imgX;
}

export function getFloorBaseboardImgY(imgX: number): number {
  return imgX <= 1265 ? 774 - 0.129 * imgX : 611 + 0.193 * (imgX - 1265);
}

export function clampWindowsillImgX(
  rawImgX: number,
  stageW: number,
  stageH: number,
  marginPct = 20,
): number {
  const leftVis = stageToRoomImg(marginPct, 50, stageW, stageH).imgX;
  const rightVis = stageToRoomImg(100 - marginPct, 50, stageW, stageH).imgX;
  const minX = Math.max(OPEN_SILL_MIN_IMG_X, leftVis);
  const maxX = Math.min(OPEN_SILL_MAX_IMG_X, rightVis);
  if (minX > maxX) {
    return Math.max(
      OPEN_SILL_MIN_IMG_X,
      Math.min(OPEN_SILL_MAX_IMG_X, (leftVis + rightVis) / 2),
    );
  }
  return Math.max(minX, Math.min(maxX, rawImgX));
}

export interface WindowsillPlacementParams {
  imgX: number;
  stageW: number;
  stageH: number;
  spriteHeightPx: number;
  kind?: 'cat' | 'pot';
  bottomPadRatio?: number;
}

export function getWindowsillSpritePlacement({
  imgX,
  stageW,
  stageH,
  spriteHeightPx,
  kind = 'cat',
  bottomPadRatio = SPRITE_BOTTOM_PAD_RATIO,
}: WindowsillPlacementParams): {
  xPct: number;
  bottomPct: number;
  surfaceBottomPct: number;
} {
  const h = Math.max(1, stageH);
  const surface = roomImgToStage(
    imgX,
    getWindowsillSurfaceImgY(imgX, kind),
    stageW,
    h,
  );
  const padPct = ((spriteHeightPx * bottomPadRatio) / h) * 100;
  return {
    xPct: surface.xPct,
    bottomPct: surface.bottomPct - padPct,
    surfaceBottomPct: surface.bottomPct,
  };
}

export function isPointOnWindowsill(
  xPct: number,
  bottomPct: number,
  stageW: number,
  stageH: number,
): boolean {
  const { imgX, imgY } = stageToRoomImg(xPct, bottomPct, stageW, stageH);
  return imgX >= 240 && imgX <= 1020 && imgY >= 250 && imgY <= 600;
}

export function clampFloorBottomPctForStage(
  xPct: number,
  rawBottomPct: number,
  stageW: number,
  stageH: number,
  spriteHeightPx: number,
  bottomPadRatio = SPRITE_BOTTOM_PAD_RATIO,
): number {
  const h = Math.max(1, stageH);
  const { imgX } = stageToRoomImg(xPct, rawBottomPct, stageW, h);
  const safeTopImgY = getFloorBaseboardImgY(imgX) + 24;
  const maxSurfaceBottomPct = roomImgToStage(imgX, safeTopImgY, stageW, h).bottomPct;
  const padPct = ((spriteHeightPx * bottomPadRatio) / h) * 100;
  const maxFloorBottomPct = Math.max(8, Math.min(22, maxSurfaceBottomPct - padPct));
  return Math.max(8, Math.min(maxFloorBottomPct, rawBottomPct));
}

export const ACTIVE_WINDOWSILL_SCALE = 0.72;
export const COMPANION_WINDOWSILL_SCALE = 0.72;
export const COMPANION_FLOOR_SCALE = 0.96;

export function getCompanionBaseScale(surface: 'floor' | 'windowsill'): number {
  return surface === 'windowsill' ? COMPANION_WINDOWSILL_SCALE : COMPANION_FLOOR_SCALE;
}

export function getCatWidthPx(viewportW: number, scale: number): number {
  return Math.max(195, Math.min(330, viewportW * 0.34)) * scale;
}

export type FloorFurnitureId =
  | 'yarn-basket'
  | 'plush-cushion'
  | 'cardboard-box'
  | 'scratch-post';

export const DEFAULT_FLOOR_PLACEMENTS: Record<
  FloorFurnitureId,
  { mobile: FurniturePlacement; desktop: FurniturePlacement }
> = {
  'yarn-basket': {
    mobile: { x: 12.5, y: 13 },
    desktop: { x: 17.5, y: 10 },
  },
  'plush-cushion': {
    mobile: { x: 50, y: 6 },
    desktop: { x: 50, y: 6 },
  },
  'cardboard-box': {
    mobile: { x: 68.5, y: 19 },
    desktop: { x: 64.5, y: 15 },
  },
  'scratch-post': {
    mobile: { x: 88.5, y: 14 },
    desktop: { x: 88, y: 15 },
  },
};

const FLOOR_IDS: FloorFurnitureId[] = [
  'yarn-basket',
  'plush-cushion',
  'cardboard-box',
  'scratch-post',
];

const FLOOR_CANDIDATES: FurniturePlacement[] = [
  { x: 27, y: 11 },
  { x: 32, y: 14 },
  { x: 64, y: 11 },
  { x: 72, y: 12 },
  { x: 18, y: 12 },
  { x: 82, y: 12 },
  { x: 46, y: 12 },
];

export function resolveSmartFloorPlacement(
  itemId: FloorFurnitureId,
  placedFurniture: string[],
  furnitureLayout: Record<string, FurniturePlacement> | undefined,
  isMobile: boolean,
): FurniturePlacement {
  const explicit = furnitureLayout?.[itemId];
  if (explicit) {
    return explicit;
  }

  const def = DEFAULT_FLOOR_PLACEMENTS[itemId][isMobile ? 'mobile' : 'desktop'];
  const customOthers = FLOOR_IDS.filter(
    (id) => id !== itemId && placedFurniture.includes(id) && furnitureLayout?.[id],
  ).map((id) => furnitureLayout![id]);

  const weightedDist = (a: FurniturePlacement, b: FurniturePlacement) =>
    Math.hypot(a.x - b.x, (a.y - b.y) * 1.4);

  const obstructed = customOthers.some((other) => weightedDist(def, other) < 16);
  if (!obstructed) {
    return def;
  }

  const allOtherPositions = FLOOR_IDS.filter(
    (id) => id !== itemId && placedFurniture.includes(id),
  ).map(
    (id) =>
      furnitureLayout?.[id] ??
      DEFAULT_FLOOR_PLACEMENTS[id][isMobile ? 'mobile' : 'desktop'],
  );

  if (allOtherPositions.length === 0) {
    return def;
  }

  // Also avoid center default cat standing zone (x: 50, y: 10) unless needed
  const centerCatSpot: FurniturePlacement = { x: 50, y: 10 };
  let bestSpot = def;
  let bestScore = -1;
  for (const cand of FLOOR_CANDIDATES) {
    const minFurnDist = Math.min(...allOtherPositions.map((pos) => weightedDist(cand, pos)));
    const catClearance = weightedDist(cand, centerCatSpot) * 0.65;
    const score = Math.min(minFurnDist, catClearance);
    if (score > bestScore) {
      bestScore = score;
      bestSpot = cand;
    }
  }
  return bestSpot;
}

/**
 * Exact visible outdoor window glass quadrilateral in 1600x900 room image coordinates
 * (strictly inside left sheer curtain, right curtain, top wooden sash, and bottom sash).
 */
export const WINDOW_GLASS_CORNERS_IMG: readonly [
  RoomImgPoint,
  RoomImgPoint,
  RoomImgPoint,
  RoomImgPoint,
] = [
  { imgX: 340, imgY: 128 },
  { imgX: 920, imgY: 185 },
  { imgX: 920, imgY: 488 },
  { imgX: 340, imgY: 512 },
];

export interface WindowGlassPoint {
  xPct: number;
  topPct: number;
  stageX: number;
  stageY: number;
}

export interface WindowGlassProjection {
  points: [WindowGlassPoint, WindowGlassPoint, WindowGlassPoint, WindowGlassPoint];
  clipPolygonCss: string;
  bounds: {
    leftPct: number;
    topPct: number;
    widthPct: number;
    heightPct: number;
    minX: number;
    minY: number;
    width: number;
    height: number;
  };
}

/**
 * Projects the outdoor window glass polygon onto any rendered cover-fit stage (or Polaroid canvas).
 */
export function getWindowGlassProjection(
  stageW: number,
  stageH: number,
): WindowGlassProjection {
  const w = Math.max(1, stageW);
  const h = Math.max(1, stageH);
  const { scale, offsetX, offsetY } = getCoverTransform(w, h);

  const points = WINDOW_GLASS_CORNERS_IMG.map((pt) => {
    const stageX = offsetX + pt.imgX * scale;
    const stageY = offsetY + pt.imgY * scale;
    return {
      xPct: (stageX / w) * 100,
      topPct: (stageY / h) * 100,
      stageX,
      stageY,
    };
  }) as [WindowGlassPoint, WindowGlassPoint, WindowGlassPoint, WindowGlassPoint];

  const clipPolygonCss = `polygon(${points
    .map((p) => `${p.xPct.toFixed(2)}% ${p.topPct.toFixed(2)}%`)
    .join(', ')})`;

  const rawMinX = Math.min(...points.map((p) => p.stageX));
  const rawMaxX = Math.max(...points.map((p) => p.stageX));
  const rawMinY = Math.min(...points.map((p) => p.stageY));
  const rawMaxY = Math.max(...points.map((p) => p.stageY));

  const minX = Math.max(0, Math.min(w, rawMinX));
  const maxX = Math.max(minX, Math.min(w, rawMaxX));
  const minY = Math.max(0, Math.min(h, rawMinY));
  const maxY = Math.max(minY, Math.min(h, rawMaxY));
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);

  return {
    points,
    clipPolygonCss,
    bounds: {
      leftPct: (minX / w) * 100,
      topPct: (minY / h) * 100,
      widthPct: (width / w) * 100,
      heightPct: (height / h) * 100,
      minX,
      minY,
      width,
      height,
    },
  };
}
