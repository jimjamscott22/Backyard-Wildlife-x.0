# Backyard Wildlife Sanctuary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cozy, browser-based Three.js sandbox in which players place wildlife attractors, receive animal visitors, and collect Acorns.

**Architecture:** Keep simulation rules in pure or dependency-injected ES modules, with Three.js groups acting as view objects owned by focused scene/entity systems. A small observable session store connects DOM UI to placement, spawning, agent, and token systems; `createGame()` is the composition root and `main.js` owns only bootstrap and the requestAnimationFrame loop.

**Tech Stack:** Node.js 22.12+, Vite 8.1.5, Three.js 0.185.1, Vitest 4.1.10, Playwright Test 1.61.1, vanilla JavaScript and CSS.

## Global Constraints

- Use Vite + Three.js with vanilla JavaScript; no React or other application framework.
- Every visible game mesh must be built in code with box, sphere, cylinder, or cone geometry.
- Do not add model, texture, image, audio, or font files, and do not make asset network requests.
- Use an 8×8 grid, exact catalog prices, exact timing, exact speeds, exact palette, exact lighting values, and exact spawn formula from the companion specification.
- Use `MeshLambertMaterial` with flat shading for visible meshes; do not use white lights, `MeshStandardMaterial`, or `MeshPhysicalMaterial`.
- The game must run with `npm install && npm run dev`, build with no errors, and have no browser console errors.
- The product contract is `docs/specs/2026-07-17-backyard-wildlife-sanctuary-spec.md`.

---

## Planned file map

| File | Responsibility |
|---|---|
| `package.json`, `package-lock.json`, `index.html` | Toolchain and static shell |
| `src/constants.js` | Frozen palette, catalog, timing, species, and world constants |
| `src/styles.css` | Viewport, canvas, sidebar, buttons, checklist, fallback styling |
| `src/main.js` | Bootstrap, requestAnimationFrame, visibility pause, teardown |
| `src/game/createGame.js` | Compose every module and expose update/resize/destroy APIs |
| `src/scene/materials.js` | Cached flat Lambert material factory |
| `src/scene/createScene.js` | Scene, fog, lights, renderer, orthographic camera, resize |
| `src/scene/createYard.js` | Soil, 64 tiles, four-sided fence, tile metadata |
| `src/scene/cameraController.js` | Horizontal orbit, drag detection, zoom, top-down mode |
| `src/systems/gameState.js` | Session store and legal mutations |
| `src/systems/economy.js` | Pure affordability, spend, and credit functions |
| `src/systems/gridPlacement.js` | Canvas pointer raycasts, highlights, valid placement |
| `src/systems/spawnDirector.js` | Spawn formula, eligibility, weighted choice, schedule |
| `src/systems/tokenSystem.js` | Acorn meshes, expiry, click collection, animation |
| `src/entities/feeders.js` | Four item model factories |
| `src/entities/animals.js` | Three animal model factories |
| `src/entities/animalAgent.js` | Per-animal state and movement |
| `src/ui/createSidebar.js` | Accessible DOM controls and state rendering |
| `tests/unit/*.test.js` | Deterministic rules and state-machine tests |
| `tests/e2e/game.spec.js`, `playwright.config.js` | Real-browser smoke and interaction checks |

## Task 1: Scaffold the runnable app and lock constants

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `index.html`
- Create: `src/styles.css`
- Create: `src/constants.js`
- Create: `tests/unit/constants.test.js`
- Generate: `package-lock.json`

**Interfaces:**
- Produces: `PALETTE`, `WORLD`, `TIMING`, `ITEMS`, `SPECIES`, and `INITIAL_STATE` frozen exports used by all later tasks.
- Produces scripts: `dev`, `build`, `preview`, `test`, `test:watch`, and `test:e2e`.

- [ ] **Step 1: Create the package shell and install pinned dependencies**

Create `package.json` exactly as follows:

```json
{
  "name": "backyard-wildlife-sanctuary",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=22.12.0" },
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
  },
  "dependencies": { "three": "0.185.1" },
  "devDependencies": {
    "@playwright/test": "1.61.1",
    "vite": "8.1.5",
    "vitest": "4.1.10"
  }
}
```

Create `.gitignore`:

```gitignore
node_modules/
dist/
playwright-report/
test-results/
.npm-cache/
```

Create `index.html` with `#app`, `#game-shell`, `#canvas-region`, `#sidebar-region`, and `<script type="module" src="/src/main.js"></script>`. Create `src/styles.css` with the exact font stack from the spec, a full-height two-column grid (`minmax(0, 1fr) 320px`), cream sidebar, brown text, rounded controls, orange selected state, muted disabled state, and a readable `.webgl-error` block.

Run: `npm install`  
Expected: exit 0 and a new `package-lock.json` using the pinned versions.

- [ ] **Step 2: Write the failing constants test**

```js
// tests/unit/constants.test.js
import { describe, expect, it } from 'vitest';
import { ITEMS, PALETTE, SPECIES, TIMING, WORLD } from '../../src/constants.js';

describe('game constants', () => {
  it('preserves the intentional starting-attractor economy', () => {
    expect(ITEMS.birdFeeder.cost + ITEMS.berryBush.cost + ITEMS.peanutPlatform.cost).toBe(100);
    expect(ITEMS.birdbath.cost).toBe(50);
  });

  it('locks simulation timing and caps', () => {
    expect(TIMING).toMatchObject({ spawnCheckMs: 6000, acornTickMs: 10000, tokenLifetimeMs: 15000 });
    expect(WORLD).toMatchObject({ gridSize: 8, animalCap: 8, feederCapacity: 2 });
  });

  it('locks palette and species values', () => {
    expect(PALETTE.sky).toBe(0xffe3b3);
    expect(SPECIES).toMatchObject({
      bird: { speed: 3.5, tokenValue: 2, itemId: 'birdFeeder' },
      squirrel: { speed: 2.5, tokenValue: 3, itemId: 'peanutPlatform' },
      chipmunk: { speed: 3, tokenValue: 4, itemId: 'berryBush' },
    });
  });
});
```

- [ ] **Step 3: Run the test to verify the missing module failure**

Run: `npm test -- tests/unit/constants.test.js`  
Expected: FAIL because `src/constants.js` does not exist.

- [ ] **Step 4: Implement the constants module**

