import * as THREE from 'three';
import { BIRD_VARIANTS, FLIGHT, SPECIES, TIMING, WORLD } from '../constants.js';
import { createAnimalModel } from './animals.js';
import { animateParts } from './animalAnimation.js';

const APPROACH_DISTANCE = 0.15;
const BIRD_FLIGHT_HEIGHT = 3;
const BIRD_DESCENT_DISTANCE = 1.2;
// Where a hovering bird levels off: clear of the feeder's ports but low enough to read as working
// at it rather than passing overhead.
const HOVER_HEIGHT = 0.6;
// A hovering bird works the feeder from outside it. Without this it closes to the same 0.15 as a
// perching bird and ends up inside the reservoir mesh, invisible.
const HOVER_STANDOFF = 0.7;
// Radians per second. Fast enough that an animal is pointing the right way within a few frames of
// setting off, slow enough that the turn reads as a turn rather than a snap.
const TURN_RATE = 8;
// Below this the heading is numerically meaningless, so the model keeps whatever facing it had.
const MIN_HEADING_DISTANCE = 1e-4;

export const sampleFeedDuration = (random, hasBirdbath) => {
  const sampled = TIMING.feedMinSeconds + random() * (TIMING.feedMaxSeconds - TIMING.feedMinSeconds);
  return sampled * (hasBirdbath ? TIMING.birdbathFeedMultiplier : 1);
};

export function nearestExitPoint(position) {
  const choices = [
    new THREE.Vector3(WORLD.fenceBoundary + 0.35, 0, position.z),
    new THREE.Vector3(-WORLD.fenceBoundary - 0.35, 0, position.z),
    new THREE.Vector3(position.x, 0, WORLD.fenceBoundary + 0.35),
    new THREE.Vector3(position.x, 0, -WORLD.fenceBoundary - 0.35),
  ];
  return choices.sort((a, b) => a.distanceToSquared(position) - b.distanceToSquared(position))[0];
}

// Every animal model is built facing +z, so the yaw that points it at a target is atan2(dx, dz).
export const headingToward = (from, target) => Math.atan2(target.x - from.x, target.z - from.z);

// Signed shortest way round from one angle to another, so a turn across the +/-PI seam takes the
// short way instead of unwinding the long way.
export const shortestAngleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

function turnToward(model, target, delta) {
  const distance = Math.hypot(target.x - model.position.x, target.z - model.position.z);
  if (distance < MIN_HEADING_DISTANCE) return;
  const remaining = shortestAngleDelta(model.rotation.y, headingToward(model.position, target));
  const maxStep = TURN_RATE * delta;
  model.rotation.y += Math.abs(remaining) <= maxStep ? remaining : Math.sign(remaining) * maxStep;
}

function moveToward(model, target, distanceStep) {
  const dx = target.x - model.position.x;
  const dz = target.z - model.position.z;
  const distance = Math.hypot(dx, dz);
  if (distance <= distanceStep || distance === 0) {
    model.position.x = target.x;
    model.position.z = target.z;
    return;
  }
  model.position.x += (dx / distance) * distanceStep;
  model.position.z += (dz / distance) * distanceStep;
}

