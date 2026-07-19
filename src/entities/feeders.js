import * as THREE from 'three';
import { PALETTE } from '../constants.js';
import { createMaterial } from '../scene/materials.js';

const FEEDER_WOOD = 0x8a6a3f;
const FEEDER_ROOF = 0xb5854f;
const BUSH_GREEN = 0x4f7a3d;
const PEANUT_TAN = 0xd8b384;
const BASIN_STONE = 0xb7ad94;

function mesh(geometry, color, position) {
  const meshObject = new THREE.Mesh(geometry, createMaterial(color));
  meshObject.position.copy(position);
  meshObject.castShadow = true;
  meshObject.receiveShadow = true;
  return meshObject;
}

function createBirdFeeder() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), FEEDER_WOOD, new THREE.Vector3(0, 0.45, 0)));
  group.add(mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), FEEDER_ROOF, new THREE.Vector3(0, 0.62, 0)));
  group.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.28, 8), PALETTE.acorn, new THREE.Vector3(0, 0.82, 0)));
  group.add(mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), FEEDER_ROOF, new THREE.Vector3(0, 1.02, 0)));
  return group;
}

function createBerryBush() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.SphereGeometry(0.32, 8, 6), BUSH_GREEN, new THREE.Vector3(-0.14, 0.32, 0.05)));
  group.add(mesh(new THREE.SphereGeometry(0.34, 8, 6), BUSH_GREEN, new THREE.Vector3(0.16, 0.38, -0.08)));
  group.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), BUSH_GREEN, new THREE.Vector3(0.02, 0.28, -0.16)));

  const berryOffsets = [
    [-0.22, 0.42, 0.18], [0.1, 0.5, 0.14], [0.3, 0.4, -0.02],
    [0.08, 0.24, -0.24], [-0.1, 0.36, -0.2], [0.24, 0.28, 0.1],
  ];
  for (const [x, y, z] of berryOffsets) {
    group.add(mesh(new THREE.SphereGeometry(0.05, 6, 6), PALETTE.birdBelly, new THREE.Vector3(x, y, z)));
  }
  return group;
}

function createPeanutPlatform() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), FEEDER_WOOD, new THREE.Vector3(0, 0.25, 0)));
  group.add(mesh(new THREE.BoxGeometry(0.6, 0.05, 0.6), PEANUT_TAN, new THREE.Vector3(0, 0.52, 0)));

  const peanutOffsets = [
    [-0.14, 0.6, 0.05], [0.12, 0.6, -0.08], [0, 0.6, 0.15],
  ];
  for (const [x, y, z] of peanutOffsets) {
    group.add(mesh(new THREE.SphereGeometry(0.05, 6, 6), PEANUT_TAN, new THREE.Vector3(x - 0.04, y, z)));
    group.add(mesh(new THREE.SphereGeometry(0.05, 6, 6), PEANUT_TAN, new THREE.Vector3(x + 0.04, y, z)));
  }
  return group;
}

function createBirdbath() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.7, 8), BASIN_STONE, new THREE.Vector3(0, 0.35, 0)));
  group.add(mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.14, 10), BASIN_STONE, new THREE.Vector3(0, 0.72, 0)));
  group.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 10), PALETTE.bird, new THREE.Vector3(0, 0.78, 0)));
  return group;
}

const FACTORIES = {
  birdFeeder: createBirdFeeder,
  berryBush: createBerryBush,
  peanutPlatform: createPeanutPlatform,
  birdbath: createBirdbath,
};

export function createFeeder(itemId) {
  const factory = FACTORIES[itemId];
  if (!factory) throw new Error(`Unknown item: ${itemId}`);
  const group = factory();
  group.userData.itemId = itemId;
  return group;
}
