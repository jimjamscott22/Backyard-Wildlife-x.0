# Backyard Wildlife Sanctuary — Product and Technical Specification

**Status:** Ready for implementation  
**Date:** 2026-07-17  
**Source:** `D:\Code\Project Plan Docs\Backyard-Wildlife-prompt.md`

## 1. Product summary

Backyard Wildlife Sanctuary is a cozy, single-player browser sandbox presented as a small orthographic 3D diorama. The player spends Acorns to place wildlife attractors on an 8×8 yard, watches birds, squirrels, and chipmunks visit them, and clicks short-lived Acorn tokens produced by visiting animals. The experience has no fail state; its purpose is relaxed placement, observation, collection, and gradual yard expansion.

## 2. Goals

- Deliver a complete playable loop: select item → place item → attract animal → collect Acorns → place more items.
- Make the scene read as a warm, low-poly diorama rather than a default glossy Three.js scene.
- Keep rules deterministic enough to unit-test by injecting random-number and time dependencies.
- Run from a fresh clone with `npm install && npm run dev` and produce no browser console errors.
- Use only JavaScript-created Three.js primitives and CSS; do not fetch models, textures, images, audio, or fonts.

## 3. Non-goals

- Saving or loading progress between page refreshes.
- Selling, moving, rotating, or deleting placed items.
- Terrain editing, pathfinding around obstacles, breeding, quests, achievements, sound, weather, day/night cycles, or multiplayer.
- Mobile-first controls. The layout must remain usable at 900 px viewport width and above; narrower screens may show a compact sidebar but are not a primary target.
- Imported 3D models, texture maps, sprite sheets, image icons, audio files, or remotely hosted fonts.

## 4. Target platform and stack

- Modern desktop Chrome, Edge, Firefox, and Safari with WebGL enabled.
- Node.js 22.12.0 or newer.
- Vite 8.1.5, Three.js 0.185.1, Vitest 4.1.10, and Playwright Test 1.61.1.
- Vanilla ECMAScript modules; no React, UI framework, state library, physics library, or pathfinding library.
- The application is a static client-side site with no backend.

## 5. Core experience

### 5.1 First load

The player sees the full fenced yard, the cream sidebar, a balance of 100 Acorns, all four item choices, a species checklist with zero visits, a zoom slider, and a top-down toggle. Bird Feeder is selected initially. The camera starts orthographic at world position `(12, 14, 12)` and looks at the center of the yard.

### 5.2 Primary loop

1. The player selects an affordable item in the sidebar.
2. Moving the pointer across the yard highlights the tile under it.
3. A valid empty tile highlights translucent white. An occupied tile, or any tile while the selected item is unaffordable, highlights translucent red.
4. Clicking a valid tile places one item and deducts its exact cost.
5. The selected item remains selected. If the new balance is below its cost, its button becomes disabled and further tile previews become invalid until another affordable item is selected.
6. Attractors make their matching species eligible during spawn checks. The player observes arrivals, approaches, feeding, and departures.
7. Every global 10-second Acorn tick, each animal currently in the yard creates one clickable Acorn token.
8. Clicking a token before its 15-second expiry immediately credits the species value and removes the token.

Pressing `Escape` clears the item selection and tile preview. Clicking and dragging on the yard rotates the camera; a drag must not also place an item.

## 6. World and camera requirements

### 6.1 Coordinate system

- The 8×8 placeable grid is centered on world origin.
- Tile `(column: 0, row: 0)` has center `(-3.5, 0, -3.5)`.
- Tile centers follow `(x, y, z) = (column - 3.5, 0, row - 3.5)`.
- The ground surface is at `y = 0`; decorative tile meshes may sit at `y = -0.05` to avoid z-fighting.

### 6.2 Yard geometry

- Exactly 64 one-unit grass tiles form an 8×8 board.
- Tiles alternate `#8FBF5E` and `#85B455` by `(row + column) % 2`.
- The fence encloses all four sides outside the playable tile centers and never occupies a placeable tile.
- Fence rails use `#B5854F`; posts use `#96683A`.
- A thin soil base beneath the board uses `#C79A6B` and makes the board read as a freestanding diorama slab.

### 6.3 Camera controls

