import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createCameraController, getOrthographicBounds } from '../../src/scene/cameraController.js';

describe('orthographic bounds', () => {
  it('preserves vertical span and scales horizontal span by aspect', () => {
    expect(getOrthographicBounds(1600, 800, 10)).toEqual({ left: -10, right: 10, top: 5, bottom: -5 });
    expect(getOrthographicBounds(800, 1600, 10)).toEqual({ left: -2.5, right: 2.5, top: 5, bottom: -5 });
  });
});

// Minimal stand-in for the WebGL canvas: OrbitControls only touches these members when
// connecting/disconnecting and the controller adds a few pointer listeners of its own.
function createStubDomElement() {
  const noop = () => {};
  return {
    style: {},
    ownerDocument: { addEventListener: noop, removeEventListener: noop },
    getRootNode: () => ({ addEventListener: noop, removeEventListener: noop }),
    addEventListener: noop,
    removeEventListener: noop,
  };
}

function createStubCamera() {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(12, 14, 12);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  return camera;
}

describe('top-down toggle', () => {
  it('holds the overhead position steady across repeated update() calls', () => {
    const camera = createStubCamera();
    const controller = createCameraController({ camera, domElement: createStubDomElement() });

    controller.toggleTopDown();
    const overhead = camera.position.clone();

    // Regression guard for the former dual-RAF-loop bug: OrbitControls damping must not run
    // in top-down mode, so ticking the loop repeatedly leaves the overhead position untouched.
    for (let i = 0; i < 10; i += 1) controller.update(1 / 60);

    expect(camera.position.x).toBeCloseTo(overhead.x, 10);
    expect(camera.position.y).toBeCloseTo(overhead.y, 10);
    expect(camera.position.z).toBeCloseTo(overhead.z, 10);

    controller.destroy();
  });

  it('restores the orbit position when toggled back off', () => {
    const camera = createStubCamera();
    const controller = createCameraController({ camera, domElement: createStubDomElement() });

    const orbit = camera.position.clone();
    controller.toggleTopDown();
    controller.update(1 / 60);
    controller.toggleTopDown();

    expect(camera.position.x).toBeCloseTo(orbit.x, 10);
    expect(camera.position.y).toBeCloseTo(orbit.y, 10);
    expect(camera.position.z).toBeCloseTo(orbit.z, 10);

    controller.destroy();
  });
});
