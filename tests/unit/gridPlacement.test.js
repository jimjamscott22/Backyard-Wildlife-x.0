// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PALETTE } from '../../src/constants.js';
import { createGameState } from '../../src/systems/gameState.js';
import { createGridPlacement, getPlacementValidity } from '../../src/systems/gridPlacement.js';

const base = { tileKey: '1:1', selectedItemId: 'birdFeeder', balance: 25, placements: new Map() };

describe('placement validity', () => {
  it('distinguishes every invalid reason', () => {
    expect(getPlacementValidity(base)).toBe('valid');
    expect(getPlacementValidity({ ...base, placements: new Map([['1:1', {}]]) })).toBe('occupied');
    expect(getPlacementValidity({ ...base, balance: 24 })).toBe('unaffordable');
    expect(getPlacementValidity({ ...base, selectedItemId: null })).toBe('unselected');
  });
});

// A near-top-down orthographic camera (mirroring the game's overhead trick) so that a pointer at the
// centre of the canvas casts a ray straight down onto a single tile parked at the origin.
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

// Pointer at the canvas centre maps to NDC (0, 0) -> ray through the origin tile.
const centrePointer = (type) => new window.MouseEvent(type, { clientX: 400, clientY: 300, bubbles: true });

function setup() {
  const scene = new THREE.Scene();
  const camera = createTopDownCamera();
  const domElement = createStubDomElement();
  const state = createGameState();

  const tileMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 2));
  tileMesh.userData.tileKey = '0:0';
  tileMesh.updateMatrixWorld(true);
  const tiles = [{ key: '0:0', center: new THREE.Vector3(0, 0, 0), mesh: tileMesh }];

  const cameraController = { consumeWasDrag: () => false };
  const placement = createGridPlacement({ scene, camera, domElement, tiles, state, cameraController });
  // The controller adds exactly the preview mesh to the scene in its constructor.
  const preview = scene.children[0];
  return { scene, domElement, state, placement, preview };
}

describe('grid placement DOM wiring', () => {
  it('shows a white preview over a valid tile on hover', () => {
    const { domElement, preview } = setup();
    domElement.dispatchEvent(centrePointer('pointermove'));

    expect(preview.visible).toBe(true);
    expect(preview.material.color.getHex()).toBe(PALETTE.hover);
    expect(preview.material.opacity).toBeCloseTo(0.35, 5);
    expect(preview.position.x).toBeCloseTo(0, 5);
    expect(preview.position.z).toBeCloseTo(0, 5);
  });

  it('recolours the preview red over an occupied tile', () => {
    const { domElement, state, preview } = setup();
    state.placeItem('0:0', 'birdFeeder', new THREE.Object3D());
    domElement.dispatchEvent(centrePointer('pointermove'));

    expect(preview.visible).toBe(true);
    expect(preview.material.color.getHex()).toBe(PALETTE.invalid);
    expect(preview.material.opacity).toBeCloseTo(0.45, 5);
  });

  it('places the selected feeder and spends its cost on click', () => {
    const { scene, domElement, state } = setup();
    const childrenBefore = scene.children.length;

    domElement.dispatchEvent(centrePointer('pointerup'));

    const snapshot = state.getState();
    expect(snapshot.balance).toBe(75); // 100 - Bird Feeder (25)
    expect(snapshot.placements.has('0:0')).toBe(true);
    expect(scene.children.length).toBe(childrenBefore + 1); // feeder added
  });

  it('does not place when the pointer gesture was a drag', () => {
    const scene = new THREE.Scene();
    const camera = createTopDownCamera();
    const domElement = createStubDomElement();
    const state = createGameState();
    const tileMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.2, 2));
    tileMesh.userData.tileKey = '0:0';
    tileMesh.updateMatrixWorld(true);
    const tiles = [{ key: '0:0', center: new THREE.Vector3(0, 0, 0), mesh: tileMesh }];
    const cameraController = { consumeWasDrag: () => true };
    createGridPlacement({ scene, camera, domElement, tiles, state, cameraController });

    domElement.dispatchEvent(centrePointer('pointerup'));

    expect(state.getState().balance).toBe(100);
    expect(state.getState().placements.size).toBe(0);
  });

  it('ignores a non-primary button click', () => {
    const { domElement, state } = setup();

    domElement.dispatchEvent(new window.MouseEvent('pointerup', { clientX: 400, clientY: 300, button: 2, bubbles: true }));

    expect(state.getState().balance).toBe(100);
    expect(state.getState().placements.size).toBe(0);
  });

  it('hides the preview once the pointer leaves the canvas', () => {
    const { domElement, preview } = setup();
    domElement.dispatchEvent(centrePointer('pointermove'));
    expect(preview.visible).toBe(true);

    domElement.dispatchEvent(new window.MouseEvent('pointerleave', { bubbles: false }));

    expect(preview.visible).toBe(false);
  });

  it('clears the selection and hides the preview on Escape', () => {
    const { domElement, state, preview } = setup();
    domElement.dispatchEvent(centrePointer('pointermove'));
    expect(preview.visible).toBe(true);

    window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }));

    expect(state.getState().selectedItemId).toBeNull();
    expect(preview.visible).toBe(false);
  });
});
