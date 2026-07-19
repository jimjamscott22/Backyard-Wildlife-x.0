import { describe, expect, it } from 'vitest';
import { advanceTokenAges } from '../../src/systems/tokenSystem.js';

describe('Acorn token aging', () => {
  it('keeps young tokens and expires each token exactly once', () => {
    const tokens = [{ id: 'a', ageMs: 14999 }, { id: 'b', ageMs: 1000 }];
    const result = advanceTokenAges(tokens, 1);
    expect(result.active.map(({ id }) => id)).toEqual(['b']);
    expect(result.expired.map(({ id }) => id)).toEqual(['a']);
    expect(result.active[0].ageMs).toBe(1001);
  });
});
