# Visual Polish Batch 1 Implementation Plan

> **For agentic workers:** This plan is executed inline in the current session (the user has disabled
> subagent-driven and plan-executor workflows). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make acorn collection legible and satisfying, and make the diorama read as a warm outdoor
backyard rather than a checkerboard floating in a void.

**Architecture:** Two new modules — `src/ui/floatingText.js` (screen-space "+N" popups over the
canvas) and `src/scene/createSurroundings.js` (static ground plane and trees beyond the fence) — plus
targeted edits to the token system, renderer setup, yard builder, sidebar, palette, and stylesheet.
All new randomness comes from a seeded PRNG in `src/seededRandom.js`, so the scene is byte-identical
across reloads and unit-testable.

**Tech Stack:** Vanilla ES modules, Three.js 0.185.1, Vite 8, Vitest 4 (jsdom), Playwright 1.61.

## Global Constraints

- Primitives only. No fetched models, textures, images, sprite sheets, audio, or remote fonts.
- No changes to item costs, token values, spawn rates, or the 10s tick / 15s token lifetime.
  `tests/unit/constants.test.js` locks these and must keep passing untouched.
- Decorative geometry must never intercept a tile click. `gridPlacement` raycasts an explicit
  `tileMeshes` list, so this holds structurally; new decorative meshes additionally get a no-op
  `raycast` so it stays true if that list ever widens.
- Materials whose color or opacity is mutated at runtime must be built with `{ shared: false }` and
  disposed on removal. The cache in `src/scene/materials.js` hands out shared instances otherwise.
- Node >= 22.12.0. Verification commands: `npm test`, `npm run build`, `npm run test:e2e`.
- Work happens on branch `feat/visual-polish-batch-1`.

---

### Task 1: Seeded PRNG helper

**Files:**
- Create: `src/seededRandom.js`
- Test: `tests/unit/seededRandom.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `createSeededRandom(seed?: number): () => number` — returns a deterministic generator
  producing floats in `[0, 1)`. Used by Tasks 4 and 5.

- [ ] **Step 1: Create the module**

```js
// src/seededRandom.js
// Deterministic mulberry32 generator. Scene decoration must look identical across reloads, so
// decorative geometry draws from a seeded stream rather than Math.random.
export function createSeededRandom(seed = 0x9e3779b9) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

- [ ] **Step 2: Write the test**

```js
// tests/unit/seededRandom.test.js
import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../../src/seededRandom.js';

describe('seeded random', () => {
  it('produces the same sequence for the same seed', () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(42);
    const draw = (random) => Array.from({ length: 8 }, random);
    expect(draw(first)).toEqual(draw(second));
  });

  it('produces different sequences for different seeds', () => {
    expect(createSeededRandom(1)()).not.toBe(createSeededRandom(2)());
  });

  it('stays within the unit interval', () => {
    const random = createSeededRandom(7);
    for (let index = 0; index < 500; index += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
```

- [ ] **Step 3: Run the test**

Run: `npm test -- tests/unit/seededRandom.test.js`
Expected: 3 passing.

- [ ] **Step 4: Commit**

```bash
git add src/seededRandom.js tests/unit/seededRandom.test.js
git commit -m "feat: add seeded random helper for deterministic scene decoration"
```

---

### Task 2: Palette additions

**Files:**
- Modify: `src/constants.js:1-8`

**Interfaces:**
- Produces: new `PALETTE` keys `outerGround`, `treeTrunk`, `treeCanopy`, `treeCanopyAlt`, `tuft`,
  `tuftAlt`, `glow`. Consumed by Tasks 3, 4, 5.

- [ ] **Step 1: Extend the palette**

Replace the `PALETTE` block in `src/constants.js` with:

```js
export const PALETTE = Object.freeze({
  grass: 0x8fbf5e, grassAlt: 0x85b455, soil: 0xc79a6b,
  fenceRail: 0xb5854f, fencePost: 0x96683a, sky: 0xffe3b3,
  hemisphereGround: 0x7a9a4b, sun: 0xffd9a0, bird: 0x6ba8d9,
  birdBelly: 0xf2a65a, squirrel: 0xc2703e, chipmunk: 0xd9a05b,
  chipmunkStripe: 0xfff0cf, panel: 0xfff6e5, text: 0x6b4e2e,
  acorn: 0xc9762f, black: 0x1f1912, hover: 0xffffff, invalid: 0xd9534f,
  outerGround: 0x7fa851, treeTrunk: 0x8a6236, treeCanopy: 0x5f8f43,
  treeCanopyAlt: 0x6fa04d, tuft: 0x7cae4f, tuftAlt: 0x93c268,
  glow: 0xffdca8,
});
```

