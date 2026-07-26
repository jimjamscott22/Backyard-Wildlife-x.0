// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { advanceTokenAges, createTokenSystem } from '../../src/systems/tokenSystem.js';
import { createGameState } from '../../src/systems/gameState.js';
import { SPECIES, TIMING } from '../../src/constants.js';

describe('Acorn token aging', () => {
  it('keeps young tokens and expires each token exactly once', () => {
    const tokens = [{ id: 'a', ageMs: 14999 }, { id: 'b', ageMs: 1000 }];
    const result = advanceTokenAges(tokens, 1);
    expect(result.active.map(({ id }) => id)).toEqual(['b']);
    expect(result.expired.map(({ id }) => id)).toEqual(['a']);
    expect(result.active[0].ageMs).toBe(1001);
  });
});

// Near-top-down orthographic camera so a pointer at the canvas centre casts a ray onto a token
// resting at the origin.
function createTopDownCamera() {
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  camera.position.set(0, 10, 0.001);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

function createStubDomElement() {
  const element = document.createElement('div');
  element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600 });
  return element;
}

function setup({ onCollect = () => {}, wasDragged = () => false, tokenValue = SPECIES.bird.tokenValue } = {}) {
  const scene = new THREE.Scene();
  const camera = createTopDownCamera();
  const domElement = createStubDomElement();
  const state = createGameState();
  const agents = [{
    speciesId: 'bird', tokenValue, isDespawned: () => false,
    getHeadWorldPosition: () => new THREE.Vector3(0, 0, 0),
  }];
  const tokenSystem = createTokenSystem({ scene, camera, domElement, agents, state, onCollect, wasDragged });
  // One Acorn-tick worth of time spawns a token at the agent's head.
  tokenSystem.update(TIMING.acornTickMs / 1000);
  scene.updateMatrixWorld(true);
  return { scene, domElement, state, tokenSystem };
}

const clickCentre = (domElement) => {
  const event = new window.MouseEvent('pointerup', { clientX: 400, clientY: 300, bubbles: true });
  domElement.dispatchEvent(event);
  return event;
};

const tokenGroups = (scene) => scene.children.filter((child) => child.userData.tokenId);

describe('Acorn token collection', () => {
  it('credits the token value and consumes the pointer event on a hit', () => {
    const { state, domElement, tokenSystem } = setup();
    const balanceBefore = state.getState().balance;

    const event = clickCentre(domElement);

    expect(state.getState().balance).toBe(balanceBefore + SPECIES.bird.tokenValue);
    expect(tokenSystem.wasPointerConsumed(event)).toBe(true);
  });

  it('reports the collected value and world position to onCollect', () => {
    const collected = [];
    const { domElement } = setup({ onCollect: (position, value) => collected.push({ position, value }) });

    clickCentre(domElement);

    expect(collected).toHaveLength(1);
    expect(collected[0].value).toBe(SPECIES.bird.tokenValue);
    expect(collected[0].position.toArray()).toHaveLength(3);
  });

  it('credits the higher payout stored by a cardinal agent', () => {
    const { state, domElement } = setup({ tokenValue: 5 });
    const balanceBefore = state.getState().balance;

    clickCentre(domElement);

    expect(state.getState().balance).toBe(balanceBefore + 5);
  });

  it('plays the collect animation before removing the token', () => {
    const { scene, domElement, tokenSystem } = setup();
    clickCentre(domElement);

    // Still present mid-animation, and visibly growing.
    tokenSystem.update(0.1);
    expect(tokenGroups(scene)).toHaveLength(1);
    expect(tokenGroups(scene)[0].scale.x).toBeGreaterThan(1);

    tokenSystem.update(0.3);
    expect(tokenGroups(scene)).toHaveLength(0);
  });

  it('credits only once even if the same token is clicked twice', () => {
    const { state, domElement } = setup();
    const balanceBefore = state.getState().balance;

    clickCentre(domElement);
    clickCentre(domElement);

    expect(state.getState().balance).toBe(balanceBefore + SPECIES.bird.tokenValue);
  });

  it('leaves the balance untouched and the event unconsumed on a miss', () => {
    const { state, domElement, tokenSystem } = setup();
    const balanceBefore = state.getState().balance;

    // A corner pointer casts a ray far from the origin token.
    const event = new window.MouseEvent('pointerup', { clientX: 790, clientY: 10, bubbles: true });
    domElement.dispatchEvent(event);

    expect(state.getState().balance).toBe(balanceBefore);
    expect(tokenSystem.wasPointerConsumed(event)).toBe(false);
  });

  it('does not collect when the gesture was a camera drag', () => {
    const { state, domElement, tokenSystem } = setup({ wasDragged: () => true });
    const balanceBefore = state.getState().balance;

    const event = clickCentre(domElement);

    expect(state.getState().balance).toBe(balanceBefore);
    // Left unconsumed so the placement handler still gets its turn to discard the same drag.
    expect(tokenSystem.wasPointerConsumed(event)).toBe(false);
  });

  it('ignores a non-primary button click', () => {
    const { state, domElement } = setup();
    const balanceBefore = state.getState().balance;

    domElement.dispatchEvent(new window.MouseEvent('pointerup', { clientX: 400, clientY: 300, button: 2, bubbles: true }));

    expect(state.getState().balance).toBe(balanceBefore);
  });

  it('expires an uncollected token', () => {
    const { scene, tokenSystem } = setup();
    tokenSystem.update(TIMING.tokenLifetimeMs / 1000);
    expect(tokenGroups(scene)).toHaveLength(0);
  });
});
