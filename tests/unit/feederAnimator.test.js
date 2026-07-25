import { describe, expect, it } from 'vitest';
import { createFeederAnimator } from '../../src/systems/feederAnimator.js';
import { createFeeder } from '../../src/entities/feeders.js';
import { createGameState } from '../../src/systems/gameState.js';

const waterDisc = (birdbath) => birdbath.children.find(
  (child) => child.isMesh && child.geometry.type === 'CylinderGeometry' && child.geometry.parameters.radiusTop === 0.34,
);

describe('birdbath water', () => {
  it('exposes an animate hook that moves the water surface', () => {
    const birdbath = createFeeder('birdbath');
    expect(typeof birdbath.userData.animate).toBe('function');

    const water = waterDisc(birdbath);
    const restY = water.position.y;
    const restOpacity = water.material.opacity;

    // A quarter of the way through the 1.6 rad/s bob is the crest.
    birdbath.userData.animate(Math.PI / 3.2);

    expect(water.position.y).toBeGreaterThan(restY);
    expect(water.material.opacity).not.toBe(restOpacity);
  });

  it('expands and fades the ripple rings on a loop', () => {
    const birdbath = createFeeder('birdbath');
    const rings = birdbath.children.filter((child) => child.isMesh && child.geometry.type === 'TorusGeometry');
    expect(rings).toHaveLength(2);

    birdbath.userData.animate(0.1);
    const early = rings[0].scale.x;
    const earlyOpacity = rings[0].material.opacity;

    birdbath.userData.animate(1.5);
    expect(rings[0].scale.x).toBeGreaterThan(early);
    expect(rings[0].material.opacity).toBeLessThan(earlyOpacity);
  });

  it('gives the water its own material so the shared cache is not mutated', () => {
    const first = waterDisc(createFeeder('birdbath'));
    const second = waterDisc(createFeeder('birdbath'));
    expect(first.material).not.toBe(second.material);
  });

  it('leaves the other feeders without an animate hook', () => {
    for (const itemId of ['birdFeeder', 'berryBush', 'peanutPlatform']) {
      expect(createFeeder(itemId).userData.animate).toBeUndefined();
    }
  });
});

describe('feeder animator', () => {
  it('animates placements that define a hook and skips those that do not', () => {
    const state = createGameState();
    const calls = [];
    const animated = { userData: { animate: (elapsed) => calls.push(elapsed) } };
    const plain = { userData: {} };
    state.placeItem('0:0', 'birdbath', animated);
    state.placeItem('1:1', 'birdFeeder', plain);

    const animator = createFeederAnimator({ state });
    animator.update(0.5);
    animator.update(0.25);

    expect(calls).toEqual([0.5, 0.75]);
  });

  it('does nothing when the yard is empty', () => {
    const animator = createFeederAnimator({ state: createGameState() });
    expect(() => animator.update(0.5)).not.toThrow();
  });
});