- Use an `OrthographicCamera`; perspective projection is not permitted.
- Initial position is `(12, 14, 12)`, aimed at `(0, 0, 0)`.
- Pointer drag orbits only around the Y axis. Vertical orbit and pan are disabled.
- A labeled zoom slider has range `0.75` through `1.8`, step `0.05`, default `1.0`, and updates `camera.zoom`.
- The Top-down button toggles between the current isometric orbit and `(0, 18, 0.001)`. Returning restores the prior isometric azimuth.
- Resizing the viewport updates orthographic bounds without stretching the scene. The canvas occupies the viewport area left of the sidebar.

## 7. Game rules

### 7.1 Item catalog

| Item ID | Display name | Cost | Kind | Matching species |
|---|---|---:|---|---|
| `birdFeeder` | Bird Feeder | 25 | attractor | `bird` |
| `berryBush` | Berry Bush | 35 | attractor | `chipmunk` |
| `peanutPlatform` | Peanut Platform | 40 | attractor | `squirrel` |
| `birdbath` | Birdbath | 50 | booster | none |
| `nyjerSock` | Nyjer Sock | 65 | attractor | `bird` |
| `suetCage` | Suet Cage | 80 | attractor | `bird` |
| `nectarFeeder` | Nectar Feeder | 120 | attractor | `bird` |

- The starting balance is exactly 100 Acorns, and the full catalog costs 415.
- The first four items are the starting catalog. The three specialist bird feeders exist so that
  Acorns still have somewhere to go once it is bought out, and each unlocks bird variants that no
  other item can attract.
- A species may be attracted by more than one item, so `SPECIES` carries `itemIds` rather than a
  single `itemId`. Bird variants are keyed to one specific feeder.
- Placing an item is the only way to spend currency.
- Failed placement never changes the balance.
- One item occupies one tile; there is no stacking.
- Any number of copies may be placed if the player can afford them and empty tiles remain.
- Birdbath never makes a species eligible by itself.

### 7.2 Spawn checks

- A spawn check occurs every 6,000 ms of active game time.
- The first check occurs 6,000 ms after game start.
- Spawn chance is `min(0.75, 0.15 + (0.12 × distinctAttractorTypeCount) + (hasBirdbath ? 0.10 : 0))`.
- The 0.75 cap only binds past four distinct attractors, so the starting catalog is unaffected by it.
  The specialist feeders are meant to buy variety rather than throughput; beyond the cap they change
  which birds can appear, not how often one does.
- `distinctAttractorTypeCount` counts the three attractor item IDs only; repeated copies and Birdbaths do not add distinct-type chance.
- If there are no attractors, the check exits without rolling despite the base 15% value.
- If eight animals are already present, the check exits without rolling.
- A feeder matches a species when its item ID appears in that species’ `itemIds`.
- A species is eligible only when at least one matching feeder has fewer than two animals assigned to it.
- On a successful chance roll, choose an eligible species with weight equal to the total number of its matching feeders placed. Then choose one of that species’ matching feeders with available capacity uniformly.
- For birds, roll the variant last, weighted among only the variants whose `itemId` is the chosen feeder’s. Variant choice therefore never influences which feeder a bird is assigned to.
- A feeder’s assigned-animal count includes animals in `ENTER`, `APPROACH`, `FEED`, and `LEAVE`; capacity is released only on despawn.
- Increment that species’ lifetime visit count when the animal is successfully created.

With the three starting attractors and at least one Birdbath, spawn chance is 61%. Adding the three
specialist feeders would reach 97% uncapped, so the value is capped at the 75% ceiling above.

### 7.3 Animal lifecycle

Every animal owns an explicit state machine:

```text
ENTER → APPROACH → FEED → LEAVE → DESPAWN
```

- `ENTER`: create the animal at a uniformly chosen point along one of the four fence edges, record the assigned feeder, then transition to `APPROACH` on its first update.
- `APPROACH`: move toward the assigned feeder at the species speed. Transition when within 0.15 units horizontally of the target.
- `FEED`: remain near the feeder for a uniformly sampled duration from 8 through 14 seconds. If any Birdbath exists when feeding begins, multiply the sampled duration by 1.25. A Birdbath placed later does not recalculate an active feed timer.
- `LEAVE`: move toward the geometrically nearest fence edge using the species movement style. Despawn once outside the fence boundary.
- If an assigned feeder could somehow become unavailable, the animal continues to its recorded target because removal is outside MVP scope.

