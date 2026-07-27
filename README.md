# Backyard Wildlife Sanctuary

A cozy, browser-based 3D sandbox about building a tiny backyard refuge for birds, squirrels, and chipmunks.

Place feeders on an 8×8 yard, welcome visiting wildlife, collect Acorns, and gradually expand your sanctuary. The game is presented as a warm, low-poly orthographic diorama built entirely from Three.js primitives—no downloaded models, textures, images, or other game assets.

> **Project status:** Playable. The core loop, all four attractors, and the full wildlife roster are implemented and covered by unit and browser tests.

![Screenshot of the backyard diorama](docs/design-references/cardinal-visit-concept.png)

## The game

The core loop is intentionally simple and relaxed:

1. Choose an affordable feeder or yard feature.
2. Place it on an empty grass tile.
3. Watch matching wildlife enter, approach, feed, and leave.
4. Click floating Acorn tokens before they disappear.
5. Spend collected Acorns to grow the sanctuary.

There is no fail state, timer pressure, or competitive objective.

## Features

- Cozy 8×8 backyard diorama with a two-tone lawn and wooden fence
- Orthographic isometric camera with horizontal orbit, zoom, and top-down views
- Grid-based placement with valid and invalid tile previews
- Seven placeable items, four of which draw their own distinct set of bird visitors
- Nine bird variants plus squirrels and chipmunks, each with its own silhouette and movement style
- Three flight modes: birds that fly in, a Mourning Dove that walks, and a Hummingbird that hovers
- Capacity-aware wildlife spawning and a four-state animal lifecycle
- Clickable Acorn tokens whose value varies by variant, so rarer birds pay more
- Birdbath bonuses for spawn chance and feeding duration
- A field guide that tracks each variant separately and keeps unseen ones anonymous
- Warm low-poly palette, Lambert materials, fog, and soft afternoon lighting
- Primitive-only 3D artwork generated entirely in JavaScript

## Economy

Players begin with exactly **100 Acorns**, enough to purchase one of every starting attractor. The
full catalog costs **415**, so the specialist bird feeders have to be earned.

| Item | Cost | Effect |
|---|---:|---|
| Bird Feeder | 25 | Attracts robins, mourning doves, cardinals, and blue jays |
| Berry Bush | 35 | Attracts chipmunks |
| Peanut Platform | 40 | Attracts squirrels |
| Birdbath | 50 | Boosts all visiting animals |
| Nyjer Sock | 65 | Attracts goldfinches and house finches |
| Suet Cage | 80 | Attracts chickadees and downy woodpeckers |
| Nectar Feeder | 120 | Attracts the hummingbird, which hovers instead of perching |

Each feeder draws its own set of visitors, so which ones you own decides which wildlife you can ever
see. Beyond four distinct attractors the spawn chance is capped: the later feeders buy variety
rather than a busier yard.

Animals create collectible Acorn tokens every 10 seconds:

| Visitor | Attracted by | Rarity | Token value |
|---|---|---|---:|
| Robin | Bird Feeder | Common | 2 Acorns |
| Mourning Dove | Bird Feeder | Common | 3 Acorns |
| Cardinal | Bird Feeder | Uncommon | 5 Acorns |
| Blue Jay | Bird Feeder | Uncommon | 6 Acorns |
| Goldfinch | Nyjer Sock | Common | 4 Acorns |
| House Finch | Nyjer Sock | Uncommon | 5 Acorns |
| Chickadee | Suet Cage | Common | 4 Acorns |
| Downy Woodpecker | Suet Cage | Rare | 9 Acorns |
| Hummingbird | Nectar Feeder | Guaranteed | 15 Acorns |
| Squirrel | Peanut Platform | — | 3 Acorns |
| Chipmunk | Berry Bush | — | 4 Acorns |

Within a feeder, the rarer the visitor the more its token is worth, and a costlier feeder never pays
less at its worst than a cheaper one does. Tokens expire after 15 seconds if they are not collected.

## Field guide