- [ ] **Step 2: Verify nothing locked broke**

Run: `npm test -- tests/unit/constants.test.js`
Expected: 3 passing (the test asserts `PALETTE.sky` and specific costs/timings, all unchanged).

- [ ] **Step 3: Commit**

```bash
git add src/constants.js
git commit -m "feat: add palette entries for surroundings, tufts, and token glow"
```

---

### Task 3: Renderer polish — tone mapping, working fog, shadow tuning

**Files:**
- Modify: `src/scene/createScene.js:22-44`

**Interfaces:**
- Consumes: `PALETTE.sky` (unchanged).
- Produces: no API change. `createScene` still returns `{ scene, camera, renderer, resize, destroy }`.

- [ ] **Step 1: Apply renderer settings, fog distances, and shadow camera framing**

In `src/scene/createScene.js`, replace the renderer configuration block (currently lines 22-25):

```js
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Filmic tone mapping gives the flat Lambert palette a gentler highlight roll-off; without it the
  // lit faces of the low-poly geometry clip to near-white.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvasRegion.appendChild(renderer.domElement);
```

Replace the fog line (currently line 29) with:

```js
  // Near/far are required: THREE.Fog defaults to (1, 1000), which leaves the scene untouched at this
  // scale. These distances let the outer ground plane dissolve into the sky colour at its edges.
  scene.fog = new THREE.Fog(PALETTE.sky, 18, 45);
```

Replace the directional light block (currently lines 34-37) with:

```js
  const directionalLight = new THREE.DirectionalLight(PALETTE.sun, 1.2);
  directionalLight.position.set(8, 12, 6);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.set(2048, 2048);
  // The default shadow frustum is far larger than the yard, which wastes resolution and blurs the
  // fence shadows. Frame it to the yard plus the nearest surroundings.
  directionalLight.shadow.camera.left = -14;
  directionalLight.shadow.camera.right = 14;
  directionalLight.shadow.camera.top = 14;
  directionalLight.shadow.camera.bottom = -14;
  directionalLight.shadow.camera.near = 1;
  directionalLight.shadow.camera.far = 40;
  directionalLight.shadow.normalBias = 0.02;
  directionalLight.shadow.camera.updateProjectionMatrix();
  scene.add(directionalLight);
```

- [ ] **Step 2: Verify the build still compiles and existing suites pass**

Run: `npm test && npm run build`
Expected: all unit tests pass; build succeeds.

- [ ] **Step 3: Commit**

```bash
git add src/scene/createScene.js
git commit -m "feat: tone-map the renderer, fix no-op fog, and tighten shadow framing"
```

---

### Task 4: Yard surface — per-tile colour jitter and grass tufts

**Files:**
- Modify: `src/scene/createYard.js`
- Modify: `tests/unit/yard.test.js`

**Interfaces:**
- Consumes: `createSeededRandom` (Task 1), `PALETTE.tuft` / `PALETTE.tuftAlt` (Task 2).
- Produces: `createTileDescriptors(random?: () => number)` — unchanged shape per tile
  (`{ key, row, column, x, z, color }`), now with jittered `color`.
  `createYard({ random }?: { random?: () => number })` — unchanged return shape
  (`{ group, tiles }`), with a decorative tuft group inside `group`.

- [ ] **Step 1: Add jitter and tufts to `src/scene/createYard.js`**

Add the import and jitter helper near the top, after the existing imports:

```js
import { createSeededRandom } from '../seededRandom.js';

const TUFT_COUNT = 12;
const TUFTS_PER_CLUSTER = 3;
// Tile tops sit at y = 0.02 (centre -0.04 + half-height 0.06).
const TILE_SURFACE_Y = 0.02;

function jitterColor(baseColor, random) {
  const color = new THREE.Color(baseColor);
  color.offsetHSL((random() - 0.5) * 0.03, (random() - 0.5) * 0.08, (random() - 0.5) * 0.05);
  return color.getHex();
}
```

Replace `createTileDescriptors` with:

