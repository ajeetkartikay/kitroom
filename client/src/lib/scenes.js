/*
 * One short looping scene per sport, on a 320 x 160 stage. The ground is at y = 140.
 * Drawing is done by components/Scene.jsx; this file only says who moves how.
 *
 * A pose is a list of numbers, so a whole movement stays readable:
 *   [time 0-1, hip x, hip y, torso, front arm: shoulder, elbow, back arm: shoulder, elbow,
 *    front leg: hip, knee, back leg: hip, knee]
 * Angles are in degrees. 0 is hanging straight down (torso: straight up), and a positive
 * angle swings forward, the way the player is facing. `flip` makes a player face left.
 */

/** Points of a curved flight from a to b. `height` is how far it rises above the straight line. */
export function arc([t0, x0, y0], [t1, x1, y1], height, steps = 10) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const p = i / steps;
    return [t0 + (t1 - t0) * p, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p - 4 * height * p * (1 - p)];
  });
}

const HIP = 104; // hip height of someone standing on the ground
const runCycle = (x, y = HIP - 2) => [
  [0, x, y, 12, 55, 80, -50, 70, 42, -30, -28, -50],
  [0.25, x, y - 4, 12, 5, 75, 5, 75, 10, -12, 20, -95],
  [0.5, x, y, 12, -50, 70, 55, 80, -28, -50, 42, -30],
  [0.75, x, y - 4, 12, 5, 75, 5, 75, 20, -95, 10, -12],
  [1, x, y, 12, 55, 80, -50, 70, 42, -30, -28, -50],
];

