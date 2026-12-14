import type { CatBreedId } from './types';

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
    tailRootX: 465,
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
    tailRootX: 472,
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
    tailRootX: 468,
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
    tailRootX: 465,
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
    tailRootX: 465,
    pawSplitX: 334,
    leftPawPos: [280, 524],
    rightPawPos: [380, 524],
    pawPalette: { fur: '#2C2A32', stripe: '#1D1B22', tip: '#36333D', pad: '#7B636E' },
  },
};
