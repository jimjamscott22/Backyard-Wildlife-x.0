import * as THREE from 'three';
const cache = new Map();
let activeCacheOwners = 0;

function buildMaterial(color, transparent, opacity) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, transparent, opacity, depthWrite: !transparent });
}

function disposeCachedMaterials() {
  for (const material of cache.values()) material.dispose();
  cache.clear();
}

export function acquireMaterialCache() {
  activeCacheOwners += 1;
  let released = false;

  return function releaseMaterialCache() {
    if (released) return;
    released = true;
    activeCacheOwners -= 1;
    if (activeCacheOwners === 0) disposeCachedMaterials();
  };
}

export function createMaterial(color, { transparent = false, opacity = 1, shared = true } = {}) {
  if (!shared) return buildMaterial(color, transparent, opacity);
  const key = `${color}:${transparent}:${opacity}`;
  if (!cache.has(key)) {
    cache.set(key, buildMaterial(color, transparent, opacity));
  }
  return cache.get(key);
}
