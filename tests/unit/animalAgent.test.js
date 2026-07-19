import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createAnimalAgent, nearestExitPoint, sampleFeedDuration } from '../../src/entities/animalAgent.js';

describe('animal agent', () => {
  it('samples inclusive feed range and applies Birdbath once', () => {
    expect(sampleFeedDuration(() => 0, false)).toBe(8);
    expect(sampleFeedDuration(() => 0.999999, false)).toBeCloseTo(14, 4);
    expect(sampleFeedDuration(() => 0, true)).toBe(10);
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
});
