import { describe, expect, it } from 'vitest';
import { createTileDescriptors } from '../../src/scene/createYard.js';

describe('yard layout', () => {
  it('creates 64 centered checkerboard tiles with stable keys', () => {
    const tiles = createTileDescriptors();
    expect(tiles).toHaveLength(64);
    expect(tiles[0]).toMatchObject({ key: '0:0', row: 0, column: 0, x: -3.5, z: -3.5 });
    expect(tiles.at(-1)).toMatchObject({ key: '7:7', x: 3.5, z: 3.5 });
    expect(tiles[0].color).not.toBe(tiles[1].color);
    expect(new Set(tiles.map(({ key }) => key)).size).toBe(64);
  });
});
