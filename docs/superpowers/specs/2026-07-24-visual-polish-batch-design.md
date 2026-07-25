# Visual Polish Batch 1 — Design

**Status:** Approved for planning
**Date:** 2026-07-24
**Scope:** Acorn token collection feedback, renderer polish, yard surface variation, out-of-yard surroundings

## 1. Motivation

Two problems surfaced during a review of the running app.

**The earning mechanic is invisible.** Acorns are only earned by clicking short-lived tokens that
appear above visiting animals (`src/systems/tokenSystem.js`). Nothing teaches the player this. The
tokens are 0.12-radius spheres, they carry no collection feedback, and they expire after 15 seconds.
A player who does not already know the rule will run their balance to zero and conclude the game has
no income.

**The scene reads as a board game, not a backyard.** The yard is a strict two-tone checkerboard
floating in a flat sky-colored void. The fog is constructed without near/far distances so it has no
effect, no tone mapping is applied, and the shadow map runs at its low default resolution.

This batch addresses both. It is deliberately the cheapest set of changes with the largest perceived
effect, and it does not touch game rules, balance, or the animal models.

## 2. Goals

- Make acorn collection self-teaching and satisfying: the player should notice tokens, understand
  they are clickable, and feel the collection land.
- Make the diorama read as a warm outdoor space rather than a checkerboard in a void.
- Keep every existing constraint from the original specification: primitives only, no fetched
  models, textures, images, audio, or fonts.
- Preserve determinism. All new randomness is seeded and injected, never bare `Math.random()` in
  scene construction.
- Add no regressions to placement interaction. Decorative geometry must never intercept tile clicks.

## 3. Non-goals

- Animal model rework (wings, jointed tails, idle animation). Deferred to a later batch.
- Day/night cycle, weather, sky dome, clouds, ambient particles, sound.
- Any change to item costs, token values, spawn rates, or the 10s tick / 15s lifetime timings.
- Persistence, save/load, or new gameplay systems.

## 4. Feature 1 — Acorn token collection feedback

### 4.1 Larger tokens

The acorn body grows from a 0.12-radius sphere to 0.22, with the cap cone scaled to match. This
enlarges the raycast target as a side effect, making collection less fiddly. Token geometry stays
low-poly (6-segment sphere, 6-segment cone) to match the established art style.

### 4.2 Glow pulse

Each token carries a soft halo: a slightly larger sphere using an additively blended, transparent
material whose opacity oscillates. The oscillation is driven by the token's existing `ageMs`, reusing
the same clock that already drives the vertical bob — no new timer.

The halo material must be **per-token, not shared**, because its opacity animates. It is built
directly as an unlit `MeshBasicMaterial` with additive blending rather than going through
`createMaterial`: the shared-material cache has no blending option, and an unlit glow holds up at
every light angle where a Lambert one would go dark on the shadowed side. Each halo material is
disposed when its token leaves the scene, so long sessions do not leak materials.

### 4.3 Collect pop

Clicking a token no longer removes it instantly. The token transitions into a short-lived
`collecting` state (~0.25s) during which it scales up and fades to zero, then it is removed and its
materials disposed. Two rules keep this safe:

- Acorns are credited **immediately on click**, not at the end of the animation. The visual is
  decoration; the economy is not waiting on it.
- Tokens in the `collecting` state are excluded from both raycasting and expiry so a token cannot be
  collected twice or double-counted.

Because token bodies now use a fading material, the token body material also becomes per-token and
is disposed on removal.

### 4.4 Floating "+N" text

A new module, `src/ui/floatingText.js`, owns a DOM overlay layer inside the canvas region.

- On collect, the token's world position is projected to screen space and a styled `<div>` reading
  `+N` is inserted at that point.
- The element rises roughly 40px and fades to transparent over ~0.8s, then removes itself.
- The animation is pure CSS (transition on `transform` and `opacity`); JavaScript only inserts,
  triggers, and cleans up. No per-frame projection is needed — the popup is placed once at spawn and
  animates in screen space from there.
- The layer is `pointer-events: none` so it can never swallow a yard click.
- The module exposes `spawn(worldPosition, text)` and `destroy()`. Projection math lives in a small
  exported pure helper so it can be unit-tested without a renderer.

