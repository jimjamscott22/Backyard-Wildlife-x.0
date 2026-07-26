import { describe, expect, it } from 'vitest';
import {
  chooseBirdVariant, getEligibleSpecies, getSpawnChance, MAX_SPAWN_CHANCE, variantsForItem, weightedChoice,
} from '../../src/systems/spawnDirector.js';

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

  it('caps the chance once the specialist feeders are placed', () => {
    const everyAttractor = new Map([
      placement('0:0', 'birdFeeder'), placement('1:0', 'berryBush'), placement('2:0', 'peanutPlatform'),
      placement('3:0', 'nyjerSock'), placement('4:0', 'suetCage'), placement('5:0', 'nectarFeeder'),
    ]);
    // Uncapped this would be 0.87, and 0.97 with the Birdbath, which makes the roll meaningless.
    expect(getSpawnChance(everyAttractor)).toBe(MAX_SPAWN_CHANCE);
    expect(getSpawnChance(new Map([...everyAttractor, placement('6:0', 'birdbath')]))).toBe(MAX_SPAWN_CHANCE);
    // The starting catalog is untouched by the cap.
    expect(MAX_SPAWN_CHANCE).toBeGreaterThan(0.61);
  });

  it('treats every bird feeder as eligible for the one bird species', () => {
    const placements = new Map([
      placement('0:0', 'birdFeeder'), placement('1:0', 'nectarFeeder'),
      placement('2:0', 'peanutPlatform'),
    ]);
    const eligible = getEligibleSpecies(placements, []);
    const bird = eligible.find(({ id }) => id === 'bird');
    // Both bird feeders count toward the species' weight and both are available to be assigned.
    expect(bird.weight).toBe(2);
    expect(bird.availableFeeders.map(({ itemId }) => itemId)).toEqual(['birdFeeder', 'nectarFeeder']);
    expect(eligible.find(({ id }) => id === 'chipmunk')).toBeUndefined();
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

  // Bird Feeder weights are robin 3, mourning dove 2, cardinal 1, blue jay 1, so the cumulative
  // boundaries fall at 3/7, 5/7 and 6/7. Rarity is what makes the rare entries worth chasing.
  it('rolls bird variants from common to rare by cumulative weight', () => {
    const roll = (value) => chooseBirdVariant(() => value, 'birdFeeder').id;
    expect(roll(0)).toBe('robin');
    expect(roll(0.42)).toBe('robin');
    expect(roll(0.43)).toBe('mourningDove');
    expect(roll(0.71)).toBe('mourningDove');
    expect(roll(0.72)).toBe('cardinal');
    expect(roll(0.85)).toBe('cardinal');
    expect(roll(0.86)).toBe('blueJay');
    expect(roll(0.99)).toBe('blueJay');
  });

  it('rolls only the variants belonging to the chosen feeder', () => {
    // Which feeders a player owns is the only thing deciding which birds they can ever see.
    expect(variantsForItem('nyjerSock').map(({ id }) => id)).toEqual(['goldfinch', 'houseFinch']);
    expect(variantsForItem('suetCage').map(({ id }) => id)).toEqual(['chickadee', 'downyWoodpecker']);

    for (const value of [0, 0.5, 0.99]) {
      expect(['goldfinch', 'houseFinch']).toContain(chooseBirdVariant(() => value, 'nyjerSock').id);
      expect(['chickadee', 'downyWoodpecker']).toContain(chooseBirdVariant(() => value, 'suetCage').id);
      // The most expensive feeder draws exactly one bird, so its roll is a certainty.
      expect(chooseBirdVariant(() => value, 'nectarFeeder').id).toBe('hummingbird');
    }
  });

  it('rejects a feeder that draws no bird variants', () => {
    expect(() => chooseBirdVariant(() => 0, 'peanutPlatform')).toThrow(/No bird variants for item/);
  });
});