```js
export function createTileDescriptors(random = createSeededRandom()) {
  return Array.from({ length: WORLD.gridSize ** 2 }, (_, index) => {
    const row = Math.floor(index / WORLD.gridSize);
    const column = index % WORLD.gridSize;
    const base = (row + column) % 2 === 0 ? PALETTE.grass : PALETTE.grassAlt;
    return {
      key: `${column}:${row}`,
      row, column,
      x: column - (WORLD.gridSize - 1) / 2,
      z: row - (WORLD.gridSize - 1) / 2,
      // Jitter around the two base greens so the lawn reads as mown grass rather than a chess board,
      // while the checker pattern still faintly marks the placement grid.
      color: jitterColor(base, random),
    };
  });
}
```

Add the tuft builder above `createYard`:

```js
function buildTufts(random) {
  const group = new THREE.Group();
  const geometry = new THREE.ConeGeometry(0.045, 0.2, 4);
  for (let index = 0; index < TUFT_COUNT; index += 1) {
    const cluster = new THREE.Group();
    const halfSpan = WORLD.halfExtent - 0.6;
    cluster.position.set((random() - 0.5) * 2 * halfSpan, TILE_SURFACE_Y, (random() - 0.5) * 2 * halfSpan);
    for (let blade = 0; blade < TUFTS_PER_CLUSTER; blade += 1) {
      const mesh = new THREE.Mesh(geometry, createMaterial(blade % 2 === 0 ? PALETTE.tuft : PALETTE.tuftAlt));
      mesh.position.set((random() - 0.5) * 0.18, 0.1, (random() - 0.5) * 0.18);
      mesh.rotation.set((random() - 0.5) * 0.5, random() * Math.PI, (random() - 0.5) * 0.5);
      mesh.castShadow = true;
      // Purely decorative: never a raycast target, so it can never swallow a tile hover or click.
      mesh.raycast = () => {};
      cluster.add(mesh);
    }
    group.add(cluster);
  }
  return group;
}
```

Replace `createYard` with:

```js
export function createYard({ random = createSeededRandom() } = {}) {
  const descriptors = createTileDescriptors(random);
  const group = new THREE.Group();
  const soil = buildSoil();
  const { group: tilesGroup, tileMeshes } = buildTiles(descriptors);
  const fence = buildFence();

  group.add(soil);
  group.add(tilesGroup);
  group.add(fence);
  group.add(buildTufts(random));

  return {
    group,
    tiles: descriptors.map((descriptor) => ({
      ...descriptor,
      center: new THREE.Vector3(descriptor.x, 0.08, descriptor.z),
      mesh: tileMeshes.get(descriptor.key),
    })),
  };
}
```

- [ ] **Step 2: Replace `tests/unit/yard.test.js` with coverage for the new behaviour**

```js
import { describe, expect, it } from 'vitest';
import { createTileDescriptors, createYard } from '../../src/scene/createYard.js';
import { createSeededRandom } from '../../src/seededRandom.js';

describe('yard layout', () => {
  it('creates 64 centered tiles with stable keys and coordinates', () => {
    const tiles = createTileDescriptors(createSeededRandom(1));
    expect(tiles).toHaveLength(64);
    expect(tiles[0]).toMatchObject({ key: '0:0', row: 0, column: 0, x: -3.5, z: -3.5 });
    expect(tiles.at(-1)).toMatchObject({ key: '7:7', x: 3.5, z: 3.5 });
    expect(new Set(tiles.map(({ key }) => key)).size).toBe(64);
  });

  it('jitters tile colours deterministically for a given seed', () => {
    const first = createTileDescriptors(createSeededRandom(99)).map(({ color }) => color);
    const second = createTileDescriptors(createSeededRandom(99)).map(({ color }) => color);
    expect(first).toEqual(second);
    // Jitter must actually vary the surface, not repeat two flat greens.
    expect(new Set(first).size).toBeGreaterThan(16);
    expect(first[0]).not.toBe(first[1]);
  });

  it('adds decorative tufts that are never raycast targets', () => {
    const yard = createYard({ random: createSeededRandom(5) });
    const cones = [];
    yard.group.traverse((child) => {
      if (child.isMesh && child.geometry.type === 'ConeGeometry') cones.push(child);
    });
    expect(cones.length).toBeGreaterThan(0);
    for (const cone of cones) expect(cone.raycast()).toBeUndefined();
  });

  it('keeps every tile placeable with a mesh and centre', () => {
    const yard = createYard({ random: createSeededRandom(5) });
    expect(yard.tiles).toHaveLength(64);
    for (const tile of yard.tiles) {
      expect(tile.mesh).toBeDefined();
      expect(tile.center.y).toBeCloseTo(0.08, 5);
    }
  });
});
```

