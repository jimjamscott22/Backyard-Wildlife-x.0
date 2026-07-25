import { describe, expect, it } from 'vitest';
import { createSurroundings } from '../../src/scene/createSurroundings.js';
import { WORLD } from '../../src/constants.js';

describe('surroundings', () => {
  it('provides a large ground plane tucked under the yard', () => {
    const { group } = createSurroundings();
    const plane = group.children.find((child) => child.isMesh && child.geometry.type === 'PlaneGeometry');
    expect(plane).toBeDefined();
    expect(plane.geometry.parameters.width).toBeGreaterThan(40);
    expect(plane.position.y).toBeLessThan(0);
    expect(plane.receiveShadow).toBe(true);
  });

  it('places every tree and bush outside the fence line', () => {
    const { group } = createSurroundings();
    const scenery = group.children.filter((child) => child.isGroup);
    expect(scenery.length).toBeGreaterThanOrEqual(8);
    for (const item of scenery) {
      const distance = Math.max(Math.abs(item.position.x), Math.abs(item.position.z));
      expect(distance).toBeGreaterThan(WORLD.fenceBoundary);
    }
  });

  it('never exposes a raycast target', () => {
    const { group } = createSurroundings();
    const meshes = [];
    group.traverse((child) => { if (child.isMesh) meshes.push(child); });
    expect(meshes.length).toBeGreaterThan(10);
    for (const mesh of meshes) expect(mesh.raycast()).toBeUndefined();
  });
});