| Species ID | Display name | Base speed | Movement style | Token value |
|---|---|---:|---|---:|
| `bird` | Bird | 3.5 u/s | Per variant; see below | Per variant |
| `squirrel` | Squirrel | 2.5 u/s | Ground travel with a visible sinusoidal hop | 3 |
| `chipmunk` | Chipmunk | 3.0 u/s | Ground darts for 0.45 s, then pauses for 0.18 s | 4 |

All species also have a subtle idle bob while feeding. Frame delta is clamped to 50 ms before simulation updates so tab restoration does not teleport agents or skip timers.

#### Bird variants

Every bird variant shares the bird lifecycle and feeder capacity, and differs only in model, scale,
speed multiplier, flight mode, and token value. Each belongs to exactly one feeder.

| Variant ID | Display name | Feeder | Weight | Speed × | Scale | Flight | Token value |
|---|---|---|---:|---:|---:|---|---:|
| `robin` | Robin | Bird Feeder | 3 | 1.0 | 1.00 | `fly` | 2 |
| `mourningDove` | Mourning Dove | Bird Feeder | 2 | 0.55 | 1.05 | `walk` | 3 |
| `cardinal` | Cardinal | Bird Feeder | 1 | 1.0 | 0.80 | `fly` | 5 |
| `blueJay` | Blue Jay | Bird Feeder | 1 | 1.1 | 0.95 | `fly` | 6 |
| `goldfinch` | Goldfinch | Nyjer Sock | 3 | 1.05 | 0.80 | `fly` | 4 |
| `houseFinch` | House Finch | Nyjer Sock | 2 | 1.0 | 0.85 | `fly` | 5 |
| `chickadee` | Chickadee | Suet Cage | 3 | 1.15 | 0.75 | `fly` | 4 |
| `downyWoodpecker` | Downy Woodpecker | Suet Cage | 1 | 0.95 | 1.00 | `fly` | 9 |
| `hummingbird` | Hummingbird | Nectar Feeder | 1 | 1.6 | 0.55 | `hover` | 15 |

- Weights are only ever compared against other variants on the same feeder.
- Rarity and payout move together within a feeder: the rarer the variant, the higher its token value.
- A costlier feeder never pays less at its worst than a cheaper one does at its worst.
- The Nectar Feeder draws exactly one variant, so the most expensive purchase is a certainty rather
  than another roll.
- Effective movement speed is the species base speed multiplied by the variant's speed multiplier.

##### Flight modes

| Mode | Approach and departure | Feeding | Stops at |
|---|---|---|---:|
| `fly` | Cruises at about `y = 3`, descending over the final 1.2 units | Perched, ground level | 0.15 |
| `walk` | Ground level throughout, wings folded, alternating leg stride and a forward head-jerk | Perched, ground level | 0.15 |
| `hover` | Cruises at about `y = 3`, descending over the final 1.2 units | Airborne at `y = 0.6`, wings beating in every phase | 0.70 |

- The descent is measured from the stopping distance, not from the feeder centre, so a bird arrives
  already at its resting height rather than dropping on the first frame of feeding.
- A hovering bird stops well short of the feeder so that it works it from outside rather than ending
  up inside the reservoir mesh.

### 7.4 Acorn tokens

- A single global Acorn timer ticks every 10,000 ms of active game time; the first tick is 10,000 ms after game start.
- At a tick, every animal not yet despawned creates one token, including animals entering, approaching, feeding, or leaving.
- More than one uncollected token may exist for the same animal.
- A token begins above the animal’s current head position, then remains at that world location with a gentle vertical bob; it does not follow the animal.
- Each token stores its species value at creation, lives exactly 15,000 ms, and then disappears without changing the balance.
- Token clicks take priority over tile placement and camera drag. A collected or expired token cannot be collected again.

## 8. Visual direction

### 8.1 Required palette

