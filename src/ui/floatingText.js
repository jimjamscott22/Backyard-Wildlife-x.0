const LIFETIME_MS = 800;

// Screen-space position of a world point, in pixels relative to the canvas top-left.
export function projectToScreen(worldPosition, camera, rect) {
  const ndc = worldPosition.clone().project(camera);
  return {
    x: ((ndc.x + 1) / 2) * rect.width,
    y: ((1 - ndc.y) / 2) * rect.height,
  };
}

export function createFloatingTextLayer({ container, camera, domElement }) {
  const layer = document.createElement('div');
  layer.className = 'floating-text-layer';
  container.appendChild(layer);

  const timers = new Set();

  function spawn(worldPosition, text) {
    const { x, y } = projectToScreen(worldPosition, camera, domElement.getBoundingClientRect());
    const element = document.createElement('div');
    element.className = 'floating-text';
    element.textContent = text;
    // Whole pixels only: projection returns floats, and sub-pixel offsets make the text render
    // slightly soft.
    element.style.left = `${Math.round(x)}px`;
    element.style.top = `${Math.round(y)}px`;
    layer.appendChild(element);

    // The rise and fade are a pure CSS animation, so nothing here has to run per frame.
    const timer = setTimeout(() => {
      timers.delete(timer);
      element.remove();
    }, LIFETIME_MS);
    timers.add(timer);
    return element;
  }

  return {
    spawn,
    destroy() {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      layer.remove();
    },
  };
}
