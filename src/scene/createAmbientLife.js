import * as THREE from 'three';
import { PALETTE, WORLD } from '../constants.js';
import { createMaterial } from './materials.js';
import { createSeededRandom } from '../seededRandom.js';

const BUTTERFLY_COUNT = 3;
const LEAF_COUNT = 10;
const LEAF_SPAWN_MIN_Y = 2.6;
const LEAF_SPAWN_MAX_Y = 3.6;
const LEAF_GROUND_Y = 0.06;
const LEAF_COLORS = [PALETTE.leafGold, PALETTE.leafRust, PALETTE.leafGreen];

// Shared across every instance: these are static shapes, only transforms differ.
const BUTTERFLY_BODY_GEOMETRY = new THREE.BoxGeometry(0.05, 0.05, 0.16);
const BUTTERFLY_WING_GEOMETRY = new THREE.BoxGeometry(0.16, 0.015, 0.13);
const LEAF_GEOMETRY = new THREE.BoxGeometry(0.14, 0.02, 0.09);

// Decorative only, so it can never intercept a tile hover or placement click.
function decorate(mesh) {
  mesh.raycast = () => {};
  return mesh;
}

function createButterflyWing(side) {
  const pivot = new THREE.Group();
  const wing = decorate(new THREE.Mesh(BUTTERFLY_WING_GEOMETRY, createMaterial(PALETTE.butterflyWing)));
  // Offset outward from the hinge so a rotation sweeps the wing through an arc.
  wing.position.x = side * 0.09;
  pivot.add(wing);
  return pivot;
}

function createButterfly(random) {
  const group = new THREE.Group();
  group.add(decorate(new THREE.Mesh(BUTTERFLY_BODY_GEOMETRY, createMaterial(PALETTE.butterflyBody))));
  const wingLeft = createButterflyWing(-1);
  const wingRight = createButterflyWing(1);
  group.add(wingLeft, wingRight);

  return {
    group,
    wings: [wingLeft, wingRight],
    centreX: (random() - 0.5) * WORLD.gridSize * 0.7,
    centreZ: (random() - 0.5) * WORLD.gridSize * 0.7,
    radiusX: 1.1 + random() * 1.4,
    radiusZ: 0.9 + random() * 1.2,
    // Clearly airborne, so they never read as debris sitting on the lawn.
    height: 1.5 + random() * 0.9,
    pathSpeed: 0.35 + random() * 0.3,
    flapSpeed: 14 + random() * 6,
    phase: random() * Math.PI * 2,
  };
}

function resetLeaf(leaf, random) {
  const halfSpan = WORLD.halfExtent + 1;
  leaf.baseX = (random() - 0.5) * 2 * halfSpan;
  leaf.baseZ = (random() - 0.5) * 2 * halfSpan;
  leaf.mesh.position.set(leaf.baseX, LEAF_SPAWN_MIN_Y + random() * (LEAF_SPAWN_MAX_Y - LEAF_SPAWN_MIN_Y), leaf.baseZ);
  leaf.fallSpeed = 0.22 + random() * 0.3;
  leaf.driftSpeed = 0.6 + random() * 1.1;
  leaf.driftWidth = 0.25 + random() * 0.5;
  leaf.spinSpeed = 0.8 + random() * 1.8;
  leaf.phase = random() * Math.PI * 2;
}

function createLeaf(random, index) {
  const mesh = decorate(new THREE.Mesh(LEAF_GEOMETRY, createMaterial(LEAF_COLORS[index % LEAF_COLORS.length])));
  const leaf = { mesh };
  resetLeaf(leaf, random);
  return leaf;
}

export function createAmbientLife({ random = createSeededRandom(0x5eed1eaf) } = {}) {
  const group = new THREE.Group();
  const butterflies = Array.from({ length: BUTTERFLY_COUNT }, () => createButterfly(random));
  const leaves = Array.from({ length: LEAF_COUNT }, (_, index) => createLeaf(random, index));

  for (const butterfly of butterflies) group.add(butterfly.group);
  for (const leaf of leaves) group.add(leaf.mesh);

  let elapsed = 0;

  function update(delta) {
    elapsed += delta;

    for (const butterfly of butterflies) {
      const angle = butterfly.phase + elapsed * butterfly.pathSpeed;
      butterfly.group.position.set(
        butterfly.centreX + Math.cos(angle) * butterfly.radiusX,
        butterfly.height + Math.sin(elapsed * butterfly.pathSpeed * 2 + butterfly.phase) * 0.25,
        butterfly.centreZ + Math.sin(angle) * butterfly.radiusZ,
      );
      // Face along the tangent of the elliptical path.
      butterfly.group.rotation.y = -angle;
      const beat = Math.sin(elapsed * butterfly.flapSpeed + butterfly.phase) * 1.1;
      butterfly.wings[0].rotation.z = beat;
      butterfly.wings[1].rotation.z = -beat;
    }

    for (const leaf of leaves) {
      leaf.mesh.position.y -= leaf.fallSpeed * delta;
      leaf.mesh.position.x = leaf.baseX + Math.sin(elapsed * leaf.driftSpeed + leaf.phase) * leaf.driftWidth;
      leaf.mesh.rotation.x += leaf.spinSpeed * delta;
      leaf.mesh.rotation.z += leaf.spinSpeed * 0.6 * delta;
      if (leaf.mesh.position.y <= LEAF_GROUND_Y) resetLeaf(leaf, random);
    }
  }

  return { group, update };
}
