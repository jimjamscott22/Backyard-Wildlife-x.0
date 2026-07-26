import './styles.css';
import { createGame } from './game/createGame.js';
import { createSeededRandom } from './seededRandom.js';

const canvasRegion = document.getElementById('canvas-region');
const sidebarRegion = document.getElementById('sidebar-region');

const debugSeed = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('seed') : null;
const random = debugSeed === null ? Math.random : createSeededRandom(Number(debugSeed));
const game = createGame({ canvasRegion, sidebarRegion, random });

let previousTimestamp = null;
let frameId = null;

function frame(timestamp) {
  if (!document.hidden) {
    const delta = previousTimestamp === null ? 0 : (timestamp - previousTimestamp) / 1000;
    game.update(delta);
  }
  previousTimestamp = timestamp;
  frameId = requestAnimationFrame(frame);
}

frameId = requestAnimationFrame(frame);

function onVisibilityChange() {
  if (!document.hidden) previousTimestamp = null;
}
document.addEventListener('visibilitychange', onVisibilityChange);

const resizeObserver = new ResizeObserver(() => game.resize());
resizeObserver.observe(canvasRegion);

if (import.meta.env.DEV) {
  window.__BACKYARD_DEBUG__ = game.debug;
}

function teardown() {
  cancelAnimationFrame(frameId);
  resizeObserver.disconnect();
  document.removeEventListener('visibilitychange', onVisibilityChange);
  game.destroy();
  delete window.__BACKYARD_DEBUG__;
}

window.addEventListener('beforeunload', teardown);

if (import.meta.hot) {
  import.meta.hot.dispose(teardown);
}
