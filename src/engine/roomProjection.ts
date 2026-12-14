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

export function getCatWidthPx(viewportW: number, scale: number): number {
  return Math.max(195, Math.min(330, viewportW * 0.34)) * scale;
}
