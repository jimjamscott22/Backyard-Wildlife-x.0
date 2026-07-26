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

function createWing(shoulderX, color, depth = 0.24) {
  const pivot = createPivot(new THREE.Vector3(shoulderX, 0.36, 0));
  // Deeper than it is wide, and swept slightly back, so it reads as a wing lying along the flank
  // rather than a plank bolted to the side.
  const geometry = new THREE.BoxGeometry(0.2, 0.04, depth);
  // Offset outward from the shoulder so the wing sweeps through an arc when the pivot rotates.
  pivot.add(mesh(geometry, color, new THREE.Vector3(Math.sign(shoulderX) * 0.08, 0, -depth * 0.18)));
  return pivot;
}

// The same nested-pivot trick as createTailChain, but with flat slabs instead of spheres, for the
// birds whose tails read as a fan of feathers rather than a bushy rope.
function createBoxTail(parent, color, segments) {
  const pivots = [];
  let current = parent;
  for (const { width, height, length, position } of segments) {
    const pivot = createPivot(new THREE.Vector3(...position));
    // Offset back by half its own length so the slab trails behind the joint it swings from.
    pivot.add(mesh(new THREE.BoxGeometry(width, height, length), color, new THREE.Vector3(0, 0, 0.02 - length / 2)));
    current.add(pivot);
    pivots.push(pivot);
    current = pivot;
  }
  return pivots;
}

// A pivot at hip height so the walking birds can swing the whole leg; the foot is a child, so it
// travels with it.
function createLeg(x, color) {
  const leg = new THREE.Group();
  leg.position.set(x, 0.17, 0.05);
  leg.add(mesh(new THREE.BoxGeometry(0.03, 0.17, 0.03), color, new THREE.Vector3(0, -0.08, 0)));
  leg.add(mesh(new THREE.BoxGeometry(0.04, 0.025, 0.12), color, new THREE.Vector3(0, -0.16, 0.04)));
  return leg;
}

function createRobin() {
  const group = new THREE.Group();
  group.scale.setScalar(BIRD_VARIANTS.robin.modelScale);

  const body = mesh(
    new THREE.SphereGeometry(0.25, 8, 6),
    PALETTE.robinBack,
    new THREE.Vector3(0, 0.29, -0.02),
  );
  body.scale.set(0.95, 1.05, 1.35);
  group.add(body);

  const breast = mesh(
    new THREE.SphereGeometry(0.22, 8, 6),
    PALETTE.robinBreast,
    new THREE.Vector3(0, 0.26, 0.17),
  );
  breast.scale.set(0.88, 1.12, 0.88);
  group.add(breast);

  const head = createPivot(new THREE.Vector3(0, 0.4, 0));
  head.add(mesh(
    new THREE.SphereGeometry(0.22, 8, 6),
    PALETTE.robinHead,
    new THREE.Vector3(0, 0.14, 0.11),
  ));
  const eyeOffsets = [[-0.075, 0.18, 0.3], [0.075, 0.18, 0.3]];
  eyes(head, PALETTE.robinEyeRing, 0.05, eyeOffsets);
  eyes(head, PALETTE.black, 0.026, eyeOffsets.map(([x, y, z]) => [x, y, z + 0.025]));
  const beak = mesh(
    new THREE.ConeGeometry(0.045, 0.16, 8),
    PALETTE.robinBeak,
    new THREE.Vector3(0, 0.13, 0.36),
  );
  beak.rotation.x = Math.PI / 2;
  head.add(beak);
  group.add(head);

  const wingLeft = createWing(-0.16, PALETTE.robinWing, 0.34);
  const wingRight = createWing(0.16, PALETTE.robinWing, 0.34);
  group.add(wingLeft, wingRight);

  const tailSegments = createBoxTail(group, PALETTE.robinTail, [
    { width: 0.16, height: 0.07, length: 0.3, position: [0, 0.29, -0.27] },
    { width: 0.12, height: 0.055, length: 0.26, position: [0, 0, -0.25] },
  ]);
  const legs = [createLeg(-0.075, PALETTE.robinTail), createLeg(0.075, PALETTE.robinTail)];
  group.add(...legs);

  group.userData.headOffsetY = 0.78;
  group.userData.parts = {
    head, wingLeft, wingRight, tailSegments, eyeRings: head.children.slice(1, 3), legs,
  };
  return group;
}

