export const PALETTE = Object.freeze({
  grass: 0x8fbf5e, grassAlt: 0x85b455, soil: 0xc79a6b,
  fenceRail: 0xb5854f, fencePost: 0x96683a, sky: 0xffe3b3,
  hemisphereGround: 0x7a9a4b, sun: 0xffd9a0,
  robinBack: 0x858078, robinHead: 0x53534e, robinBreast: 0xd96f32,
  robinWing: 0x686862, robinTail: 0x3d403c, robinEyeRing: 0xe8dfc9,
  robinBeak: 0xe5a638, cardinal: 0xd83b32, cardinalDark: 0x9f2726,
  cardinalBelly: 0xeb5545, squirrel: 0xc2703e, chipmunk: 0xd9a05b,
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

export const BIRD_VARIANTS = Object.freeze({
  robin: Object.freeze({
    id: 'robin', name: 'Robin', speciesId: 'bird', weight: 3, tokenValue: 2, modelScale: 1,
  }),
  cardinal: Object.freeze({
    id: 'cardinal', name: 'Cardinal', speciesId: 'bird', weight: 1, tokenValue: 5, modelScale: 0.8,
  }),
});

export const INITIAL_STATE = Object.freeze({
  balance: 100,
  selectedItemId: 'birdFeeder',
  visitCounts: Object.freeze({ bird: 0, squirrel: 0, chipmunk: 0 }),
});