`destroy()` must clear any pending removal timers as well as the DOM nodes, so teardown during an
in-flight popup leaves nothing behind.

### 4.5 Sidebar hint

One line of copy under the acorn balance in `src/ui/createSidebar.js`:

> Click the acorns that appear above visiting animals to collect them.

Static text, styled small and muted. This is the actual fix for discoverability; everything else in
this feature makes the hint easier to act on.

## 5. Feature 2 — Renderer polish

All in `src/scene/createScene.js`.

- **Tone mapping.** `ACESFilmicToneMapping` with exposure around 1.1, and an explicit
  `SRGBColorSpace` output color space. Flat Lambert colors gain depth. Tone mapping darkens
  saturated colors slightly; if the yard reads muddier after the change, palette greens are nudged
  brighter to compensate rather than reducing exposure past 1.2.
- **Working fog.** `new THREE.Fog(PALETTE.sky, 18, 45)` replaces the current no-op two-argument
  construction. This is what lets the new outer ground plane dissolve into the background instead of
  ending at a hard edge.
- **Shadow tuning.** Shadow map size 2048×2048, with the directional light's orthographic shadow
  camera framed to roughly ±14 world units and its near/far tightened to the region that actually
  casts. Current defaults produce soft, low-resolution blobs; this yields crisp shadows without
  raising cost meaningfully at this scene size.

## 6. Feature 3 — Yard surface variation

All in `src/scene/createYard.js`.

### 6.1 Tile color jitter

The strict alternating checkerboard is replaced by per-tile jitter around the two base greens:
lightness and hue vary by a few percent per tile. The result reads as mown lawn rather than a chess
board while keeping the tile grid faintly legible for placement.

Jitter is computed from a **seeded PRNG** so the yard looks identical across reloads and so tile
generation stays pure and testable. Concretely, `createTileDescriptors(random)` and
`createYard({ random } = {})` both take an injected generator that defaults to a fixed-seed PRNG,
matching how `random` is already threaded through `createGame` → `createSpawnDirector`. The seeded
generator itself is a tiny exported helper (mulberry32-style) so tests can construct one directly.

Because jitter produces many distinct colors, tiles no longer share two cached materials. This is
acceptable at 64 tiles, and the shared-material cache in `materials.js` still dedupes any exact
repeats.

### 6.2 Grass tufts

10–14 small tufts, each 2–3 thin cones in two green shades, scattered at seeded random positions
across the yard surface. They are decorative only:

- They live in their own group and are made non-pickable (`raycast` no-op) so they cannot intercept
  tile hover or placement clicks.
- They are placed with a small inset from tile edges so they do not visually straddle the grid, and
  they cast shadows to reinforce the lighting change from Feature 2.

Tuft placement must not affect `yard.tiles`, which `gridPlacement` depends on. All tiles remain
placeable.

## 7. Feature 4 — Surroundings outside the fence

A new module, `src/scene/createSurroundings.js`, returning a single group added by `createGame`.

- **Outer ground.** A large (~50×50) flat plane in a muted grass green, positioned just below the
  soil block so it never z-fights with the yard, with `receiveShadow` enabled. The working fog from
  Feature 2 fades its far edges into the sky color.
- **Trees and bushes.** 6–8 trees (cylinder trunk plus two or three stacked cones or spheres for the
  canopy) and two or three bushes, at hand-picked positions outside the fence. Positions are chosen
  so the trees frame the yard around the edges of the isometric view without occluding the play area
  at default zoom, and so they still read sensibly in top-down mode.
- Everything here is static and non-pickable, same treatment as the tufts.

Two new palette entries are needed: an outer-ground green and a trunk brown, plus one or two canopy
greens. They are added to `PALETTE` in `constants.js` alongside the existing colors.

## 8. Architecture and boundaries

The batch adds two modules and modifies five. Each new module has one job and a narrow interface:

| Module | Responsibility | Interface |
| --- | --- | --- |
| `src/ui/floatingText.js` | Screen-space "+N" popups over the canvas | `spawn(worldPosition, text)`, `destroy()`, plus an exported pure projection helper |
| `src/scene/createSurroundings.js` | Static world outside the fence | returns `{ group }` |

Modified: `tokenSystem.js` (size, halo, collect state, popup call), `createScene.js` (tone mapping,
fog, shadows), `createYard.js` (jitter, tufts), `createSidebar.js` (hint line), `constants.js`
(palette additions), `styles.css` (popup and hint styles), `createGame.js` (wire the two new
modules).