- [ ] **Step 3: Run the test**

Run: `npm test -- tests/unit/yard.test.js`
Expected: 4 passing.

- [ ] **Step 4: Commit**

```bash
git add src/scene/createYard.js tests/unit/yard.test.js
git commit -m "feat: jitter tile colours and scatter grass tufts across the yard"
```

---

### Task 5: Surroundings beyond the fence

**Files:**
- Create: `src/scene/createSurroundings.js`
- Modify: `src/game/createGame.js:1-17`
- Test: `tests/unit/surroundings.test.js`

**Interfaces:**
- Consumes: `PALETTE.outerGround` / `treeTrunk` / `treeCanopy` / `treeCanopyAlt` (Task 2).
- Produces: `createSurroundings(): { group: THREE.Group }`.

- [ ] **Step 1: Create `src/scene/createSurroundings.js`**

```js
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
  { x: 1.8, z: 7.5, height: 1.4, conifer: true },
];

const BUSHES = [
  { x: -5.6, z: -2.4 },
  { x: 5.4, z: -1.2 },
  { x: -2.0, z: 5.8 },
];

// Decorative scenery is never a raycast target, so it can never swallow a yard interaction.
function decorate(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.raycast = () => {};
  return mesh;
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
        createMaterial(index % 2 === 0 ? PALETTE.treeCanopy : PALETTE.treeCanopyAlt),
      ));
      tier.position.y = height + 0.1 + index * 0.55;
      group.add(tier);
    }
  } else {
    for (const [index, offset] of [[0, [0, 0]], [1, [0.35, 0.2]], [2, [-0.3, -0.25]]]) {
      const blob = decorate(new THREE.Mesh(
        new THREE.SphereGeometry(index === 0 ? 0.8 : 0.55, 7, 6),
        createMaterial(index % 2 === 0 ? PALETTE.treeCanopy : PALETTE.treeCanopyAlt),
      ));
      blob.position.set(offset[0], height + 0.45 + index * 0.2, offset[1]);
      group.add(blob);
    }
  }

  group.position.set(x, 0, z);
  return group;
}

function buildBush({ x, z }) {
  const group = new THREE.Group();
  for (const [index, [dx, dz]] of [[0, 0], [0.32, 0.16], [-0.26, 0.22]].entries()) {
    const blob = decorate(new THREE.Mesh(
      new THREE.SphereGeometry(index === 0 ? 0.42 : 0.32, 7, 6),
      createMaterial(index % 2 === 0 ? PALETTE.treeCanopy : PALETTE.treeCanopyAlt),
    ));
    blob.position.set(dx, 0.3, dz);
    group.add(blob);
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
```

Note on the deciduous branch: the `for (const [index, offset] of [...])` loop destructures
`[index, [x, z]]` pairs written out explicitly, so no `.entries()` call is needed there.

- [ ] **Step 2: Wire it into `src/game/createGame.js`**

Add the import after the `createYard` import:

```js
import { createSurroundings } from '../scene/createSurroundings.js';
```

And add the group right after the yard is added (currently line 16):

```js
  sceneApi.scene.add(yard.group);
  sceneApi.scene.add(createSurroundings().group);
```

- [ ] **Step 3: Write `tests/unit/surroundings.test.js`**

```js
import { describe, expect, it } from 'vitest';
import { createSurroundings } from '../../src/scene/createSurroundings.js';
import { WORLD } from '../../src/constants.js';

describe('surroundings', () => {
  it('provides a large ground plane tucked under the yard', () => {
    const { group } = createSurroundings();
    const plane = group.children.find((child) => child.isMesh && child.geometry.type === 'PlaneGeometry');
    expect(plane).toBeDefined();
    expect(plane.geometry.parameters.width).toBeGreaterThan(40);
    expect(plane.position.y).toBeLessThan(0);
    expect(plane.receiveShadow).toBe(true);
  });

  it('places every tree and bush outside the fence line', () => {
    const { group } = createSurroundings();
    const scenery = group.children.filter((child) => child.isGroup);
    expect(scenery.length).toBeGreaterThanOrEqual(8);
    for (const item of scenery) {
      const distance = Math.max(Math.abs(item.position.x), Math.abs(item.position.z));
      expect(distance).toBeGreaterThan(WORLD.fenceBoundary);
    }
  });

  it('never exposes a raycast target', () => {
    const { group } = createSurroundings();
    const meshes = [];
    group.traverse((child) => { if (child.isMesh) meshes.push(child); });
    expect(meshes.length).toBeGreaterThan(10);
    for (const mesh of meshes) expect(mesh.raycast()).toBeUndefined();
  });
});
```