| Use | Hex |
|---|---|
| Grass | `#8FBF5E` |
| Alternate grass | `#85B455` |
| Soil | `#C79A6B` |
| Fence rails | `#B5854F` |
| Fence posts | `#96683A` |
| Sky and fog | `#FFE3B3` |
| Robin back | `#858078` |
| Robin head | `#53534E` |
| Robin breast | `#D96F32` |
| Squirrel | `#C2703E` |
| Chipmunk | `#D9A05B` |
| Chipmunk stripe | `#FFF0CF` |
| UI panel | `#FFF6E5` |
| UI text | `#6B4E2E` |
| Acorn accent | `#C9762F` |

### 8.2 Lighting and materials

- Renderer background and scene fog both use `#FFE3B3`.
- Hemisphere light: sky `#FFE3B3`, ground `#7A9A4B`, intensity `0.6`.
- Directional light: `#FFD9A0`, intensity `1.2`, position `(8, 12, 6)`.
- Enable renderer shadows with `THREE.PCFSoftShadowMap`.
- Use flat-shaded `MeshLambertMaterial` for visible meshes. No visible mesh may use white light, `MeshStandardMaterial`, `MeshPhysicalMaterial`, metalness, or glossy roughness effects.
- Primitive meshes may use only `BoxGeometry`, `SphereGeometry`, `CylinderGeometry`, and `ConeGeometry`.

### 8.3 Shape language

- Every animal is assembled from two to four primary colored primitives, with separate tiny black bead-eye primitives allowed in addition.
- Heads are deliberately oversized relative to bodies.
- Robin includes an elongated gray-brown body, charcoal head, orange breast, pale eye arcs, yellow cone beak, and long dark tail.
- Cardinal includes a compact red body, pointed crest, black face mask, orange cone beak, and dark red wings and tail.
- Squirrel includes warm orange-brown body/head, black eyes, and a chunky curved-looking tail approximated with overlapping primitives.
- Chipmunk includes tawny body/head, black eyes, and a visible cream stripe.
- Feeders and Birdbath must be identifiable at isometric zoom through silhouette and catalog color, not texture.

## 9. User interface

- A cream `#FFF6E5` panel sits on the right, uses dark-brown `#6B4E2E` text, rounded corners, and a soft warm shadow.
- Font stack is `"Nunito", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`. No font file or web-font request is permitted; Nunito is used when installed locally.
- The panel shows the title, current balance, four item buttons with names and costs, zoom slider, top-down toggle, and the field guide.
- Each item button exposes selection with `aria-pressed`. Unaffordable buttons are disabled and visually muted, but their names and costs remain readable.
- The selected affordable button has a visible Acorn-orange accent.
- The field guide lists one row per discoverable entry: each bird variant individually, then Squirrel and Chipmunk. Bird variants are nested under a `Birds` group label; a group holding a single entry is not labelled.
- The heading reads `Field guide · discovered/total`, where `discovered` counts entries seen at least once. Repeat sightings raise a row's count without changing `discovered`.
- An undiscovered row shows `???` in place of its name and an em dash in place of its count, so the guide reads as something to fill in. Discovering one variant must not reveal any other.
- A row gains a check mark after its first visit and then displays its lifetime visit count. Discovered rows carry a `title` giving the entry's name and its token value.
- Balance and field guide rows update in place without rebuilding the WebGL scene.
- UI controls must not trigger yard placement through pointer-event bubbling.

## 10. Architecture and interfaces

### 10.1 File responsibilities

```text
index.html                         Static shell and application mount points
src/main.js                        Bootstrap, animation loop, resize, teardown
src/constants.js                   Frozen catalog, palette, timing, and world values
src/styles.css                     Full-screen layout and sidebar styling
src/game/createGame.js             Composition root connecting scene, systems, entities, and UI
src/scene/createScene.js           Renderer, camera, fog, lights, resize API
src/scene/createYard.js            Grid, soil slab, fence, tile lookup metadata
src/scene/cameraController.js      Y-axis orbit, zoom, top-down mode, drag detection
src/scene/materials.js             Flat Lambert material factory and palette enforcement
src/systems/gameState.js           Session state, immutable reads, subscriptions, legal mutations
src/systems/gridPlacement.js       Pointer raycasts, hover preview, placement validation
src/systems/economy.js             Pure affordability, spending, and token-credit rules
src/systems/spawnDirector.js       Pure spawn calculations plus six-second scheduling
src/systems/tokenSystem.js         Token creation, animation, expiry, and token raycasts
src/entities/feeders.js            Primitive-only item factories, one per catalog item
src/entities/animals.js            Primitive-only model factories per species and bird variant
src/entities/animalAgent.js        Lifecycle state machine and movement updates
src/entities/animalAnimation.js    Per-species and per-variant limb, wing, and tail animation
src/ui/createSidebar.js            Sidebar DOM, control bindings, and state rendering
tests/unit/*.test.js               Pure rules and state-machine unit coverage
tests/e2e/game.spec.js             Browser smoke, placement/economy, controls, console checks
playwright.config.js               Vite web server and Chromium configuration
```

