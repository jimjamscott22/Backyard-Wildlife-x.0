const FLYING_PHASES = new Set(['approach', 'leave']);

// A dip that happens on a fixed cycle and is still the rest of the time, so pecking reads as a
// distinct motion rather than a continuous sine wobble.
function dip(elapsed, cycleSeconds, dipFraction, depth) {
  const progress = (elapsed % cycleSeconds) / cycleSeconds;
  if (progress > dipFraction) return 0;
  return Math.sin((progress / dipFraction) * Math.PI) * depth;
}

function flickTail(tailSegments, elapsed, speed, amplitude) {
  tailSegments.forEach((segment, index) => {
    // The phase offset travels down the chain, so the flick propagates to the tip.
    segment.rotation.x = Math.sin(elapsed * speed - index * 0.6) * (amplitude + index * 0.05);
  });
}

function animateBird({ head, wingLeft, wingRight, tailSegments }, phase, elapsed) {
  if (FLYING_PHASES.has(phase)) {
    const beat = Math.sin(elapsed * 18) * 0.9;
    wingLeft.rotation.z = beat;
    wingRight.rotation.z = -beat;
    head.rotation.x = 0.12;
    flickTail(tailSegments, elapsed, 6, 0.1);
    return;
  }

  // Perched: wings swung down to near-vertical so they lie along the flanks and stay inside the body
  // silhouette. Anything shallower reads as an arm sticking out under this near-overhead camera.
  wingLeft.rotation.z = 1.25;
  wingRight.rotation.z = -1.25;
  head.rotation.x = dip(elapsed, 2.2, 0.3, 0.75);
  flickTail(tailSegments, elapsed, 2.5, 0.06);
}

function animateSquirrel({ head, tailSegments }, phase, elapsed) {
  if (FLYING_PHASES.has(phase)) {
    flickTail(tailSegments, elapsed, 9, 0.2);
    head.rotation.x = -0.1;
    return;
  }

  flickTail(tailSegments, elapsed, 4, 0.14);
  head.rotation.x = dip(elapsed, 1.8, 0.35, 0.6);
}

function animateChipmunk({ head, tailSegments }, phase, elapsed) {
  if (FLYING_PHASES.has(phase)) {
    flickTail(tailSegments, elapsed, 11, 0.16);
    // Nervous glancing while on the move.
    head.rotation.y = Math.sin(elapsed * 4) * 0.5;
    head.rotation.x = 0;
    return;
  }

  flickTail(tailSegments, elapsed, 6, 0.12);
  head.rotation.y = Math.sin(elapsed * 2) * 0.2;
  // Chipmunks nibble faster than the other two.
  head.rotation.x = dip(elapsed, 0.9, 0.4, 0.5);
}

const ANIMATORS = {
  bird: animateBird,
  squirrel: animateSquirrel,
  chipmunk: animateChipmunk,
};

export function animateParts(model, { speciesId, phase, elapsed }) {
  const parts = model.userData?.parts;
  const animator = ANIMATORS[speciesId];
  if (!parts || !animator) return;
  animator(parts, phase, elapsed);
}
