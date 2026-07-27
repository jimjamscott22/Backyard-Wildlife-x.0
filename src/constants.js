export const PALETTE = Object.freeze({
  grass: 0x8fbf5e, grassAlt: 0x85b455, soil: 0xc79a6b,
  fenceRail: 0xb5854f, fencePost: 0x96683a, sky: 0xffe3b3,
  hemisphereGround: 0x7a9a4b, sun: 0xffd9a0,
  robinBack: 0x858078, robinHead: 0x53534e, robinBreast: 0xd96f32,
  robinWing: 0x686862, robinTail: 0x3d403c, robinEyeRing: 0xe8dfc9,
  robinBeak: 0xe5a638, cardinal: 0xd83b32, cardinalDark: 0x9f2726,
  cardinalBelly: 0xeb5545,
  // The one cool hue in an otherwise warm palette, muted toward slate so the jay reads as sitting in
  // the same afternoon light as everything else rather than punching a hole in the frame.
  blueJay: 0x6f9bc9, blueJayDark: 0x4c749f, blueJayBelly: 0xeae3d2,
  dove: 0xc3ac90, doveWing: 0xa08b71, doveBelly: 0xded0b8,
  doveBeak: 0x4a4038, doveLeg: 0xb07a6d,
  goldfinch: 0xe8c93f, goldfinchDark: 0x2b2620, goldfinchBelly: 0xf6e8b0,
  houseFinch: 0xa8724a, houseFinchRed: 0xcf4a3c, houseFinchBelly: 0xe0cdb4,
  // Cooler than the suet block it stands next to, or the two merge into one tan mass.
  chickadee: 0xa3a29b, chickadeeCap: 0x2f2b26, chickadeeBelly: 0xf2ead9,
  woodpecker: 0xf0e8da, woodpeckerDark: 0x332e28, woodpeckerNape: 0xcc3b32,
  // Iridescent green reads as near-black in shadow, so the hummingbird is kept light enough to hold
  // its colour while hovering over the lawn.
  hummingbird: 0x4f9c72, hummingbirdThroat: 0xc2354a, hummingbirdBelly: 0xe8e2d0,
  nyjerMesh: 0x4a4f42, nyjerSeed: 0x2e2a24, suetBlock: 0xd9c08f, suetCage: 0x6f6459,
  nectarGlass: 0xf6e0c8, nectarCap: 0xd44a3f, nectarPort: 0xf2c53d,
  squirrel: 0xc2703e, chipmunk: 0xd9a05b,
  chipmunkStripe: 0xfff0cf, berry: 0xf2a65a, water: 0x6ba8d9,
  panel: 0xfff6e5, text: 0x6b4e2e,
  acorn: 0xc9762f, black: 0x1f1912, hover: 0xffffff, invalid: 0xd9534f,
  // Lighter and warmer than the mown lawn so the ground beyond the fence reads as sunlit distance
  // and stays in key with the warm palette instead of walling the frame with saturated green.
  outerGround: 0xa3bd6b, treeTrunk: 0x8a6236, treeCanopy: 0x5f8f43,
  treeCanopyAlt: 0x6fa04d, tuft: 0x7cae4f, tuftAlt: 0x93c268,
  // Near-white so butterflies read as cabbage whites rather than being mistaken for the gold and
  // rust falling leaves they share the air with.
  glow: 0xffdca8, butterflyWing: 0xfff3e2, butterflyBody: 0x5a4632,
  leafGold: 0xd9a04a, leafRust: 0xb9663a, leafGreen: 0x8fae4f,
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

// Listed cheapest first, which is also the order the sidebar shows them and roughly the order a
// player can afford them. The three specialist bird feeders exist to give Acorns somewhere to go
// once the starting catalog is bought out, and each one unlocks visitors nothing else attracts.
export const ITEMS = Object.freeze({
  birdFeeder: Object.freeze({ id: 'birdFeeder', name: 'Bird Feeder', cost: 25, kind: 'attractor', speciesId: 'bird' }),
  berryBush: Object.freeze({ id: 'berryBush', name: 'Berry Bush', cost: 35, kind: 'attractor', speciesId: 'chipmunk' }),
  peanutPlatform: Object.freeze({ id: 'peanutPlatform', name: 'Peanut Platform', cost: 40, kind: 'attractor', speciesId: 'squirrel' }),
  birdbath: Object.freeze({ id: 'birdbath', name: 'Birdbath', cost: 50, kind: 'booster', speciesId: null }),
  nyjerSock: Object.freeze({ id: 'nyjerSock', name: 'Nyjer Sock', cost: 65, kind: 'attractor', speciesId: 'bird' }),
  suetCage: Object.freeze({ id: 'suetCage', name: 'Suet Cage', cost: 80, kind: 'attractor', speciesId: 'bird' }),
  nectarFeeder: Object.freeze({ id: 'nectarFeeder', name: 'Nectar Feeder', cost: 120, kind: 'attractor', speciesId: 'bird' }),
});

// A species may be attracted by several items. Bird variants are then keyed to the specific feeder
// that draws them, so which feeders a player owns decides which birds they can ever see.
export const SPECIES = Object.freeze({
  bird: Object.freeze({
    id: 'bird', name: 'Bird', speed: 3.5, tokenValue: 2,
    itemIds: Object.freeze(['birdFeeder', 'nyjerSock', 'suetCage', 'nectarFeeder']),
  }),
  squirrel: Object.freeze({
    id: 'squirrel', name: 'Squirrel', speed: 2.5, tokenValue: 3, itemIds: Object.freeze(['peanutPlatform']),
  }),
  chipmunk: Object.freeze({
    id: 'chipmunk', name: 'Chipmunk', speed: 3, tokenValue: 4, itemIds: Object.freeze(['berryBush']),
  }),
});

// How a variant crosses the yard. `fly` cruises high and descends onto the feeder, `walk` never
// leaves the ground, and `hover` holds station in the air instead of perching to feed.
export const FLIGHT = Object.freeze({ fly: 'fly', walk: 'walk', hover: 'hover' });

// Grouped by the feeder that draws them, and within each feeder ordered common to rare — which is
// both the field guide's display order and the cumulative order of the weighted spawn roll. Weights
// are only ever compared against others on the same feeder.
export const BIRD_VARIANTS = Object.freeze({
  robin: Object.freeze({
    id: 'robin', name: 'Robin', speciesId: 'bird', itemId: 'birdFeeder',
    weight: 3, tokenValue: 2, modelScale: 1, flight: FLIGHT.fly, speedMultiplier: 1,
  }),
  mourningDove: Object.freeze({
    id: 'mourningDove', name: 'Mourning Dove', speciesId: 'bird', itemId: 'birdFeeder',
    // The only bird that walks in. Bigger and markedly slower than the others, which is what sells
    // the difference from across the yard.
    weight: 2, tokenValue: 3, modelScale: 1.05, flight: FLIGHT.walk, speedMultiplier: 0.55,
  }),
  cardinal: Object.freeze({
    id: 'cardinal', name: 'Cardinal', speciesId: 'bird', itemId: 'birdFeeder',
    weight: 1, tokenValue: 5, modelScale: 0.8, flight: FLIGHT.fly, speedMultiplier: 1,
  }),
  blueJay: Object.freeze({
    id: 'blueJay', name: 'Blue Jay', speciesId: 'bird', itemId: 'birdFeeder',
    weight: 1, tokenValue: 6, modelScale: 0.95, flight: FLIGHT.fly, speedMultiplier: 1.1,
  }),
  goldfinch: Object.freeze({
    id: 'goldfinch', name: 'Goldfinch', speciesId: 'bird', itemId: 'nyjerSock',
    weight: 3, tokenValue: 4, modelScale: 0.8, flight: FLIGHT.fly, speedMultiplier: 1.05,
  }),
  houseFinch: Object.freeze({
    id: 'houseFinch', name: 'House Finch', speciesId: 'bird', itemId: 'nyjerSock',
    weight: 2, tokenValue: 5, modelScale: 0.85, flight: FLIGHT.fly, speedMultiplier: 1,
  }),
  chickadee: Object.freeze({
    id: 'chickadee', name: 'Chickadee', speciesId: 'bird', itemId: 'suetCage',
    weight: 3, tokenValue: 4, modelScale: 0.75, flight: FLIGHT.fly, speedMultiplier: 1.15,
  }),
  downyWoodpecker: Object.freeze({
    id: 'downyWoodpecker', name: 'Downy Woodpecker', speciesId: 'bird', itemId: 'suetCage',
    weight: 1, tokenValue: 9, modelScale: 1, flight: FLIGHT.fly, speedMultiplier: 0.95,
  }),
  hummingbird: Object.freeze({
    id: 'hummingbird', name: 'Hummingbird', speciesId: 'bird', itemId: 'nectarFeeder',
    // The only variant its feeder draws, so the most expensive purchase in the game is a certainty
    // rather than another roll. It is also the only one that feeds without landing.
    weight: 1, tokenValue: 15, modelScale: 0.55, flight: FLIGHT.hover, speedMultiplier: 1.6,
  }),
});

const variantsOf = (speciesId) => Object.values(BIRD_VARIANTS).filter((variant) => variant.speciesId === speciesId);

// The field guide groups every discoverable animal under its species. Birds are tracked by named
// variant; a species without variants is its own single entry. Visit counts are keyed by entry id,
// so a Cardinal sighting is recorded as a Cardinal rather than disappearing into a "Bird" tally.
export const GUIDE_GROUPS = Object.freeze(Object.values(SPECIES).map((species) => {
  const variants = variantsOf(species.id);
  const entries = variants.length > 0
    ? variants.map(({ id, name, tokenValue, itemId }) => ({ id, name, tokenValue, itemName: ITEMS[itemId].name }))
    : [{
      id: species.id, name: species.name, tokenValue: species.tokenValue,
      itemName: ITEMS[species.itemIds[0]].name,
    }];
  return Object.freeze({
    speciesId: species.id,
    name: `${species.name}s`,
    entries: Object.freeze(entries.map((entry) => Object.freeze(entry))),
  });
}));

export const GUIDE_ENTRY_IDS = Object.freeze(GUIDE_GROUPS.flatMap(({ entries }) => entries.map(({ id }) => id)));

export const guideEntryId = (speciesId, variantId = null) => variantId ?? speciesId;

export const INITIAL_STATE = Object.freeze({
  balance: 100,
  selectedItemId: 'birdFeeder',
  visitCounts: Object.freeze(Object.fromEntries(GUIDE_ENTRY_IDS.map((id) => [id, 0]))),
});