```js
// src/constants.js
export const PALETTE = Object.freeze({
  grass: 0x8fbf5e, grassAlt: 0x85b455, soil: 0xc79a6b,
  fenceRail: 0xb5854f, fencePost: 0x96683a, sky: 0xffe3b3,
  hemisphereGround: 0x7a9a4b, sun: 0xffd9a0, bird: 0x6ba8d9,
  birdBelly: 0xf2a65a, squirrel: 0xc2703e, chipmunk: 0xd9a05b,
  chipmunkStripe: 0xfff0cf, panel: 0xfff6e5, text: 0x6b4e2e,
  acorn: 0xc9762f, black: 0x1f1912, hover: 0xffffff, invalid: 0xd9534f,
});

export const WORLD = Object.freeze({
  gridSize: 8, tileSize: 1, halfExtent: 4, fenceBoundary: 4.45,
  animalCap: 8, feederCapacity: 2, maxFrameDeltaSeconds: 0.05,
});

export const TIMING = Object.freeze({
  spawnCheckMs: 6000, acornTickMs: 10000, tokenLifetimeMs: 15000,
  feedMinSeconds: 8, feedMaxSeconds: 14, birdbathFeedMultiplier: 1.25,
  chipmunkDartSeconds: 0.45, chipmunkPauseSeconds: 0.18,
});

export const ITEMS = Object.freeze({
  birdFeeder: Object.freeze({ id: 'birdFeeder', name: 'Bird Feeder', cost: 25, kind: 'attractor', speciesId: 'bird' }),
  berryBush: Object.freeze({ id: 'berryBush', name: 'Berry Bush', cost: 35, kind: 'attractor', speciesId: 'chipmunk' }),
  peanutPlatform: Object.freeze({ id: 'peanutPlatform', name: 'Peanut Platform', cost: 40, kind: 'attractor', speciesId: 'squirrel' }),
  birdbath: Object.freeze({ id: 'birdbath', name: 'Birdbath', cost: 50, kind: 'booster', speciesId: null }),
});

export const SPECIES = Object.freeze({
  bird: Object.freeze({ id: 'bird', name: 'Bird', speed: 3.5, tokenValue: 2, itemId: 'birdFeeder' }),
  squirrel: Object.freeze({ id: 'squirrel', name: 'Squirrel', speed: 2.5, tokenValue: 3, itemId: 'peanutPlatform' }),
  chipmunk: Object.freeze({ id: 'chipmunk', name: 'Chipmunk', speed: 3, tokenValue: 4, itemId: 'berryBush' }),
});

export const INITIAL_STATE = Object.freeze({
  balance: 100,
  selectedItemId: 'birdFeeder',
  visitCounts: Object.freeze({ bird: 0, squirrel: 0, chipmunk: 0 }),
});
```

- [ ] **Step 5: Verify scaffold and commit**

Run: `npm test -- tests/unit/constants.test.js && npm run build`  
Expected: 3 passing tests and a successful Vite build. If `src/main.js` is required by the build, add a temporary `src/main.js` containing `import './styles.css';`; Task 10 replaces it.

```bash
git add package.json package-lock.json .gitignore index.html src/styles.css src/constants.js src/main.js tests/unit/constants.test.js
git commit -m "chore: scaffold backyard wildlife app"
```

## Task 2: Add economy rules and the observable session store

**Files:**
- Create: `src/systems/economy.js`
- Create: `src/systems/gameState.js`
- Create: `tests/unit/economy-state.test.js`

**Interfaces:**
- Consumes: `ITEMS`, `INITIAL_STATE` from `src/constants.js`.
- Produces: `canAfford(balance, cost): boolean`, `spend(balance, cost): number`, `credit(balance, amount): number`.
- Produces: `createGameState()` with `getState`, `subscribe`, `selectItem`, `placeItem`, `creditAcorns`, and `recordVisit`.

- [ ] **Step 1: Write failing economy and state tests**

```js
// tests/unit/economy-state.test.js
import { describe, expect, it, vi } from 'vitest';
import { canAfford, credit, spend } from '../../src/systems/economy.js';
import { createGameState } from '../../src/systems/gameState.js';

describe('economy', () => {
  it('spends exact costs and rejects overspending', () => {
    expect(canAfford(25, 25)).toBe(true);
    expect(spend(100, 25)).toBe(75);
    expect(() => spend(24, 25)).toThrow('Insufficient Acorns');
  });

  it('credits positive whole-number token values', () => {
    expect(credit(0, 4)).toBe(4);
    expect(() => credit(0, 0)).toThrow('Acorn credit must be a positive integer');
  });
});

describe('game state', () => {
  it('places once per tile, deducts once, and notifies subscribers', () => {
    const state = createGameState();
    const listener = vi.fn();
    state.subscribe(listener);
    expect(state.placeItem('0:0', 'birdFeeder', { name: 'mesh' })).toBe(true);
    expect(state.placeItem('0:0', 'berryBush', { name: 'other' })).toBe(false);
    expect(state.getState().balance).toBe(75);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('records visits and credits collected tokens', () => {
    const state = createGameState();
    state.recordVisit('chipmunk');
    state.creditAcorns(4);
    expect(state.getState().visitCounts.chipmunk).toBe(1);
    expect(state.getState().balance).toBe(104);
  });
});
```

- [ ] **Step 2: Run the tests to verify missing modules**

Run: `npm test -- tests/unit/economy-state.test.js`  
Expected: FAIL because both system modules are missing.

- [ ] **Step 3: Implement pure economy rules**

```js
// src/systems/economy.js
const assertWhole = (value, label) => {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${label} must be a non-negative integer`);
};

export const canAfford = (balance, cost) => {
  assertWhole(balance, 'Balance');
  assertWhole(cost, 'Cost');
  return balance >= cost;
};

export const spend = (balance, cost) => {
  if (!canAfford(balance, cost)) throw new Error('Insufficient Acorns');
  return balance - cost;
};

export const credit = (balance, amount) => {
  assertWhole(balance, 'Balance');
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Acorn credit must be a positive integer');
  return balance + amount;
};
```

- [ ] **Step 4: Implement the session store**

```js
// src/systems/gameState.js
import { INITIAL_STATE, ITEMS, SPECIES } from '../constants.js';
import { credit, spend } from './economy.js';

