import * as THREE from 'three';
import { PALETTE } from '../constants.js';
import { getOrthographicBounds } from './cameraController.js';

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
  // PCFSoftShadowMap is deprecated in three 0.185 and silently falls back to this, so it is named
  // directly to keep the console clean.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Filmic tone mapping gives the flat Lambert palette a gentler highlight roll-off; without it the
  // lit faces of the low-poly geometry clip to near-white.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvasRegion.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.sky);
  // Near/far are required: THREE.Fog defaults to (1, 1000), which leaves the scene untouched at this
  // scale. Under an orthographic camera the yard and the ground beyond the fence occupy the same
  // 15-29 unit depth range, so fog cannot single out the distance: anything that hazes the
  // surroundings hazes the lawn with it. Hence a gentle gradient that starts just past the near edge
  // of the yard and only warms the far corners.
  scene.fog = new THREE.Fog(PALETTE.sky, 20, 42);

  const hemisphereLight = new THREE.HemisphereLight(PALETTE.sky, PALETTE.hemisphereGround, 0.6);
  scene.add(hemisphereLight);

  const directionalLight = new THREE.DirectionalLight(PALETTE.sun, 1.2);
  directionalLight.position.set(8, 12, 6);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.set(2048, 2048);
  // The default shadow frustum is far larger than the yard, which wastes resolution and blurs the
  // fence shadows. Frame it to the yard plus the nearest surroundings.
  directionalLight.shadow.camera.left = -14;
  directionalLight.shadow.camera.right = 14;
  directionalLight.shadow.camera.top = 14;
  directionalLight.shadow.camera.bottom = -14;
  directionalLight.shadow.camera.near = 1;
  directionalLight.shadow.camera.far = 40;
  directionalLight.shadow.normalBias = 0.02;
  directionalLight.shadow.camera.updateProjectionMatrix();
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
