import * as THREE from 'three';
const cache = new Map();

function buildMaterial(color, transparent, opacity) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, transparent, opacity, depthWrite: !transparent });
}

export function createMaterial(color, { transparent = false, opacity = 1, shared = true } = {}) {
  if (!shared) return buildMaterial(color, transparent, opacity);
  const key = `${color}:${transparent}:${opacity}`;
  if (!cache.has(key)) {
    cache.set(key, buildMaterial(color, transparent, opacity));
  }
  return cache.get(key);
}