Ownership stays clean: `tokenSystem` decides *when* a popup happens and where in world space;
`floatingText` decides *how* it looks and when it disappears. `tokenSystem` receives the popup
spawner by injection, so its existing jsdom tests can pass a stub and assert on calls without a DOM
overlay.

## 9. Error handling and teardown

- `floatingText.destroy()` clears pending timers and removes its container.
- Per-token materials (halo and body) are disposed on expiry, collection, and `tokenSystem.destroy()`.
- `createSurroundings` geometry is static; disposal follows the existing pattern in the codebase,
  where scene teardown is handled by `renderer.dispose()` and group removal.
- No new failure modes are introduced. The existing WebGL-unavailable path in `createScene` is
  untouched.

## 10. Testing

New unit tests, following existing Vitest conventions in `tests/unit`:

- **Tile jitter** — `createTileDescriptors` with a seeded random produces 64 stable keys, unchanged
  coordinates, and deterministic colors across two calls with the same seed; adjacent tiles still
  differ.
- **Floating text** — the projection helper maps a known world point and camera to expected screen
  coordinates; `spawn` inserts an element with the right text; the element is removed after its
  lifetime; `destroy` clears a pending popup.
- **Token collect state** — a clicked token credits the balance exactly once, is excluded from
  further raycast hits during its collect animation, and is gone from the scene after the animation
  completes.
- **Surroundings** — the returned group contains the expected ground plane and tree count, and none
  of its meshes are raycast-pickable.

Existing tests that assert the old checkerboard behavior (`tests/unit/yard.test.js`) and token
removal timing (`tests/unit/tokenSystem.test.js`) are updated to the new behavior.

Verification also includes `npm test`, `npm run build`, the Playwright e2e suite, and a manual
screenshot check that placement still works and the console is clean.

## 11. Findings from visual verification

Screenshots of the running app changed four of the numbers above. Recorded here because each one
came from seeing the result, not from reasoning about it:

- **Fog cannot separate the yard from the surroundings.** Under an orthographic camera the lawn and
  the ground beyond the fence occupy the same 15-29 unit depth range, so the §5 plan of hazing the
  distance also bleached the yard. A 60×60 ground plane additionally fills the frame edge to edge, so
  no sky is visible at any fog setting and there is no horizon to fade toward. Settled on a gentle
  `Fog(sky, 20, 42)` for depth, and made the outer ground lighter and warmer
  (`0xa3bd6b`) so it reads as sunlit distance and stays in key with the warm palette.
- **Tokens sat on the animals' heads** and read as hats. They are now lifted 0.35 units above the
  head position, and the halo was strengthened (radius 0.4, base opacity 0.45) because at 0.32 an
  additive glow was invisible against the bright lawn.
- **Tufts were too small to read** at default zoom: raised to 16 clusters of slightly larger cones.
- **A tree on the +x/+z diagonal blocked the view.** That corner is the one the camera looks through,
  so the tree there sat in the near field in front of the yard. Moved off the diagonal.
- **`PCFSoftShadowMap` is deprecated** in three 0.185 and warned on every load while silently falling
  back. Named `PCFShadowMap` directly.
- **Headless browsers throttle `requestAnimationFrame` to ~1fps**, which makes the spawn and
  Acorn-tick timers unreachable in real time and left the earn loop unverifiable end to end. Added a
  dev-only `advance(seconds)` and `getTokenScreenPositions()` to the existing debug hook, which also
  enabled a new e2e test covering place → visit → token → collect → credit.

## 12. Acceptance criteria

1. Clicking a token shows a rising `+N` popup, plays a scale-and-fade pop, and credits the balance
   once.
2. Tokens are visibly larger and softly pulsing at default zoom.
3. The sidebar states how acorns are earned.
4. The yard lawn shows subtle per-tile variation and scattered tufts, identical across reloads.
5. A ground plane and trees are visible beyond the fence, fading into the background at distance.
6. Shadows are crisp, not blurry blobs.
7. Tile hover and placement work exactly as before; no decorative mesh blocks a click.
8. `npm test`, `npm run build`, and `npm run test:e2e` all pass with no console errors.
