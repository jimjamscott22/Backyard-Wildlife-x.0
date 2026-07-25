import { describe, expect, it } from 'vitest';
import { createAmbientLife } from '../../src/scene/createAmbientLife.js';
import { createSeededRandom } from '../../src/seededRandom.js';

const leafMeshes = (group) => {
  const leaves = [];
  group.traverse((child) => {
    if (child.isMesh && child.geometry.parameters?.width === 0.14) leaves.push(child);
  });
  return leaves;
};

describe('ambient life', () => {
  it('builds butterflies and leaves deterministically for a seed', () => {
    const first = createAmbientLife({ random: createSeededRandom(3) });
    const second = createAmbientLife({ random: createSeededRandom(3) });
    first.update(1);
    second.update(1);

    const positions = (life) => life.group.children.map(({ position }) => position.toArray());
    expect(positions(first)).toEqual(positions(second));
  });

  it('moves butterflies and flaps their wings', () => {
    const life = createAmbientLife({ random: createSeededRandom(11) });
    const butterfly = life.group.children.find((child) => child.isGroup);
    const before = butterfly.position.clone();

    life.update(0.5);

    expect(butterfly.position.distanceTo(before)).toBeGreaterThan(0);
    const wingPivots = butterfly.children.filter((child) => child.isGroup);
    expect(wingPivots).toHaveLength(2);
    expect(wingPivots[0].rotation.z).toBeCloseTo(-wingPivots[1].rotation.z, 10);
  });

  it('drops leaves and respawns them above ground once they land', () => {
    const life = createAmbientLife({ random: createSeededRandom(7) });
    const leaves = leafMeshes(life.group);
    expect(leaves.length).toBeGreaterThan(0);

    const startY = leaves[0].position.y;
    life.update(0.5);
    expect(leaves[0].position.y).toBeLessThan(startY);

    // Long enough for every leaf to reach the ground and be recycled.
    life.update(30);
    for (const leaf of leaves) expect(leaf.position.y).toBeGreaterThan(1);
  });

  it('never exposes a raycast target', () => {
    const life = createAmbientLife({ random: createSeededRandom(5) });
    const meshes = [];
    life.group.traverse((child) => { if (child.isMesh) meshes.push(child); });
    expect(meshes.length).toBeGreaterThan(10);
    for (const mesh of meshes) expect(mesh.raycast()).toBeUndefined();
  });
});