function createCardinal() {
  const group = new THREE.Group();
  group.scale.setScalar(BIRD_VARIANTS.cardinal.modelScale);
  group.add(mesh(new THREE.SphereGeometry(0.24, 8, 6), PALETTE.cardinal, new THREE.Vector3(0, 0.28, 0)));
  group.add(mesh(new THREE.SphereGeometry(0.16, 8, 6), PALETTE.cardinalBelly, new THREE.Vector3(0, 0.22, 0.08)));

  const head = createPivot(new THREE.Vector3(0, 0.45, 0));
  head.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), PALETTE.cardinal, new THREE.Vector3(0, 0.15, 0.08)));
  const crest = mesh(new THREE.ConeGeometry(0.11, 0.28, 6), PALETTE.cardinal, new THREE.Vector3(0, 0.49, 0.03));
  const faceMask = mesh(new THREE.SphereGeometry(0.17, 7, 5), PALETTE.black, new THREE.Vector3(0, 0.13, 0.29));
  head.add(crest, faceMask);
  const beak = mesh(new THREE.ConeGeometry(0.05, 0.14, 8), PALETTE.acorn, new THREE.Vector3(0, 0.13, 0.36));
  beak.rotation.x = Math.PI / 2;
  head.add(beak);
  eyes(head, PALETTE.black, 0.03, [[-0.1, 0.19, 0.3], [0.1, 0.19, 0.3]]);
  group.add(head);

  const wingLeft = createWing(-0.14, PALETTE.cardinalDark);
  const wingRight = createWing(0.14, PALETTE.cardinalDark);
  group.add(wingLeft, wingRight);

  const tailSegments = createTailChain(group, PALETTE.cardinalDark, [
    { radius: 0.11, position: [0, 0.26, -0.22] },
    { radius: 0.08, position: [0, -0.02, -0.16] },
  ]);

  group.userData.headOffsetY = 0.9 * BIRD_VARIANTS.cardinal.modelScale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, crest, faceMask };
  return group;
}

function createMourningDove() {
  const group = new THREE.Group();
  group.scale.setScalar(BIRD_VARIANTS.mourningDove.modelScale);

  // Narrower than the robin's and no longer overall. The dove reads as a different bird through the
  // small head on a visible neck and the tapering tail, not through bulk.
  const body = mesh(new THREE.SphereGeometry(0.22, 8, 6), PALETTE.dove, new THREE.Vector3(0, 0.28, -0.02));
  body.scale.set(0.85, 0.95, 1.3);
  group.add(body);

  const breast = mesh(new THREE.SphereGeometry(0.17, 8, 6), PALETTE.doveBelly, new THREE.Vector3(0, 0.25, 0.13));
  breast.scale.set(0.85, 1.05, 0.9);
  group.add(breast);

  // Without this the small head sinks into the shoulders and the whole bird reads as one lump.
  group.add(mesh(new THREE.SphereGeometry(0.11, 8, 6), PALETTE.dove, new THREE.Vector3(0, 0.4, 0.05)));

  const head = createPivot(new THREE.Vector3(0, 0.44, 0.08));
  head.add(mesh(new THREE.SphereGeometry(0.135, 8, 6), PALETTE.dove, new THREE.Vector3(0, 0.1, 0.12)));
  eyes(head, PALETTE.black, 0.024, [[-0.055, 0.13, 0.21], [0.055, 0.13, 0.21]]);
  const beak = mesh(new THREE.ConeGeometry(0.025, 0.09, 8), PALETTE.doveBeak, new THREE.Vector3(0, 0.09, 0.28));
  beak.rotation.x = Math.PI / 2;
  head.add(beak);
  group.add(head);

  const wingLeft = createWing(-0.13, PALETTE.doveWing, 0.3);
  const wingRight = createWing(0.13, PALETTE.doveWing, 0.3);
  group.add(wingLeft, wingRight);

  // Narrow at the base and tapering to a point, so it reads as a dove's tail rather than trailing
  // behind the bird like a rodent's.
  const tailSegments = createBoxTail(group, PALETTE.doveWing, [
    { width: 0.11, height: 0.045, length: 0.24, position: [0, 0.29, -0.26] },
    { width: 0.085, height: 0.04, length: 0.19, position: [0, 0, -0.2] },
    { width: 0.055, height: 0.03, length: 0.13, position: [0, 0, -0.16] },
  ]);

  const legs = [createLeg(-0.055, PALETTE.doveLeg), createLeg(0.055, PALETTE.doveLeg)];
  group.add(...legs);

  group.userData.headOffsetY = 0.7 * BIRD_VARIANTS.mourningDove.modelScale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, legs };
  return group;
}

