/*
 * Where a player's hand is at any moment, worked out from the poses in scenes.js. The balls
 * use it, so they leave and meet the exact point that is drawn on screen.
 */

/** The same curve the browser uses between two poses: cubic-bezier(0.45, 0, 0.55, 1). */
export const EASE = '0.45 0 0.55 1';
function ease(progress) {
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const s = (low + high) / 2;
    const x = 3 * 0.45 * s * (1 - s) ** 2 + 3 * 0.55 * s * s * (1 - s) + s ** 3;
    if (x < progress) low = s; else high = s;
  }
  return 3 * low * low * (1 - low) + low ** 3;
}

function poseAt(poses, time) {
  const next = Math.max(1, poses.findIndex((p) => p[0] >= time));
  const [a, b] = [poses[next - 1], poses[next]];
  const p = ease((time - a[0]) / (b[0] - a[0]));
  return a.map((v, i) => v + (b[i] - v) * p);
}

/** The point `beyond` the front hand, along the forearm. 0 is the hand; a racket head is 21. */
export function reach({ poses, flip }, time, beyond = 0) {
  const [, x, y, torso, shoulder, elbow] = poseAt(poses, time);
  const turn = (degrees, length) => {
    const a = (degrees * Math.PI) / 180;
    return [-Math.sin(a) * length, Math.cos(a) * length];
  };
  const parts = [turn(torso, -21), turn(torso - shoulder, 11), turn(torso - shoulder - elbow, 12 + beyond)];
  const [dx, dy] = parts.reduce(([sx, sy], [px, py]) => [sx + px, sy + py], [0, 0]);
  return [x + (flip ? -dx : dx), y + dy];
}

/** Ball positions while it is held, from one time to another. */
export const held = (player, from, to, beyond, steps = 10) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / steps;
    return [t, ...reach(player, t, beyond)];
  });

/** Poses for jogging back to the start while still facing the game. */
export function jogBack([t0, x0], [t1, x1], y, strides = 4) {
  return Array.from({ length: strides + 1 }, (_, i) => {
    const p = i / strides;
    const side = i % 2 ? 1 : -1;
    return [t0 + (t1 - t0) * p, x0 + (x1 - x0) * p, y - (i % 2) * 2, 2,
      20 * side, 60, -20 * side, 60, 10 + 20 * side, -34, 10 - 20 * side, -34];
  });
}