export function createAnimalAgent({ id, speciesId, variantId, feederPlacement, start, random, hasBirdbath }) {
  const species = SPECIES[speciesId];
  const resolvedVariantId = speciesId === 'bird' ? (variantId ?? 'robin') : null;
  const variant = resolvedVariantId ? BIRD_VARIANTS[resolvedVariantId] : null;
  if (resolvedVariantId && !variant) throw new Error(`Unknown bird variant: ${resolvedVariantId}`);
  const model = createAnimalModel(speciesId, resolvedVariantId);
  model.position.copy(start);
  const speed = species.speed * (variant?.speedMultiplier ?? 1);
  const flightMode = speciesId === 'bird' ? (variant?.flight ?? FLIGHT.fly) : null;
  // Walking variants skip the flight arc entirely and are moved like the mammals. Hovering ones fly
  // the same arc but level off above the feeder instead of landing on it.
  const airborne = flightMode === FLIGHT.fly || flightMode === FLIGHT.hover;
  const hovers = flightMode === FLIGHT.hover;
  const restHeight = hovers ? HOVER_HEIGHT : 0;
  const approachDistance = hovers ? HOVER_STANDOFF : APPROACH_DISTANCE;

  let state = 'ENTER';
  let feedRemaining = 0;
  let elapsed = 0;
  let chipmunkCycle = 0;
  let exitTarget = null;
  let takeoffPoint = null;
  let despawned = false;

  const feederPosition = feederPlacement.object3d.position;
  // Spawned at the yard edge already pointing inward, so the first frame of the walk does not begin
  // with the animal facing away from the feeder it is heading for.
  model.rotation.y = headingToward(model.position, feederPosition);

  function chipmunkMoveStep(delta) {
    const cycleLength = TIMING.chipmunkDartSeconds + TIMING.chipmunkPauseSeconds;
    chipmunkCycle = (chipmunkCycle + delta) % cycleLength;
    return chipmunkCycle < TIMING.chipmunkDartSeconds ? speed * delta : 0;
  }

  function movementStep(delta) {
    if (speciesId === 'chipmunk') return chipmunkMoveStep(delta);
    return speed * delta;
  }

  function applyGroundedVisual(delta, phase) {
    elapsed += delta;
    // Limbs are animated here for every species; the branches below only set body height, and they
    // return early per species.
    animateParts(model, { speciesId, variantId: resolvedVariantId, phase, elapsed });

    if (airborne) {
      if (phase === 'approach') {
        const dx = feederPosition.x - model.position.x;
        const dz = feederPosition.z - model.position.z;
        // Measured from where the bird will actually stop, so the descent finishes exactly as it
        // arrives instead of leaving a step to snap away on the first frame of feeding.
        const remaining = Math.hypot(dx, dz) - approachDistance;
        model.position.y = remaining > BIRD_DESCENT_DISTANCE
          ? BIRD_FLIGHT_HEIGHT
          : THREE.MathUtils.lerp(restHeight, BIRD_FLIGHT_HEIGHT, Math.max(remaining, 0) / BIRD_DESCENT_DISTANCE);
      } else if (phase === 'feed') {
        // A hovering bird never settles, so it jitters faster and shallower than a perched one.
        model.position.y = restHeight + (hovers ? Math.sin(elapsed * 9) * 0.03 : Math.sin(elapsed * 3) * 0.04);
      } else if (phase === 'leave') {
        // Climb out over the same distance the descent used, rather than snapping from the feeder
        // straight to cruising height on the first frame of the departure.
        const travelled = Math.hypot(model.position.x - takeoffPoint.x, model.position.z - takeoffPoint.z);
        model.position.y = THREE.MathUtils.lerp(restHeight, BIRD_FLIGHT_HEIGHT, Math.min(travelled / BIRD_DESCENT_DISTANCE, 1));
      }
      return;
    }

    if (speciesId === 'squirrel') {
      const hop = phase === 'approach' || phase === 'leave' ? Math.abs(Math.sin(elapsed * 10)) * 0.18 : 0;
      model.position.y = hop + (phase === 'feed' ? Math.sin(elapsed * 3) * 0.04 : 0);
      return;
    }

    model.position.y = phase === 'feed' ? Math.sin(elapsed * 3) * 0.04 : 0;
  }

  function despawn() {
    despawned = true;
    if (model.parent) model.parent.remove(model);
  }

  function update(delta) {
    if (despawned) return;

    if (state === 'ENTER') {
      state = 'APPROACH';
      return;
    }

    if (state === 'APPROACH') {
      turnToward(model, feederPosition, delta);
      moveToward(model, feederPosition, movementStep(delta));
      applyGroundedVisual(delta, 'approach');
      const dx = feederPosition.x - model.position.x;
      const dz = feederPosition.z - model.position.z;
      if (Math.hypot(dx, dz) <= approachDistance) {
        state = 'FEED';
        elapsed = 0;
        feedRemaining = sampleFeedDuration(random, hasBirdbath());
      }
      return;
    }

    if (state === 'FEED') {
      feedRemaining -= delta;
      applyGroundedVisual(delta, 'feed');
      if (feedRemaining <= 0) {
        exitTarget = nearestExitPoint(model.position);
        takeoffPoint = model.position.clone();
        state = 'LEAVE';
        elapsed = 0;
      }
      return;
    }

    if (state === 'LEAVE') {
      turnToward(model, exitTarget, delta);
      moveToward(model, exitTarget, movementStep(delta));
      applyGroundedVisual(delta, 'leave');
      if (Math.max(Math.abs(model.position.x), Math.abs(model.position.z)) > WORLD.fenceBoundary) {
        despawn();
      }
    }
  }

  function getHeadWorldPosition() {
    const worldPosition = new THREE.Vector3();
    model.getWorldPosition(worldPosition);
    worldPosition.y += model.userData.headOffsetY;
    return worldPosition;
  }

  return {
    id,
    speciesId,
    variantId: resolvedVariantId,
    tokenValue: variant?.tokenValue ?? species.tokenValue,
    feederPlacement,
    model,
    get state() { return state; },
    update,
    getHeadWorldPosition,
    isDespawned: () => despawned,
  };
}
