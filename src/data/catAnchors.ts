import type { CatBreedId, CatPose } from './types';

export interface PawPalette {
  fur: string;
  stripe: string;
  tip: string;
  pad: string;
}

export interface CatAnchor {
  leftEye: [number, number];
  rightEye: [number, number];
  hat: [number, number];
  neck: [number, number];
  headTiltDeg: number;
  tailSide: 'left' | 'right';
  tailRootX: number;
  pawSplitX: number;
  leftPawPos: [number, number];
  rightPawPos: [number, number];
  pawPalette: PawPalette;
}

/**
 * Exact pixel anchors & anatomical metadata on the standardized 768x768 cat sprite canvas.
 */
export const CAT_ANCHORS: Record<CatBreedId, CatAnchor> = {
  tabby: {
    leftEye: [317, 204],
    rightEye: [416, 224],
    hat: [372, 112],
    neck: [358, 324],
    headTiltDeg: 8,
    tailSide: 'left',
    tailRootX: 292,
    pawSplitX: 356,
    leftPawPos: [305, 535],
    rightPawPos: [400, 535],
    pawPalette: { fur: '#B59676', stripe: '#6E5139', tip: '#F3EAE0', pad: '#E69D9B' },
  },
  orange: {
    leftEye: [280, 196],
    rightEye: [375, 206],
    hat: [332, 102],
    neck: [332, 314],
    headTiltDeg: 4,
    tailSide: 'left',
    tailRootX: 280,
    pawSplitX: 344,
    leftPawPos: [288, 525],
    rightPawPos: [386, 525],
    pawPalette: { fur: '#E69F58', stripe: '#C36A28', tip: '#FAF0E4', pad: '#F0A6A0' },
  },
  calico: {
    leftEye: [227, 192],
    rightEye: [326, 184],
    hat: [276, 90],
    neck: [288, 302],
    headTiltDeg: -4,
    tailSide: 'right',
    tailRootX: 428,
    pawSplitX: 312,
    leftPawPos: [256, 518],
    rightPawPos: [356, 518],
    pawPalette: { fur: '#FBF5EC', stripe: '#D67C43', tip: '#FFFDF9', pad: '#F4A6AC' },
  },
  tortoiseshell: {
    leftEye: [271, 198],
    rightEye: [368, 210],
    hat: [322, 105],
    neck: [324, 318],
    headTiltDeg: 5,
    tailSide: 'right',
    tailRootX: 428,
    pawSplitX: 332,
    leftPawPos: [284, 522],
    rightPawPos: [380, 522],
    pawPalette: { fur: '#624838', stripe: '#D18E52', tip: '#C79261', pad: '#B57A76' },
  },
  tuxedo: {
    leftEye: [221, 206],
    rightEye: [328, 216],
    hat: [278, 110],
    neck: [292, 328],
    headTiltDeg: 5,
    tailSide: 'right',
    tailRootX: 428,
    pawSplitX: 336,
    leftPawPos: [278, 526],
    rightPawPos: [384, 526],
    pawPalette: { fur: '#35383E', stripe: '#222429', tip: '#FAF7F2', pad: '#EFA5AA' },
  },
  white: {
    leftEye: [227, 192],
    rightEye: [326, 184],
    hat: [276, 90],
    neck: [288, 302],
    headTiltDeg: -4,
    tailSide: 'right',
    tailRootX: 428,
    pawSplitX: 312,
    leftPawPos: [256, 518],
    rightPawPos: [356, 518],
    pawPalette: { fur: '#FBF8F3', stripe: '#E4DCD0', tip: '#FFFFFF', pad: '#F6B1B8' },
  },
  black: {
    leftEye: [254, 202],
    rightEye: [359, 206],
    hat: [308, 104],
    neck: [316, 322],
    headTiltDeg: 2,
    tailSide: 'right',
    tailRootX: 428,
    pawSplitX: 334,
    leftPawPos: [280, 524],
    rightPawPos: [380, 524],
    pawPalette: { fur: '#2C2A32', stripe: '#1D1B22', tip: '#36333D', pad: '#7B636E' },
  },
};

