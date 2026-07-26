import { describe, expect, it, vi } from 'vitest';
import { acquireMaterialCache, createMaterial } from '../../src/scene/materials.js';

describe('shared material cache lifecycle', () => {
  it('disposes and clears shared materials when the final owner releases the cache', () => {
    const releaseFirstOwner = acquireMaterialCache();
    const releaseSecondOwner = acquireMaterialCache();
    const material = createMaterial(0x123456);
    const onDispose = vi.fn();
    material.addEventListener('dispose', onDispose);

    expect(createMaterial(0x123456)).toBe(material);

    releaseFirstOwner();
    expect(onDispose).not.toHaveBeenCalled();

    releaseFirstOwner();
    expect(onDispose).not.toHaveBeenCalled();

    releaseSecondOwner();
    expect(onDispose).toHaveBeenCalledTimes(1);

    const releaseNextOwner = acquireMaterialCache();
    const replacement = createMaterial(0x123456);
    expect(replacement).not.toBe(material);
    releaseNextOwner();
  });

  it('leaves unshared materials for their caller to dispose', () => {
    const releaseOwner = acquireMaterialCache();
    const sharedMaterial = createMaterial(0xabcdef);
    const unsharedMaterial = createMaterial(0xabcdef, { shared: false });
    const onSharedDispose = vi.fn();
    const onUnsharedDispose = vi.fn();
    sharedMaterial.addEventListener('dispose', onSharedDispose);
    unsharedMaterial.addEventListener('dispose', onUnsharedDispose);

    releaseOwner();

    expect(onSharedDispose).toHaveBeenCalledTimes(1);
    expect(onUnsharedDispose).not.toHaveBeenCalled();

    unsharedMaterial.dispose();
  });
});
