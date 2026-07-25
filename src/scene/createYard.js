import * as THREE from 'three';
import { PALETTE, WORLD } from '../constants.js';
import { createMaterial } from './materials.js';
import { createSeededRandom } from '../seededRandom.js';

const TUFT_COUNT = 16;
const TUFTS_PER_CLUSTER = 3;
// Tile tops sit at y = 0.02 (centre -0.04 plus half-height 0.06).
const TILE_SURFACE_Y = 0.02;

function jitterColor(baseColor, random) {
  const color = new THREE.Color(baseColor);
  color.offsetHSL((random() - 0.5) * 0.03, (random() - 0.5) * 0.08, (random() - 0.5) * 0.05);
  return color.getHex();
}

export function createTileDescriptors(random = createSeededRandom()) {
  return Array.from({ length: WORLD.gridSize ** 2 }, (_, index) => {
    const row = Math.floor(index / WORLD.gridSize);
    const column = index % WORLD.gridSize;
    const base = (row + column) % 2 === 0 ? PALETTE.grass : PALETTE.grassAlt;
    return {
      key: `${column}:${row}`,
      row, column,
      x: column - (WORLD.gridSize - 1) / 2,
      z: row - (WORLD.gridSize - 1) / 2,
      // Jitter around the two base greens so the lawn reads as mown grass rather than a chess board,
      // while the checker pattern still faintly marks the placement grid.
      color: jitterColor(base, random),
    };
  });
}

const POST_OFFSETS = [-4.4, -2.2, 0, 2.2, 4.4];
const FENCE_SIDE_SPAN = 9;
const FENCE_EDGE = 4.45;

function buildSoil() {
  const geometry = new THREE.BoxGeometry(8.6, 0.35, 8.6);
  const mesh = new THREE.Mesh(geometry, createMaterial(PALETTE.soil));
  mesh.position.set(0, -0.25, 0);
  mesh.receiveShadow = true;
  return mesh;
}

function buildTiles(descriptors) {
  const tileMeshes = new Map();
  const group = new THREE.Group();
  const geometry = new THREE.BoxGeometry(0.98, 0.12, 0.98);
  for (const descriptor of descriptors) {
    const mesh = new THREE.Mesh(geometry, createMaterial(descriptor.color));
    mesh.position.set(descriptor.x, -0.04, descriptor.z);
    mesh.userData.tileKey = descriptor.key;
    mesh.receiveShadow = true;
    tileMeshes.set(descriptor.key, mesh);
    group.add(mesh);
  }
  return { group, tileMeshes };
}

function buildPost(x, z) {
  const geometry = new THREE.BoxGeometry(0.18, 1.2, 0.18);
  const mesh = new THREE.Mesh(geometry, createMaterial(PALETTE.fencePost));
  mesh.position.set(x, 0.6, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildRail(length, y, alongX, fixedCoordinate) {
  const geometry = alongX
    ? new THREE.BoxGeometry(length, 0.12, 0.1)
    : new THREE.BoxGeometry(0.1, 0.12, length);
  const mesh = new THREE.Mesh(geometry, createMaterial(PALETTE.fenceRail));
  if (alongX) mesh.position.set(0, y, fixedCoordinate);
  else mesh.position.set(fixedCoordinate, y, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildFence() {
  const group = new THREE.Group();

  for (const offset of POST_OFFSETS) {
    group.add(buildPost(offset, -FENCE_EDGE));
    group.add(buildPost(offset, FENCE_EDGE));
    group.add(buildPost(-FENCE_EDGE, offset));
    group.add(buildPost(FENCE_EDGE, offset));
  }

  for (const railY of [0.35, 0.82]) {
    group.add(buildRail(FENCE_SIDE_SPAN, railY, true, -FENCE_EDGE));
    group.add(buildRail(FENCE_SIDE_SPAN, railY, true, FENCE_EDGE));
    group.add(buildRail(FENCE_SIDE_SPAN, railY, false, -FENCE_EDGE));
    group.add(buildRail(FENCE_SIDE_SPAN, railY, false, FENCE_EDGE));
  }

  return group;
}

function buildTufts(random) {
  const group = new THREE.Group();
  const geometry = new THREE.ConeGeometry(0.06, 0.26, 4);
  for (let index = 0; index < TUFT_COUNT; index += 1) {
    const cluster = new THREE.Group();
    const halfSpan = WORLD.halfExtent - 0.6;
    cluster.position.set((random() - 0.5) * 2 * halfSpan, TILE_SURFACE_Y, (random() - 0.5) * 2 * halfSpan);
    for (let blade = 0; blade < TUFTS_PER_CLUSTER; blade += 1) {
      const mesh = new THREE.Mesh(geometry, createMaterial(blade % 2 === 0 ? PALETTE.tuft : PALETTE.tuftAlt));
      mesh.position.set((random() - 0.5) * 0.18, 0.13, (random() - 0.5) * 0.18);
      mesh.rotation.set((random() - 0.5) * 0.5, random() * Math.PI, (random() - 0.5) * 0.5);
      mesh.castShadow = true;
      // Purely decorative: never a raycast target, so it can never swallow a tile hover or click.
      mesh.raycast = () => {};
      cluster.add(mesh);
    }
    group.add(cluster);
  }
  return group;
}

export function createYard({ random = createSeededRandom() } = {}) {
  const descriptors = createTileDescriptors(random);
  const group = new THREE.Group();
  const soil = buildSoil();
  const { group: tilesGroup, tileMeshes } = buildTiles(descriptors);
  const fence = buildFence();

  group.add(soil);
  group.add(tilesGroup);
  group.add(fence);
  group.add(buildTufts(random));

  return {
    group,
    tiles: descriptors.map((descriptor) => ({
      ...descriptor,
      center: new THREE.Vector3(descriptor.x, 0.08, descriptor.z),
      mesh: tileMeshes.get(descriptor.key),
    })),
  };
}
