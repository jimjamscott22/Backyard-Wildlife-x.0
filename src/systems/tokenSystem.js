import * as THREE from 'three';
import { PALETTE, SPECIES, TIMING } from '../constants.js';
import { createMaterial } from '../scene/materials.js';

const TOKEN_CAP_COLOR = 0x8a4a1f;
const COLLECT_DURATION_MS = 250;
const HALO_BASE_OPACITY = 0.45;
// Clearance above the animal's head. Without it the token sits on the head and reads as a hat rather
// than as something floating and collectable.
const TOKEN_LIFT = 0.35;

// Geometry is identical for every token, so it is created once and shared. Materials are not: each
// token fades and pulses independently, so it owns its instances and disposes them on removal.
const BODY_GEOMETRY = new THREE.SphereGeometry(0.22, 8, 6);
const CAP_GEOMETRY = new THREE.ConeGeometry(0.16, 0.14, 8);
const HALO_GEOMETRY = new THREE.SphereGeometry(0.4, 8, 6);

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
  const bodyMaterial = createMaterial(PALETTE.acorn, { shared: false });
  const capMaterial = createMaterial(TOKEN_CAP_COLOR, { shared: false });
  // An unlit additive halo reads as a glow at any light angle, which a Lambert material cannot do.
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.glow,
    transparent: true,
    opacity: HALO_BASE_OPACITY,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const body = new THREE.Mesh(BODY_GEOMETRY, bodyMaterial);
  const cap = new THREE.Mesh(CAP_GEOMETRY, capMaterial);
  const halo = new THREE.Mesh(HALO_GEOMETRY, haloMaterial);
  cap.position.y = 0.2;
  body.castShadow = true;
  cap.castShadow = true;

  group.add(halo, body, cap);
  group.userData.tokenId = tokenId;
  return { group, materials: { body: bodyMaterial, cap: capMaterial, halo: haloMaterial } };
}

function pointerToNdc(event, domElement) {
  const rect = domElement.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
  };
}

// Pointer events default `button` to 0 (primary). Anything else is a secondary or middle click,
// which must not count as a game click.
const isPrimaryButton = (event) => (event.button ?? 0) === 0;

export function createTokenSystem({ scene, camera, domElement, agents, state, onCollect = () => {}, wasDragged = () => false }) {
  let tokens = [];
  let accumulatedMs = 0;
  let nextId = 0;
  const consumedEvents = new WeakSet();
  const raycaster = new THREE.Raycaster();

  function removeToken(token) {
    scene.remove(token.group);
    for (const material of Object.values(token.materials)) material.dispose();
  }

  function spawnTokensForAgents() {
    for (const agent of agents.filter((candidate) => !candidate.isDespawned())) {
      const headPosition = agent.getHeadWorldPosition();
      headPosition.y += TOKEN_LIFT;
      nextId += 1;
      const id = `token-${nextId}`;
      const { group, materials } = createTokenMesh(id);
      group.position.copy(headPosition);
      scene.add(group);
      tokens.push({
        id,
        speciesId: agent.speciesId,
        value: SPECIES[agent.speciesId].tokenValue,
        ageMs: 0,
        baseY: headPosition.y,
        collectingMs: null,
        group,
        materials,
      });
    }
  }

  function advanceCollectAnimation(token, deltaMs) {
    const elapsed = token.collectingMs + deltaMs;
    const progress = Math.min(elapsed / COLLECT_DURATION_MS, 1);
    token.group.scale.setScalar(1 + progress * 0.9);
    token.materials.body.opacity = 1 - progress;
    token.materials.cap.opacity = 1 - progress;
    token.materials.halo.opacity = HALO_BASE_OPACITY * (1 - progress);
    return { ...token, collectingMs: elapsed, isFinished: progress >= 1 };
  }

  function update(deltaSeconds) {
    const deltaMs = deltaSeconds * 1000;
    accumulatedMs += deltaMs;
    while (accumulatedMs >= TIMING.acornTickMs) {
      accumulatedMs -= TIMING.acornTickMs;
      spawnTokensForAgents();
    }

    // Tokens mid-collection are exempt from ageing so a click always wins the race with expiry.
    const collecting = [];
    for (const token of tokens.filter(({ collectingMs }) => collectingMs !== null)) {
      const next = advanceCollectAnimation(token, deltaMs);
      if (next.isFinished) removeToken(next);
      else collecting.push(next);
    }

    const { active, expired } = advanceTokenAges(tokens.filter(({ collectingMs }) => collectingMs === null), deltaMs);
    for (const token of expired) removeToken(token);
    for (const token of active) {
      token.group.position.y = token.baseY + Math.sin(token.ageMs * 0.004) * 0.08;
      token.materials.halo.opacity = HALO_BASE_OPACITY * (0.65 + 0.35 * Math.sin(token.ageMs * 0.004));
    }
    tokens = [...active, ...collecting];
  }

  function beginCollecting(token) {
    // Switching to a transparent material only for the fade keeps normal tokens depth-writing, which
    // avoids sorting artefacts against the animals and feeders they hover over.
    for (const key of ['body', 'cap']) {
      token.materials[key].transparent = true;
      token.materials[key].depthWrite = false;
      token.materials[key].needsUpdate = true;
    }
    token.collectingMs = 0;
  }

  function onPointerUp(event) {
    // An orbit drag that happens to finish over a token is a camera move, not a collect. The flag is
    // read without consuming it so the placement handler still sees the drag and ignores it too.
    if (!isPrimaryButton(event) || wasDragged()) return;
    // Tokens mid-collection are excluded, so a second click cannot double-credit one.
    const pickable = tokens.filter(({ collectingMs }) => collectingMs === null);
    if (pickable.length === 0) return;
    const ndc = pointerToNdc(event, domElement);
    raycaster.setFromCamera(ndc, camera);
    const intersections = raycaster.intersectObjects(pickable.map((token) => token.group), true);
    if (intersections.length === 0) return;

    let hitObject = intersections[0].object;
    while (hitObject && !pickable.some((token) => token.group === hitObject)) {
      hitObject = hitObject.parent;
    }
    const token = pickable.find((candidate) => candidate.group === hitObject);
    if (!token) return;

    // Credit immediately; the pop is decoration and the economy must not wait on it.
    state.creditAcorns(token.value);
    onCollect(token.group.position.clone(), token.value);
    beginCollecting(token);
    consumedEvents.add(event);
  }

  domElement.addEventListener('pointerup', onPointerUp);

  return {
    update,
    wasPointerConsumed: (event) => consumedEvents.has(event),
    // Read-only view of the collectable tokens, used by the dev debug hook to drive the earn loop
    // from tests. Collecting tokens are omitted because they can no longer be clicked.
    getCollectablePositions: () => tokens
      .filter(({ collectingMs }) => collectingMs === null)
      .map(({ group }) => group.position.clone()),
    destroy() {
      domElement.removeEventListener('pointerup', onPointerUp);
      for (const token of tokens) removeToken(token);
      tokens = [];
    },
  };
}
