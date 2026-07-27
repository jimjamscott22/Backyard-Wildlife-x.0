// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createSidebar, toSidebarViewModel } from '../../src/ui/createSidebar.js';
import { createGameState } from '../../src/systems/gameState.js';

const viewOf = (visitCounts) => toSidebarViewModel({
  balance: 30,
  selectedItemId: 'birdFeeder',
  placements: new Map(),
  visitCounts,
});

const entriesOf = (view) => view.guide.flatMap(({ entries }) => entries);
const entryOf = (view, id) => entriesOf(view).find((entry) => entry.id === id);

describe('sidebar view model', () => {
  it('marks selection and affordability', () => {
    const view = viewOf({ robin: 2 });
    expect(view.items.find(({ id }) => id === 'birdFeeder')).toMatchObject({ selected: true, affordable: true });
    expect(view.items.find(({ id }) => id === 'berryBush').affordable).toBe(false);
  });

  it('tracks bird variants as separate field guide entries', () => {
    const view = viewOf({ robin: 2, cardinal: 1 });
    expect(entryOf(view, 'robin')).toMatchObject({ name: 'Robin', count: 2, countLabel: '2', visited: true });
    expect(entryOf(view, 'cardinal')).toMatchObject({ name: 'Cardinal', count: 1, visited: true });
    // Every bird variant is its own entry rather than folding into a single "Bird" tally.
    expect(entriesOf(view).map(({ id }) => id)).toEqual([
      'robin', 'mourningDove', 'cardinal', 'blueJay', 'goldfinch', 'houseFinch',
      'chickadee', 'downyWoodpecker', 'hummingbird', 'squirrel', 'chipmunk',
    ]);
  });

  it('hides the name and count of anything not yet seen', () => {
    const view = viewOf({ robin: 1 });
    expect(entryOf(view, 'blueJay')).toMatchObject({ name: '???', countLabel: '—', visited: false });
    expect(entryOf(view, 'blueJay').hint).toBe('Not yet seen');
    // A discovered row names the feeder that draws it; an undiscovered one gives nothing away.
    expect(entryOf(view, 'robin').hint).toBe('Robin · Bird Feeder · 2 Acorns per token');
    expect(entryOf(view, 'hummingbird').hint).toBe('Not yet seen');
  });

  it('counts discovery progress across every entry', () => {
    expect(viewOf({})).toMatchObject({ discovered: 0, total: 11 });
    expect(viewOf({ robin: 3, squirrel: 1 })).toMatchObject({ discovered: 2, total: 11 });
  });

  it('labels only the groups that hold more than one entry', () => {
    const view = viewOf({});
    expect(view.guide.find(({ speciesId }) => speciesId === 'bird')).toMatchObject({ name: 'Birds', showLabel: true });
    expect(view.guide.find(({ speciesId }) => speciesId === 'squirrel').showLabel).toBe(false);
  });
});

function mount() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const state = createGameState();
  const calls = { zoom: [], toggle: 0 };
  let topDown = false;
  const sidebar = createSidebar({
    container,
    state,
    onZoom: (value) => calls.zoom.push(value),
    onToggleTopDown: () => { calls.toggle += 1; topDown = !topDown; return topDown; },
  });
  return { container, state, calls, sidebar };
}

const itemButton = (container, id) => container.querySelector(`button[data-item-id="${id}"]`);
const entryRow = (container, id) => container.querySelector(`li[data-entry-id="${id}"]`);
const rowText = (row) => [...row.querySelectorAll('span')].map((span) => span.textContent);

describe('sidebar DOM wiring', () => {
  it('disables unaffordable item buttons and enables affordable ones', () => {
    const { container, state } = mount();
    // 100 - Berry Bush (35) - Peanut Platform (40) = 25 Acorns left.
    state.placeItem('0:0', 'berryBush', {});
    state.placeItem('0:1', 'peanutPlatform', {});

    expect(itemButton(container, 'birdFeeder').disabled).toBe(false); // costs 25
    expect(itemButton(container, 'berryBush').disabled).toBe(true); // costs 35
    expect(itemButton(container, 'birdbath').disabled).toBe(true); // costs 50
  });

  it('reflects the selected item via aria-pressed and a class', () => {
    const { container, state } = mount();
    state.selectItem('berryBush');

    const selected = itemButton(container, 'berryBush');
    const other = itemButton(container, 'birdFeeder');
    expect(selected.getAttribute('aria-pressed')).toBe('true');
    expect(selected.classList.contains('is-selected')).toBe(true);
    expect(other.getAttribute('aria-pressed')).toBe('false');
  });

  it('selects an item when its button is clicked', () => {
    const { container, state } = mount();
    itemButton(container, 'peanutPlatform').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(state.getState().selectedItemId).toBe('peanutPlatform');
  });

  it('reveals a field guide entry once its variant has visited', () => {
    const { container, state } = mount();
    expect(rowText(entryRow(container, 'cardinal'))).toEqual(['???', '—']);
    expect(entryRow(container, 'cardinal').classList.contains('is-visited')).toBe(false);

    state.recordVisit('bird', 'cardinal');

    const row = entryRow(container, 'cardinal');
    expect(row.classList.contains('is-visited')).toBe(true);
    expect(rowText(row)).toEqual(['Cardinal', '1']);
    // Sightings of one variant must not reveal any of the others.
    expect(rowText(entryRow(container, 'robin'))).toEqual(['???', '—']);
  });

  it('nests bird variants under a group label and leaves lone species unnested', () => {
    const { container } = mount();
    expect(container.querySelector('li.checklist-group').textContent).toBe('Birds');
    expect(entryRow(container, 'blueJay').classList.contains('is-nested')).toBe(true);
    expect(entryRow(container, 'squirrel').classList.contains('is-nested')).toBe(false);
  });

  it('shows discovery progress in the field guide heading', () => {
    const { container, state } = mount();
    const title = container.querySelector('[data-testid="guide-title"]');
    expect(title.textContent).toBe('Field guide · 0/11');

    state.recordVisit('squirrel');
    expect(title.textContent).toBe('Field guide · 1/11');

    // A repeat sighting raises the count without changing how many entries are discovered.
    state.recordVisit('squirrel');
    expect(title.textContent).toBe('Field guide · 1/11');
    expect(rowText(entryRow(container, 'squirrel'))).toEqual(['Squirrel', '2']);
  });

  it('toggles the top-down button label and notifies on click', () => {
    const { container, calls } = mount();
    const button = container.querySelector('.control-button');
    expect(button.textContent).toBe('Top-down view');

    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(calls.toggle).toBe(1);
    expect(button.textContent).toBe('Return to isometric view');
    expect(button.getAttribute('aria-label')).toBe('Return to isometric view');

    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(button.textContent).toBe('Top-down view');
  });

  it('explains how acorns are earned', () => {
    const { container } = mount();
    const hint = container.querySelector('[data-testid="collection-hint"]');
    expect(hint.textContent).toContain('Click the acorns');
  });

  it('forwards the zoom slider value as a number', () => {
    const { container, calls } = mount();
    const slider = container.querySelector('.zoom-slider');
    slider.value = '1.5';
    slider.dispatchEvent(new window.Event('input', { bubbles: true }));
    expect(calls.zoom).toEqual([1.5]);
  });
});
