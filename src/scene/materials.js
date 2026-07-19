import * as THREE from 'three';
const cache = new Map();

export function createMaterial(color, { transparent = false, opacity = 1 } = {}) {
  const key = `${color}:${transparent}:${opacity}`;
  if (!cache.has(key)) {
    cache.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, transparent, opacity, depthWrite: !transparent }));
  }
  return cache.get(key);
}
