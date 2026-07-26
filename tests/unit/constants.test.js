import { describe, expect, it } from 'vitest';
import { BIRD_VARIANTS, ITEMS, PALETTE, SPECIES, TIMING, WORLD } from '../../src/constants.js';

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
      bird: { speed: 3.5, tokenValue: 2, itemId: 'birdFeeder' },
      squirrel: { speed: 2.5, tokenValue: 3, itemId: 'peanutPlatform' },
      chipmunk: { speed: 3, tokenValue: 4, itemId: 'berryBush' },
    });
    expect(BIRD_VARIANTS).toMatchObject({
      robin: { speciesId: 'bird', weight: 3, tokenValue: 2, modelScale: 1 },
      cardinal: { speciesId: 'bird', weight: 1, tokenValue: 5, modelScale: 0.8 },
    });
  });
});
