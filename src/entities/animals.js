import * as THREE from 'three';
import { PALETTE } from '../constants.js';
import { createMaterial } from '../scene/materials.js';

function mesh(geometry, color, position) {
  const meshObject = new THREE.Mesh(geometry, createMaterial(color));
  meshObject.position.copy(position);
  meshObject.castShadow = true;
  meshObject.receiveShadow = true;
  return meshObject;
}

function eyes(group, color, radius, offsets) {
  for (const [x, y, z] of offsets) {
    group.add(mesh(new THREE.SphereGeometry(radius, 6, 6), color, new THREE.Vector3(x, y, z)));
  }
}

function createBird() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), PALETTE.bird, new THREE.Vector3(0, 0.28, 0)));
  group.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), PALETTE.bird, new THREE.Vector3(0, 0.6, 0.08)));
  group.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), PALETTE.birdBelly, new THREE.Vector3(0, 0.22, 0.08)));

  const beak = mesh(new THREE.ConeGeometry(0.05, 0.14, 8), PALETTE.acorn, new THREE.Vector3(0, 0.58, 0.36));
  beak.rotation.x = Math.PI / 2;
  group.add(beak);

  eyes(group, PALETTE.black, 0.03, [[-0.1, 0.64, 0.3], [0.1, 0.64, 0.3]]);
  group.userData.headOffsetY = 0.9;
  return group;
}

function createSquirrel() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.SphereGeometry(0.26, 8, 6), PALETTE.squirrel, new THREE.Vector3(0, 0.26, 0)));
  group.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), PALETTE.squirrel, new THREE.Vector3(0, 0.56, 0.1)));

  const tailBase = mesh(new THREE.SphereGeometry(0.2, 8, 6), PALETTE.squirrel, new THREE.Vector3(0, 0.42, -0.28));
  const tailTip = mesh(new THREE.SphereGeometry(0.16, 8, 6), PALETTE.squirrel, new THREE.Vector3(0, 0.68, -0.4));
  group.add(tailBase, tailTip);

  eyes(group, PALETTE.black, 0.03, [[-0.1, 0.6, 0.32], [0.1, 0.6, 0.32]]);
  group.userData.headOffsetY = 0.75;
  return group;
}

function createChipmunk() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.SphereGeometry(0.2, 8, 6), PALETTE.chipmunk, new THREE.Vector3(0, 0.2, 0)));
  group.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), PALETTE.chipmunk, new THREE.Vector3(0, 0.42, 0.08)));

  const stripe = mesh(new THREE.BoxGeometry(0.08, 0.05, 0.34), PALETTE.chipmunkStripe, new THREE.Vector3(0, 0.3, -0.02));
  group.add(stripe);

  eyes(group, PALETTE.black, 0.025, [[-0.08, 0.46, 0.26], [0.08, 0.46, 0.26]]);
  group.userData.headOffsetY = 0.55;
  return group;
}

const FACTORIES = {
  bird: createBird,
  squirrel: createSquirrel,
  chipmunk: createChipmunk,
};

export function createAnimalModel(speciesId) {
  const factory = FACTORIES[speciesId];
  if (!factory) throw new Error(`Unknown species: ${speciesId}`);
  const group = factory();
  group.userData.speciesId = speciesId;
  return group;
}
