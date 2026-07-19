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