export const SCENES = {
  Football: {
    seconds: 2.8,
    players: [
      {
        shirt: 'home',
        poses: [
          [0, 58, HIP, 10, 40, 60, -40, 60, 30, -20, -25, -40],
          [0.18, 88, HIP - 3, 6, -30, 50, 50, 60, -48, -70, 14, -10],
          [0.3, 104, HIP, -10, -55, 30, 70, 30, 62, -4, -8, -6],
          [0.45, 110, HIP - 2, -6, -40, 30, 50, 40, 70, -10, -10, -8],
          [0.65, 112, HIP, 4, 20, 40, -20, 30, 10, -8, -12, -6],
          [0.9, 58, HIP, 4, 20, 40, -20, 30, 10, -8, -12, -6],
          [1, 58, HIP, 10, 40, 60, -40, 60, 30, -20, -25, -40],
        ],
      },
      {
        shirt: 'away', flip: true,
        poses: [
          [0, 262, HIP + 4, 14, 50, 40, 40, 40, 26, -40, -16, -34],
          [0.32, 262, HIP + 6, 16, 60, 40, 50, 40, 32, -50, -20, -42],
          [0.5, 254, HIP - 22, 34, 168, 6, 160, 8, -10, -20, -40, -30],
          [0.62, 250, HIP - 6, 20, 120, 20, 110, 30, 20, -40, -30, -40],
          [0.8, 262, HIP + 4, 14, 50, 40, 40, 40, 26, -40, -16, -34],
          [1, 262, HIP + 4, 14, 50, 40, 40, 40, 26, -40, -16, -34],
        ],
      },
    ],
    ball: {
      size: 5, color: '#fff',
      path: [[0, 76, 135], [0.26, 118, 135], ...arc([0.27, 119, 135], [0.55, 294, 76], 26), [0.68, 291, 135], [0.9, 291, 135]],
    },
    prop: 'goal',
  },

  Cricket: {
    seconds: 3.2,
    players: [
      {
        shirt: 'away',
        poses: [
          [0, 24, HIP, 8, 40, 50, -30, 50, 30, -20, -24, -40],
          [0.14, 44, HIP - 10, -8, -110, 10, 120, 10, 40, -40, -20, -50],
          [0.24, 58, HIP, 6, -190, 4, 40, 10, 30, -4, -24, -10],
          [0.32, 66, HIP, 26, -330, 10, -40, 20, 30, -10, -34, -30],
          [0.5, 74, HIP, 6, -345, 30, -10, 30, 12, -8, -12, -6],
          [0.9, 24, HIP, 4, -345, 30, -10, 30, 12, -8, -12, -6],
          [1, 24, HIP, 8, -320, 50, -30, 50, 30, -20, -24, -40],
        ],
      },
      {
        shirt: 'home', flip: true, holds: 'bat',
        poses: [
          [0, 252, HIP + 2, 18, 30, 20, 26, 26, 20, -18, -14, -10],
          [0.26, 252, HIP + 2, 14, -40, 90, -34, 96, 22, -20, -16, -10],
          [0.4, 246, HIP + 3, 18, 34, 10, 30, 14, 38, -14, -26, -6],
          [0.5, 245, HIP + 2, 4, 140, 40, 132, 46, 36, -10, -26, -6],
          [0.7, 246, HIP + 2, 4, 140, 40, 132, 46, 30, -10, -22, -6],
          [0.9, 252, HIP + 2, 18, 30, 20, 26, 26, 20, -18, -14, -10],
          [1, 252, HIP + 2, 18, 30, 20, 26, 26, 20, -18, -14, -10],
        ],
      },
    ],
    ball: {
      size: 4, color: '#c5281c',
      path: [...arc([0.24, 68, 60], [0.35, 178, 136], 6, 6), ...arc([0.35, 178, 136], [0.41, 222, 118], 4, 4), ...arc([0.41, 222, 118], [0.74, 60, -14], 26)],
    },
    prop: 'wickets',
  },

  Badminton: {
    seconds: 2.4,
    players: [rallyPlayer(62, 'home', 0), rallyPlayer(258, 'away', 0.5, true)],
    ball: {
      size: 4, color: '#fff', shuttle: true,
      path: [...arc([0, 88, 46], [0.5, 232, 46], 26), ...arc([0.5, 232, 46], [1, 88, 46], 26).slice(1)],
    },
    prop: 'net',
  },

  'Table tennis': {
    seconds: 1.8,
    players: [tablePlayer(56, 'home', 0), tablePlayer(264, 'away', 0.5, true)],
    ball: {
      size: 3.5, color: '#fff',
      path: [
        ...arc([0, 88, 84], [0.32, 206, 100], 22), ...arc([0.32, 206, 100], [0.5, 232, 84], 6, 5).slice(1),
        ...arc([0.5, 232, 84], [0.82, 114, 100], 22).slice(1), ...arc([0.82, 114, 100], [1, 88, 84], 6, 5).slice(1),
      ],
    },
    prop: 'table',
  },

  Volleyball: {
    seconds: 2.8,
    players: [
      { shirt: 'home', poses: volley(74, 0) },
      { shirt: 'away', flip: true, poses: volley(246, 0.5) },
    ],
    ball: {
      size: 7, color: '#ffe9a8',
      path: [...arc([0, 88, 40], [0.5, 232, 40], 28), ...arc([0.5, 232, 40], [1, 88, 40], 28).slice(1)],
    },
    prop: 'highNet',
  },

  Basketball: {
    seconds: 2.8,
    players: [
      {
        shirt: 'home',
        poses: [
          [0, 96, HIP + 4, 12, 40, 50, 20, 40, 30, -44, -4, -36],
          [0.12, 96, HIP + 4, 14, 26, 30, 20, 40, 32, -48, -4, -40],
          [0.24, 96, HIP + 9, 14, 60, 70, 56, 74, 44, -72, 10, -62],
          [0.38, 98, HIP - 20, 2, 150, 34, 136, 50, 2, -12, -8, -20],
          [0.46, 98, HIP - 22, 0, 166, 4, 140, 40, 0, -10, -10, -22],
          [0.6, 98, HIP + 4, 8, 150, 10, 60, 40, 30, -44, -4, -36],
          [0.8, 96, HIP, 4, 30, 40, -6, 30, 12, -8, -12, -6],
          [1, 96, HIP + 4, 12, 40, 50, 20, 40, 30, -44, -4, -36],
        ],
      },
    ],
    ball: {
      size: 7, color: '#f0883e',
      path: [
        [0, 118, 100], [0.1, 120, 133], [0.2, 119, 92], [0.27, 118, 78], [0.38, 108, 40],
        ...arc([0.44, 114, 30], [0.72, 258, 50], 34), [0.76, 258, 66], [0.88, 256, 133], [0.94, 254, 118],
      ],
    },
    prop: 'hoop',
  },

  Athletics: {
    seconds: 0.72,
    players: [{ shirt: 'home', poses: runCycle(168) }, { shirt: 'away', poses: runCycle(84), delay: 0.25 }],
    prop: 'speed',
  },

  Fitness: {
    seconds: 3.2,
    players: [
      {
        shirt: 'home', holds: 'barbell',
        poses: [
          [0, 160, HIP, 0, 34, 104, 34, 104, 6, -4, -6, -4],
          [0.2, 156, HIP + 13, 18, 40, 98, 40, 98, 66, -84, 58, -80],
          [0.42, 160, HIP, 0, 34, 104, 34, 104, 6, -4, -6, -4],
          [0.6, 160, HIP, 0, 174, 4, 174, 4, 10, -4, -10, -4],
          [0.78, 160, HIP, 0, 174, 4, 174, 4, 10, -4, -10, -4],
          [1, 160, HIP, 0, 34, 104, 34, 104, 6, -4, -6, -4],
        ],
      },
    ],
    prop: 'rack',
  },

  Other: {
    seconds: 1.8,
    players: [
      {
        shirt: 'home',
        poses: [
          [0, 150, HIP, 2, 40, 62, -10, 30, 12, -8, -12, -6],
          [0.14, 150, HIP + 2, 4, 20, 60, -10, 34, 16, -16, -10, -12],
          [0.28, 150, HIP - 1, 0, 60, 70, -14, 30, 10, -6, -12, -4],
          [0.7, 150, HIP, 0, 48, 62, -10, 30, 12, -8, -12, -6],
          [1, 150, HIP, 2, 40, 62, -10, 30, 12, -8, -12, -6],
        ],
      },
    ],
    ball: { size: 6, color: '#ffcf3f', path: [[0, 174, 82], [0.14, 172, 88], ...arc([0.26, 174, 72], [1, 174, 82], 56)] },
    prop: 'shelves',
  },
};

