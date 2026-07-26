# Backyard Wildlife Sanctuary

A cozy, browser-based 3D sandbox about building a tiny backyard refuge for birds, squirrels, and chipmunks.

Place feeders on an 8×8 yard, welcome visiting wildlife, collect Acorns, and gradually expand your sanctuary. The game is presented as a warm, low-poly orthographic diorama built entirely from Three.js primitives—no downloaded models, textures, images, or other game assets.

> **Project status:** Specification and implementation planning are complete. The playable application is not implemented yet.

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
- Robins, cardinals, squirrels, and chipmunks with distinct silhouettes and movement styles
- Capacity-aware wildlife spawning and a four-state animal lifecycle
- Clickable Acorn tokens with species-specific values
- Birdbath bonuses for spawn chance and feeding duration
- Lifetime wildlife visit checklist
- Warm low-poly palette, Lambert materials, fog, and soft afternoon lighting
- Primitive-only 3D artwork generated entirely in JavaScript

## Economy

Players begin with exactly **100 Acorns**, enough to purchase one of every attractor.

| Item | Cost | Effect |
|---|---:|---|
| Bird Feeder | 25 | Attracts birds |
| Berry Bush | 35 | Attracts chipmunks |
| Peanut Platform | 40 | Attracts squirrels |
| Birdbath | 50 | Boosts all visiting animals |

Animals create collectible Acorn tokens every 10 seconds:

| Species | Token value |
|---|---:|
| Robin | 2 Acorns |
| Cardinal | 5 Acorns |
| Squirrel | 3 Acorns |
| Chipmunk | 4 Acorns |

Tokens expire after 15 seconds if they are not collected.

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

Once the application scaffold has been implemented:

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

## Planned project structure

```text
src/
├── main.js                 # Bootstrap and animation loop
├── constants.js            # Catalog, palette, timing, and world rules
├── game/
│   └── createGame.js       # Application composition root
├── scene/
│   ├── cameraController.js # Orbit, zoom, and top-down controls
│   ├── createScene.js      # Renderer, camera, fog, and lighting
│   ├── createYard.js       # Grid, soil base, and fence
│   └── materials.js        # Flat Lambert material factory
├── systems/
│   ├── economy.js          # Spending and Acorn credits
│   ├── gameState.js        # Observable session state
│   ├── gridPlacement.js    # Tile hover, validation, and placement
│   ├── spawnDirector.js    # Spawn scheduling, weighting, and capacity
│   └── tokenSystem.js      # Acorn creation, collection, and expiry
├── entities/
│   ├── animalAgent.js      # Wildlife state machine and movement
│   ├── animals.js          # Primitive animal models
│   └── feeders.js          # Primitive feeder and Birdbath models
└── ui/
    └── createSidebar.js    # Inventory, controls, balance, and checklist

tests/
├── unit/                   # Deterministic game-rule tests
└── e2e/                    # Browser interaction and smoke tests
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