function createBlueJay() {
  const group = new THREE.Group();
  group.scale.setScalar(BIRD_VARIANTS.blueJay.modelScale);

  const body = mesh(new THREE.SphereGeometry(0.25, 8, 6), PALETTE.blueJay, new THREE.Vector3(0, 0.29, -0.02));
  body.scale.set(0.95, 1.05, 1.3);
  group.add(body);

  const belly = mesh(new THREE.SphereGeometry(0.2, 8, 6), PALETTE.blueJayBelly, new THREE.Vector3(0, 0.25, 0.16));
  belly.scale.set(0.9, 1.05, 0.85);
  group.add(belly);

  // A flat disc rather than a ring: the jay's black collar is the field mark that survives being
  // viewed from almost overhead, and a torus would break the primitive-only rule for animals.
  const collar = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 10), PALETTE.black, new THREE.Vector3(0, 0.38, 0.02));
  group.add(collar);

  const head = createPivot(new THREE.Vector3(0, 0.42, 0));
  head.add(mesh(new THREE.SphereGeometry(0.21, 8, 6), PALETTE.blueJay, new THREE.Vector3(0, 0.13, 0.08)));
  const crest = mesh(new THREE.ConeGeometry(0.12, 0.26, 6), PALETTE.blueJayDark, new THREE.Vector3(0, 0.36, -0.03));
  // Swept back off the brow rather than standing straight up, so it reads as a crest and not a horn.
  crest.rotation.x = -0.35;
  head.add(crest);
  eyes(head, PALETTE.black, 0.03, [[-0.09, 0.17, 0.27], [0.09, 0.17, 0.27]]);
  const beak = mesh(new THREE.ConeGeometry(0.045, 0.16, 8), PALETTE.black, new THREE.Vector3(0, 0.11, 0.33));
  beak.rotation.x = Math.PI / 2;
  head.add(beak);
  group.add(head);

  const wingLeft = createWing(-0.16, PALETTE.blueJayDark, 0.34);
  const wingRight = createWing(0.16, PALETTE.blueJayDark, 0.34);
  // Pale bars across the secondaries, the jay's other unmistakable marking. Parented to the wing
  // pivots so they travel with the wingbeat.
  for (const [wing, sign] of [[wingLeft, -1], [wingRight, 1]]) {
    wing.add(mesh(new THREE.BoxGeometry(0.19, 0.02, 0.06), PALETTE.blueJayBelly, new THREE.Vector3(sign * 0.08, 0.03, -0.1)));
  }
  group.add(wingLeft, wingRight);

  const tailSegments = createBoxTail(group, PALETTE.blueJayDark, [
    { width: 0.15, height: 0.06, length: 0.32, position: [0, 0.3, -0.28] },
    { width: 0.11, height: 0.05, length: 0.26, position: [0, 0, -0.28] },
  ]);

  group.userData.headOffsetY = 0.95 * BIRD_VARIANTS.blueJay.modelScale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, crest, collar };
  return group;
}

