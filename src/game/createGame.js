import { WORLD } from '../constants.js';
import { createScene } from '../scene/createScene.js';
import { createYard } from '../scene/createYard.js';
import { createSurroundings } from '../scene/createSurroundings.js';
import { createAmbientLife } from '../scene/createAmbientLife.js';
import { acquireMaterialCache } from '../scene/materials.js';
import { createFeederAnimator } from '../systems/feederAnimator.js';
import { createCameraController } from '../scene/cameraController.js';
import { createGameState } from '../systems/gameState.js';
import { createGridPlacement } from '../systems/gridPlacement.js';
import { createSpawnDirector } from '../systems/spawnDirector.js';
import { createTokenSystem } from '../systems/tokenSystem.js';
import { createSidebar } from '../ui/createSidebar.js';
import { createFloatingTextLayer } from '../ui/floatingText.js';

export const clampFrameDelta = (seconds) => Math.min(Math.max(seconds, 0), WORLD.maxFrameDeltaSeconds);

export function createGame({ canvasRegion, sidebarRegion, random = Math.random }) {
  const sceneApi = createScene(canvasRegion);
  const yard = createYard();
  sceneApi.scene.add(yard.group);
  sceneApi.scene.add(createSurroundings().group);
  const ambientLife = createAmbientLife();
  sceneApi.scene.add(ambientLife.group);
  const state = createGameState();
  const agents = [];
  const cameraController = createCameraController({ camera: sceneApi.camera, domElement: sceneApi.renderer.domElement });
  const floatingText = createFloatingTextLayer({
    container: canvasRegion,
    camera: sceneApi.camera,
    domElement: sceneApi.renderer.domElement,
  });
  const tokenSystem = createTokenSystem({
    scene: sceneApi.scene,
    camera: sceneApi.camera,
    domElement: sceneApi.renderer.domElement,
    agents,
    state,
    onCollect: (worldPosition, value) => floatingText.spawn(worldPosition, `+${value}`),
    wasDragged: cameraController.wasDragged,
  });
  const placement = createGridPlacement({ scene: sceneApi.scene, camera: sceneApi.camera, domElement: sceneApi.renderer.domElement, tiles: yard.tiles, state, cameraController, wasPointerConsumed: tokenSystem.wasPointerConsumed });
  const spawnDirector = createSpawnDirector({ scene: sceneApi.scene, state, agents, random });
  const sidebar = createSidebar({ container: sidebarRegion, state, onZoom: cameraController.setZoom, onToggleTopDown: cameraController.toggleTopDown });
  const feederAnimator = createFeederAnimator({ state });

  const update = (rawDelta, { render = true } = {}) => {
    const delta = clampFrameDelta(rawDelta);
    spawnDirector.update(delta);
    agents.forEach((agent) => agent.update(delta));
    for (let index = agents.length - 1; index >= 0; index -= 1) if (agents[index].isDespawned()) agents.splice(index, 1);
    tokenSystem.update(delta);
    ambientLife.update(delta);
    feederAnimator.update(delta);
    placement.update();
    cameraController.update(delta);
    if (render) sceneApi.renderer.render(sceneApi.scene, sceneApi.camera);
  };

  const toScreenPosition = (worldPosition) => {
    const vector = worldPosition.clone().project(sceneApi.camera);
    const rect = sceneApi.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + (vector.x + 1) * rect.width / 2, y: rect.top + (1 - vector.y) * rect.height / 2 };
  };

  const debug = {
    getSnapshot: () => ({ ...state.getState(), placements: [...state.getState().placements.keys()] }),
    getCameraPosition: () => sceneApi.camera.position.toArray(),
    getTileScreenPosition: (tileKey) => toScreenPosition(yard.tiles.find((candidate) => candidate.key === tileKey).center),
    getTokenScreenPositions: () => tokenSystem.getCollectablePositions().map(toScreenPosition),
    // The specialist feeders cost more than the starting balance on purpose, so tests that need one
    // placed have to be handed the Acorns rather than spending minutes collecting them.
    creditAcorns: state.creditAcorns,
    getAnimals: () => agents.map((agent) => ({
      speciesId: agent.speciesId,
      variantId: agent.variantId,
      tokenValue: agent.tokenValue,
      position: agent.model.position.toArray(),
    })),
    // Steps the simulation forward without waiting on real frames. Headless browsers throttle
    // requestAnimationFrame to roughly 1fps, which makes the minutes-long spawn and Acorn-tick loop
    // untestable in real time. Uses the same clamped step as the render loop so behaviour matches.
    //
    // The intermediate steps are not drawn. Under a software rasteriser a render costs far more than
    // the simulation step it follows, which made stepping tens of seconds take minutes; nobody sees
    // the skipped frames anyway. A single render at the end leaves the canvas — and the camera
    // matrices the screen-position helpers project through — current.
    advance: (seconds) => {
      for (let remaining = seconds; remaining > 0; remaining -= WORLD.maxFrameDeltaSeconds) {
        update(Math.min(WORLD.maxFrameDeltaSeconds, remaining), { render: false });
      }
      sceneApi.renderer.render(sceneApi.scene, sceneApi.camera);
    },
  };

  sceneApi.resize();
  const releaseMaterialCache = acquireMaterialCache();
  let destroyed = false;

  return {
    update,
    resize: sceneApi.resize,
    debug,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      try {
        sidebar.destroy();
        placement.destroy();
        tokenSystem.destroy();
        spawnDirector.destroy();
        cameraController.destroy();
        floatingText.destroy();
      } finally {
        releaseMaterialCache();
        sceneApi.destroy();
      }
    },
  };
}
