import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const DRAG_THRESHOLD_PX = 5;
const TOP_DOWN_POSITION = new THREE.Vector3(0, 18, 0.001);
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 1.8;

export function getOrthographicBounds(width, height, frustumHeight = 11) {
  const halfHeight = frustumHeight / 2;
  const halfWidth = halfHeight * (width / Math.max(height, 1));
  return { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight };
}

export function createCameraController({ camera, domElement }) {
  const controls = new OrbitControls(camera, domElement);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.1;

  const initialSpherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  controls.minPolarAngle = initialSpherical.phi;
  controls.maxPolarAngle = initialSpherical.phi;
  controls.update();

  let wasDrag = false;
  let dragStart = null;
  let isTopDown = false;
  let storedPosition = null;

  const onPointerDown = (event) => {
    dragStart = { x: event.clientX, y: event.clientY };
    wasDrag = false;
  };

  const onPointerMove = (event) => {
    if (!dragStart) return;
    const dx = event.clientX - dragStart.x;
    const dy = event.clientY - dragStart.y;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) wasDrag = true;
  };

  const onPointerUp = () => {
    dragStart = null;
  };

  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerup', onPointerUp);

  return {
    update() {
      // OrbitControls damping is advanced from the single authoritative game loop rather than a
      // private RAF loop, so the camera stays in lock-step with rendering and there is exactly one
      // animation frame to cancel on teardown. Skipped in top-down mode so the manually-set
      // overhead position is not overwritten each frame.
      if (!isTopDown) controls.update();
    },
    setZoom(value) {
      camera.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
      camera.updateProjectionMatrix();
    },
    toggleTopDown() {
      if (isTopDown) {
        camera.position.copy(storedPosition);
        camera.lookAt(0, 0, 0);
        controls.enabled = true;
        controls.update();
        storedPosition = null;
      } else {
        storedPosition = camera.position.clone();
        camera.position.copy(TOP_DOWN_POSITION);
        camera.lookAt(0, 0, 0);
        controls.enabled = false;
      }
      isTopDown = !isTopDown;
      return isTopDown;
    },
    consumeWasDrag() {
      const value = wasDrag;
      wasDrag = false;
      return value;
    },
    // Non-consuming read for listeners that run before the placement handler. They must not clear
    // the flag, or the placement handler behind them would treat the same drag as a fresh click.
    wasDragged: () => wasDrag,
    destroy() {
      domElement.removeEventListener('pointerdown', onPointerDown);
      domElement.removeEventListener('pointermove', onPointerMove);
      domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
    },
  };
}
