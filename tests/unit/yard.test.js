import { describe, expect, it } from 'vitest';
import { createTileDescriptors, createYard } from '../../src/scene/createYard.js';
import { createSeededRandom } from '../../src/seededRandom.js';

describe('yard layout', () => {
  it('creates 64 centered tiles with stable keys and coordinates', () => {
    const tiles = createTileDescriptors(createSeededRandom(1));
    expect(tiles).toHaveLength(64);
    expect(tiles[0]).toMatchObject({ key: '0:0', row: 0, column: 0, x: -3.5, z: -3.5 });
    expect(tiles.at(-1)).toMatchObject({ key: '7:7', x: 3.5, z: 3.5 });
    expect(new Set(tiles.map(({ key }) => key)).size).toBe(64);
  });

  it('jitters tile colours deterministically for a given seed', () => {
    const first = createTileDescriptors(createSeededRandom(99)).map(({ color }) => color);
    const second = createTileDescriptors(createSeededRandom(99)).map(({ color }) => color);
    expect(first).toEqual(second);
    // Jitter must actually vary the surface, not repeat two flat greens.
    expect(new Set(first).size).toBeGreaterThan(16);
    expect(first[0]).not.toBe(first[1]);
  });

  it('adds decorative tufts that are never raycast targets', () => {
    const yard = createYard({ random: createSeededRandom(5) });
    const cones = [];
    yard.group.traverse((child) => {
      if (child.isMesh && child.geometry.type === 'ConeGeometry') cones.push(child);
    });
    expect(cones.length).toBeGreaterThan(0);
    for (const cone of cones) expect(cone.raycast()).toBeUndefined();
  });

  it('keeps every tile placeable with a mesh and centre', () => {
    const yard = createYard({ random: createSeededRandom(5) });
    expect(yard.tiles).toHaveLength(64);
    for (const tile of yard.tiles) {
      expect(tile.mesh).toBeDefined();
      expect(tile.center.y).toBeCloseTo(0.08, 5);
    }
  });
});