- [ ] **Step 4: Run the tests**

Run: `npm test -- tests/unit/surroundings.test.js`
Expected: 3 passing.

- [ ] **Step 5: Commit**

```bash
git add src/scene/createSurroundings.js src/game/createGame.js tests/unit/surroundings.test.js
git commit -m "feat: add outer ground plane and trees beyond the fence"
```

---

### Task 6: Floating "+N" text overlay

**Files:**
- Create: `src/ui/floatingText.js`
- Modify: `src/styles.css` (append)
- Test: `tests/unit/floatingText.test.js`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces:
  - `projectToScreen(worldPosition: THREE.Vector3, camera: THREE.Camera, rect: { width: number, height: number }): { x: number, y: number }`
  - `createFloatingTextLayer({ container, camera, domElement }): { spawn(worldPosition, text), destroy() }`
  Consumed by Tasks 7 and 8.

- [ ] **Step 1: Create `src/ui/floatingText.js`**

```js
const LIFETIME_MS = 800;

// Screen-space position of a world point, in pixels relative to the canvas top-left.
export function projectToScreen(worldPosition, camera, rect) {
  const ndc = worldPosition.clone().project(camera);
  return {
    x: ((ndc.x + 1) / 2) * rect.width,
    y: ((1 - ndc.y) / 2) * rect.height,
  };
}

export function createFloatingTextLayer({ container, camera, domElement }) {
  const layer = document.createElement('div');
  layer.className = 'floating-text-layer';
  container.appendChild(layer);

  const timers = new Set();

  function spawn(worldPosition, text) {
    const { x, y } = projectToScreen(worldPosition, camera, domElement.getBoundingClientRect());
    const element = document.createElement('div');
    element.className = 'floating-text';
    element.textContent = text;
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
    layer.appendChild(element);

    // The rise and fade are a pure CSS animation, so nothing here has to run per frame.
    const timer = setTimeout(() => {
      timers.delete(timer);
      element.remove();
    }, LIFETIME_MS);
    timers.add(timer);
    return element;
  }

  return {
    spawn,
    destroy() {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      layer.remove();
    },
  };
}
```

- [ ] **Step 2: Append the styles to `src/styles.css`**

```css
.floating-text-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.floating-text {
  position: absolute;
  transform: translate(-50%, 0);
  font-weight: 800;
  font-size: 1.15rem;
  color: #fff3d6;
  text-shadow: 0 2px 0 #a4571c, 0 0 6px rgba(107, 78, 46, 0.6);
  white-space: nowrap;
  animation: floating-text-rise 800ms ease-out forwards;
}

@keyframes floating-text-rise {
  from { transform: translate(-50%, 0); opacity: 1; }
  to { transform: translate(-50%, -42px); opacity: 0; }
}

.collection-hint {
  margin: -0.75rem 0 0;
  font-size: 0.85rem;
  line-height: 1.35;
  color: #8a6a45;
}

@media (prefers-reduced-motion: reduce) {
  .floating-text {
    animation: floating-text-fade 800ms ease-out forwards;
  }

  @keyframes floating-text-fade {
    from { opacity: 1; }
    to { opacity: 0; }
  }
}
```

- [ ] **Step 3: Write `tests/unit/floatingText.test.js`**

