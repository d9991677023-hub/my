import { describe, expect, it } from 'vitest';
import {
  calculateTargetDimensions,
  PHOTO_MAX_SIDE,
  THUMBNAIL_MAX_SIDE,
} from './imageCompression';

describe('calculateTargetDimensions', () => {
  it('scales down landscape images preserving aspect ratio', () => {
    expect(calculateTargetDimensions(4000, 3000, PHOTO_MAX_SIDE)).toEqual({
      width: 1600,
      height: 1200,
    });
    expect(calculateTargetDimensions(1600, 1200, THUMBNAIL_MAX_SIDE)).toEqual({
      width: 300,
      height: 225,
    });
  });

  it('scales down portrait images preserving aspect ratio', () => {
    expect(calculateTargetDimensions(3024, 4032, PHOTO_MAX_SIDE)).toEqual({
      width: 1200,
      height: 1600,
    });
    expect(calculateTargetDimensions(1200, 1600, THUMBNAIL_MAX_SIDE)).toEqual({
      width: 225,
      height: 300,
    });
  });

  it('does not upscale images smaller than maxSide', () => {
    expect(calculateTargetDimensions(1024, 768, PHOTO_MAX_SIDE)).toEqual({
      width: 1024,
      height: 768,
    });
    expect(calculateTargetDimensions(240, 180, THUMBNAIL_MAX_SIDE)).toEqual({
      width: 240,
      height: 180,
    });
  });

  it('throws for non-positive dimensions', () => {
    expect(() => calculateTargetDimensions(0, 100, PHOTO_MAX_SIDE)).toThrow();
    expect(() => calculateTargetDimensions(100, -5, PHOTO_MAX_SIDE)).toThrow();
  });
});
