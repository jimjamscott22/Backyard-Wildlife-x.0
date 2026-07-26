import { describe, expect, it } from 'vitest';
import { chooseBirdVariant, getEligibleSpecies, getSpawnChance, weightedChoice } from '../../src/systems/spawnDirector.js';

const placement = (tileKey, itemId) => [tileKey, { tileKey, itemId, object3d: { position: { x: 0, y: 0, z: 0 } } }];

describe('spawn director rules', () => {
  it('counts distinct attractors and Birdbath boost', () => {
    expect(getSpawnChance(new Map())).toBe(0);
    expect(getSpawnChance(new Map([placement('0:0', 'birdFeeder')]))).toBeCloseTo(0.27);
    expect(getSpawnChance(new Map([
      placement('0:0', 'birdFeeder'), placement('1:0', 'berryBush'),
      placement('2:0', 'peanutPlatform'), placement('3:0', 'birdbath'),
    ]))).toBeCloseTo(0.61);
  });

  it('excludes full feeders while preserving placed-count species weight', () => {
    const placements = new Map([placement('0:0', 'birdFeeder'), placement('1:0', 'birdFeeder')]);
    const agents = [
      { feederPlacement: placements.get('0:0'), isDespawned: () => false },
      { feederPlacement: placements.get('0:0'), isDespawned: () => false },
    ];
    const [bird] = getEligibleSpecies(placements, agents);
    expect(bird.weight).toBe(2);
    expect(bird.availableFeeders.map(({ tileKey }) => tileKey)).toEqual(['1:0']);
  });

  it('chooses by cumulative weight', () => {
    const options = [{ id: 'bird', weight: 1 }, { id: 'chipmunk', weight: 3 }];
    expect(weightedChoice(options, () => 0).id).toBe('bird');
    expect(weightedChoice(options, () => 0.99).id).toBe('chipmunk');
  });

  it('makes cardinals an occasional bird-feeder visitor', () => {
    expect(chooseBirdVariant(() => 0).id).toBe('bluebird');
    expect(chooseBirdVariant(() => 0.74).id).toBe('bluebird');
    expect(chooseBirdVariant(() => 0.75).id).toBe('cardinal');
    expect(chooseBirdVariant(() => 0.99).id).toBe('cardinal');
  });
});