// The robin, cardinal, dove, and jay each grew their own body before there were enough birds to see
// the pattern. These four share it: an ovoid body, a paler breast, and a head pivot carrying eyes
// and a beak. Each variant then adds only the marks that identify it.
function createSongbirdBase({
  scale, bodyRadius, bodyScale, bodyColor, breastRadius, breastColor,
  headY, headRadius, headColor, beakRadius, beakLength, beakColor, eyeRadius = 0.028,
}) {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const body = mesh(new THREE.SphereGeometry(bodyRadius, 8, 6), bodyColor, new THREE.Vector3(0, 0.29, -0.02));
  body.scale.set(...bodyScale);
  group.add(body);

  const breast = mesh(new THREE.SphereGeometry(breastRadius, 8, 6), breastColor, new THREE.Vector3(0, 0.26, 0.15));
  breast.scale.set(0.88, 1.1, 0.88);
  group.add(breast);

  const head = createPivot(new THREE.Vector3(0, headY, 0));
  head.add(mesh(new THREE.SphereGeometry(headRadius, 8, 6), headColor, new THREE.Vector3(0, 0.13, 0.1)));
  const faceZ = 0.1 + headRadius * 0.88;
  eyes(head, PALETTE.black, eyeRadius, [[-headRadius * 0.42, 0.17, faceZ], [headRadius * 0.42, 0.17, faceZ]]);
  const beak = mesh(
    new THREE.ConeGeometry(beakRadius, beakLength, 8),
    beakColor,
    new THREE.Vector3(0, 0.12, 0.1 + headRadius + beakLength * 0.4),
  );
  beak.rotation.x = Math.PI / 2;
  head.add(beak);
  group.add(head);

  return { group, head };
}

function createGoldfinch() {
  const scale = BIRD_VARIANTS.goldfinch.modelScale;
  const { group, head } = createSongbirdBase({
    scale, bodyRadius: 0.24, bodyScale: [0.95, 1.05, 1.25], bodyColor: PALETTE.goldfinch,
    breastRadius: 0.2, breastColor: PALETTE.goldfinchBelly,
    headY: 0.4, headRadius: 0.2, headColor: PALETTE.goldfinch,
    beakRadius: 0.04, beakLength: 0.13, beakColor: PALETTE.robinBeak,
  });

  // Black cap pulled down over the brow: the only dark mark on an otherwise entirely yellow bird.
  const cap = mesh(new THREE.SphereGeometry(0.17, 8, 6), PALETTE.goldfinchDark, new THREE.Vector3(0, 0.21, 0.15));
  cap.scale.set(1.05, 0.6, 0.85);
  head.add(cap);

  const wingLeft = createWing(-0.15, PALETTE.goldfinchDark, 0.3);
  const wingRight = createWing(0.15, PALETTE.goldfinchDark, 0.3);
  group.add(wingLeft, wingRight);

  const tailSegments = createBoxTail(group, PALETTE.goldfinchDark, [
    { width: 0.13, height: 0.05, length: 0.24, position: [0, 0.3, -0.24] },
    { width: 0.1, height: 0.04, length: 0.18, position: [0, 0, -0.2] },
  ]);

  group.userData.headOffsetY = 0.76 * scale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, cap };
  return group;
}

