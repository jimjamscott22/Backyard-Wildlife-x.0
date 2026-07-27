import { guideEntryId, INITIAL_STATE, ITEMS, SPECIES } from '../constants.js';
import { credit, spend } from './economy.js';

export function createGameState() {
  let balance = INITIAL_STATE.balance;
  let selectedItemId = INITIAL_STATE.selectedItemId;
  const placements = new Map();
  const visitCounts = { ...INITIAL_STATE.visitCounts };
  const listeners = new Set();
  const snapshot = () => ({ balance, selectedItemId, placements: new Map(placements), visitCounts: { ...visitCounts } });
  const notify = () => listeners.forEach((listener) => listener(snapshot()));

  return {
    getState: snapshot,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    selectItem(itemId) {
      if (itemId !== null && !ITEMS[itemId]) throw new Error(`Unknown item: ${itemId}`);
      selectedItemId = itemId; notify();
    },
    placeItem(tileKey, itemId, object3d) {
      const item = ITEMS[itemId];
      if (!item || placements.has(tileKey) || balance < item.cost) return false;
      balance = spend(balance, item.cost);
      placements.set(tileKey, { tileKey, itemId, object3d });
      notify();
      return true;
    },
    creditAcorns(amount) { balance = credit(balance, amount); notify(); },
    // Recorded against the field guide entry, not the species: a Cardinal counts as a Cardinal.
    // Species with named variants therefore require one, since they have no entry of their own.
    recordVisit(speciesId, variantId = null) {
      if (!SPECIES[speciesId]) throw new Error(`Unknown species: ${speciesId}`);
      const entryId = guideEntryId(speciesId, variantId);
      if (!(entryId in visitCounts)) throw new Error(`Unknown field guide entry: ${entryId}`);
      visitCounts[entryId] += 1; notify();
    },
  };
}
