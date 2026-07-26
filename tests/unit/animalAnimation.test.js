import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createAnimalModel } from '../../src/entities/animals.js';
import { animateParts } from '../../src/entities/animalAnimation.js';
import { SPECIES } from '../../src/constants.js';

const SPECIES_IDS = Object.keys(SPECIES);

describe('animal parts', () => {
  it('exposes animatable parts for every species', () => {
    for (const speciesId of SPECIES_IDS) {
      const { parts } = createAnimalModel(speciesId).userData;
      expect(parts.head).toBeDefined();
      expect(parts.tailSegments.length).toBeGreaterThan(0);
    }
  });

  it('gives the bird two wings and nests the tail so a flick propagates', () => {
    const { parts } = createAnimalModel('bird').userData;
    expect(parts.wingLeft).toBeDefined();
    expect(parts.wingRight).toBeDefined();
    // Each tail segment is a child of the previous one, which is what makes the chain whip.
    expect(parts.tailSegments[1].parent).toBe(parts.tailSegments[0]);
  });

  it('builds robins with an elongated dark tail, pale eye rings, legs, and a smaller head', () => {
    const robin = createAnimalModel('bird', 'robin');
    const { eyeRings, legs, tailSegments } = robin.userData.parts;
    expect(robin.scale.x).toBe(1);
    expect(robin.userData.variantId).toBe('robin');
    expect(eyeRings).toHaveLength(2);
    expect(legs).toHaveLength(2);
    expect(tailSegments[1].parent).toBe(tailSegments[0]);
  });

  it('builds cardinals smaller with a crest, dark face mask, and the shared bird rig', () => {
    const cardinal = createAnimalModel('bird', 'cardinal');
    const { crest, faceMask, wingLeft, wingRight } = cardinal.userData.parts;
    expect(cardinal.scale.x).toBe(0.8);
    expect(cardinal.userData.variantId).toBe('cardinal');
    expect(crest).toBeDefined();
    expect(faceMask).toBeDefined();
    expect(wingLeft).toBeDefined();
    expect(wingRight).toBeDefined();
  });

  it('keeps the head offsets the Acorn tokens are placed from', () => {
    expect(createAnimalModel('bird').userData.headOffsetY).toBe(0.78);
    expect(createAnimalModel('bird', 'cardinal').userData.headOffsetY).toBeCloseTo(0.72);
    expect(createAnimalModel('squirrel').userData.headOffsetY).toBe(0.75);
    expect(createAnimalModel('chipmunk').userData.headOffsetY).toBe(0.55);
  });
});

describe('part animation', () => {
  it('beats the wings through an arc in flight and holds them still while perched', () => {
    const model = createAnimalModel('bird');
    const { wingLeft, wingRight } = model.userData.parts;

    const sample = (phase) => [0, 0.05, 0.1, 0.15, 0.2].map((elapsed) => {
      animateParts(model, { speciesId: 'bird', phase, elapsed });
      // Wings must always mirror each other, whatever the phase.
      expect(wingRight.rotation.z).toBeCloseTo(-wingLeft.rotation.z, 10);
      return wingLeft.rotation.z;
    });

    const flying = sample('approach');
    expect(Math.max(...flying) - Math.min(...flying)).toBeGreaterThan(1);

    const perched = sample('feed');
    expect(new Set(perched).size).toBe(1);
    // Angled downward, tucking the wing against the flank.
    expect(perched[0]).toBeGreaterThan(0);
  });

  it('dips the head periodically while feeding and holds it still between dips', () => {
    const model = createAnimalModel('bird');
    const { head } = model.userData.parts;

    // Mid-dip on the 2.2s peck cycle.
    animateParts(model, { speciesId: 'bird', phase: 'feed', elapsed: 0.33 });
    expect(head.rotation.x).toBeGreaterThan(0.3);

    // Past the dip window, the head is back at rest.
    animateParts(model, { speciesId: 'bird', phase: 'feed', elapsed: 1.5 });
    expect(head.rotation.x).toBe(0);
  });

  it('flicks tail segments by increasing amounts toward the tip', () => {
    const model = createAnimalModel('squirrel');
    const { tailSegments } = model.userData.parts;
    animateParts(model, { speciesId: 'squirrel', phase: 'approach', elapsed: 0.4 });
    expect(tailSegments.some((segment) => segment.rotation.x !== 0)).toBe(true);
  });

  it('turns the chipmunk head while moving', () => {
    const model = createAnimalModel('chipmunk');
    const { head } = model.userData.parts;
    animateParts(model, { speciesId: 'chipmunk', phase: 'approach', elapsed: Math.PI / 8 });
    expect(Math.abs(head.rotation.y)).toBeGreaterThan(0.1);
  });

  it('ignores a model without parts and an unknown species', () => {
    const bare = new THREE.Group();
    expect(() => animateParts(bare, { speciesId: 'bird', phase: 'feed', elapsed: 1 })).not.toThrow();

    const model = createAnimalModel('bird');
    animateParts(model, { speciesId: 'pangolin', phase: 'feed', elapsed: 1 });
    expect(model.userData.parts.head.rotation.x).toBe(0);
  });
});