The sidebar tracks all eleven visitors separately. An entry you have not seen shows only `???`, and
each first sighting reveals its name and starts a lifetime visit count. Most feeders roll from a
weighted mix, so the Downy Woodpecker takes patience — but the Nectar Feeder draws only one bird, so
the most expensive purchase in the game is a certainty.

## Controls

| Input | Action |
|---|---|
| Click an item | Select it for placement |
| Move over a tile | Preview placement validity |
| Click an empty tile | Place the selected item |
| Click and drag the yard | Orbit around the Y axis |
| Zoom slider | Adjust the orthographic zoom |
| Top-down button | Toggle the overhead view |
| Click an Acorn | Collect its value |
| `Escape` | Clear the current selection and preview |

## Tech stack

- [Vite](https://vite.dev/) 8.1.5
- [Three.js](https://threejs.org/) 0.185.1
- Vanilla JavaScript with ECMAScript modules
- CSS without a UI framework
- [Vitest](https://vitest.dev/) 4.1.10 for unit tests
- [Playwright](https://playwright.dev/) 1.61.1 for browser acceptance tests

The application is a static client-side site with no backend, persistence layer, physics engine, or pathfinding library.

## Requirements

- Node.js 22.12.0 or newer
- npm
- A modern desktop browser with WebGL enabled

## Local development

```bash
npm install
npm run dev
```

Vite will print the local development URL in the terminal.

### Verification commands

```bash
npm test
npm run build
npm run test:e2e
```

The Playwright suite requires its matching Chromium build:

```bash
npx playwright install chromium
```

## Project structure

```text
src/
├── main.js                  # Bootstrap and animation loop
├── constants.js             # Catalog, palette, timing, world rules, and field guide
├── seededRandom.js          # Deterministic mulberry32 stream for tests and decoration
├── game/
│   └── createGame.js        # Application composition root
├── scene/
│   ├── cameraController.js  # Orbit, zoom, and top-down controls
│   ├── createAmbientLife.js # Butterflies and drifting leaves
│   ├── createScene.js       # Renderer, camera, fog, and lighting
│   ├── createSurroundings.js# Ground, trees, and shrubs beyond the fence
│   ├── createYard.js        # Grid, soil base, and fence
│   └── materials.js         # Flat Lambert material factory and shared cache
├── systems/
│   ├── economy.js           # Spending and Acorn credits
│   ├── feederAnimator.js    # Birdbath water and ripple animation
│   ├── gameState.js         # Observable session state
│   ├── gridPlacement.js     # Tile hover, validation, and placement
│   ├── spawnDirector.js     # Spawn scheduling, weighting, and capacity
│   └── tokenSystem.js       # Acorn creation, collection, and expiry
├── entities/
│   ├── animalAgent.js       # Wildlife state machine and movement
│   ├── animalAnimation.js   # Per-species and per-variant limb animation
│   ├── animals.js           # Primitive animal and bird-variant models
│   └── feeders.js           # Primitive feeder and Birdbath models
└── ui/
    ├── createSidebar.js     # Inventory, controls, balance, and field guide
    └── floatingText.js      # Acorn collection popups

tests/
├── unit/                    # Deterministic game-rule tests
└── e2e/                     # Browser interaction and smoke tests
```

## Design constraints

- Visible meshes use only box, sphere, cylinder, and cone geometry.
- Game assets are not fetched from the network.
- Lighting is warm; no white lights are used.
- Visible meshes use flat-shaded `MeshLambertMaterial` rather than glossy physically based materials.
- The camera remains orthographic so the yard reads as a miniature diorama.
- Progress is session-only in the initial release.
- Placed items cannot be sold, moved, rotated, or removed in the initial release.

## Documentation

- [Product and technical specification](docs/specs/2026-07-17-backyard-wildlife-sanctuary-spec.md)
- [Implementation plan](docs/superpowers/plans/2026-07-17-backyard-wildlife-sanctuary.md)

The specification is the product contract. The implementation plan breaks it into test-driven, independently reviewable tasks.

## Contributing

Before changing behavior, check the specification and update it when the intended product contract changes. Keep simulation rules deterministic, add unit coverage for rule changes, and run the complete verification suite before opening a pull request.
