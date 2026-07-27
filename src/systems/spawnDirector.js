import * as THREE from 'three';
import { BIRD_VARIANTS, ITEMS, SPECIES, TIMING, WORLD } from '../constants.js';
import { createAnimalAgent } from '../entities/animalAgent.js';

// With seven placeable items the uncapped formula would reach near-certainty and make the roll
// meaningless. The specialist feeders are meant to buy variety rather than raw throughput, so the
// chance is capped above the three-attractor-plus-Birdbath value the starting catalog already hits.
export const MAX_SPAWN_CHANCE = 0.75;

export function getSpawnChance(placements) {
  const ids = [...placements.values()].map(({ itemId }) => itemId);
  const attractors = new Set(ids.filter((id) => ITEMS[id].kind === 'attractor'));
  if (attractors.size === 0) return 0;
  const chance = 0.15 + 0.12 * attractors.size + (ids.includes('birdbath') ? 0.10 : 0);
  return Math.min(chance, MAX_SPAWN_CHANCE);
}

export function getEligibleSpecies(placements, agents) {
  const activeCounts = new Map();
  for (const agent of agents.filter((candidate) => !candidate.isDespawned())) {
    const key = agent.feederPlacement.tileKey;
    activeCounts.set(key, (activeCounts.get(key) ?? 0) + 1);
  }
  return Object.values(SPECIES).flatMap((species) => {
    const matching = [...placements.values()].filter(({ itemId }) => species.itemIds.includes(itemId));
    const availableFeeders = matching.filter(({ tileKey }) => (activeCounts.get(tileKey) ?? 0) < WORLD.feederCapacity);
    return availableFeeders.length ? [{ id: species.id, species, weight: matching.length, availableFeeders }] : [];
  });
}

export function weightedChoice(options, random) {
  const total = options.reduce((sum, option) => sum + option.weight, 0);
  if (total === 0) return null;
  let cursor = random() * total;
  return options.find((option) => (cursor -= option.weight) < 0) ?? options.at(-1);
}

export function variantsForItem(itemId) {
  return Object.values(BIRD_VARIANTS).filter((variant) => variant.itemId === itemId);
}

// Rolled after the feeder is chosen, from that feeder's variants only. Which feeders a player owns
// is therefore the only thing deciding which birds they can ever see.
export function chooseBirdVariant(random, itemId) {
  const variants = variantsForItem(itemId);
  if (variants.length === 0) throw new Error(`No bird variants for item: ${itemId}`);
  return weightedChoice(variants, random);
}

function chooseEntryPoint(random) {
  const boundary = WORLD.fenceBoundary + 0.2;
  const coordinate = (random() - 0.5) * WORLD.gridSize;
  const edge = Math.floor(random() * 4);
  switch (edge) {
    case 0: return new THREE.Vector3(boundary, 0, coordinate);
    case 1: return new THREE.Vector3(-boundary, 0, coordinate);
    case 2: return new THREE.Vector3(coordinate, 0, boundary);
    default: return new THREE.Vector3(coordinate, 0, -boundary);
  }
}

export function createSpawnDirector({ scene, state, agents, random }) {
  const spawnCheckSeconds = TIMING.spawnCheckMs / 1000;
  let accumulatedSeconds = 0;
  let nextId = 0;

  function hasBirdbath() {
    return [...state.getState().placements.values()].some(({ itemId }) => itemId === 'birdbath');
  }

  function runSpawnCheck() {
    const snapshot = state.getState();
    const activeAgents = agents.filter((agent) => !agent.isDespawned());
    if (activeAgents.length >= WORLD.animalCap) return;

    const chance = getSpawnChance(snapshot.placements);
    if (chance <= 0 || random() >= chance) return;

    const options = getEligibleSpecies(snapshot.placements, agents);
    const chosen = weightedChoice(options, random);
    if (!chosen) return;

    const feederPlacement = chosen.availableFeeders[Math.floor(random() * chosen.availableFeeders.length)];
    const variant = chosen.id === 'bird' ? chooseBirdVariant(random, feederPlacement.itemId) : null;

    nextId += 1;
    const agent = createAnimalAgent({
      id: `${variant?.id ?? chosen.id}-${nextId}`,
      speciesId: chosen.id,
      variantId: variant?.id,
      feederPlacement,
      start: chooseEntryPoint(random),
      random,
      hasBirdbath,
    });

    scene.add(agent.model);
    agents.push(agent);
    state.recordVisit(chosen.id, variant?.id);
  }

  function update(deltaSeconds) {
    accumulatedSeconds += deltaSeconds;
    while (accumulatedSeconds >= spawnCheckSeconds) {
      accumulatedSeconds -= spawnCheckSeconds;
      runSpawnCheck();
    }
  }

  function destroy() {
    for (const agent of agents) {
      if (agent.model.parent) agent.model.parent.remove(agent.model);
    }
    agents.length = 0;
  }

  return { update, destroy };
}