export const KITTEN_ANCHORS: Record<CatBreedId, CatAnchor> = {
  tabby: {
    leftEye: [302, 258],
    rightEye: [437, 282],
    hat: [370, 152],
    neck: [376, 408],
    headTiltDeg: 10.1,
    tailSide: 'left',
    tailRootX: 278,
    pawSplitX: 380,
    leftPawPos: [334, 560],
    rightPawPos: [426, 560],
    pawPalette: CAT_ANCHORS.tabby.pawPalette,
  },
  orange: {
    leftEye: [282, 252],
    rightEye: [399, 264],
    hat: [340, 140],
    neck: [346, 396],
    headTiltDeg: 5.9,
    tailSide: 'left',
    tailRootX: 278,
    pawSplitX: 350,
    leftPawPos: [304, 560],
    rightPawPos: [396, 560],
    pawPalette: CAT_ANCHORS.orange.pawPalette,
  },
  calico: {
    leftEye: [267, 292],
    rightEye: [412, 316],
    hat: [340, 186],
    neck: [346, 442],
    headTiltDeg: 9.4,
    tailSide: 'right',
    tailRootX: 448,
    pawSplitX: 350,
    leftPawPos: [304, 560],
    rightPawPos: [396, 560],
    pawPalette: CAT_ANCHORS.calico.pawPalette,
  },
  tortoiseshell: {
    leftEye: [265, 260],
    rightEye: [396, 274],
    hat: [330, 149],
    neck: [336, 405],
    headTiltDeg: 6.1,
    tailSide: 'right',
    tailRootX: 448,
    pawSplitX: 340,
    leftPawPos: [294, 560],
    rightPawPos: [386, 560],
    pawPalette: CAT_ANCHORS.tortoiseshell.pawPalette,
  },
  tuxedo: {
    leftEye: [244, 256],
    rightEye: [369, 259],
    hat: [306, 140],
    neck: [312, 396],
    headTiltDeg: 1.4,
    tailSide: 'right',
    tailRootX: 448,
    pawSplitX: 316,
    leftPawPos: [270, 560],
    rightPawPos: [362, 560],
    pawPalette: CAT_ANCHORS.tuxedo.pawPalette,
  },
  white: {
    leftEye: [260, 238],
    rightEye: [373, 262],
    hat: [316, 132],
    neck: [322, 388],
    headTiltDeg: 12.0,
    tailSide: 'right',
    tailRootX: 448,
    pawSplitX: 326,
    leftPawPos: [280, 560],
    rightPawPos: [372, 560],
    pawPalette: CAT_ANCHORS.white.pawPalette,
  },
  black: {
    leftEye: [261, 256],
    rightEye: [389, 271],
    hat: [325, 146],
    neck: [331, 402],
    headTiltDeg: 6.7,
    tailSide: 'right',
    tailRootX: 448,
    pawSplitX: 335,
    leftPawPos: [289, 560],
    rightPawPos: [381, 560],
    pawPalette: CAT_ANCHORS.black.pawPalette,
  },
};

export interface SleepingPoseAnchor {
  leftEye: [number, number];
  rightEye: [number, number];
  hat: [number, number];
  neck: [number, number];
  headTiltDeg: number;
}

/**
 * Exact pixel anchors for the tucked-paw loaf sleeping pose (768x768 canvas).
 */
export const SLEEPING_ANCHORS: Record<CatBreedId, SleepingPoseAnchor> = {
  tabby: {
    leftEye: [168, 428],
    rightEye: [268, 428],
    hat: [218, 326],
    neck: [216, 540],
    headTiltDeg: 0,
  },
  orange: {
    leftEye: [174, 428],
    rightEye: [270, 428],
    hat: [222, 326],
    neck: [222, 540],
    headTiltDeg: 0,
  },
  calico: {
    leftEye: [168, 414],
    rightEye: [272, 412],
    hat: [220, 310],
    neck: [220, 526],
    headTiltDeg: -1,
  },
  tortoiseshell: {
    leftEye: [168, 426],
    rightEye: [264, 424],
    hat: [216, 324],
    neck: [216, 538],
    headTiltDeg: -1,
  },
  tuxedo: {
    leftEye: [190, 418],
    rightEye: [288, 418],
    hat: [239, 316],
    neck: [240, 534],
    headTiltDeg: 0,
  },
  white: {
    leftEye: [168, 454],
    rightEye: [256, 452],
    hat: [212, 360],
    neck: [214, 558],
    headTiltDeg: -1,
  },
  black: {
    leftEye: [172, 420],
    rightEye: [268, 420],
    hat: [220, 320],
    neck: [220, 536],
    headTiltDeg: 0,
  },
};

export const KITTEN_SLEEPING_ANCHORS: Record<CatBreedId, SleepingPoseAnchor> = {
  tabby: {
    leftEye: [178, 440],
    rightEye: [286, 440],
    hat: [232, 318],
    neck: [232, 552],
    headTiltDeg: 0,
  },
  orange: {
    leftEye: [184, 438],
    rightEye: [292, 436],
    hat: [238, 320],
    neck: [238, 552],
    headTiltDeg: -1,
  },
  calico: {
    leftEye: [184, 440],
    rightEye: [296, 438],
    hat: [240, 316],
    neck: [240, 552],
    headTiltDeg: -1,
  },
  tortoiseshell: {
    leftEye: [186, 446],
    rightEye: [294, 442],
    hat: [240, 328],
    neck: [240, 556],
    headTiltDeg: -2,
  },
  tuxedo: {
    leftEye: [192, 446],
    rightEye: [296, 444],
    hat: [244, 324],
    neck: [244, 556],
    headTiltDeg: -1,
  },
  white: {
    leftEye: [172, 424],
    rightEye: [266, 422],
    hat: [219, 312],
    neck: [220, 548],
    headTiltDeg: -1,
  },
  black: {
    leftEye: [184, 440],
    rightEye: [288, 438],
    hat: [236, 328],
    neck: [236, 554],
    headTiltDeg: -1,
  },
};

export function getCatAnchor(breed: CatBreedId, isKitten = false): CatAnchor {
  return isKitten ? KITTEN_ANCHORS[breed] : CAT_ANCHORS[breed];
}

export function getCatPoseAnchor(
  breed: CatBreedId,
  isKitten = false,
  pose: CatPose = 'idle',
): CatAnchor {
  const base = getCatAnchor(breed, isKitten);
  if (pose !== 'sleeping') return base;
  const sleeping = isKitten
    ? KITTEN_SLEEPING_ANCHORS[breed]
    : SLEEPING_ANCHORS[breed];
  return {
    ...base,
    ...sleeping,
  };
}
