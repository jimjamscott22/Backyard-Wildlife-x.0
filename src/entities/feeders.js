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
    group.add(mesh(new THREE.SphereGeometry(0.05, 6, 6), PALETTE.berry, new THREE.Vector3(x, y, z)));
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

const WATER_REST_Y = 0.78;
const RIPPLE_COUNT = 2;

function createBirdbath() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.7, 8), BASIN_STONE, new THREE.Vector3(0, 0.35, 0)));
  group.add(mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.14, 10), BASIN_STONE, new THREE.Vector3(0, 0.72, 0)));

  // The water surface and ripples animate their own opacity, so they cannot use the shared material
  // cache — any other mesh asking for the same colour would inherit whatever they last set.
  const waterMaterial = createMaterial(PALETTE.water, { transparent: true, opacity: 0.85, shared: false });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 10), waterMaterial);
  water.position.set(0, WATER_REST_Y, 0);
  group.add(water);

  const ripples = Array.from({ length: RIPPLE_COUNT }, (_, index) => {
    const material = createMaterial(PALETTE.hover, { transparent: true, opacity: 0.4, shared: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 12), material);
    // Laid flat so it reads as a ring spreading across the surface.
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, WATER_REST_Y + 0.03, 0);
    group.add(ring);
    // Staggered so the two rings never expand in unison.
    return { ring, material, offset: index / RIPPLE_COUNT };
  });

  group.userData.animate = (elapsed) => {
    water.position.y = WATER_REST_Y + Math.sin(elapsed * 1.6) * 0.012;
    waterMaterial.opacity = 0.8 + Math.sin(elapsed * 1.6) * 0.08;
    for (const { ring, material, offset } of ripples) {
      const progress = (elapsed * 0.45 + offset) % 1;
      const scale = 0.4 + progress * 2.6;
      ring.scale.set(scale, scale, 1);
      material.opacity = 0.45 * (1 - progress);
    }
  };

  return group;
}

function createNyjerSock() {
  const group = new THREE.Group();
  // A shepherd's hook: upright post with a short arm, so the sock hangs clear of the pole rather
  // than being skewered by it.
  group.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 8), FEEDER_WOOD, new THREE.Vector3(-0.18, 0.5, 0)));
  group.add(mesh(new THREE.BoxGeometry(0.36, 0.05, 0.05), FEEDER_WOOD, new THREE.Vector3(-0.02, 0.97, 0)));

  // The sock: a soft mesh tube, wider at the bottom where the seed settles.
  group.add(mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.48, 8), PALETTE.nyjerMesh, new THREE.Vector3(0.14, 0.69, 0)));
  group.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), PALETTE.nyjerMesh, new THREE.Vector3(0.14, 0.46, 0)));

  for (const [x, y, z] of [[0.14, 0.5, 0.11], [0.08, 0.63, 0.09], [0.2, 0.58, 0.07]]) {
    group.add(mesh(new THREE.SphereGeometry(0.032, 6, 6), PALETTE.nyjerSeed, new THREE.Vector3(x, y, z)));
  }
  return group;
}

function createSuetCage() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8), FEEDER_WOOD, new THREE.Vector3(0, 0.42, 0)));
  group.add(mesh(new THREE.BoxGeometry(0.38, 0.34, 0.26), PALETTE.suetBlock, new THREE.Vector3(0, 0.85, 0)));

  // Three sparse bars per face rather than a dense grid. Any more and the cage reads as a solid dark
  // lantern from this angle instead of a block of suet behind wire.
  for (const x of [-0.16, 0, 0.16]) {
    for (const z of [0.15, -0.15]) {
      group.add(mesh(new THREE.BoxGeometry(0.022, 0.4, 0.022), PALETTE.suetCage, new THREE.Vector3(x, 0.85, z)));
    }
  }
  group.add(mesh(new THREE.BoxGeometry(0.42, 0.03, 0.32), PALETTE.suetCage, new THREE.Vector3(0, 1.05, 0)));
  group.add(mesh(new THREE.BoxGeometry(0.42, 0.03, 0.32), PALETTE.suetCage, new THREE.Vector3(0, 0.65, 0)));
  return group;
}

function createNectarFeeder() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.8, 8), FEEDER_WOOD, new THREE.Vector3(0, 0.4, 0)));

  // Reservoir under a red cap, the silhouette every nectar feeder shares.
  group.add(mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.34, 10), PALETTE.nectarGlass, new THREE.Vector3(0, 0.92, 0)));
  group.add(mesh(new THREE.ConeGeometry(0.28, 0.16, 10), PALETTE.nectarCap, new THREE.Vector3(0, 1.16, 0)));
  group.add(mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.08, 10), PALETTE.nectarCap, new THREE.Vector3(0, 0.72, 0)));

  // Ports around the base. The hovering Hummingbird levels off at this height.
  for (let index = 0; index < 3; index += 1) {
    const angle = (index / 3) * Math.PI * 2;
    group.add(mesh(
      new THREE.SphereGeometry(0.055, 6, 6),
      PALETTE.nectarPort,
      new THREE.Vector3(Math.cos(angle) * 0.23, 0.69, Math.sin(angle) * 0.23),
    ));
  }
  return group;
}

const FACTORIES = {
  birdFeeder: createBirdFeeder,
  berryBush: createBerryBush,
  peanutPlatform: createPeanutPlatform,
  birdbath: createBirdbath,
  nyjerSock: createNyjerSock,
  suetCage: createSuetCage,
  nectarFeeder: createNectarFeeder,
};

export function createFeeder(itemId) {
  const factory = FACTORIES[itemId];
  if (!factory) throw new Error(`Unknown item: ${itemId}`);
  const group = factory();
  group.userData.itemId = itemId;
  return group;
}
