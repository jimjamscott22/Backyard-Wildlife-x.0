import * as THREE from 'three';
import { PALETTE } from '../constants.js';
import { createMaterial } from './materials.js';

const GROUND_SIZE = 60;
// Sits inside the soil block's vertical span (-0.425 to -0.075) so it is hidden under the yard
// instead of z-fighting with the tile tops.
const GROUND_Y = -0.4;

// Hand-placed so the trees frame the isometric view around the yard without occluding the play area
// at default zoom. All are outside the fence line at |4.45|.
const TREES = [
  { x: -6.4, z: -6.2, height: 1.6, conifer: true },
  { x: 6.7, z: -5.6, height: 1.3, conifer: false },
  { x: -7.0, z: 5.8, height: 1.4, conifer: false },
  { x: 6.1, z: 6.7, height: 1.7, conifer: true },
  { x: 0.4, z: -7.4, height: 1.5, conifer: false },
  { x: -7.6, z: 0.8, height: 1.3, conifer: true },
  { x: 7.4, z: 1.4, height: 1.5, conifer: false },
  // Kept off the +x/+z diagonal: that corner is the one the isometric camera looks through, and a
  // tree there sits in the near field and blocks the front of the yard.
  { x: -4.2, z: 7.8, height: 1.4, conifer: true },
];

const BUSHES = [
  { x: -5.6, z: -2.4 },
  { x: 5.4, z: -1.2 },
  { x: -2.0, z: 5.8 },
];

const CANOPY_BLOBS = [
  { radius: 0.8, x: 0, z: 0 },
  { radius: 0.55, x: 0.35, z: 0.2 },
  { radius: 0.55, x: -0.3, z: -0.25 },
];

const BUSH_BLOBS = [
  { radius: 0.42, x: 0, z: 0 },
  { radius: 0.32, x: 0.32, z: 0.16 },
  { radius: 0.32, x: -0.26, z: 0.22 },
];

// Decorative scenery is never a raycast target, so it can never swallow a yard interaction.
function decorate(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return mesh;
}

function canopyColor(index) {
  return index % 2 === 0 ? PALETTE.treeCanopy : PALETTE.treeCanopyAlt;
}

function buildOuterGround() {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    createMaterial(PALETTE.outerGround),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = GROUND_Y;
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return mesh;
}

function buildTree({ x, z, height, conifer }) {
  const group = new THREE.Group();
  const trunk = decorate(new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.18, height, 6),
    createMaterial(PALETTE.treeTrunk),
  ));
  trunk.position.y = height / 2;
  group.add(trunk);

  if (conifer) {
    for (const [index, radius] of [0.85, 0.65, 0.42].entries()) {
      const tier = decorate(new THREE.Mesh(
        new THREE.ConeGeometry(radius, 0.95, 7),
        createMaterial(canopyColor(index)),
      ));
      tier.position.y = height + 0.1 + index * 0.55;
      group.add(tier);
    }
  } else {
    for (const [index, blob] of CANOPY_BLOBS.entries()) {
      const mesh = decorate(new THREE.Mesh(
        new THREE.SphereGeometry(blob.radius, 7, 6),
        createMaterial(canopyColor(index)),
      ));
      mesh.position.set(blob.x, height + 0.45 + index * 0.2, blob.z);
      group.add(mesh);
    }
  }

  group.position.set(x, 0, z);
  return group;
}

function buildBush({ x, z }) {
  const group = new THREE.Group();
  for (const [index, blob] of BUSH_BLOBS.entries()) {
    const mesh = decorate(new THREE.Mesh(
      new THREE.SphereGeometry(blob.radius, 7, 6),
      createMaterial(canopyColor(index)),
    ));
    mesh.position.set(blob.x, 0.3, blob.z);
    group.add(mesh);
  }
  group.position.set(x, 0, z);
  return group;
}

export function createSurroundings() {
  const group = new THREE.Group();
  group.add(buildOuterGround());
  for (const tree of TREES) group.add(buildTree(tree));
  for (const bush of BUSHES) group.add(buildBush(bush));
  return { group };
}