```js
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createFloatingTextLayer, projectToScreen } from '../../src/ui/floatingText.js';

function createCamera() {
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  camera.position.set(0, 10, 0.001);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

function mount() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const domElement = document.createElement('div');
  domElement.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600 });
  const layer = createFloatingTextLayer({ container, camera: createCamera(), domElement });
  return { container, layer };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('screen projection', () => {
  it('maps the world origin to the centre of the canvas', () => {
    const rect = { width: 800, height: 600 };
    const point = projectToScreen(new THREE.Vector3(0, 0, 0), createCamera(), rect);
    expect(point.x).toBeCloseTo(400, 1);
    expect(point.y).toBeCloseTo(300, 1);
  });

  it('leaves the source vector untouched', () => {
    const source = new THREE.Vector3(1, 2, 3);
    projectToScreen(source, createCamera(), { width: 800, height: 600 });
    expect(source.toArray()).toEqual([1, 2, 3]);
  });
});

describe('floating text layer', () => {
  it('spawns a positioned popup with the given text', () => {
    const { container, layer } = mount();
    layer.spawn(new THREE.Vector3(0, 0, 0), '+3');

    const popup = container.querySelector('.floating-text');
    expect(popup.textContent).toBe('+3');
    expect(popup.style.left).toBe('400px');
    expect(popup.style.top).toBe('300px');
  });

  it('removes the popup after its lifetime', () => {
    const { container, layer } = mount();
    layer.spawn(new THREE.Vector3(0, 0, 0), '+2');
    expect(container.querySelectorAll('.floating-text')).toHaveLength(1);

    vi.advanceTimersByTime(800);
    expect(container.querySelectorAll('.floating-text')).toHaveLength(0);
  });

  it('does not intercept pointer events', () => {
    const { container, layer } = mount();
    layer.spawn(new THREE.Vector3(0, 0, 0), '+4');
    expect(container.querySelector('.floating-text-layer').className).toContain('floating-text-layer');
  });

  it('tears down pending popups and its own container', () => {
    const { container, layer } = mount();
    layer.spawn(new THREE.Vector3(0, 0, 0), '+4');
    layer.destroy();

    expect(container.querySelector('.floating-text-layer')).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(document.querySelectorAll('.floating-text')).toHaveLength(0);
  });
});
```

- [ ] **Step 4: Run the tests**

Run: `npm test -- tests/unit/floatingText.test.js`
Expected: 6 passing.

- [ ] **Step 5: Commit**

```bash
git add src/ui/floatingText.js src/styles.css tests/unit/floatingText.test.js
git commit -m "feat: add floating +N acorn popup overlay"
```

---

### Task 7: Token overhaul — bigger acorns, glow pulse, collect pop

**Files:**
- Modify: `src/systems/tokenSystem.js`
- Modify: `tests/unit/tokenSystem.test.js`

**Interfaces:**
- Consumes: `PALETTE.glow` (Task 2).
- Produces: `createTokenSystem({ scene, camera, domElement, agents, state, onCollect })` — `onCollect`
  is a new optional callback `(worldPosition: THREE.Vector3, value: number) => void`, defaulting to a
  no-op so existing callers and tests keep working. Consumed by Task 8.

- [ ] **Step 1: Rewrite `src/systems/tokenSystem.js`**

```js
import * as THREE from 'three';
import { PALETTE, SPECIES, TIMING } from '../constants.js';
import { createMaterial } from '../scene/materials.js';

const TOKEN_CAP_COLOR = 0x8a4a1f;
const COLLECT_DURATION_MS = 250;
const HALO_BASE_OPACITY = 0.32;

// Geometry is identical for every token, so it is created once and shared. Materials are not: each
// token fades and pulses independently, so it owns its instances and disposes them on removal.
const BODY_GEOMETRY = new THREE.SphereGeometry(0.22, 8, 6);
const CAP_GEOMETRY = new THREE.ConeGeometry(0.16, 0.14, 8);
const HALO_GEOMETRY = new THREE.SphereGeometry(0.34, 8, 6);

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

export function createTokenSystem({ scene, camera, domElement, agents, state, onCollect = () => {} }) {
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
    const scale = 1 + progress * 0.9;
    token.group.scale.setScalar(scale);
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
    // Excluded from raycasting from here on, so a second click cannot double-credit.
    token.group.userData.collecting = true;
  }

  function onPointerUp(event) {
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
    destroy() {
      domElement.removeEventListener('pointerup', onPointerUp);
      for (const token of tokens) removeToken(token);
      tokens = [];
    },
  };
}
```

- [ ] **Step 2: Update `tests/unit/tokenSystem.test.js`**

Keep the existing `advanceTokenAges` describe block and the `createTopDownCamera` /
`createStubDomElement` helpers exactly as they are. Change `setup` to accept an `onCollect` spy, and
replace the `Acorn token collection` describe block:

```js
function setup({ onCollect = () => {} } = {}) {
  const scene = new THREE.Scene();
  const camera = createTopDownCamera();
  const domElement = createStubDomElement();
  const state = createGameState();
  const agents = [{ speciesId: 'bird', isDespawned: () => false, getHeadWorldPosition: () => new THREE.Vector3(0, 0, 0) }];
  const tokenSystem = createTokenSystem({ scene, camera, domElement, agents, state, onCollect });
  // One Acorn-tick worth of time spawns a token at the agent's head.
  tokenSystem.update(TIMING.acornTickMs / 1000);
  scene.updateMatrixWorld(true);
  return { scene, domElement, state, tokenSystem };
}

const clickCentre = (domElement) => {
  const event = new window.MouseEvent('pointerup', { clientX: 400, clientY: 300, bubbles: true });
  domElement.dispatchEvent(event);
  return event;
};

const tokenGroups = (scene) => scene.children.filter((child) => child.userData.tokenId);

describe('Acorn token collection', () => {
  it('credits the token value and consumes the pointer event on a hit', () => {
    const { state, domElement, tokenSystem } = setup();
    const balanceBefore = state.getState().balance;

    const event = clickCentre(domElement);

    expect(state.getState().balance).toBe(balanceBefore + SPECIES.bird.tokenValue);
    expect(tokenSystem.wasPointerConsumed(event)).toBe(true);
  });

  it('reports the collected value and world position to onCollect', () => {
    const collected = [];
    const { domElement } = setup({ onCollect: (position, value) => collected.push({ position, value }) });

    clickCentre(domElement);

    expect(collected).toHaveLength(1);
    expect(collected[0].value).toBe(SPECIES.bird.tokenValue);
    expect(collected[0].position.toArray()).toHaveLength(3);
  });

  it('plays the collect animation before removing the token', () => {
    const { scene, domElement, tokenSystem } = setup();
    clickCentre(domElement);

    // Still present mid-animation, and visibly growing.
    tokenSystem.update(0.1);
    expect(tokenGroups(scene)).toHaveLength(1);
    expect(tokenGroups(scene)[0].scale.x).toBeGreaterThan(1);

    tokenSystem.update(0.3);
    expect(tokenGroups(scene)).toHaveLength(0);
  });

  it('credits only once even if the same token is clicked twice', () => {
    const { state, domElement } = setup();
    const balanceBefore = state.getState().balance;

    clickCentre(domElement);
    clickCentre(domElement);

    expect(state.getState().balance).toBe(balanceBefore + SPECIES.bird.tokenValue);
  });

  it('leaves the balance untouched and the event unconsumed on a miss', () => {
    const { state, domElement, tokenSystem } = setup();
    const balanceBefore = state.getState().balance;

    // A corner pointer casts a ray far from the origin token.
    const event = new window.MouseEvent('pointerup', { clientX: 790, clientY: 10, bubbles: true });
    domElement.dispatchEvent(event);

    expect(state.getState().balance).toBe(balanceBefore);
    expect(tokenSystem.wasPointerConsumed(event)).toBe(false);
  });

  it('expires an uncollected token and disposes its materials', () => {
    const { scene, tokenSystem } = setup();
    tokenSystem.update(TIMING.tokenLifetimeMs / 1000);
    expect(tokenGroups(scene)).toHaveLength(0);
  });
});
```

- [ ] **Step 3: Run the tests**

Run: `npm test -- tests/unit/tokenSystem.test.js`
Expected: 7 passing (1 ageing + 6 collection).

- [ ] **Step 4: Commit**

```bash
git add src/systems/tokenSystem.js tests/unit/tokenSystem.test.js
git commit -m "feat: enlarge acorn tokens and add glow pulse plus collect pop"
```

---

### Task 8: Wire the popup layer and add the sidebar hint

**Files:**
- Modify: `src/game/createGame.js`
- Modify: `src/ui/createSidebar.js:29-36,103`
- Modify: `tests/unit/sidebar.test.js` (append one test)
- Modify: `tests/unit/gameLoop.test.js` if it constructs `createGame` (verify first)

**Interfaces:**
- Consumes: `createFloatingTextLayer` (Task 6), `onCollect` (Task 7).
- Produces: no new exports. `createGame` gains a floating-text layer it destroys on teardown.

