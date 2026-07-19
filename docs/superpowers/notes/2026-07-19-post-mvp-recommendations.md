# Post-MVP Recommendations — Backyard Wildlife Sanctuary

**Date:** 2026-07-19
**Context:** The MVP described in `docs/specs/2026-07-17-backyard-wildlife-sanctuary-spec.md` and
`docs/superpowers/plans/2026-07-17-backyard-wildlife-sanctuary.md` is implemented and merged to `main`.
All 19 unit tests, the production build, and all 3 Playwright e2e tests pass. This document is a
findings-and-recommendations report only — no application code is changed here.

## 1. Bugs / correctness risks worth fixing first

### 1.1 Shared cached material is mutated in place (`src/systems/gridPlacement.js:63-71`)
`createMaterial()` (`src/scene/materials.js`) caches `MeshLambertMaterial` instances keyed by
`color:transparent:opacity`, on the assumption that materials are immutable value objects once
created. The placement preview breaks that assumption: `refreshPreview()` calls
`preview.material.color.set(...)` and reassigns `preview.material.opacity` directly on the cached
object returned for `PALETTE.hover`/`PALETTE.invalid`, rather than creating a dedicated material for
the preview mesh. Today nothing else happens to request the exact same `(color, transparent,
opacity)` tuple, so the bug is silent. But the first future feature that reuses `hover`/`invalid`
color+opacity combination (e.g. a second preview, a highlight ring, a "selected tile" indicator)
will silently inherit whatever color the preview last mutated it to.
- **Fix:** give the preview its own uncached material instance (`new THREE.MeshLambertMaterial(...)`
  constructed directly in `createGridPlacement`), or extend `createMaterial` with a `shared: false`
  escape hatch for materials callers intend to mutate.

### 1.2 Two independent `requestAnimationFrame` loops
`src/main.js` drives the authoritative game loop (`game.update(delta)` + render), while
`src/scene/cameraController.js` runs its own separate `requestAnimationFrame` loop purely to call
`controls.update()` for OrbitControls damping. The two loops aren't synchronized, so the camera can
update a frame before or after the scene renders, and `game.destroy()` / the camera controller's
`destroy()` each have to cancel their own frame independently — an easy place for a future refactor
to leak a stray RAF handle.
- **Fix:** expose `cameraController.update(delta)` and call it once from `createGame.js`'s single
  `update()` function; delete the controller's private RAF loop entirely.

### 1.3 No automated regression test for the fix already made once
During implementation, the top-down toggle was found to be broken by exactly the dual-RAF-loop issue
above (the camera controller's own loop was overwriting the manually-set top-down camera position
every frame). It was caught only by manual/headed testing, not by the Vitest suite, because
`cameraController.test.js` only covers the pure `getOrthographicBounds` math. If the dual-loop
architecture is refactored per 1.2, add a unit test that constructs a fake camera + a stub
`domElement` and asserts `toggleTopDown()` position is stable across repeated `update()` calls.

## 2. Test coverage gaps

The plan's traceability table leans on the 3 Playwright tests plus a manual headed pass to cover
visual/interaction behavior that has no unit test. Concretely uncovered by any automated test today:

- `createScene`'s WebGL-failure fallback path (`.webgl-error` message) — never exercised.
- `tokenSystem`'s pointer-raycast collection path — only `advanceTokenAges` (pure aging) is tested;
  clicking a token, crediting its value, and `wasPointerConsumed` suppressing placement are untested.
- `gridPlacement`'s DOM wiring (hover preview color/visibility, actual click-to-place, Escape-to-clear)
  — only the pure `getPlacementValidity` function is tested.
- `createSidebar`'s DOM wiring (button disabling, `aria-pressed`, checklist check-marks) — only
  `toSidebarViewModel` is tested.
- Squirrel/chipmunk movement styles (hop bob, dart-pause cycle) — only the bird path is exercised in
  `animalAgent.test.js`.
