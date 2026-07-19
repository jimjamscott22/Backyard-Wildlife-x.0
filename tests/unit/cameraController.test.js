import { describe, expect, it } from 'vitest';
import { getOrthographicBounds } from '../../src/scene/cameraController.js';

describe('orthographic bounds', () => {
  it('preserves vertical span and scales horizontal span by aspect', () => {
    expect(getOrthographicBounds(1600, 800, 10)).toEqual({ left: -10, right: 10, top: 5, bottom: -5 });
    expect(getOrthographicBounds(800, 1600, 10)).toEqual({ left: -2.5, right: 2.5, top: 5, bottom: -5 });
  });
});
