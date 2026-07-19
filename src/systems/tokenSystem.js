import * as THREE from 'three';
import { PALETTE, SPECIES, TIMING } from '../constants.js';
import { createMaterial } from '../scene/materials.js';

const TOKEN_CAP_COLOR = 0x8a4a1f;

export function advanceTokenAges(tokens, deltaMs) {
  const active = [];
  const expired = [];
  for (const token of tokens) {
    const next = { ...token, ageMs: token.ageMs + deltaMs };
    (next.ageMs >= TIMING.tokenLifetimeMs ? expired : active).push(next);
  }
  return { active, expired };
}

function createTokenMesh(tokenId) {
  const group = new THREE.Group();
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), createMaterial(PALETTE.acorn));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.08, 6), createMaterial(TOKEN_CAP_COLOR));
  cap.position.y = 0.11;
  sphere.castShadow = true;
  cap.castShadow = true;
  group.add(sphere, cap);
  group.userData.tokenId = tokenId;
  return group;
}

function pointerToNdc(event, domElement) {
  const rect = domElement.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
  };
}

export function createTokenSystem({ scene, camera, domElement, agents, state }) {
  let tokens = [];
  let accumulatedMs = 0;
  let nextId = 0;
  const consumedEvents = new WeakSet();
  const raycaster = new THREE.Raycaster();

  function removeToken(token) {
    scene.remove(token.group);
  }

  function spawnTokensForAgents() {
    for (const agent of agents.filter((candidate) => !candidate.isDespawned())) {
      const headPosition = agent.getHeadWorldPosition();
      nextId += 1;
      const id = `token-${nextId}`;
      const group = createTokenMesh(id);
      group.position.copy(headPosition);
      scene.add(group);
      tokens.push({
        id,
        speciesId: agent.speciesId,
        value: SPECIES[agent.speciesId].tokenValue,
        ageMs: 0,
        baseY: headPosition.y,
        group,
      });
    }
  }

  function update(deltaSeconds) {
    const deltaMs = deltaSeconds * 1000;
    accumulatedMs += deltaMs;
    while (accumulatedMs >= TIMING.acornTickMs) {
      accumulatedMs -= TIMING.acornTickMs;
      spawnTokensForAgents();
    }

    const { active, expired } = advanceTokenAges(tokens, deltaMs);
    for (const token of expired) removeToken(token);
    for (const token of active) {
      token.group.position.y = token.baseY + Math.sin(token.ageMs * 0.004) * 0.08;
    }
    tokens = active;
  }

  function onPointerUp(event) {
    if (tokens.length === 0) return;
    const ndc = pointerToNdc(event, domElement);
    raycaster.setFromCamera(ndc, camera);
    const intersections = raycaster.intersectObjects(tokens.map((token) => token.group), true);
    if (intersections.length === 0) return;

    let hitObject = intersections[0].object;
    while (hitObject && !tokens.some((token) => token.group === hitObject)) {
      hitObject = hitObject.parent;
    }
    const tokenIndex = tokens.findIndex((token) => token.group === hitObject);
    if (tokenIndex === -1) return;

    const [token] = tokens.splice(tokenIndex, 1);
    removeToken(token);
    state.creditAcorns(token.value);
    consumedEvents.add(event);
  }

  domElement.addEventListener('pointerup', onPointerUp);

  return {
    update,
    wasPointerConsumed: (event) => consumedEvents.has(event),
    destroy() {
      domElement.removeEventListener('pointerup', onPointerUp);
      for (const token of tokens) removeToken(token);
      tokens = [];
    },
  };
}