- Repeated-initialization / HMR safety ("must not create duplicate canvases, intervals, or sidebar
  listeners" — spec §11) has no test, automated or manual.
- The headed visual pass called for in the plan (exact palette, shadow softness, silhouette
  legibility) was not performed, since this environment has no display — it's worth doing once
  someone has a local machine with a monitor.

Recommend adding jsdom/Playwright-component-style tests for the DOM-wiring gaps before the next
feature lands on top of them, since they're the parts most likely to regress silently.

## 3. Build / tooling

- **Bundle size:** the production build is a single ~557 KB (~144 KB gzip) JS chunk, all of it
  effectively `three.js` + OrbitControls plus a thin app layer, and Vite's own build warns about
  chunks over 500 KB. This is expected for a from-scratch Three.js app and isn't urgent, but if the
  yard ever gains a loading screen or the bundle grows further, splitting `three` into its own chunk
  (`build.rollupOptions.output.manualChunks`) would let it cache independently of app code changes.
- **No CI workflow.** There's no `.github/workflows/*.yml` — `npm test`, `npm run build`, and
  `npm run test:e2e` only run when a human (or agent) remembers to run them locally. A GitHub Actions
  workflow that runs all three on every PR would catch the class of regression described in §1.3
  automatically.
- **No linter.** There's no ESLint/Prettier config or `lint` script, so style and simple correctness
  issues (unused variables, inconsistent formatting) rely entirely on review. Worth adding as the
  file count grows past the current 20 modules.
- **Materials cache never disposes.** `src/scene/materials.js`'s module-level `cache` Map holds every
  `MeshLambertMaterial` ever created for the lifetime of the page; `createScene.destroy()` disposes
  the renderer but not cached materials/geometries. Fine for a single long-lived instance, but worth
  knowing before this module is reused in a test harness that creates/destroys many game instances
  in one process (Vitest already does this across test files, so watch memory in CI if the suite
  grows).

## 4. Feature ideas for the next milestone

These all sit outside the MVP's explicit non-goals in the spec (§3), so treat them as an opt-in menu
rather than a single next PR:

1. **Session persistence.** `localStorage` save/load of balance, placements, and visit counts — the
   single most commonly requested "cozy game" feature once players realize a refresh wipes progress.
2. **Item removal / relocation**, likely with a partial refund (e.g. 50% of cost), since the current
   one-way placement can strand a player who misclicks a tile.
3. **A few more attractors/species** — the catalog and species tables in `constants.js` were built to
   be table-driven, so a 4th/5th animal (e.g. rabbit, butterfly) is mostly data plus one new model
   factory and one new lifecycle tuning pass, not a structural change.
4. **Accessibility pass on the hover-preview colors.** Valid/invalid tile feedback today is
   color-only (white vs. red translucent overlay), which is hard to distinguish for colorblind
   players. Pairing the color with a shape/outline difference (e.g. a dashed vs. solid border) would
   fix this without touching the palette contract in the spec.
5. **Lightweight day/night or weather ambiance** (explicitly a non-goal for MVP, but a natural v2
   "cozy" addition) — could reuse the existing `Fog`/`HemisphereLight` intensities on a slow timer
   without adding any new dependencies.
6. **Touch/mobile controls** — the spec deliberately scoped controls to ≥900px desktop; pinch-zoom and
   tap-to-place would be the main gap for a mobile pass.

## 5. Suggested priority order

1. Fix the two correctness risks in §1 (small, isolated, no spec changes needed).
2. Add a CI workflow (§3) so the fixes above — and everything after — are protected going forward.
3. Fill the DOM-wiring test gaps in §2 for the systems most likely to be touched by feature work (grid
   placement and token collection first, since they're the core interaction loop).
4. Pick 1-2 items from §4 for the next feature milestone; persistence and item removal are the
   highest-leverage / lowest-risk starting points.
