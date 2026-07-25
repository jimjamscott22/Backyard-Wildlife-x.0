// Placed feeders are static once built, so nothing in the game loop touched them. Items that want
// motion expose `userData.animate(elapsed)`; this walks the placements each frame and calls it where
// present, leaving every other item alone.
export function createFeederAnimator({ state }) {
  let elapsed = 0;

  function update(delta) {
    elapsed += delta;
    for (const placement of state.getState().placements.values()) {
      placement.object3d?.userData?.animate?.(elapsed);
    }
  }

  return { update };
}
