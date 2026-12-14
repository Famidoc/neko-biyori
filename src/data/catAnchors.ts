import type { CatBreedId } from './types';

export interface CatAnchor {
  leftEye: [number, number];
  rightEye: [number, number];
  hat: [number, number];
  neck: [number, number];
  headTiltDeg: number;
}

/**
 * Exact pixel anchors on the standardized 768x768 cat sprite canvas.
 */
export const CAT_ANCHORS: Record<CatBreedId, CatAnchor> = {
  tabby: {
    leftEye: [317, 204],
    rightEye: [416, 224],
    hat: [372, 112],
    neck: [358, 324],
    headTiltDeg: 8,
  },
  orange: {
    leftEye: [280, 196],
    rightEye: [375, 206],
    hat: [332, 102],
    neck: [332, 314],
    headTiltDeg: 4,
  },
  calico: {
    leftEye: [227, 192],
    rightEye: [326, 184],
    hat: [276, 90],
    neck: [288, 302],
    headTiltDeg: -4,
  },
  tortoiseshell: {
    leftEye: [271, 198],
    rightEye: [368, 210],
    hat: [322, 105],
    neck: [324, 318],
    headTiltDeg: 5,
  },
  tuxedo: {
    leftEye: [221, 206],
    rightEye: [328, 216],
    hat: [278, 110],
    neck: [292, 328],
    headTiltDeg: 5,
  },
  white: {
    leftEye: [227, 192],
    rightEye: [326, 184],
    hat: [276, 90],
    neck: [288, 302],
    headTiltDeg: -4,
  },
  black: {
    leftEye: [254, 202],
    rightEye: [359, 206],
    hat: [308, 104],
    neck: [316, 322],
    headTiltDeg: 2,
  },
};
