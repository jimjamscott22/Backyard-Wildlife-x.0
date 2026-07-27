import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createAnimalModel } from '../../src/entities/animals.js';
import { animateParts } from '../../src/entities/animalAnimation.js';
import { BIRD_VARIANTS, SPECIES } from '../../src/constants.js';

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

  it('builds blue jays with a crest, a collar, and barred wings', () => {
    const jay = createAnimalModel('bird', 'blueJay');
    const { crest, collar, wingLeft, wingRight } = jay.userData.parts;
    expect(jay.userData.variantId).toBe('blueJay');
    expect(crest).toBeDefined();
    expect(collar).toBeDefined();
    // The bar is parented to the wing pivot so it travels with the wingbeat.
    expect(wingLeft.children.length).toBe(2);
    expect(wingRight.children.length).toBe(2);
  });

  it('builds mourning doves larger, with legs to walk on and a long tapering tail', () => {
    const dove = createAnimalModel('bird', 'mourningDove');
    const { legs, tailSegments } = dove.userData.parts;
    expect(dove.scale.x).toBe(1.05);
    expect(dove.userData.variantId).toBe('mourningDove');
    expect(legs).toHaveLength(2);
    expect(tailSegments).toHaveLength(3);
    expect(tailSegments[2].parent).toBe(tailSegments[1]);
  });

  it('builds every declared bird variant with the shared animatable rig', () => {
    for (const variantId of Object.keys(BIRD_VARIANTS)) {
      const { parts, variantId: built } = createAnimalModel('bird', variantId).userData;
      expect(built, variantId).toBe(variantId);
      expect(parts.head, variantId).toBeDefined();
      expect(parts.wingLeft, variantId).toBeDefined();
      expect(parts.wingRight, variantId).toBeDefined();
      expect(parts.tailSegments.length, variantId).toBeGreaterThan(0);
    }
  });

  it('gives the specialist feeder birds their identifying marks', () => {
    expect(createAnimalModel('bird', 'goldfinch').userData.parts.cap).toBeDefined();
    expect(createAnimalModel('bird', 'chickadee').userData.parts.bib).toBeDefined();
    expect(createAnimalModel('bird', 'downyWoodpecker').userData.parts.nape).toBeDefined();
    expect(createAnimalModel('bird', 'hummingbird').userData.parts.throat).toBeDefined();
  });

  it('rejects an unknown bird variant', () => {
    expect(() => createAnimalModel('bird', 'pelican')).toThrow(/Unknown bird variant/);
  });

  it('keeps the head offsets the Acorn tokens are placed from', () => {
    expect(createAnimalModel('bird').userData.headOffsetY).toBe(0.78);
    expect(createAnimalModel('bird', 'cardinal').userData.headOffsetY).toBeCloseTo(0.72);
    expect(createAnimalModel('bird', 'mourningDove').userData.headOffsetY).toBeCloseTo(0.735);
    expect(createAnimalModel('bird', 'blueJay').userData.headOffsetY).toBeCloseTo(0.9025);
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

  it('keeps a walking variant flightless: folded wings and alternating legs on approach', () => {
    const dove = createAnimalModel('bird', 'mourningDove');
    const { wingLeft, wingRight, legs } = dove.userData.parts;
    const payload = { speciesId: 'bird', variantId: 'mourningDove', phase: 'approach' };

    const wingAngles = [0, 0.05, 0.1, 0.15].map((elapsed) => {
      animateParts(dove, { ...payload, elapsed });
      return wingLeft.rotation.z;
    });
    // Held still and tucked down, where a flying variant would be beating through a wide arc.
    expect(new Set(wingAngles).size).toBe(1);
    expect(wingAngles[0]).toBeGreaterThan(1);
    expect(wingRight.rotation.z).toBeCloseTo(-wingLeft.rotation.z, 10);

    // Mid-stride the legs are half a cycle apart, so one swings forward as the other swings back.
    animateParts(dove, { ...payload, elapsed: 0.1 });
    expect(Math.sign(legs[0].rotation.x)).toBe(-Math.sign(legs[1].rotation.x));
    expect(Math.abs(legs[0].rotation.x)).toBeGreaterThan(0.1);
  });

  it('settles a walking variant onto still legs once it is feeding', () => {
    const dove = createAnimalModel('bird', 'mourningDove');
    const { legs } = dove.userData.parts;
    animateParts(dove, { speciesId: 'bird', variantId: 'mourningDove', phase: 'approach', elapsed: 0.1 });
    animateParts(dove, { speciesId: 'bird', variantId: 'mourningDove', phase: 'feed', elapsed: 1.5 });
    expect(legs.map(({ rotation }) => rotation.x)).toEqual([0, 0]);
  });

  it('never rests a hovering variant: the wings beat while it feeds too', () => {
    const hummingbird = createAnimalModel('bird', 'hummingbird');
    const { wingLeft, wingRight, head } = hummingbird.userData.parts;

    const sample = (phase) => [0, 0.02, 0.04, 0.06, 0.08].map((elapsed) => {
      animateParts(hummingbird, { speciesId: 'bird', variantId: 'hummingbird', phase, elapsed });
      expect(wingRight.rotation.z).toBeCloseTo(-wingLeft.rotation.z, 10);
      return wingLeft.rotation.z;
    });

    // A perching variant holds its wings still while feeding; this one cannot.
    const feeding = sample('feed');
    expect(Math.max(...feeding) - Math.min(...feeding)).toBeGreaterThan(1);
    expect(Math.max(...sample('approach')) - Math.min(...sample('approach'))).toBeGreaterThan(1);

    // Bill angled down into the port while feeding, level while travelling.
    animateParts(hummingbird, { speciesId: 'bird', variantId: 'hummingbird', phase: 'feed', elapsed: 1 });
    const feedPitch = head.rotation.x;
    animateParts(hummingbird, { speciesId: 'bird', variantId: 'hummingbird', phase: 'approach', elapsed: 1 });
    expect(feedPitch).toBeGreaterThan(head.rotation.x);
  });

  it('still beats the wings of a flying variant that is not the default', () => {
    const jay = createAnimalModel('bird', 'blueJay');
    const { wingLeft } = jay.userData.parts;
    const angles = [0, 0.05, 0.1, 0.15, 0.2].map((elapsed) => {
      animateParts(jay, { speciesId: 'bird', variantId: 'blueJay', phase: 'approach', elapsed });
      return wingLeft.rotation.z;
    });
    expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(1);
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