function createHouseFinch() {
  const scale = BIRD_VARIANTS.houseFinch.modelScale;
  const { group, head } = createSongbirdBase({
    scale, bodyRadius: 0.24, bodyScale: [0.95, 1.05, 1.28], bodyColor: PALETTE.houseFinch,
    breastRadius: 0.2, breastColor: PALETTE.houseFinchRed,
    headY: 0.4, headRadius: 0.2, headColor: PALETTE.houseFinchRed,
    beakRadius: 0.05, beakLength: 0.12, beakColor: PALETTE.doveBeak,
  });

  // Brown crown over a red face. Without the split the bird is just a brown blob at this scale.
  const crown = mesh(new THREE.SphereGeometry(0.18, 8, 6), PALETTE.houseFinch, new THREE.Vector3(0, 0.2, 0.04));
  crown.scale.set(1, 0.72, 1);
  head.add(crown);

  const belly = mesh(new THREE.SphereGeometry(0.16, 8, 6), PALETTE.houseFinchBelly, new THREE.Vector3(0, 0.19, 0.12));
  belly.scale.set(0.85, 0.8, 0.9);
  group.add(belly);

  const wingLeft = createWing(-0.15, PALETTE.houseFinch, 0.32);
  const wingRight = createWing(0.15, PALETTE.houseFinch, 0.32);
  group.add(wingLeft, wingRight);

  const tailSegments = createBoxTail(group, PALETTE.houseFinch, [
    { width: 0.13, height: 0.05, length: 0.26, position: [0, 0.3, -0.25] },
    { width: 0.1, height: 0.04, length: 0.2, position: [0, 0, -0.22] },
  ]);

  group.userData.headOffsetY = 0.78 * scale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, crown };
  return group;
}

function createChickadee() {
  const scale = BIRD_VARIANTS.chickadee.modelScale;
  const { group, head } = createSongbirdBase({
    // Rounder and stubbier than the finches, which is most of what makes a chickadee a chickadee.
    scale, bodyRadius: 0.26, bodyScale: [1, 1.05, 1.15], bodyColor: PALETTE.chickadee,
    breastRadius: 0.21, breastColor: PALETTE.chickadeeBelly,
    // Pale cheeks, so the cap and bib added below read as the dark half of the head.
    headY: 0.42, headRadius: 0.21, headColor: PALETTE.chickadeeBelly,
    beakRadius: 0.035, beakLength: 0.1, beakColor: PALETTE.chickadeeCap,
  });

  const cap = mesh(new THREE.SphereGeometry(0.2, 8, 6), PALETTE.chickadeeCap, new THREE.Vector3(0, 0.19, 0.06));
  cap.scale.set(1, 0.7, 1);
  head.add(cap);

  const bib = mesh(new THREE.SphereGeometry(0.13, 8, 6), PALETTE.chickadeeCap, new THREE.Vector3(0, 0.02, 0.19));
  bib.scale.set(1, 0.9, 0.75);
  head.add(bib);

  const wingLeft = createWing(-0.16, PALETTE.chickadee, 0.28);
  const wingRight = createWing(0.16, PALETTE.chickadee, 0.28);
  group.add(wingLeft, wingRight);

  const tailSegments = createBoxTail(group, PALETTE.chickadee, [
    { width: 0.12, height: 0.05, length: 0.24, position: [0, 0.31, -0.24] },
    { width: 0.09, height: 0.04, length: 0.18, position: [0, 0, -0.2] },
  ]);

  group.userData.headOffsetY = 0.78 * scale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, cap, bib };
  return group;
}

