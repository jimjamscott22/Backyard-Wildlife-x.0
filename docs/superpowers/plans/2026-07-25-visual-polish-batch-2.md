# Visual Polish Batch 2 Implementation Plan

**Goal:** Give the animals moving parts, put ambient life in the air, and make the birdbath water move.

**Lands on:** `feat/visual-polish-batch-1`, so it flows into PR #5.

## Enabling change

`animals.js` currently builds anonymous meshes into a flat group, so nothing can be animated. Each
factory will attach `userData.parts` — the seam every animation reads through. `headOffsetY` values
stay exactly as they are: acorn token placement depends on them.

## Tasks

### 1. Palette additions — `src/constants.js`

`butterflyWing`, `butterflyBody`, `leafGold`, `leafRust`, `leafGreen`. Existing keys untouched so
`constants.test.js` keeps passing.

### 2. Animal parts — `src/entities/animals.js`

Restructure each factory so the animatable pieces are groups with sensible pivots:

- **Bird:** head group pivoting at the neck (holds head sphere, beak, eyes); two wing pivot groups at
  the shoulders, each holding a flattened box offset outward so a `rotation.z` change reads as a flap.
- **Squirrel:** head group; tail as a parent→child chain of three shrinking spheres, so rotating each
  pivot propagates down the chain and the tail whips instead of swinging rigidly.
- **Chipmunk:** head group; a two-segment tail chain.

Each returns `userData.parts` = `{ head, wingLeft?, wingRight?, tailSegments? }`.

### 3. Animation — `src/entities/animalAnimation.js` (new)

One exported function, no internal state:

```js
animateParts(model, { speciesId, phase, elapsed })
```

Reads `userData.parts` and sets rotations; returns early if parts are absent so an un-animated model
is safe to pass. Per species:

- **Bird** — wings beat fast during `approach`/`leave` (it is airborne at height 3); folded during
  `feed`, with a periodic head-dip peck.
- **Squirrel** — tail segments flick with a phase offset down the chain; head dips while feeding.
- **Chipmunk** — nervous head turns, fast nibbling while feeding, tail twitch.

Peck and nibble use a sawtooth on a fixed cycle so the dip is a distinct motion, not a sine wobble.

### 4. Wire animation — `src/entities/animalAgent.js`

`applyGroundedVisual(delta, phase)` already owns `phase` and `elapsed`. Call `animateParts` there,
before the per-species vertical-motion branches (they return early). Body height stays in the agent;
limbs move in the new module.

### 5. Ambient life — `src/scene/createAmbientLife.js` (new)

Returns `{ group, update(delta) }`. Seeded PRNG from batch 1, so it is identical across reloads.

- **3 butterflies** — body plus two flapping wing groups, each on a looping elliptical path 1-2 units
  above the yard with its own speed and phase, turning to face travel direction.
- **10 leaves** — thin boxes in three autumn tints that fall from tree height, drift sideways, tumble,
  and respawn at the top on reaching the ground.

All meshes non-pickable (`raycast` no-op), matching the tufts and trees.

### 6. Birdbath water — `src/entities/feeders.js`

Attach `userData.animate = (elapsed) => {…}` to the birdbath group only: the water disc rises, falls,
and shifts opacity, plus two expanding ripple rings (flat torus, scaled and faded on a looping
progress with an offset between them). Water and ripple materials animate opacity, so they use
`{ shared: false }` per the rule batch 1 established.

### 7. Animation driver — `src/systems/feederAnimator.js` (new)

Nothing currently updates feeders after placement. `createFeederAnimator({ state })` holds elapsed
time and, each frame, calls `animate?.(elapsed)` on every placement's `object3d`. Feeders without the
hook are untouched, so animating another item later is a one-line change in `feeders.js`.

### 8. Wire into the game — `src/game/createGame.js`

Add the ambient group to the scene, construct the feeder animator, and advance both in `update`.

### 9. Tests — `tests/unit/`

- `animalAnimation.test.js` — parts exist for all three species; `phase` changes produce different
  rotations; a model without parts is a no-op; `headOffsetY` values unchanged.
- `ambientLife.test.js` — deterministic for a seed; `update` advances butterflies and leaves; a leaf
  falling below ground respawns above it; nothing is raycast-pickable.
- `feederAnimator.test.js` — calls `animate` on placements that define it, skips those that do not,
  and the birdbath's own `animate` moves the water disc.

### 10. Verification

`npm test`, `npm run build`, `npm run test:e2e`, then a browser check that the motion actually reads
on screen — this is how batch 1's fog and token-lift problems surfaced. Update the PR description.
