import * as THREE from 'three';
import { BIRD_VARIANTS, PALETTE } from '../constants.js';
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

// A pivot group placed at the joint, with its geometry offset inside it. Rotating the pivot then
// swings the part around the joint instead of around the model origin.
function createPivot(position) {
  const pivot = new THREE.Group();
  pivot.position.copy(position);
  return pivot;
}

// Tail as a parent-to-child chain of shrinking spheres. Because each segment is nested in the one
// before it, rotating them by increasing amounts makes the tail whip rather than swing rigidly.
function createTailChain(parent, color, segments) {
  const pivots = [];
  let current = parent;
  for (const segment of segments) {
    const pivot = createPivot(new THREE.Vector3(...segment.position));
    pivot.add(mesh(new THREE.SphereGeometry(segment.radius, 8, 6), color, new THREE.Vector3(0, 0, 0)));
    current.add(pivot);
    pivots.push(pivot);
    current = pivot;
  }
  return pivots;
}

function createWing(shoulderX, color) {
  const pivot = createPivot(new THREE.Vector3(shoulderX, 0.36, 0));
  // Deeper than it is wide, and swept slightly back, so it reads as a wing lying along the flank
  // rather than a plank bolted to the side.
  const geometry = new THREE.BoxGeometry(0.2, 0.04, 0.24);
  // Offset outward from the shoulder so the wing sweeps through an arc when the pivot rotates.
  pivot.add(mesh(geometry, color, new THREE.Vector3(Math.sign(shoulderX) * 0.08, 0, -0.04)));
  return pivot;
}

function createBird(variantId = 'bluebird') {
  const variant = BIRD_VARIANTS[variantId];
  if (!variant) throw new Error(`Unknown bird variant: ${variantId}`);

  const isCardinal = variantId === 'cardinal';
  const bodyColor = isCardinal ? PALETTE.cardinal : PALETTE.bird;
  const bellyColor = isCardinal ? PALETTE.cardinalBelly : PALETTE.birdBelly;
  const flightFeatherColor = isCardinal ? PALETTE.cardinalDark : PALETTE.bird;
  const group = new THREE.Group();
  group.scale.setScalar(variant.modelScale);
  group.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), bodyColor, new THREE.Vector3(0, 0.28, 0)));
  group.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), bellyColor, new THREE.Vector3(0, 0.22, 0.08)));

  const head = createPivot(new THREE.Vector3(0, 0.45, 0));
  head.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), bodyColor, new THREE.Vector3(0, 0.15, 0.08)));
  let crest = null;
  let faceMask = null;
  if (isCardinal) {
    crest = mesh(new THREE.ConeGeometry(0.11, 0.28, 6), PALETTE.cardinal, new THREE.Vector3(0, 0.49, 0.03));
    faceMask = mesh(new THREE.SphereGeometry(0.17, 7, 5), PALETTE.black, new THREE.Vector3(0, 0.13, 0.29));
    head.add(crest, faceMask);
  }
  const beak = mesh(new THREE.ConeGeometry(0.05, 0.14, 8), PALETTE.acorn, new THREE.Vector3(0, 0.13, 0.36));
  beak.rotation.x = Math.PI / 2;
  head.add(beak);
  eyes(head, PALETTE.black, 0.03, [[-0.1, 0.19, 0.3], [0.1, 0.19, 0.3]]);
  group.add(head);

  const wingLeft = createWing(-0.14, flightFeatherColor);
  const wingRight = createWing(0.14, flightFeatherColor);
  group.add(wingLeft, wingRight);

  const tailSegments = createTailChain(group, flightFeatherColor, [
    { radius: 0.11, position: [0, 0.26, -0.22] },
    { radius: 0.08, position: [0, -0.02, -0.16] },
  ]);

  group.userData.headOffsetY = 0.9 * variant.modelScale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, crest, faceMask };
  return group;
}

function createSquirrel() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.SphereGeometry(0.26, 8, 6), PALETTE.squirrel, new THREE.Vector3(0, 0.26, 0)));

  const head = createPivot(new THREE.Vector3(0, 0.42, 0));
  head.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), PALETTE.squirrel, new THREE.Vector3(0, 0.14, 0.1)));
  eyes(head, PALETTE.black, 0.03, [[-0.1, 0.18, 0.32], [0.1, 0.18, 0.32]]);
  group.add(head);

  const tailSegments = createTailChain(group, PALETTE.squirrel, [
    { radius: 0.2, position: [0, 0.36, -0.24] },
    { radius: 0.17, position: [0, 0.16, -0.14] },
    { radius: 0.13, position: [0, 0.16, -0.08] },
  ]);

  group.userData.headOffsetY = 0.75;
  group.userData.parts = { head, tailSegments };
  return group;
}

function createChipmunk() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.SphereGeometry(0.2, 8, 6), PALETTE.chipmunk, new THREE.Vector3(0, 0.2, 0)));
  group.add(mesh(new THREE.BoxGeometry(0.08, 0.05, 0.34), PALETTE.chipmunkStripe, new THREE.Vector3(0, 0.3, -0.02)));

  const head = createPivot(new THREE.Vector3(0, 0.32, 0));
  head.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), PALETTE.chipmunk, new THREE.Vector3(0, 0.1, 0.08)));
  eyes(head, PALETTE.black, 0.025, [[-0.08, 0.14, 0.26], [0.08, 0.14, 0.26]]);
  group.add(head);

  const tailSegments = createTailChain(group, PALETTE.chipmunk, [
    { radius: 0.1, position: [0, 0.24, -0.18] },
    { radius: 0.07, position: [0, 0.1, -0.12] },
  ]);

  group.userData.headOffsetY = 0.55;
  group.userData.parts = { head, tailSegments };
  return group;
}

const FACTORIES = {
  squirrel: createSquirrel,
  chipmunk: createChipmunk,
};

export function createAnimalModel(speciesId, variantId) {
  const resolvedVariantId = speciesId === 'bird' ? (variantId ?? 'bluebird') : null;
  const factory = speciesId === 'bird' ? () => createBird(resolvedVariantId) : FACTORIES[speciesId];
  if (!factory) throw new Error(`Unknown species: ${speciesId}`);
  const group = factory();
  group.userData.speciesId = speciesId;
  group.userData.variantId = resolvedVariantId;
  return group;
}
