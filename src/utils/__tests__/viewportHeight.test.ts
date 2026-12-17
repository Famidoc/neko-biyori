import { describe, expect, it } from 'vitest';
import { computeAppViewportHeight } from '../viewportHeight';

describe('computeAppViewportHeight', () => {
  it('returns the exact height when all measurements agree', () => {
    expect(
      computeAppViewportHeight({
        innerHeight: 840,
        clientHeight: 840,
        visualViewportHeight: 840,
        visualViewportScale: 1,
      }),
    ).toBe(840);
  });

  it('clamps to visualViewportHeight when Android PWA innerHeight/clientHeight includes browser chrome', () => {
    expect(
      computeAppViewportHeight({
        innerHeight: 898,
        clientHeight: 898,
        visualViewportHeight: 840,
        visualViewportScale: 1,
      }),
    ).toBe(840);
  });

  it('ignores visualViewportHeight during pinch-zoom', () => {
    expect(
      computeAppViewportHeight({
        innerHeight: 840,
        clientHeight: 840,
        visualViewportHeight: 560,
        visualViewportScale: 1.5,
      }),
    ).toBe(840);
  });

  it('works when visualViewport is unavailable', () => {
    expect(
      computeAppViewportHeight({
        innerHeight: 840,
        clientHeight: 898,
        visualViewportHeight: null,
      }),
    ).toBe(840);
  });

  it('ignores invalid or transient too-small values and returns null when none are valid', () => {
    expect(
      computeAppViewportHeight({
        innerHeight: 0,
        clientHeight: Number.NaN,
        visualViewportHeight: 120,
        visualViewportScale: 1,
      }),
    ).toBeNull();

    expect(
      computeAppViewportHeight({
        innerHeight: 120,
        clientHeight: 840,
        visualViewportHeight: Number.NaN,
      }),
    ).toBe(840);
  });
});