### 10.2 State shape

```js
{
  balance: 100,
  selectedItemId: 'birdFeeder',
  placements: Map<string, {
    tileKey: string,
    itemId: 'birdFeeder' | 'berryBush' | 'peanutPlatform' | 'birdbath',
    object3d: THREE.Group,
  }>,
  // Keyed by field guide entry, not by species: a bird is recorded against its variant.
  visitCounts: {
    robin: 0, mourningDove: 0, cardinal: 0, blueJay: 0, goldfinch: 0, houseFinch: 0,
    chickadee: 0, downyWoodpecker: 0, hummingbird: 0, squirrel: 0, chipmunk: 0,
  },
}
```

`recordVisit(speciesId, variantId)` resolves the entry as `variantId ?? speciesId`. A species whose
entries are all variants therefore rejects a variantless sighting, because it has no entry of its own.

Animal agents and token objects are runtime collections owned by their systems rather than serializable UI state. Random selection functions accept an injected `random()` function returning `[0, 1)` so unit tests can force each branch.

## 11. Error and lifecycle behavior

- If WebGL renderer construction fails, replace the canvas region with a readable message: “Backyard Wildlife Sanctuary needs WebGL to run.” and log one descriptive error.
- The game pauses simulation when `document.hidden` is true and resets its prior frame timestamp when visibility returns.
- Resize observers and DOM listeners are removed by a returned `destroy()` method.
- Repeated initialization in development must not create duplicate canvases, intervals, or sidebar listeners.

## 12. Acceptance criteria

1. A fresh install succeeds and `npm run dev` displays the game without browser console errors.
2. The yard contains exactly 64 alternating placeable tiles, a soil base, and a complete four-sided fence.
3. The renderer uses an orthographic camera, warm matching sky/fog, the specified two-light rig, soft shadows, and Lambert materials only.
4. Hover, invalid hover, click placement, one-item-per-tile, exact spending, disabled unaffordable items, persistent selection, and Escape cancellation behave as specified.
5. The three starting attractors together cost exactly the starting 100 Acorns; Birdbath costs 50 and attracts no species by itself; the specialist feeders cannot be afforded without collecting first.
6. Spawn calculations match the formula and its cap, feeder weighting, global cap of eight, feeder cap of two, and Birdbath boost.
7. Each animal visibly follows `ENTER → APPROACH → FEED → LEAVE`, uses its specified speed and flight mode, and releases feeder capacity only when despawned.
8. The global Acorn tick, per-variant values, 15-second expiry, click priority, and balance updates pass automated tests.
9. Visit counts increment once per successful spawn against the visitor's own field guide entry, and a variant is revealed only by its own first sighting.
10. Orbit, zoom, top-down toggle, resize behavior, and click-vs-drag suppression work in Chromium browser tests.
11. Production build succeeds, unit tests pass, browser smoke tests pass, and no network request is made for a game asset.

## 13. Explicit design decisions derived from ambiguous source text

- “Distinct feeder types” means the distinct attractor item IDs placed; Birdbath is a booster and is excluded from that count.
- Species weighting counts all placed matching feeders, while final target selection filters to feeders below capacity.
- Feed duration is sampled once on entry to `FEED`; Birdbath presence is evaluated at that moment.
- Acorn production uses one global timer, and tokens remain where created so they can honor their full lifetime even if the animal leaves.
- Progress is session-only because persistence was not requested.
- No item removal or relocation is included because no refund or removal rules were supplied.
- The zero-external-assets rule means no downloaded Nunito file. The CSS names Nunito first and supplies rounded local fallbacks.
