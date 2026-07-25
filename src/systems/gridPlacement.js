import * as THREE from 'three';
import { ITEMS, PALETTE } from '../constants.js';
import { createFeeder } from '../entities/feeders.js';
import { createMaterial } from '../scene/materials.js';

export function getPlacementValidity({ tileKey, selectedItemId, balance, placements }) {
  if (!selectedItemId) return 'unselected';
  if (placements.has(tileKey)) return 'occupied';
  if (balance < ITEMS[selectedItemId].cost) return 'unaffordable';
  return 'valid';
}

// Pointer events default `button` to 0 (primary). A right- or middle-click must never spend Acorns.
const isPrimaryButton = (event) => (event.button ?? 0) === 0;

function pointerToNdc(event, domElement) {
  const rect = domElement.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
  };
}

export function createGridPlacement({ scene, camera, domElement, tiles, state, cameraController, wasPointerConsumed = () => false }) {
  const raycaster = new THREE.Raycaster();
  const tileMeshes = tiles.map((tile) => tile.mesh);

  // The preview mesh mutates its own material's color and opacity every frame, so it must not
  // share a cached material instance — otherwise any other mesh requesting the same
  // (color, transparent, opacity) tuple would inherit the preview's last-set state.
  const previewMaterial = createMaterial(PALETTE.hover, { transparent: true, opacity: 0.35, shared: false });
  const preview = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.04, 0.94), previewMaterial);
  preview.visible = false;
  scene.add(preview);

  let lastPointer = null;

  function findHoveredTile(ndc) {
    raycaster.setFromCamera(ndc, camera);
    const intersections = raycaster.intersectObjects(tileMeshes, false);
    if (intersections.length === 0) return null;
    const tileKey = intersections[0].object.userData.tileKey;
    return tiles.find((tile) => tile.key === tileKey) ?? null;
  }

  function refreshPreview() {
    const snapshot = state.getState();
    if (!lastPointer) {
      preview.visible = false;
      return;
    }
    const tile = findHoveredTile(lastPointer);
    if (!tile) {
      preview.visible = false;
      return;
    }
    const validity = getPlacementValidity({
      tileKey: tile.key,
      selectedItemId: snapshot.selectedItemId,
      balance: snapshot.balance,
      placements: snapshot.placements,
    });

    if (validity === 'unselected') {
      preview.visible = false;
      return;
    }

    preview.visible = true;
    preview.position.copy(tile.center);
    if (validity === 'valid') {
      preview.material.color.set(PALETTE.hover);
      preview.material.opacity = 0.35;
    } else {
      preview.material.color.set(PALETTE.invalid);
      preview.material.opacity = 0.45;
    }
  }

  function onPointerMove(event) {
    lastPointer = pointerToNdc(event, domElement);
    refreshPreview();
  }

  function onPointerLeave() {
    // Without this the preview stays frozen on the last hovered tile once the pointer moves off the
    // canvas — onto the sidebar, say — and reads as a live hover the player no longer controls.
    lastPointer = null;
    preview.visible = false;
  }

  function onPointerUp(event) {
    if (!isPrimaryButton(event)) return;
    if (wasPointerConsumed(event)) return;
    if (cameraController.consumeWasDrag()) return;

    const ndc = pointerToNdc(event, domElement);
    const tile = findHoveredTile(ndc);
    if (!tile) return;

    const snapshot = state.getState();
    const validity = getPlacementValidity({
      tileKey: tile.key,
      selectedItemId: snapshot.selectedItemId,
      balance: snapshot.balance,
      placements: snapshot.placements,
    });
    if (validity !== 'valid') return;

    const feeder = createFeeder(snapshot.selectedItemId);
    feeder.position.copy(tile.center);
    if (state.placeItem(tile.key, snapshot.selectedItemId, feeder)) {
      scene.add(feeder);
    }
    refreshPreview();
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      state.selectItem(null);
      preview.visible = false;
    }
  }

  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerleave', onPointerLeave);
  domElement.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  const unsubscribe = state.subscribe(refreshPreview);

  return {
    update: refreshPreview,
    clearPreview() {
      preview.visible = false;
    },
    destroy() {
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerleave', onPointerLeave);
      domElement.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      unsubscribe();
      scene.remove(preview);
      preview.geometry.dispose();
      previewMaterial.dispose();
    },
  };
}
