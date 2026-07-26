import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createAnimalAgent, headingToward, nearestExitPoint, sampleFeedDuration, shortestAngleDelta } from '../../src/entities/animalAgent.js';

describe('animal agent', () => {
  it('samples inclusive feed range and applies Birdbath once', () => {
    expect(sampleFeedDuration(() => 0, false)).toBe(8);
    expect(sampleFeedDuration(() => 0.999999, false)).toBeCloseTo(14, 4);
    expect(sampleFeedDuration(() => 0, true)).toBe(10);
  });

  it('keeps cardinals in the bird lifecycle while assigning their premium payout', () => {
    const feederPlacement = { tileKey: '4:4', itemId: 'birdFeeder', object3d: { position: new THREE.Vector3(0, 0, 0) } };
    const agent = createAnimalAgent({
      id: 'cardinal-1', speciesId: 'bird', variantId: 'cardinal', feederPlacement,
      start: new THREE.Vector3(0, 0, 1), random: () => 0, hasBirdbath: () => false,
    });
    expect(agent.speciesId).toBe('bird');
    expect(agent.variantId).toBe('cardinal');
    expect(agent.tokenValue).toBe(5);
    expect(agent.model.scale.x).toBe(0.8);
  });

  it('chooses the geometrically nearest edge', () => {
    expect(nearestExitPoint(new THREE.Vector3(3.9, 0, 0)).x).toBeGreaterThan(4.4);
    expect(nearestExitPoint(new THREE.Vector3(0, 0, -3.9)).z).toBeLessThan(-4.4);
  });

  it('advances ENTER, APPROACH, FEED, LEAVE, then despawns', () => {
    const feederPlacement = { tileKey: '4:4', itemId: 'birdFeeder', object3d: { position: new THREE.Vector3(0, 0, 0) } };
    const agent = createAnimalAgent({
      id: 'bird-1', speciesId: 'bird', feederPlacement,
      start: new THREE.Vector3(0, 0, 0.1), random: () => 0, hasBirdbath: () => false,
    });
    expect(agent.state).toBe('ENTER');
    agent.update(0.01); expect(agent.state).toBe('APPROACH');
    agent.update(0.1); expect(agent.state).toBe('FEED');
    agent.update(8.01); expect(agent.state).toBe('LEAVE');
    for (let i = 0; i < 200 && !agent.isDespawned(); i += 1) agent.update(0.05);
    expect(agent.isDespawned()).toBe(true);
  });

  const distantFeeder = () => ({ tileKey: '4:4', itemId: 'peanutPlatform', object3d: { position: new THREE.Vector3(0, 0, 0) } });

  it('bobs the squirrel upward with a hop while approaching', () => {
    const agent = createAnimalAgent({
      id: 'squirrel-1', speciesId: 'squirrel', feederPlacement: distantFeeder(),
      start: new THREE.Vector3(3, 0, 3), random: () => 0, hasBirdbath: () => false,
    });
    agent.update(0.01); // ENTER -> APPROACH
    let maxHeight = 0;
    for (let i = 0; i < 40; i += 1) {
      agent.update(0.02);
      if (agent.state !== 'APPROACH') break;
      maxHeight = Math.max(maxHeight, agent.model.position.y);
    }
    // The squirrel's approach hop lifts it well above the ground line (amplitude ~0.18).
    expect(maxHeight).toBeGreaterThan(0.05);
  });

  it('yaws toward a target, taking the short way round the seam', () => {
    const origin = new THREE.Vector3(0, 0, 0);
    // Models are built facing +z, so a target straight ahead needs no yaw and one to +x needs +PI/2.
    expect(headingToward(origin, new THREE.Vector3(0, 0, 1))).toBeCloseTo(0, 6);
    expect(headingToward(origin, new THREE.Vector3(1, 0, 0))).toBeCloseTo(Math.PI / 2, 6);
    expect(shortestAngleDelta(3.0, -3.0)).toBeCloseTo(2 * Math.PI - 6, 6);
  });

  it('faces the feeder it walks toward instead of sliding sideways', () => {
    const agent = createAnimalAgent({
      id: 'squirrel-2', speciesId: 'squirrel', feederPlacement: distantFeeder(),
      start: new THREE.Vector3(3, 0, 0), random: () => 0, hasBirdbath: () => false,
    });
    // Approaching from +x means walking in -x, so the model must be yawed to -PI/2.
    expect(agent.model.rotation.y).toBeCloseTo(-Math.PI / 2, 6);

    agent.update(0.01);
    agent.update(0.05);
    expect(agent.model.rotation.y).toBeCloseTo(-Math.PI / 2, 6);
  });

  it('turns the animal around to face its exit when it leaves', () => {
    const agent = createAnimalAgent({
      id: 'squirrel-3', speciesId: 'squirrel', feederPlacement: distantFeeder(),
      start: new THREE.Vector3(0, 0, 3), random: () => 0, hasBirdbath: () => false,
    });
    agent.update(0.01);
    for (let i = 0; i < 200 && agent.state !== 'FEED'; i += 1) agent.update(0.05);
    agent.update(8.01);
    expect(agent.state).toBe('LEAVE');

    const exit = nearestExitPoint(agent.model.position);
    for (let i = 0; i < 20; i += 1) agent.update(0.05);
    const expected = headingToward(agent.model.position, exit);
    expect(Math.abs(shortestAngleDelta(agent.model.rotation.y, expected))).toBeLessThan(0.05);
  });

  it('climbs the bird out gradually rather than snapping to flight height', () => {
    const agent = createAnimalAgent({
      id: 'bird-2', speciesId: 'bird', feederPlacement: distantFeeder(),
      start: new THREE.Vector3(0, 0, 0.05), random: () => 0, hasBirdbath: () => false,
    });
    agent.update(0.01);
    agent.update(0.05);
    agent.update(8.01);
    expect(agent.state).toBe('LEAVE');

    // One short step off the feeder is a fraction of the 1.2-unit climb, not the full 3 units.
    agent.update(0.02);
    expect(agent.model.position.y).toBeGreaterThan(0);
    expect(agent.model.position.y).toBeLessThan(1);

    for (let i = 0; i < 40; i += 1) agent.update(0.05);
    expect(agent.model.position.y).toBeCloseTo(3, 5);
  });

  it('pauses the chipmunk between darts', () => {
    const agent = createAnimalAgent({
      id: 'chipmunk-1', speciesId: 'chipmunk', feederPlacement: distantFeeder(),
      start: new THREE.Vector3(2, 0, 2), random: () => 0, hasBirdbath: () => false,
    });
    agent.update(0.01); // ENTER -> APPROACH, movement cycle untouched
    const startX = agent.model.position.x;

    // A 0.5s step lands inside the pause window (dart 0.45s + pause 0.18s), so no ground travel.
    agent.update(0.5);
    expect(agent.model.position.x).toBeCloseTo(startX, 10);

    // A follow-up step re-enters the dart window, so the chipmunk advances toward the feeder.
    agent.update(0.3);
    expect(agent.model.position.x).toBeLessThan(startX);
  });
});
