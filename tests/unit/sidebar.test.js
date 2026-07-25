// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createSidebar, toSidebarViewModel } from '../../src/ui/createSidebar.js';
import { createGameState } from '../../src/systems/gameState.js';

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
const speciesRow = (container, id) => container.querySelector(`li[data-species-id="${id}"]`);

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

  it('check-marks a species once it has visited', () => {
    const { container, state } = mount();
    expect(speciesRow(container, 'bird').classList.contains('is-visited')).toBe(false);

    state.recordVisit('bird');

    const row = speciesRow(container, 'bird');
    expect(row.classList.contains('is-visited')).toBe(true);
    expect(row.querySelectorAll('span')[1].textContent).toBe('1');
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
