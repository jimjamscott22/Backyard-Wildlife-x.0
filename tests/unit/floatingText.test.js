// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createFloatingTextLayer, projectToScreen } from '../../src/ui/floatingText.js';

function createCamera() {
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  camera.position.set(0, 10, 0.001);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

function mount() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const domElement = document.createElement('div');
  domElement.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600 });
  const layer = createFloatingTextLayer({ container, camera: createCamera(), domElement });
  return { container, layer };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('screen projection', () => {
  it('maps the world origin to the centre of the canvas', () => {
    const rect = { width: 800, height: 600 };
    const point = projectToScreen(new THREE.Vector3(0, 0, 0), createCamera(), rect);
    expect(point.x).toBeCloseTo(400, 1);
    expect(point.y).toBeCloseTo(300, 1);
  });

  it('leaves the source vector untouched', () => {
    const source = new THREE.Vector3(1, 2, 3);
    projectToScreen(source, createCamera(), { width: 800, height: 600 });
    expect(source.toArray()).toEqual([1, 2, 3]);
  });
});

describe('floating text layer', () => {
  it('spawns a positioned popup with the given text', () => {
    const { container, layer } = mount();
    layer.spawn(new THREE.Vector3(0, 0, 0), '+3');

    const popup = container.querySelector('.floating-text');
    expect(popup.textContent).toBe('+3');
    expect(popup.style.left).toBe('400px');
    expect(popup.style.top).toBe('300px');
  });

  it('removes the popup after its lifetime', () => {
    const { container, layer } = mount();
    layer.spawn(new THREE.Vector3(0, 0, 0), '+2');
    expect(container.querySelectorAll('.floating-text')).toHaveLength(1);

    vi.advanceTimersByTime(800);
    expect(container.querySelectorAll('.floating-text')).toHaveLength(0);
  });

  it('tears down pending popups and its own container', () => {
    const { container, layer } = mount();
    layer.spawn(new THREE.Vector3(0, 0, 0), '+4');
    layer.destroy();

    expect(container.querySelector('.floating-text-layer')).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(container.querySelectorAll('.floating-text')).toHaveLength(0);
  });
});
