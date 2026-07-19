import * as THREE from 'three';
import { PALETTE } from '../constants.js';

const FRUSTUM_HEIGHT = 11;

function getOrthographicBounds(width, height, frustumHeight = FRUSTUM_HEIGHT) {
  const halfHeight = frustumHeight / 2;
  const halfWidth = halfHeight * (width / Math.max(height, 1));
  return { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight };
}

function showWebglError(canvasRegion, error) {
  console.error('Backyard Wildlife Sanctuary failed to start the WebGL renderer.', error);
  const message = document.createElement('div');
  message.className = 'webgl-error';
  message.textContent = 'Backyard Wildlife Sanctuary needs WebGL to run.';
  canvasRegion.replaceChildren(message);
}

export function createScene(canvasRegion) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch (error) {
    showWebglError(canvasRegion, error);
    throw error;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasRegion.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky);
  scene.fog = new THREE.Fog(PALETTE.sky);

  const hemisphereLight = new THREE.HemisphereLight(PALETTE.sky, PALETTE.hemisphereGround, 0.6);
  scene.add(hemisphereLight);

  const directionalLight = new THREE.DirectionalLight(PALETTE.sun, 1.2);
  directionalLight.position.set(8, 12, 6);
  directionalLight.castShadow = true;
  scene.add(directionalLight);

  const bounds = getOrthographicBounds(canvasRegion.clientWidth || 1, canvasRegion.clientHeight || 1);
  const camera = new THREE.OrthographicCamera(bounds.left, bounds.right, bounds.top, bounds.bottom, 0.1, 100);
  camera.position.set(12, 14, 12);
  camera.lookAt(0, 0, 0);
  camera.zoom = 1;
  camera.updateProjectionMatrix();

  function resize() {
    const width = canvasRegion.clientWidth || 1;
    const height = canvasRegion.clientHeight || 1;
    const next = getOrthographicBounds(width, height);
    camera.left = next.left;
    camera.right = next.right;
    camera.top = next.top;
    camera.bottom = next.bottom;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function destroy() {
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  }

  return { scene, camera, renderer, resize, destroy };
}
