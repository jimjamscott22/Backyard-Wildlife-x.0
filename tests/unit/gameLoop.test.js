import { describe, expect, it } from 'vitest';
import { clampFrameDelta } from '../../src/game/createGame.js';

describe('frame delta guard', () => {
  it('clamps negative and long frame deltas', () => {
    expect(clampFrameDelta(-1)).toBe(0);
    expect(clampFrameDelta(0.016)).toBe(0.016);
    expect(clampFrameDelta(2)).toBe(0.05);
  });
});