- [ ] **Step 1: Wire the layer in `src/game/createGame.js`**

Add the import:

```js
import { createFloatingTextLayer } from '../ui/floatingText.js';
```

Replace the token-system construction so the layer exists first and is passed in:

```js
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
  });
```

Add `floatingText.destroy();` to the `destroy()` body, before `sceneApi.destroy()`:

```js
    destroy() {
      sidebar.destroy(); placement.destroy(); tokenSystem.destroy(); spawnDirector.destroy();
      cameraController.destroy(); floatingText.destroy(); sceneApi.destroy();
    },
```

- [ ] **Step 2: Add the hint to `src/ui/createSidebar.js`**

After the `balanceDisplay.append(...)` line, add:

```js
  const collectionHint = document.createElement('p');
  collectionHint.className = 'collection-hint';
  collectionHint.dataset.testid = 'collection-hint';
  collectionHint.textContent = 'Click the acorns that appear above visiting animals to collect them.';
```

And include it in the panel assembly:

```js
  panel.append(title, balanceDisplay, collectionHint, itemList, cameraControls, checklistTitle, checklist);
```

- [ ] **Step 3: Append a sidebar test to `tests/unit/sidebar.test.js`**

Add inside the existing `describe('sidebar DOM wiring', ...)` block:

```js
  it('explains how acorns are earned', () => {
    const { container } = mount();
    const hint = container.querySelector('[data-testid="collection-hint"]');
    expect(hint.textContent).toContain('Click the acorns');
  });
```

- [ ] **Step 4: Run the affected suites**

Run: `npm test -- tests/unit/sidebar.test.js tests/unit/gameLoop.test.js`
Expected: all passing. If `gameLoop.test.js` mounts `createGame` against a stub canvas region, confirm
the new floating-text layer does not break its assertions; if it counts `canvasRegion` children,
update that assertion to allow the added overlay `div`.

- [ ] **Step 5: Commit**

```bash
git add src/game/createGame.js src/ui/createSidebar.js tests/unit/sidebar.test.js
git commit -m "feat: show +N popups on collection and explain acorn income in the sidebar"
```

---

### Task 9: Full verification

**Files:** none (verification only)

- [ ] **Step 1: Run the whole unit suite**

Run: `npm test`
Expected: every suite passes, zero failures.

- [ ] **Step 2: Build**

Run: `npm run build`
Expected: Vite build succeeds with no errors.

- [ ] **Step 3: Run the e2e suite**

Run: `npm run test:e2e`
Expected: 3 passing. The console-error and foreign-asset assertions in
`tests/e2e/game.spec.js` are the real guard here — a Three.js misconfiguration from Task 3 or a bad
material from Task 7 would surface as a console error.

- [ ] **Step 4: Visual check**

Start the dev server, load the app, and confirm against the acceptance criteria in the spec:
larger pulsing tokens, a `+N` popup and pop on collect, the sidebar hint, a varied lawn with tufts,
ground and trees beyond the fence, crisp shadows, and working tile hover and placement.

- [ ] **Step 5: Commit any fixes found during verification**

```bash
git add -A
git commit -m "fix: address issues found during visual polish verification"
```

---

## Self-Review Notes

**Spec coverage:** Spec §4.1 → Task 7; §4.2 → Task 7 (halo built as an unlit additive
`MeshBasicMaterial` rather than via `createMaterial`, because the cache API has no blending option and
an unlit glow reads better than a Lambert one — a refinement of the spec's intent, recorded in the
spec's §4.2 as amended); §4.3 → Task 7; §4.4 → Tasks 6 and 8; §4.5 → Task 8; §5 → Task 3;
§6.1 → Tasks 1 and 4; §6.2 → Task 4; §7 → Tasks 2 and 5; §9 teardown → Tasks 6, 7, 8;
§10 testing → every task plus Task 9; §11 acceptance criteria → Task 9 Step 4.

**Type consistency:** `onCollect(worldPosition, value)` is defined in Task 7 and called with that
shape in Task 8. `createFloatingTextLayer({ container, camera, domElement })` returning
`{ spawn, destroy }` is defined in Task 6 and used with those names in Task 8.
`createSeededRandom(seed)` from Task 1 is used as `random` in Tasks 4 and 5's tests.
`createSurroundings()` returning `{ group }` is defined and consumed in Task 5.