/** Hits an overhead shot at time `hit`, and gets ready again in between. */
function rallyPlayer(x, shirt, hit, flip = false) {
  const dir = flip ? -1 : 1;
  const strike = [x + 4 * dir, HIP - 7, 8, 158, 12, -30, 40, 20, -20, -24, -24];
  const follow = [x + 8 * dir, HIP, 20, 50, 24, -40, 40, 34, -26, -28, -20];
  const ready = [x, HIP + 3, 10, 60, 60, 40, 40, 26, -36, -14, -30];
  const swing = [x - 4 * dir, HIP - 1, -10, 200, 70, 80, 20, 14, -14, -20, -16];
  const poses = hit === 0
    ? [[0, ...strike], [0.14, ...follow], [0.4, ...ready], [0.66, ...ready], [0.88, ...swing], [1, ...strike]]
    : [[0, ...ready], [0.16, ...ready], [0.38, ...swing], [0.5, ...strike], [0.64, ...follow], [0.9, ...ready], [1, ...ready]];
  return { shirt, flip, holds: 'racket', poses };
}

function tablePlayer(x, shirt, hit, flip = false) {
  const dir = flip ? -1 : 1;
  const strike = [x + 2 * dir, HIP + 2, 16, 62, 34, 10, 60, 28, -30, -18, -24];
  const follow = [x + 4 * dir, HIP + 2, 20, 100, 50, 0, 60, 30, -32, -20, -24];
  const back = [x - 2 * dir, HIP + 3, 10, 6, 60, 20, 60, 24, -34, -14, -28];
  const poses = hit === 0
    ? [[0, ...strike], [0.14, ...follow], [0.5, ...back], [0.82, ...back], [1, ...strike]]
    : [[0, ...back], [0.32, ...back], [0.5, ...strike], [0.64, ...follow], [1, ...back]];
  return { shirt, flip, holds: 'paddle', poses };
}

function volley(x, hit) {
  const jump = [x, HIP - 20, 2, 160, 20, 154, 26, 0, -20, -14, -30];
  const land = [x, HIP + 6, 10, 120, 40, 110, 40, 36, -54, 2, -46];
  const ready = [x, HIP + 2, 8, 50, 70, 40, 70, 22, -28, -12, -22];
  const crouch = [x, HIP + 9, 16, 40, 60, 30, 60, 46, -72, 10, -62];
  return hit === 0
    ? [[0, ...jump], [0.14, ...land], [0.36, ...ready], [0.7, ...ready], [0.86, ...crouch], [1, ...jump]]
    : [[0, ...ready], [0.2, ...ready], [0.36, ...crouch], [0.5, ...jump], [0.64, ...land], [0.86, ...ready], [1, ...ready]];
}