export function createGameState() {
  let balance = INITIAL_STATE.balance;
  let selectedItemId = INITIAL_STATE.selectedItemId;
  const placements = new Map();
  const visitCounts = { ...INITIAL_STATE.visitCounts };
  const listeners = new Set();
  const snapshot = () => ({ balance, selectedItemId, placements: new Map(placements), visitCounts: { ...visitCounts } });
  const notify = () => listeners.forEach((listener) => listener(snapshot()));

  return {
    getState: snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    selectItem(itemId) {
      if (itemId !== null && !ITEMS[itemId]) throw new Error(`Unknown item: ${itemId}`);
      selectedItemId = itemId; notify();
    },
    placeItem(tileKey, itemId, object3d) {
      const item = ITEMS[itemId];
      if (!item || placements.has(tileKey) || balance < item.cost) return false;
      balance = spend(balance, item.cost);
      placements.set(tileKey, { tileKey, itemId, object3d });
      notify();
      return true;
    },
    creditAcorns(amount) { balance = credit(balance, amount); notify(); },
    recordVisit(speciesId) {
      if (!SPECIES[speciesId]) throw new Error(`Unknown species: ${speciesId}`);
      visitCounts[speciesId] += 1; notify();
    },
  };
}
```

- [ ] **Step 5: Verify and commit**

Run: `npm test -- tests/unit/economy-state.test.js`  
Expected: 4 passing tests.

```bash
git add src/systems/economy.js src/systems/gameState.js tests/unit/economy-state.test.js
git commit -m "feat: add economy and session state"
```

## Task 3: Build the warm orthographic scene and 8×8 yard

**Files:**
- Create: `src/scene/materials.js`
- Create: `src/scene/createScene.js`
- Create: `src/scene/createYard.js`
- Create: `tests/unit/yard.test.js`

**Interfaces:**
- Consumes: `PALETTE`, `WORLD`.
- Produces: `createMaterial(color, options?): THREE.MeshLambertMaterial`.
- Produces: `createScene(canvasRegion): { scene, camera, renderer, resize, destroy }`.
- Produces: `createTileDescriptors(): TileDescriptor[]` and `createYard(): { group, tiles }` where each tile has `{ key, row, column, center, mesh }`.

- [ ] **Step 1: Write the failing pure yard-layout test**

```js
// tests/unit/yard.test.js
import { describe, expect, it } from 'vitest';
import { createTileDescriptors } from '../../src/scene/createYard.js';

describe('yard layout', () => {
  it('creates 64 centered checkerboard tiles with stable keys', () => {
    const tiles = createTileDescriptors();
    expect(tiles).toHaveLength(64);
    expect(tiles[0]).toMatchObject({ key: '0:0', row: 0, column: 0, x: -3.5, z: -3.5 });
    expect(tiles.at(-1)).toMatchObject({ key: '7:7', x: 3.5, z: 3.5 });
    expect(tiles[0].color).not.toBe(tiles[1].color);
    expect(new Set(tiles.map(({ key }) => key)).size).toBe(64);
  });
});
```

- [ ] **Step 2: Run the test to verify the missing module**

Run: `npm test -- tests/unit/yard.test.js`  
Expected: FAIL because `createYard.js` is missing.

- [ ] **Step 3: Implement material enforcement and tile descriptors**

```js
// src/scene/materials.js
import * as THREE from 'three';
const cache = new Map();

export function createMaterial(color, { transparent = false, opacity = 1 } = {}) {
  const key = `${color}:${transparent}:${opacity}`;
  if (!cache.has(key)) {
    cache.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, transparent, opacity, depthWrite: !transparent }));
  }
  return cache.get(key);
}
```

```js
// top of src/scene/createYard.js
import * as THREE from 'three';
import { PALETTE, WORLD } from '../constants.js';
import { createMaterial } from './materials.js';

export function createTileDescriptors() {
  return Array.from({ length: WORLD.gridSize ** 2 }, (_, index) => {
    const row = Math.floor(index / WORLD.gridSize);
    const column = index % WORLD.gridSize;
    return {
      key: `${column}:${row}`,
      row, column,
      x: column - (WORLD.gridSize - 1) / 2,
      z: row - (WORLD.gridSize - 1) / 2,
      color: (row + column) % 2 === 0 ? PALETTE.grass : PALETTE.grassAlt,
    };
  });
}
```

- [ ] **Step 4: Complete the yard factory**

In `createYard()`, create one soil `BoxGeometry(8.6, 0.35, 8.6)` at `y = -0.25`; create each tile with `BoxGeometry(0.98, 0.12, 0.98)` at `y = -0.04`, set `mesh.userData.tileKey`, and return its `Vector3(x, 0.08, z)` center. Build fence posts at `-4.4, -2.2, 0, 2.2, 4.4` along each side with `BoxGeometry(0.18, 1.2, 0.18)`, and rails at `y = 0.35` and `0.82` with boxes spanning each full side. Every mesh sets `castShadow` and `receiveShadow` appropriately and uses `createMaterial` with the exact palette.

The complete return value must be:

```js
return {
  group,
  tiles: descriptors.map((descriptor) => ({
    ...descriptor,
    center: new THREE.Vector3(descriptor.x, 0.08, descriptor.z),
    mesh: tileMeshes.get(descriptor.key),
  })),
};
```

- [ ] **Step 5: Implement scene, lights, renderer, and resize**

`createScene(canvasRegion)` must create a `WebGLRenderer({ antialias: true, alpha: false })`, set pixel ratio to `Math.min(devicePixelRatio, 2)`, enable shadows with `PCFSoftShadowMap`, set `scene.background` and `Fog` to `PALETTE.sky`, add the exact Hemisphere and Directional lights, and create an `OrthographicCamera` at `(12, 14, 12)` looking at origin. Its `resize()` reads `canvasRegion.clientWidth/clientHeight`, uses a vertical frustum size of 11, updates left/right/top/bottom, updates projection, and calls `renderer.setSize(width, height, false)`. Catch renderer construction failure and insert the spec’s `.webgl-error` message.

- [ ] **Step 6: Verify and commit**

Run: `npm test -- tests/unit/yard.test.js && npm run build`  
Expected: 1 passing yard test and a successful build.

```bash
git add src/scene/materials.js src/scene/createScene.js src/scene/createYard.js tests/unit/yard.test.js
git commit -m "feat: build cozy yard scene"
```

## Task 4: Add orthographic orbit, zoom, and top-down controls

**Files:**
- Create: `src/scene/cameraController.js`
- Create: `tests/unit/cameraController.test.js`

**Interfaces:**
- Consumes: the scene camera, renderer DOM element, and `onDragStateChange(isDragging)` callback.
- Produces: `getOrthographicBounds(width, height, frustumHeight)`.
- Produces: `createCameraController({ camera, domElement }): { setZoom, toggleTopDown, consumeWasDrag, destroy }`.

- [ ] **Step 1: Write the failing camera math test**

```js
// tests/unit/cameraController.test.js
import { describe, expect, it } from 'vitest';
import { getOrthographicBounds } from '../../src/scene/cameraController.js';

