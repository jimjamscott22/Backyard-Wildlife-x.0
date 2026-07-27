import { describe, expect, it, vi } from 'vitest';
import { canAfford, credit, spend } from '../../src/systems/economy.js';
import { createGameState } from '../../src/systems/gameState.js';

describe('economy', () => {
  it('spends exact costs and rejects overspending', () => {
    expect(canAfford(25, 25)).toBe(true);
    expect(spend(100, 25)).toBe(75);
    expect(() => spend(24, 25)).toThrow('Insufficient Acorns');
  });

  it('credits positive whole-number token values', () => {
    expect(credit(0, 4)).toBe(4);
    expect(() => credit(0, 0)).toThrow('Acorn credit must be a positive integer');
  });
});

describe('game state', () => {
  it('places once per tile, deducts once, and notifies subscribers', () => {
    const state = createGameState();
    const listener = vi.fn();
    state.subscribe(listener);
    expect(state.placeItem('0:0', 'birdFeeder', { name: 'mesh' })).toBe(true);
    expect(state.placeItem('0:0', 'berryBush', { name: 'other' })).toBe(false);
    expect(state.getState().balance).toBe(75);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('records visits and credits collected tokens', () => {
    const state = createGameState();
    state.recordVisit('chipmunk');
    state.creditAcorns(4);
    expect(state.getState().visitCounts.chipmunk).toBe(1);
    expect(state.getState().balance).toBe(104);
  });

  it('records a bird visit against its variant, leaving the other variants untouched', () => {
    const state = createGameState();
    state.recordVisit('bird', 'blueJay');
    state.recordVisit('bird', 'blueJay');
    expect(state.getState().visitCounts).toMatchObject({ blueJay: 2, robin: 0, cardinal: 0 });
  });

  it('rejects an unknown species and a bird with no variant to record against', () => {
    const state = createGameState();
    expect(() => state.recordVisit('pangolin')).toThrow(/Unknown species/);
    // Birds have no entry of their own, so a variantless sighting has nowhere to go.
    expect(() => state.recordVisit('bird')).toThrow(/Unknown field guide entry/);
    expect(() => state.recordVisit('bird', 'pelican')).toThrow(/Unknown field guide entry/);
  });
});
