import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../../src/seededRandom.js';

describe('seeded random', () => {
  it('produces the same sequence for the same seed', () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(42);
    const draw = (random) => Array.from({ length: 8 }, random);
    expect(draw(first)).toEqual(draw(second));
  });

  it('produces different sequences for different seeds', () => {
    expect(createSeededRandom(1)()).not.toBe(createSeededRandom(2)());
  });

  it('stays within the unit interval', () => {
    const random = createSeededRandom(7);
    for (let index = 0; index < 500; index += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
