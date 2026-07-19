import { describe, expect, it } from 'vitest';
import { getPlacementValidity } from '../../src/systems/gridPlacement.js';

const base = { tileKey: '1:1', selectedItemId: 'birdFeeder', balance: 25, placements: new Map() };

describe('placement validity', () => {
  it('distinguishes every invalid reason', () => {
    expect(getPlacementValidity(base)).toBe('valid');
    expect(getPlacementValidity({ ...base, placements: new Map([['1:1', {}]]) })).toBe('occupied');
    expect(getPlacementValidity({ ...base, balance: 24 })).toBe('unaffordable');
    expect(getPlacementValidity({ ...base, selectedItemId: null })).toBe('unselected');
  });
});
