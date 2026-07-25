import { ITEMS, SPECIES } from '../constants.js';

export function toSidebarViewModel(snapshot) {
  return {
    balance: snapshot.balance,
    items: Object.values(ITEMS).map((item) => ({
      ...item,
      selected: snapshot.selectedItemId === item.id,
      affordable: snapshot.balance >= item.cost,
    })),
    species: Object.values(SPECIES).map((species) => ({
      ...species,
      count: snapshot.visitCounts[species.id],
      visited: snapshot.visitCounts[species.id] > 0,
    })),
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
  checklistTitle.textContent = 'Species checklist';
  const checklist = document.createElement('ul');
  checklist.className = 'checklist';
  checklist.setAttribute('aria-live', 'polite');
  const checklistRows = new Map();
  for (const species of Object.values(SPECIES)) {
    const row = document.createElement('li');
    row.className = 'checklist-row';
    row.dataset.speciesId = species.id;
    const name = document.createElement('span');
    name.textContent = species.name;
    const count = document.createElement('span');
    row.append(name, count);
    checklist.appendChild(row);
    checklistRows.set(species.id, { row, count });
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

    for (const species of view.species) {
      const { row, count } = checklistRows.get(species.id);
      count.textContent = String(species.count);
      row.classList.toggle('is-visited', species.visited);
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