describe('orthographic bounds', () => {
  it('preserves vertical span and scales horizontal span by aspect', () => {
    expect(getOrthographicBounds(1600, 800, 10)).toEqual({ left: -10, right: 10, top: 5, bottom: -5 });
    expect(getOrthographicBounds(800, 1600, 10)).toEqual({ left: -2.5, right: 2.5, top: 5, bottom: -5 });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- tests/unit/cameraController.test.js`  
Expected: FAIL because the controller module is missing.

- [ ] **Step 3: Implement the controller**

Use `OrbitControls` from `three/addons/controls/OrbitControls.js`. Configure `enablePan = false`, `enableZoom = false`, damping, and identical `minPolarAngle`/`maxPolarAngle` equal to the initial polar angle so drag changes azimuth only. Record pointer-down coordinates; movement beyond 5 px marks the gesture as a drag. `consumeWasDrag()` returns the flag and clears it. `setZoom(value)` clamps to `0.75..1.8`, sets `camera.zoom`, and updates projection. `toggleTopDown()` stores the current isometric position, places the camera at `(0, 18, 0.001)`, disables OrbitControls, and restores the stored position and controls on the next call. `destroy()` disposes controls and removes pointer listeners.

Also move `getOrthographicBounds()` into this module and call it from `createScene.resize()`:

```js
export function getOrthographicBounds(width, height, frustumHeight = 11) {
  const halfHeight = frustumHeight / 2;
  const halfWidth = halfHeight * (width / Math.max(height, 1));
  return { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight };
}
```

- [ ] **Step 4: Verify and commit**

Run: `npm test -- tests/unit/cameraController.test.js && npm run build`  
Expected: 2 passing assertions and a successful build.

```bash
git add src/scene/cameraController.js src/scene/createScene.js tests/unit/cameraController.test.js
git commit -m "feat: add diorama camera controls"
```

## Task 5: Create placeable item models and grid placement

**Files:**
- Create: `src/entities/feeders.js`
- Create: `src/systems/gridPlacement.js`
- Create: `tests/unit/gridPlacement.test.js`

**Interfaces:**
- Consumes: `ITEMS`, `PALETTE`, yard tiles, scene camera, renderer DOM element, game state, and camera drag guard.
- Produces: `createFeeder(itemId): THREE.Group` with `userData.itemId`.
- Produces: `getPlacementValidity({ tileKey, selectedItemId, balance, placements }): 'valid' | 'occupied' | 'unaffordable' | 'unselected'`.
- Produces: `createGridPlacement(...): { update, clearPreview, destroy }`.

- [ ] **Step 1: Write failing validation tests**

```js
// tests/unit/gridPlacement.test.js
import { describe, expect, it } from 'vitest';
import { getPlacementValidity } from '../../src/systems/gridPlacement.js';

const base = { tileKey: '1:1', selectedItemId: 'birdFeeder', balance: 25, placements: new Map() };

describe('placement validity', () => {
  it('distinguishes every invalid reason', () => {
    expect(getPlacementValidity(base)).toBe('valid');
    expect(getPlacementValidity({ ...base, placements: new Map([['1:1', {}]]) })).toBe('occupied');
    expect(getPlacementValidity({ ...base, balance: 24 })).toBe('unaffordable');
    expect(getPlacementValidity({ ...base, selectedItemId: null })).toBe('unselected');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- tests/unit/gridPlacement.test.js`  
Expected: FAIL because the system module is missing.

- [ ] **Step 3: Implement feeder factories**

Create a shared `mesh(geometry, color, position)` helper using `createMaterial`. Each factory returns a centered group with these exact silhouettes:

- Bird Feeder: pole cylinder, square box tray, box roof, and short cylinder seed chamber.
- Berry Bush: three overlapping green spheres and six small berry spheres using the Bird-belly orange.
- Peanut Platform: post cylinder, square platform box, and three small tan peanut-like paired spheres.
- Birdbath: pedestal cylinder, wide shallow cylinder basin, and inner blue water cylinder.

All geometries use low segment counts (6–12), all group children cast/receive shadows, and `createFeeder(itemId)` throws for an unknown ID.

- [ ] **Step 4: Implement placement validation and pointer behavior**

```js
// pure export at top of src/systems/gridPlacement.js
import * as THREE from 'three';
import { ITEMS, PALETTE } from '../constants.js';
import { createFeeder } from '../entities/feeders.js';
import { createMaterial } from '../scene/materials.js';

export function getPlacementValidity({ tileKey, selectedItemId, balance, placements }) {
  if (!selectedItemId) return 'unselected';
  if (placements.has(tileKey)) return 'occupied';
  if (balance < ITEMS[selectedItemId].cost) return 'unaffordable';
  return 'valid';
}
```

`createGridPlacement()` creates one translucent `BoxGeometry(0.94, 0.04, 0.94)` preview, raycasts the 64 tile meshes on `pointermove`, and positions the preview at the tile center. Use white with opacity `0.35` for `valid`, red with opacity `0.45` for occupied/unaffordable, and hide it for unselected/no hit. On pointer-up, first ignore token-consumed events and `cameraController.consumeWasDrag()`. For a valid hit, create the feeder, position it at the tile center, call `state.placeItem`; add it to the scene only if that call returns true. `Escape` selects `null` and clears the preview. `destroy()` removes all listeners and the preview.

- [ ] **Step 5: Verify and commit**

Run: `npm test -- tests/unit/gridPlacement.test.js && npm run build`  
Expected: 1 passing test with four validity assertions and a successful build.

```bash
git add src/entities/feeders.js src/systems/gridPlacement.js tests/unit/gridPlacement.test.js
git commit -m "feat: add feeder models and grid placement"
```

## Task 6: Build the accessible sidebar and camera controls UI

**Files:**
- Create: `src/ui/createSidebar.js`
- Create: `tests/unit/sidebar.test.js`
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `ITEMS`, `SPECIES`, game-state snapshots, and callbacks `onSelectItem`, `onZoom`, `onToggleTopDown`.
- Produces: `toSidebarViewModel(snapshot)`.
- Produces: `createSidebar({ container, state, onZoom, onToggleTopDown }): { destroy }`.

- [ ] **Step 1: Write the failing view-model test**

```js
// tests/unit/sidebar.test.js
import { describe, expect, it } from 'vitest';
import { toSidebarViewModel } from '../../src/ui/createSidebar.js';

describe('sidebar view model', () => {
  it('marks selection, affordability, and visited species', () => {
    const view = toSidebarViewModel({
      balance: 30,
      selectedItemId: 'birdFeeder',
      placements: new Map(),
      visitCounts: { bird: 2, squirrel: 0, chipmunk: 1 },
    });
    expect(view.items.find(({ id }) => id === 'birdFeeder')).toMatchObject({ selected: true, affordable: true });
    expect(view.items.find(({ id }) => id === 'berryBush').affordable).toBe(false);
    expect(view.species.find(({ id }) => id === 'bird')).toMatchObject({ visited: true, count: 2 });
    expect(view.species.find(({ id }) => id === 'squirrel').visited).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- tests/unit/sidebar.test.js`  
Expected: FAIL because `createSidebar.js` is missing.

- [ ] **Step 3: Implement the view model and DOM structure**

```js
// view-model export in src/ui/createSidebar.js
import { ITEMS, SPECIES } from '../constants.js';

export function toSidebarViewModel(snapshot) {
  return {
    balance: snapshot.balance,
    items: Object.values(ITEMS).map((item) => ({
      ...item,
      selected: snapshot.selectedItemId === item.id,
      affordable: snapshot.balance >= item.cost,
    })),
    species: Object.values(SPECIES).map((species) => ({
      ...species,
      count: snapshot.visitCounts[species.id],
      visited: snapshot.visitCounts[species.id] > 0,
    })),
  };
}
```

`createSidebar()` must build semantic DOM once: an `h1`, a live balance output with `data-testid="acorn-balance"`, a four-button inventory, a labeled range input (`min=0.75`, `max=1.8`, `step=0.05`, `value=1`), a Top-down button, and a three-row checklist. Item buttons use `data-item-id`, display `Name · Cost Acorns`, set `aria-pressed`, and call `state.selectItem(id)`. The camera button’s accessible name is `Top-down view` in isometric mode and `Return to isometric view` in top-down mode. The state subscription updates only text, `disabled`, `aria-pressed`, `.is-selected`, and `.is-visited`. Add `aria-live="polite"` to the balance and visit counts. Stop propagation for `pointerdown` and `pointerup` within the panel. Return `destroy()` that unsubscribes and removes registered listeners.

- [ ] **Step 4: Finish responsive sidebar styling**

Extend `src/styles.css` with visible focus rings, 44 px minimum control targets, cream cards, Acorn-orange selected border, muted-but-readable disabled buttons, checklist check marks generated with CSS, and a media query below 900 px that changes the shell to `minmax(0, 1fr) minmax(240px, 30vw)` without covering the canvas.

- [ ] **Step 5: Verify and commit**

Run: `npm test -- tests/unit/sidebar.test.js && npm run build`  
Expected: 1 passing view-model test and a successful build.

```bash
git add src/ui/createSidebar.js src/styles.css tests/unit/sidebar.test.js
git commit -m "feat: add sanctuary sidebar"
```

## Task 7: Add primitive animal models and lifecycle agents

**Files:**
- Create: `src/entities/animals.js`
- Create: `src/entities/animalAgent.js`
- Create: `tests/unit/animalAgent.test.js`

**Interfaces:**
- Consumes: `SPECIES`, `TIMING`, `WORLD`, palette/material helpers, assigned feeder position, entry position, injected `random()`, and `hasBirdbath(): boolean`.
- Produces: `createAnimalModel(speciesId): THREE.Group` with `userData.headOffsetY`.
- Produces: `sampleFeedDuration(random, hasBirdbath): number` and `nearestExitPoint(position): THREE.Vector3`.
- Produces: `createAnimalAgent(config): { id, speciesId, feederPlacement, model, state, update, getHeadWorldPosition, isDespawned }`.

- [ ] **Step 1: Write failing state-machine tests**

```js
// tests/unit/animalAgent.test.js
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createAnimalAgent, nearestExitPoint, sampleFeedDuration } from '../../src/entities/animalAgent.js';

describe('animal agent', () => {
  it('samples inclusive feed range and applies Birdbath once', () => {
    expect(sampleFeedDuration(() => 0, false)).toBe(8);
    expect(sampleFeedDuration(() => 0.999999, false)).toBeCloseTo(14, 4);
    expect(sampleFeedDuration(() => 0, true)).toBe(10);
  });

  it('chooses the geometrically nearest edge', () => {
    expect(nearestExitPoint(new THREE.Vector3(3.9, 0, 0)).x).toBeGreaterThan(4.4);
    expect(nearestExitPoint(new THREE.Vector3(0, 0, -3.9)).z).toBeLessThan(-4.4);
  });

  it('advances ENTER, APPROACH, FEED, LEAVE, then despawns', () => {
    const feederPlacement = { tileKey: '4:4', itemId: 'birdFeeder', object3d: { position: new THREE.Vector3(0, 0, 0) } };
    const agent = createAnimalAgent({
      id: 'bird-1', speciesId: 'bird', feederPlacement,
      start: new THREE.Vector3(0, 0, 0.1), random: () => 0, hasBirdbath: () => false,
    });
    expect(agent.state).toBe('ENTER');
    agent.update(0.01); expect(agent.state).toBe('APPROACH');
    agent.update(0.1); expect(agent.state).toBe('FEED');
    agent.update(8.01); expect(agent.state).toBe('LEAVE');
    for (let i = 0; i < 200 && !agent.isDespawned(); i += 1) agent.update(0.05);
    expect(agent.isDespawned()).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- tests/unit/animalAgent.test.js`  
Expected: FAIL because the entity modules are missing.

- [ ] **Step 3: Build the animal models**

Use low-segment-count geometry and the shared Lambert material helper. `createAnimalModel()` must return these groups:

- `bird`: blue sphere body, oversized blue sphere head, orange belly sphere, orange cone beak, two black bead eyes.
- `squirrel`: orange-brown sphere body and head, two black bead eyes, and a chunky tail made from two overlapping orange-brown spheres rotated upward.
- `chipmunk`: tawny sphere body and head, a narrow cream box stripe along the back, and two black bead eyes.

Place each model origin at its ground contact, store a correct `headOffsetY` (Bird 0.9, Squirrel 0.75, Chipmunk 0.55), enable shadows, and throw for unknown species.

- [ ] **Step 4: Implement deterministic lifecycle and movement**

```js
// pure helpers in src/entities/animalAgent.js
import * as THREE from 'three';
import { SPECIES, TIMING, WORLD } from '../constants.js';
import { createAnimalModel } from './animals.js';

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
```

`createAnimalAgent()` owns `state`, `feedRemaining`, `elapsed`, and `exitTarget`. On first update change ENTER to APPROACH. Move horizontally by at most `speed * delta`; Bird uses y≈3 until the last 1.2 horizontal units, then linearly descends to feeder height. Squirrel adds `abs(sin(elapsed * 10)) * 0.18` to ground y. Chipmunk moves only during the 0.45 s dart portion of its 0.63 s cycle. At approach distance ≤0.15, enter FEED and set `feedRemaining = sampleFeedDuration(random, hasBirdbath())`; this evaluates Birdbath presence exactly once at feeding entry. FEED adds `sin(elapsed * 3) * 0.04` bob. When its timer reaches zero, store `nearestExitPoint(model.position)` and enter LEAVE. Despawn after crossing the exit point, remove its model from its parent, and make later updates no-ops. `getHeadWorldPosition()` returns model world position plus `headOffsetY`.

- [ ] **Step 5: Verify and commit**

Run: `npm test -- tests/unit/animalAgent.test.js && npm run build`  
Expected: 3 passing tests and a successful build.

```bash
git add src/entities/animals.js src/entities/animalAgent.js tests/unit/animalAgent.test.js
git commit -m "feat: add wildlife agents"
```

## Task 8: Implement spawn probability, weighting, and capacity

**Files:**
- Create: `src/systems/spawnDirector.js`
- Create: `tests/unit/spawnDirector.test.js`

**Interfaces:**
- Consumes: game-state snapshots, current agents, scene, the real `createAnimalAgent` factory, and injected `random()`.
- Produces: `getSpawnChance(placements): number`, `getEligibleSpecies(placements, agents): SpawnOption[]`, `weightedChoice(options, random): SpawnOption | null`.
- Produces: `createSpawnDirector(...): { update(deltaSeconds), destroy() }`.

- [ ] **Step 1: Write failing spawn-rule tests**

```js
// tests/unit/spawnDirector.test.js
import { describe, expect, it } from 'vitest';
import { getEligibleSpecies, getSpawnChance, weightedChoice } from '../../src/systems/spawnDirector.js';

const placement = (tileKey, itemId) => [tileKey, { tileKey, itemId, object3d: { position: { x: 0, y: 0, z: 0 } } }];

describe('spawn director rules', () => {
  it('counts distinct attractors and Birdbath boost', () => {
    expect(getSpawnChance(new Map())).toBe(0);
    expect(getSpawnChance(new Map([placement('0:0', 'birdFeeder')]))).toBeCloseTo(0.27);
    expect(getSpawnChance(new Map([
      placement('0:0', 'birdFeeder'), placement('1:0', 'berryBush'),
      placement('2:0', 'peanutPlatform'), placement('3:0', 'birdbath'),
    ]))).toBeCloseTo(0.61);
  });

  it('excludes full feeders while preserving placed-count species weight', () => {
    const placements = new Map([placement('0:0', 'birdFeeder'), placement('1:0', 'birdFeeder')]);
    const agents = [
      { feederPlacement: placements.get('0:0'), isDespawned: () => false },
      { feederPlacement: placements.get('0:0'), isDespawned: () => false },
    ];
    const [bird] = getEligibleSpecies(placements, agents);
    expect(bird.weight).toBe(2);
    expect(bird.availableFeeders.map(({ tileKey }) => tileKey)).toEqual(['1:0']);
  });

  it('chooses by cumulative weight', () => {
    const options = [{ id: 'bird', weight: 1 }, { id: 'chipmunk', weight: 3 }];
    expect(weightedChoice(options, () => 0).id).toBe('bird');
    expect(weightedChoice(options, () => 0.99).id).toBe('chipmunk');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- tests/unit/spawnDirector.test.js`  
Expected: FAIL because `spawnDirector.js` is missing.

- [ ] **Step 3: Implement pure spawn calculations**

```js
// core exports in src/systems/spawnDirector.js
import { ITEMS, SPECIES, TIMING, WORLD } from '../constants.js';

export function getSpawnChance(placements) {
  const ids = [...placements.values()].map(({ itemId }) => itemId);
  const attractors = new Set(ids.filter((id) => ITEMS[id].kind === 'attractor'));
  if (attractors.size === 0) return 0;
  return 0.15 + 0.12 * attractors.size + (ids.includes('birdbath') ? 0.10 : 0);
}

export function getEligibleSpecies(placements, agents) {
  const activeCounts = new Map();
  for (const agent of agents.filter((candidate) => !candidate.isDespawned())) {
    const key = agent.feederPlacement.tileKey;
    activeCounts.set(key, (activeCounts.get(key) ?? 0) + 1);
  }
  return Object.values(SPECIES).flatMap((species) => {
    const matching = [...placements.values()].filter(({ itemId }) => itemId === species.itemId);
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
```

- [ ] **Step 4: Add six-second scheduling and spawning**

`createSpawnDirector()` imports `createAnimalAgent`, accumulates seconds, and runs one check for each elapsed six-second interval. A check exits before rolling when active agents total eight, chance is zero, or no eligible option exists. On a successful roll, call `weightedChoice`, uniformly choose one `availableFeeders`, uniformly choose one of four edges and a coordinate along it, and construct the agent with `hasBirdbath: () => [...state.getState().placements.values()].some(({ itemId }) => itemId === 'birdbath')`. Add its model to the scene, push it into the shared agents array, and call `state.recordVisit(speciesId)`. Use a monotonic local counter for IDs. `destroy()` removes active animal models and empties the owned references; no `setInterval` is used.

- [ ] **Step 5: Verify and commit**

Run: `npm test -- tests/unit/spawnDirector.test.js && npm run build`  
Expected: 3 passing tests and a successful build.

```bash
git add src/systems/spawnDirector.js tests/unit/spawnDirector.test.js
git commit -m "feat: add capacity-aware spawn director"
```

## Task 9: Add clickable, expiring Acorn tokens

**Files:**
- Create: `src/systems/tokenSystem.js`
- Create: `tests/unit/tokenSystem.test.js`
- Modify: `src/systems/gridPlacement.js`

**Interfaces:**
- Consumes: scene, camera, renderer DOM element, current agents, game state, and global Acorn timing.
- Produces: `advanceTokenAges(tokens, deltaMs): { active, expired }`.
- Produces: `createTokenSystem(...): { update(deltaSeconds), wasPointerConsumed(event), destroy() }`.
- Grid placement consumes `wasPointerConsumed(event)` before attempting placement.

- [ ] **Step 1: Write the failing expiry test**

```js
// tests/unit/tokenSystem.test.js
import { describe, expect, it } from 'vitest';
import { advanceTokenAges } from '../../src/systems/tokenSystem.js';

describe('Acorn token aging', () => {
  it('keeps young tokens and expires each token exactly once', () => {
    const tokens = [{ id: 'a', ageMs: 14999 }, { id: 'b', ageMs: 1000 }];
    const result = advanceTokenAges(tokens, 1);
    expect(result.active.map(({ id }) => id)).toEqual(['b']);
    expect(result.expired.map(({ id }) => id)).toEqual(['a']);
    expect(result.active[0].ageMs).toBe(1001);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- tests/unit/tokenSystem.test.js`  
Expected: FAIL because `tokenSystem.js` is missing.

- [ ] **Step 3: Implement aging and token mesh creation**

```js
// pure export in src/systems/tokenSystem.js
import * as THREE from 'three';
import { PALETTE, TIMING } from '../constants.js';
import { createMaterial } from '../scene/materials.js';

export function advanceTokenAges(tokens, deltaMs) {
  const active = [];
  const expired = [];
  for (const token of tokens) {
    const next = { ...token, ageMs: token.ageMs + deltaMs };
    (next.ageMs >= TIMING.tokenLifetimeMs ? expired : active).push(next);
  }
  return { active, expired };
}
```

Create each Acorn as a group with a small brown-orange low-segment sphere, a darker cone cap, and `userData.tokenId`; store `{ id, speciesId, value, ageMs: 0, baseY, group }`.

- [ ] **Step 4: Implement the global timer, collection, and click priority**

`createTokenSystem()` accumulates milliseconds and, for every elapsed 10,000 ms, creates one token for every non-despawned agent at `agent.getHeadWorldPosition()`. Each update calls `advanceTokenAges`, removes expired groups, and applies `baseY + sin(ageMs * 0.004) * 0.08`. A `pointerup` raycast checks token descendants before grid placement; on a hit, mark the event in a `WeakSet`, credit the token’s stored value, remove it, and delete it from the collection. `wasPointerConsumed(event)` reads that `WeakSet`. Register this pointer listener before constructing grid placement in Task 10.

- [ ] **Step 5: Wire placement to the shared pointer guard and verify**

Change `createGridPlacement()` to accept `wasPointerConsumed`; its pointer-up handler returns immediately when `wasPointerConsumed(event)` is true.

Run: `npm test -- tests/unit/tokenSystem.test.js tests/unit/gridPlacement.test.js && npm run build`  
Expected: both test files pass and the build succeeds.

```bash
git add src/systems/tokenSystem.js src/systems/gridPlacement.js tests/unit/tokenSystem.test.js
git commit -m "feat: add collectible Acorn tokens"
```

## Task 10: Compose systems and run the guarded animation loop

**Files:**
- Create: `src/game/createGame.js`
- Replace: `src/main.js`
- Create: `tests/unit/gameLoop.test.js`

**Interfaces:**
- Consumes: every prior scene, state, system, entity, and UI module.
- Produces: `clampFrameDelta(seconds): number`.
- Produces: `createGame({ canvasRegion, sidebarRegion, random }): { update, resize, destroy, debug }`.

- [ ] **Step 1: Write the failing frame guard test**

```js
// tests/unit/gameLoop.test.js
import { describe, expect, it } from 'vitest';
import { clampFrameDelta } from '../../src/game/createGame.js';

describe('frame delta guard', () => {
  it('clamps negative and long frame deltas', () => {
    expect(clampFrameDelta(-1)).toBe(0);
    expect(clampFrameDelta(0.016)).toBe(0.016);
    expect(clampFrameDelta(2)).toBe(0.05);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- tests/unit/gameLoop.test.js`  
Expected: FAIL because `createGame.js` is missing.

- [ ] **Step 3: Implement the composition root**

```js
// public skeleton of src/game/createGame.js
import * as THREE from 'three';
import { WORLD } from '../constants.js';
import { createScene } from '../scene/createScene.js';
import { createYard } from '../scene/createYard.js';
import { createCameraController } from '../scene/cameraController.js';
import { createGameState } from '../systems/gameState.js';
import { createGridPlacement } from '../systems/gridPlacement.js';
import { createSpawnDirector } from '../systems/spawnDirector.js';
import { createTokenSystem } from '../systems/tokenSystem.js';
import { createSidebar } from '../ui/createSidebar.js';

export const clampFrameDelta = (seconds) => Math.min(Math.max(seconds, 0), WORLD.maxFrameDeltaSeconds);

export function createGame({ canvasRegion, sidebarRegion, random = Math.random }) {
  const sceneApi = createScene(canvasRegion);
  const yard = createYard();
  sceneApi.scene.add(yard.group);
  const state = createGameState();
  const agents = [];
  const cameraController = createCameraController({ camera: sceneApi.camera, domElement: sceneApi.renderer.domElement });
  const tokenSystem = createTokenSystem({ scene: sceneApi.scene, camera: sceneApi.camera, domElement: sceneApi.renderer.domElement, agents, state });
  const placement = createGridPlacement({ scene: sceneApi.scene, camera: sceneApi.camera, domElement: sceneApi.renderer.domElement, tiles: yard.tiles, state, cameraController, wasPointerConsumed: tokenSystem.wasPointerConsumed });
  const spawnDirector = createSpawnDirector({ scene: sceneApi.scene, state, agents, random });
  const sidebar = createSidebar({ container: sidebarRegion, state, onZoom: cameraController.setZoom, onToggleTopDown: cameraController.toggleTopDown });

  const update = (rawDelta) => {
    const delta = clampFrameDelta(rawDelta);
    spawnDirector.update(delta);
    agents.forEach((agent) => agent.update(delta));
    for (let index = agents.length - 1; index >= 0; index -= 1) if (agents[index].isDespawned()) agents.splice(index, 1);
    tokenSystem.update(delta);
    placement.update();
    sceneApi.renderer.render(sceneApi.scene, sceneApi.camera);
  };

  const debug = {
    getSnapshot: () => ({ ...state.getState(), placements: [...state.getState().placements.keys()] }),
    getCameraPosition: () => sceneApi.camera.position.toArray(),
    getTileScreenPosition: (tileKey) => {
      const tile = yard.tiles.find((candidate) => candidate.key === tileKey);
      const vector = tile.center.clone().project(sceneApi.camera);
      const rect = sceneApi.renderer.domElement.getBoundingClientRect();
      return { x: rect.left + (vector.x + 1) * rect.width / 2, y: rect.top + (1 - vector.y) * rect.height / 2 };
    },
  };

  return {
    update,
    resize: sceneApi.resize,
    debug,
    destroy() {
      sidebar.destroy(); placement.destroy(); tokenSystem.destroy(); spawnDirector.destroy();
      cameraController.destroy(); sceneApi.destroy();
    },
  };
}
```

Before returning, call `sceneApi.resize()`. Ensure token system is constructed before placement so its pointer listener runs first. `createSpawnDirector` imports the real agent factory as established in Task 8.

- [ ] **Step 4: Implement bootstrap, pause, resize, and development debug access**

`src/main.js` imports styles, gets the two mount regions, constructs one game, and starts requestAnimationFrame. Track the prior timestamp; when `document.hidden` becomes true, skip updates, and when visible reset the timestamp. Call `game.resize()` on `ResizeObserver` notifications. In Vite development only, expose `window.__BACKYARD_DEBUG__ = game.debug`. On `beforeunload`, cancel the frame, disconnect the observer, remove visibility listeners, destroy the game, and delete the debug property.

- [ ] **Step 5: Verify and commit**

Run: `npm test -- tests/unit/gameLoop.test.js && npm run build`  
Expected: 1 passing frame-guard test and a successful production bundle.

```bash
git add src/game/createGame.js src/main.js tests/unit/gameLoop.test.js
git commit -m "feat: compose sanctuary game loop"
```

## Task 11: Prove browser behavior and complete acceptance verification

**Files:**
- Create: `playwright.config.js`
- Create: `tests/e2e/game.spec.js`
- Modify: any implementation file only when a failing acceptance assertion reveals a real defect

**Interfaces:**
- Consumes: the Vite app and development-only `window.__BACKYARD_DEBUG__` read helpers.
- Produces: automated evidence for console cleanliness, initial UI, actual canvas placement, spending, disabling, camera toggling, and asset-free network behavior.

- [ ] **Step 1: Install Chromium and create Playwright configuration**

Run: `npx playwright install chromium`  
Expected: exit 0 with the matching Chromium revision installed.

```js
// playwright.config.js
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:4173', viewport: { width: 1280, height: 800 } },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
});
```

- [ ] **Step 2: Write the failing browser acceptance tests**

```js
// tests/e2e/game.spec.js
import { expect, test } from '@playwright/test';

test('loads the complete sanctuary without console or asset errors', async ({ page }) => {
  const consoleErrors = [];
  const failedRequests = [];
  const foreignAssetRequests = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('requestfailed', (request) => failedRequests.push(request.url()));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4173') foreignAssetRequests.push(url.href);
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Backyard Wildlife Sanctuary' })).toBeVisible();
  await expect(page.getByTestId('acorn-balance')).toHaveText('100');
  await expect(page.locator('canvas')).toBeVisible();
  expect(consoleErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
  expect(foreignAssetRequests).toEqual([]);
});

test('places all three attractors for exactly 100 Acorns', async ({ page }) => {
  await page.goto('/');
  const place = async (buttonName, tileKey) => {
    await page.getByRole('button', { name: new RegExp(buttonName) }).click();
    const point = await page.evaluate((key) => window.__BACKYARD_DEBUG__.getTileScreenPosition(key), tileKey);
    await page.mouse.click(point.x, point.y);
  };
  await place('Bird Feeder', '1:1');
  await place('Berry Bush', '3:3');
  await place('Peanut Platform', '5:5');
  await expect(page.getByTestId('acorn-balance')).toHaveText('0');
  await expect(page.getByRole('button', { name: /Birdbath/ })).toBeDisabled();
  const snapshot = await page.evaluate(() => window.__BACKYARD_DEBUG__.getSnapshot());
  expect(snapshot.placements).toEqual(['1:1', '3:3', '5:5']);
});

test('toggles top-down view and restores isometric position', async ({ page }) => {
  await page.goto('/');
  const initial = await page.evaluate(() => window.__BACKYARD_DEBUG__.getCameraPosition());
  await page.getByRole('button', { name: 'Top-down view' }).click();
  const topDown = await page.evaluate(() => window.__BACKYARD_DEBUG__.getCameraPosition());
  expect(topDown[1]).toBeCloseTo(18, 3);
  await page.getByRole('button', { name: 'Return to isometric view' }).click();
  const restored = await page.evaluate(() => window.__BACKYARD_DEBUG__.getCameraPosition());
  expect(restored).toEqual(initial);
});
```

- [ ] **Step 3: Run browser tests and make only evidence-driven corrections**

Run: `npm run test:e2e`  
Expected on first run: at least one failure if a selector, pointer projection, cleanup path, or camera label is not yet exact. For each failure, preserve the test when it matches the specification, correct the implementation, and rerun the single failing test with `npm run test:e2e -- -g "test name"` until it passes.

- [ ] **Step 4: Run the complete verification matrix**

Run each command from the repository root:

```bash
npm test
npm run build
npm run test:e2e
```

Expected:

- All Vitest files pass.
- Vite production build exits 0 with output under `dist/`.
- All three Playwright tests pass in Chromium.
- Browser console errors, failed requests, and cross-origin asset requests are all empty.

Then perform one headed visual pass with `npm run test:e2e -- --headed` and confirm the exact warm sky/fog match, two-tone grass, complete fence, cream UI, chunky primitive animals, soft shadows, hover colors, Acorn bob, and three distinct movement styles.

- [ ] **Step 5: Commit acceptance coverage**

```bash
git add playwright.config.js tests/e2e/game.spec.js src
git commit -m "test: verify sanctuary gameplay in browser"
```

## Requirement-to-task traceability

| Requirement area | Implemented by | Proved by |
|---|---|---|
| Exact catalog, palette, timing, caps | Tasks 1–2 | `constants.test.js`, `economy-state.test.js` |
| 8×8 yard, soil, fence, warm scene | Task 3 | `yard.test.js`, headed acceptance pass |
| Orthographic orbit, zoom, top-down, resize | Tasks 3–4, 10 | `cameraController.test.js`, Playwright camera test |
| Hover/invalid preview, one-per-tile, spending | Tasks 2, 5 | `gridPlacement.test.js`, Playwright placement test |
| Sidebar, disabled states, checklist | Task 6 | `sidebar.test.js`, browser smoke/placement tests |
| Primitive animal appearance and state machine | Task 7 | `animalAgent.test.js`, headed acceptance pass |
| Spawn formula, weighting, caps, Birdbath | Task 8 | `spawnDirector.test.js` |
| Acorn cadence, values, expiry, click priority | Task 9 | `tokenSystem.test.js`, browser smoke |
| Pause, delta clamp, teardown, no errors/assets | Tasks 10–11 | `gameLoop.test.js`, Playwright smoke, production build |

## Execution notes

- Use one fresh subagent per task through `superpowers:subagent-driven-development`, with spec-compliance review followed by code-quality review before moving to the next task.
- Tasks are ordered by interface dependency. Do not start a later task until the preceding task’s tests and commit pass.
- If implementation details need to change, preserve the public interfaces and acceptance behavior in this plan or update this document and the companion specification in the same commit.