function createDownyWoodpecker() {
  const scale = BIRD_VARIANTS.downyWoodpecker.modelScale;
  const { group, head } = createSongbirdBase({
    scale, bodyRadius: 0.24, bodyScale: [0.9, 1.05, 1.35], bodyColor: PALETTE.woodpeckerDark,
    breastRadius: 0.2, breastColor: PALETTE.woodpecker,
    headY: 0.41, headRadius: 0.2, headColor: PALETTE.woodpecker,
    // A chisel rather than a seed-cracker: longer and far straighter than any other variant's.
    beakRadius: 0.038, beakLength: 0.22, beakColor: PALETTE.woodpeckerDark,
  });

  const crown = mesh(new THREE.SphereGeometry(0.18, 8, 6), PALETTE.woodpeckerDark, new THREE.Vector3(0, 0.2, 0.07));
  crown.scale.set(1, 0.7, 1);
  head.add(crown);

  // The red nape is the mark that separates a downy from every other black-and-white bird here, and
  // it sits at the back of the head where this near-overhead camera can actually see it.
  const nape = mesh(new THREE.SphereGeometry(0.09, 8, 6), PALETTE.woodpeckerNape, new THREE.Vector3(0, 0.22, -0.06));
  nape.scale.set(1, 0.7, 0.8);
  head.add(nape);

  const wingLeft = createWing(-0.16, PALETTE.woodpeckerDark, 0.34);
  const wingRight = createWing(0.16, PALETTE.woodpeckerDark, 0.34);
  // Barred white spots down the flight feathers.
  for (const [wing, sign] of [[wingLeft, -1], [wingRight, 1]]) {
    wing.add(mesh(new THREE.BoxGeometry(0.16, 0.02, 0.05), PALETTE.woodpecker, new THREE.Vector3(sign * 0.08, 0.03, -0.06)));
    wing.add(mesh(new THREE.BoxGeometry(0.14, 0.02, 0.05), PALETTE.woodpecker, new THREE.Vector3(sign * 0.08, 0.03, -0.15)));
  }
  group.add(wingLeft, wingRight);

  const tailSegments = createBoxTail(group, PALETTE.woodpeckerDark, [
    { width: 0.14, height: 0.06, length: 0.26, position: [0, 0.29, -0.26] },
    { width: 0.1, height: 0.05, length: 0.2, position: [0, 0, -0.22] },
  ]);

  group.userData.headOffsetY = 0.8 * scale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, crown, nape };
  return group;
}

function createHummingbird() {
  const scale = BIRD_VARIANTS.hummingbird.modelScale;
  const { group, head } = createSongbirdBase({
    scale, bodyRadius: 0.26, bodyScale: [0.9, 0.9, 1.3], bodyColor: PALETTE.hummingbird,
    breastRadius: 0.21, breastColor: PALETTE.hummingbirdBelly,
    headY: 0.42, headRadius: 0.19, headColor: PALETTE.hummingbird,
    // A needle. Proportionally longer than any other variant's bill and the fastest read on a bird
    // this small.
    beakRadius: 0.022, beakLength: 0.44, beakColor: PALETTE.woodpeckerDark, eyeRadius: 0.03,
  });

  const throat = mesh(new THREE.SphereGeometry(0.15, 8, 6), PALETTE.hummingbirdThroat, new THREE.Vector3(0, 0.02, 0.16));
  throat.scale.set(1, 0.85, 0.7);
  head.add(throat);

  // Long, narrow, and set high on the shoulder, so the blur of the hover sweeps above the body.
  const wingLeft = createWing(-0.13, PALETTE.hummingbirdBelly, 0.42);
  const wingRight = createWing(0.13, PALETTE.hummingbirdBelly, 0.42);
  group.add(wingLeft, wingRight);

  const tailSegments = createBoxTail(group, PALETTE.hummingbird, [
    { width: 0.13, height: 0.05, length: 0.2, position: [0, 0.3, -0.26] },
  ]);

  group.userData.headOffsetY = 0.76 * scale;
  group.userData.parts = { head, wingLeft, wingRight, tailSegments, throat };
  return group;
}

const BIRD_FACTORIES = {
  robin: createRobin,
  mourningDove: createMourningDove,
  cardinal: createCardinal,
  blueJay: createBlueJay,
  goldfinch: createGoldfinch,
  houseFinch: createHouseFinch,
  chickadee: createChickadee,
  downyWoodpecker: createDownyWoodpecker,
  hummingbird: createHummingbird,
};

function createBird(variantId = 'robin') {
  const factory = BIRD_FACTORIES[variantId];
  if (!factory) throw new Error(`Unknown bird variant: ${variantId}`);
  return factory();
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
  const resolvedVariantId = speciesId === 'bird' ? (variantId ?? 'robin') : null;
  const factory = speciesId === 'bird' ? () => createBird(resolvedVariantId) : FACTORIES[speciesId];
  if (!factory) throw new Error(`Unknown species: ${speciesId}`);
  const group = factory();
  group.userData.speciesId = speciesId;
  group.userData.variantId = resolvedVariantId;
  return group;
}
