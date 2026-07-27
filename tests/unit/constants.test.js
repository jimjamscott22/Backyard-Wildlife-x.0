import { describe, expect, it } from 'vitest';
import {
  BIRD_VARIANTS, GUIDE_ENTRY_IDS, GUIDE_GROUPS, guideEntryId,
  INITIAL_STATE, ITEMS, PALETTE, SPECIES, TIMING, WORLD,
} from '../../src/constants.js';

describe('game constants', () => {
  it('preserves the intentional starting-attractor economy', () => {
    expect(ITEMS.birdFeeder.cost + ITEMS.berryBush.cost + ITEMS.peanutPlatform.cost).toBe(100);
    expect(ITEMS.birdbath.cost).toBe(50);
  });

  it('locks simulation timing and caps', () => {
    expect(TIMING).toMatchObject({ spawnCheckMs: 6000, acornTickMs: 10000, tokenLifetimeMs: 15000 });
    expect(WORLD).toMatchObject({ gridSize: 8, animalCap: 8, feederCapacity: 2 });
  });

  it('locks palette and species values', () => {
    expect(PALETTE.sky).toBe(0xffe3b3);
    expect(PALETTE).toMatchObject({ robinBreast: 0xd96f32, berry: 0xf2a65a, water: 0x6ba8d9 });
    expect(SPECIES).toMatchObject({
      bird: { speed: 3.5, tokenValue: 2, itemIds: ['birdFeeder', 'nyjerSock', 'suetCage', 'nectarFeeder'] },
      squirrel: { speed: 2.5, tokenValue: 3, itemIds: ['peanutPlatform'] },
      chipmunk: { speed: 3, tokenValue: 4, itemIds: ['berryBush'] },
    });
    expect(BIRD_VARIANTS).toMatchObject({
      robin: { itemId: 'birdFeeder', weight: 3, tokenValue: 2, modelScale: 1, flight: 'fly' },
      mourningDove: { itemId: 'birdFeeder', weight: 2, tokenValue: 3, flight: 'walk', speedMultiplier: 0.55 },
      cardinal: { itemId: 'birdFeeder', weight: 1, tokenValue: 5, modelScale: 0.8, flight: 'fly' },
      blueJay: { itemId: 'birdFeeder', weight: 1, tokenValue: 6, flight: 'fly' },
      goldfinch: { itemId: 'nyjerSock', weight: 3, tokenValue: 4, flight: 'fly' },
      houseFinch: { itemId: 'nyjerSock', weight: 2, tokenValue: 5, flight: 'fly' },
      chickadee: { itemId: 'suetCage', weight: 3, tokenValue: 4, flight: 'fly' },
      downyWoodpecker: { itemId: 'suetCage', weight: 1, tokenValue: 9, flight: 'fly' },
      hummingbird: { itemId: 'nectarFeeder', weight: 1, tokenValue: 15, flight: 'hover' },
    });
    expect(Object.values(BIRD_VARIANTS).every(({ speciesId }) => speciesId === 'bird')).toBe(true);
  });

  it('prices the full catalog as a long progression past the starting balance', () => {
    const total = Object.values(ITEMS).reduce((sum, { cost }) => sum + cost, 0);
    expect(total).toBe(415);
    expect(total).toBeGreaterThan(INITIAL_STATE.balance);
  });
});

const birdItems = () => Object.values(ITEMS).filter(({ speciesId }) => speciesId === 'bird');
const variantsOfItem = (itemId) => Object.values(BIRD_VARIANTS).filter((variant) => variant.itemId === itemId);

describe('bird variant economy', () => {
  it('ties every variant to a bird-attracting item and gives every such item a variant', () => {
    const itemIds = birdItems().map(({ id }) => id);
    expect(itemIds).toEqual(SPECIES.bird.itemIds);
    for (const itemId of itemIds) expect(variantsOfItem(itemId).length).toBeGreaterThan(0);
    for (const variant of Object.values(BIRD_VARIANTS)) expect(itemIds).toContain(variant.itemId);
  });

  // Rarity has to buy something, or a rare variant is just a differently-coloured robin. Weights are
  // only meaningful against others on the same feeder, so the check is per feeder.
  it('pays the rarer variants on a feeder more per token', () => {
    for (const item of birdItems()) {
      const commonToRare = variantsOfItem(item.id).sort((a, b) => b.weight - a.weight);
      const payouts = commonToRare.map(({ tokenValue }) => tokenValue);
      expect(payouts, item.name).toEqual([...payouts].sort((a, b) => a - b));
    }
  });

  it('raises the floor payout as the feeder gets more expensive', () => {
    const cheapestFirst = birdItems().sort((a, b) => a.cost - b.cost);
    const floors = cheapestFirst.map((item) => Math.min(...variantsOfItem(item.id).map(({ tokenValue }) => tokenValue)));
    // A costlier feeder must never pay less at its worst than a cheaper one does at its worst.
    expect(floors).toEqual([...floors].sort((a, b) => a - b));
  });
});

describe('field guide', () => {
  it('gives every bird variant its own entry and every other species one of its own', () => {
    expect(GUIDE_GROUPS.map(({ speciesId, name }) => [speciesId, name])).toEqual([
      ['bird', 'Birds'], ['squirrel', 'Squirrels'], ['chipmunk', 'Chipmunks'],
    ]);
    expect(GUIDE_ENTRY_IDS).toEqual([
      'robin', 'mourningDove', 'cardinal', 'blueJay', 'goldfinch', 'houseFinch',
      'chickadee', 'downyWoodpecker', 'hummingbird', 'squirrel', 'chipmunk',
    ]);
  });

  it('carries the token value and attracting item each entry pays out', () => {
    const entries = GUIDE_GROUPS.flatMap(({ entries: groupEntries }) => groupEntries);
    expect(entries.find(({ id }) => id === 'blueJay')).toMatchObject({ name: 'Blue Jay', tokenValue: 6, itemName: 'Bird Feeder' });
    expect(entries.find(({ id }) => id === 'hummingbird')).toMatchObject({ tokenValue: 15, itemName: 'Nectar Feeder' });
    expect(entries.find(({ id }) => id === 'chipmunk')).toMatchObject({ name: 'Chipmunk', tokenValue: 4, itemName: 'Berry Bush' });
  });

  it('keys a bird by its variant and a variantless species by itself', () => {
    expect(guideEntryId('bird', 'cardinal')).toBe('cardinal');
    expect(guideEntryId('squirrel')).toBe('squirrel');
  });

  it('starts every entry at zero visits', () => {
    expect(Object.keys(INITIAL_STATE.visitCounts)).toEqual([...GUIDE_ENTRY_IDS]);
    expect(Object.values(INITIAL_STATE.visitCounts).every((count) => count === 0)).toBe(true);
  });
});
