import { GUIDE_GROUPS, ITEMS } from '../constants.js';

// Undiscovered entries stay anonymous so the guide reads as something to fill in rather than as a
// list of names the player has never seen.
const UNDISCOVERED_NAME = '???';
const UNDISCOVERED_COUNT = '—';

export function toSidebarViewModel(snapshot) {
  const guide = GUIDE_GROUPS.map((group) => {
    const entries = group.entries.map((entry) => {
      const count = snapshot.visitCounts[entry.id] ?? 0;
      const visited = count > 0;
      return {
        id: entry.id,
        name: visited ? entry.name : UNDISCOVERED_NAME,
        countLabel: visited ? String(count) : UNDISCOVERED_COUNT,
        // Naming the feeder on a discovered row teaches which item draws which visitor, without
        // spoiling the ones still to find.
        hint: visited ? `${entry.name} · ${entry.itemName} · ${entry.tokenValue} Acorns per token` : 'Not yet seen',
        count,
        visited,
      };
    });
    // A group of one is its own species, so its name would only repeat the row beneath it.
    return { speciesId: group.speciesId, name: group.name, showLabel: entries.length > 1, entries };
  });
  const entries = guide.flatMap(({ entries: groupEntries }) => groupEntries);

  return {
    balance: snapshot.balance,
    items: Object.values(ITEMS).map((item) => ({
      ...item,
      selected: snapshot.selectedItemId === item.id,
      affordable: snapshot.balance >= item.cost,
    })),
    guide,
    discovered: entries.filter(({ visited }) => visited).length,
    total: entries.length,
  };
}

const TOP_DOWN_LABEL = 'Top-down view';
const ISOMETRIC_LABEL = 'Return to isometric view';

export function createSidebar({ container, state, onZoom, onToggleTopDown }) {
  const panel = document.createElement('div');
  panel.className = 'sidebar-panel';

  const title = document.createElement('h1');
  title.textContent = 'Backyard Wildlife Sanctuary';

  const balanceDisplay = document.createElement('p');
  balanceDisplay.className = 'balance-display';
  balanceDisplay.setAttribute('aria-live', 'polite');
  const balanceLabel = document.createElement('span');
  balanceLabel.textContent = 'Acorns: ';
  const balanceValue = document.createElement('span');
  balanceValue.dataset.testid = 'acorn-balance';
  balanceDisplay.append(balanceLabel, balanceValue);

  const collectionHint = document.createElement('p');
  collectionHint.className = 'collection-hint';
  collectionHint.dataset.testid = 'collection-hint';
  collectionHint.textContent = 'Click the acorns that appear above visiting animals to collect them.';

  const itemList = document.createElement('div');
  itemList.className = 'item-list';
  const itemButtons = new Map();
  for (const item of Object.values(ITEMS)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'item-button';
    button.dataset.itemId = item.id;
    button.addEventListener('click', () => {
      state.selectItem(item.id);
    });
    itemList.appendChild(button);
    itemButtons.set(item.id, button);
  }

  const cameraControls = document.createElement('div');
  cameraControls.className = 'camera-controls';

  const zoomLabel = document.createElement('label');
  zoomLabel.textContent = 'Zoom';
  zoomLabel.htmlFor = 'zoom-slider';
  const zoomSlider = document.createElement('input');
  zoomSlider.type = 'range';
  zoomSlider.id = 'zoom-slider';
  zoomSlider.className = 'zoom-slider';
  zoomSlider.min = '0.75';
  zoomSlider.max = '1.8';
  zoomSlider.step = '0.05';
  zoomSlider.value = '1';
  zoomSlider.addEventListener('input', () => {
    onZoom(Number(zoomSlider.value));
  });

  const topDownButton = document.createElement('button');
  topDownButton.type = 'button';
  topDownButton.className = 'control-button';
  topDownButton.textContent = TOP_DOWN_LABEL;
  topDownButton.setAttribute('aria-label', TOP_DOWN_LABEL);
  topDownButton.addEventListener('click', () => {
    const isTopDown = onToggleTopDown();
    const label = isTopDown ? ISOMETRIC_LABEL : TOP_DOWN_LABEL;
    topDownButton.textContent = label;
    topDownButton.setAttribute('aria-label', label);
  });

  cameraControls.append(zoomLabel, zoomSlider, topDownButton);

  const checklistTitle = document.createElement('h2');
  checklistTitle.dataset.testid = 'guide-title';
  const checklist = document.createElement('ul');
  checklist.className = 'checklist';
  checklist.setAttribute('aria-live', 'polite');
  const checklistRows = new Map();
  // The guide's shape is fixed for the session, so rows are built once and only their text and
  // classes change on each render.
  for (const group of toSidebarViewModel(state.getState()).guide) {
    if (group.showLabel) {
      const label = document.createElement('li');
      label.className = 'checklist-group';
      label.dataset.speciesId = group.speciesId;
      label.textContent = group.name;
      checklist.appendChild(label);
    }
    for (const entry of group.entries) {
      const row = document.createElement('li');
      row.className = 'checklist-row';
      row.classList.toggle('is-nested', group.showLabel);
      row.dataset.entryId = entry.id;
      const name = document.createElement('span');
      const count = document.createElement('span');
      count.className = 'checklist-count';
      row.append(name, count);
      checklist.appendChild(row);
      checklistRows.set(entry.id, { row, name, count });
    }
  }

  panel.append(title, balanceDisplay, collectionHint, itemList, cameraControls, checklistTitle, checklist);
  container.appendChild(panel);

  const stopPropagation = (event) => event.stopPropagation();
  panel.addEventListener('pointerdown', stopPropagation);
  panel.addEventListener('pointerup', stopPropagation);

  function render(snapshot) {
    const view = toSidebarViewModel(snapshot);
    balanceValue.textContent = String(view.balance);

    for (const item of view.items) {
      const button = itemButtons.get(item.id);
      button.textContent = `${item.name} · ${item.cost} Acorns`;
      button.disabled = !item.affordable;
      button.setAttribute('aria-pressed', String(item.selected));
      button.classList.toggle('is-selected', item.selected);
    }

    checklistTitle.textContent = `Field guide · ${view.discovered}/${view.total}`;

    for (const entry of view.guide.flatMap((group) => group.entries)) {
      const { row, name, count } = checklistRows.get(entry.id);
      name.textContent = entry.name;
      count.textContent = entry.countLabel;
      row.title = entry.hint;
      row.classList.toggle('is-visited', entry.visited);
    }
  }

  render(state.getState());
  const unsubscribe = state.subscribe(render);

  return {
    destroy() {
      unsubscribe();
      panel.removeEventListener('pointerdown', stopPropagation);
      panel.removeEventListener('pointerup', stopPropagation);
      panel.remove();
    },
  };
}
