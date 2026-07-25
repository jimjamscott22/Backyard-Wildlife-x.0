import * as THREE from 'three';
import { SPECIES, TIMING, WORLD } from '../constants.js';
import { createAnimalModel } from './animals.js';
import { animateParts } from './animalAnimation.js';

const APPROACH_DISTANCE = 0.15;
const BIRD_FLIGHT_HEIGHT = 3;
const BIRD_DESCENT_DISTANCE = 1.2;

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

export function createAnimalAgent({ id, speciesId, feederPlacement, start, random, hasBirdbath }) {
  const species = SPECIES[speciesId];
  const model = createAnimalModel(speciesId);
  model.position.copy(start);

  let state = 'ENTER';
  let feedRemaining = 0;
  let elapsed = 0;
  let chipmunkCycle = 0;
  let exitTarget = null;
  let despawned = false;

  const feederPosition = feederPlacement.object3d.position;

  function chipmunkMoveStep(delta) {
    const cycleLength = TIMING.chipmunkDartSeconds + TIMING.chipmunkPauseSeconds;
    chipmunkCycle = (chipmunkCycle + delta) % cycleLength;
    return chipmunkCycle < TIMING.chipmunkDartSeconds ? species.speed * delta : 0;
  }

  function movementStep(delta) {
    if (speciesId === 'chipmunk') return chipmunkMoveStep(delta);
    return species.speed * delta;
  }

  function applyGroundedVisual(delta, phase) {
    elapsed += delta;
    // Limbs are animated here for every species; the branches below only set body height, and they
    // return early per species.
    animateParts(model, { speciesId, phase, elapsed });

    if (speciesId === 'bird') {
      if (phase === 'approach') {
        const dx = feederPosition.x - model.position.x;
        const dz = feederPosition.z - model.position.z;
        const distance = Math.hypot(dx, dz);
        model.position.y = distance > BIRD_DESCENT_DISTANCE
          ? BIRD_FLIGHT_HEIGHT
          : THREE.MathUtils.lerp(0, BIRD_FLIGHT_HEIGHT, distance / BIRD_DESCENT_DISTANCE);
      } else if (phase === 'feed') {
        model.position.y = Math.sin(elapsed * 3) * 0.04;
      } else if (phase === 'leave') {
        model.position.y = BIRD_FLIGHT_HEIGHT;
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
      moveToward(model, feederPosition, movementStep(delta));
      applyGroundedVisual(delta, 'approach');
      const dx = feederPosition.x - model.position.x;
      const dz = feederPosition.z - model.position.z;
      if (Math.hypot(dx, dz) <= APPROACH_DISTANCE) {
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
        state = 'LEAVE';
        elapsed = 0;
      }
      return;
    }

    if (state === 'LEAVE') {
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
    feederPlacement,
    model,
    get state() { return state; },
    update,
    getHeadWorldPosition,
    isDespawned: () => despawned,
  };
}
