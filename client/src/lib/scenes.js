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

import { held, jogBack, reach } from './body.js';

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
  Football: football(),

  Cricket: cricket(),

  Badminton: badminton(),

  'Table tennis': tableTennis(),

  Volleyball: volleyball(),

  Basketball: basketball(),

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

  Other: toss(),
};

/** How long to show a sport: about three seconds, but always whole plays, never half a shot. */
export const showFor = (sport) => {
  const { seconds } = SCENES[sport];
  return seconds * Math.max(1, Math.round(3 / seconds));
};

function football() {
  const striker = {
    shirt: 'home',
    poses: [
      [0, 58, HIP, 10, 40, 60, -40, 60, 30, -20, -25, -40],
      [0.18, 88, HIP - 3, 6, -30, 50, 50, 60, -48, -70, 14, -10],
      [0.3, 104, HIP, -10, -55, 30, 70, 30, 62, -4, -8, -6],
      [0.42, 110, HIP - 2, -6, -40, 30, 50, 40, 70, -10, -10, -8],
      ...jogBack([0.58, 112], [0.94, 58], HIP),
      [1, 58, HIP, 10, 40, 60, -40, 60, 30, -20, -25, -40],
    ],
  };
  const keeper = {
    shirt: 'away', flip: true,
    poses: [
      [0, 262, HIP + 4, 14, 50, 40, 40, 40, 26, -40, -16, -34],
      [0.3, 262, HIP + 6, 16, 60, 40, 50, 40, 32, -50, -20, -42],
      [0.43, 254, HIP - 24, 34, 168, 6, 160, 8, -10, -20, -40, -30],
      [0.58, 250, HIP - 6, 20, 120, 20, 110, 30, 20, -40, -30, -40],
      [0.75, 262, HIP + 4, 14, 50, 40, 40, 40, 26, -40, -16, -34],
      [1, 262, HIP + 4, 14, 50, 40, 40, 40, 26, -40, -16, -34],
    ],
  };
  // A low shot: it goes in under the keeper, who dived too high.
  const path = [[0, 76, 135], [0.25, 118, 135], ...arc([0.26, 119, 135], [0.5, 298, 134], 5), [0.56, 294, 135], [0.93, 294, 135]];
  return { seconds: 2.8, players: [striker, keeper], ball: { size: 5, color: '#fff', path }, prop: 'goal' };
}

function cricket() {
  const bowler = {
    shirt: 'away',
    poses: [
      [0, 24, HIP, 8, 40, 50, -30, 50, 30, -20, -24, -40],
      [0.14, 44, HIP - 10, -8, -110, 10, 120, 10, 40, -40, -20, -50],
      [0.24, 58, HIP, 6, -190, 4, 40, 10, 30, -4, -24, -10],
      [0.32, 66, HIP, 26, -330, 10, -40, 20, 30, -10, -34, -30],
      [0.5, 74, HIP, 6, -345, 30, -10, 30, 12, -8, -12, -6],
      // One full turn less, so the arm does not spin round while walking back.
      ...jogBack([0.62, 74], [0.94, 24], HIP).map((pose) => pose.with(4, pose[4] - 360)),
      [1, 24, HIP, 8, -320, 50, -30, 50, 30, -20, -24, -40],
    ],
  };
  const batter = {
    shirt: 'home', flip: true, holds: 'bat',
    poses: [
      [0, 238, HIP + 2, 18, 30, 20, 26, 26, 20, -18, -14, -10],
      [0.16, 238, HIP + 2, 18, 30, 20, 26, 26, 20, -18, -14, -10],
      [0.31, 239, HIP + 2, 8, -84, 6, -76, 10, 24, -20, -18, -10], // bat lifted back
      [0.42, 232, HIP + 3, 18, 40, 8, 36, 12, 38, -14, -26, -6], // hit
      [0.52, 231, HIP + 2, 4, 140, 40, 132, 46, 36, -10, -26, -6], // follow through
      [0.7, 232, HIP + 2, 4, 140, 40, 132, 46, 30, -10, -22, -6],
      [0.9, 238, HIP + 2, 18, 30, 20, 26, 26, 20, -18, -14, -10],
      [1, 238, HIP + 2, 18, 30, 20, 26, 26, 20, -18, -14, -10],
    ],
  };
  const release = [0.24, ...reach(bowler, 0.24, 2)];
  const bounce = [0.35, 168, 136];
  const hit = [0.41, ...reach(batter, 0.41, 17)];
  const path = [...held(bowler, 0, 0.24, 2, 24), ...arc(release, bounce, 5, 6), ...arc(bounce, hit, 3, 4), ...arc(hit, [0.6, 40, -14], 16)];
  return { seconds: 3.2, players: [bowler, batter], ball: { size: 4, color: '#c5281c', path }, prop: 'wickets' };
}

function badminton() {
  const [left, right] = [rallyPlayer(62, 'home', 0), rallyPlayer(258, 'away', 0.5, true)];
  const [from, to] = [reach(left, 0, 21), reach(right, 0.5, 21)];
  const path = [...arc([0, ...from], [0.5, ...to], 24), ...arc([0.5, ...to], [1, ...from], 24).slice(1)];
  return { seconds: 2.4, players: [left, right], ball: { size: 4, color: '#fff', shuttle: true, path }, prop: 'net' };
}

function tableTennis() {
  const [left, right] = [tablePlayer(56, 'home', 0), tablePlayer(264, 'away', 0.5, true)];
  const [from, to] = [reach(left, 0, 8), reach(right, 0.5, 8)];
  // Over the net, one bounce on the other half of the table, then the bat.
  const shot = (t, a, bounceX, b) => [...arc([t, ...a], [t + 0.32, bounceX, 99.5], 20), ...arc([t + 0.32, bounceX, 99.5], [t + 0.5, ...b], 7, 5).slice(1)];
  const path = [...shot(0, from, 204, to), ...shot(0.5, to, 116, from).slice(1)];
  return { seconds: 1.8, players: [left, right], ball: { size: 3.5, color: '#fff', path }, prop: 'table' };
}

function volleyball() {
  const [left, right] = [{ shirt: 'home', poses: volley(74, 0) }, { shirt: 'away', flip: true, poses: volley(246, 0.5) }];
  const [from, to] = [reach(left, 0, 8), reach(right, 0.5, 8)];
  const path = [...arc([0, ...from], [0.5, ...to], 24), ...arc([0.5, ...to], [1, ...from], 24).slice(1)];
  return { seconds: 2.8, players: [left, right], ball: { size: 7, color: '#ffe9a8', path }, prop: 'highNet' };
}

function basketball() {
  const shooter = {
    shirt: 'home',
    poses: [
      [0, 96, HIP + 4, 12, 40, 34, 20, 40, 30, -44, -4, -36],
      [0.1, 96, HIP + 4, 14, 26, 20, 20, 40, 32, -48, -4, -40],
      [0.2, 96, HIP + 7, 14, 44, 40, 40, 50, 38, -60, 4, -50],
      [0.28, 96, HIP + 9, 12, 78, 62, 70, 66, 44, -72, 10, -62],
      [0.4, 98, HIP - 20, 2, 140, 12, 128, 26, 2, -12, -8, -20],
      [0.46, 98, HIP - 22, 0, 150, 4, 134, 20, 0, -10, -10, -22],
      [0.6, 98, HIP + 4, 8, 150, 10, 60, 40, 30, -44, -4, -36],
      [0.8, 96, HIP, 4, 30, 40, -6, 30, 12, -8, -12, -6],
      [1, 96, HIP + 4, 12, 40, 34, 20, 40, 30, -44, -4, -36],
    ],
  };
  const [push, back] = [reach(shooter, 0, 8), reach(shooter, 0.2, 8)];
  const path = [
    [0, ...push], [0.1, (push[0] + back[0]) / 2, 133], // one dribble
    ...held(shooter, 0.2, 0.43, 8),
    ...arc([0.43, ...reach(shooter, 0.43, 8)], [0.72, 258, 50], 34).slice(1),
    [0.76, 258, 66], [0.88, 257, 133], [0.94, 255, 118],
  ];
  return { seconds: 2.8, players: [shooter], ball: { size: 7, color: '#f0883e', path }, prop: 'hoop' };
}

function toss() {
  const keeper = {
    shirt: 'home',
    poses: [
      [0, 150, HIP, 2, 40, 50, -10, 30, 12, -8, -12, -6],
      [0.14, 150, HIP + 2, 4, 24, 46, -10, 34, 16, -16, -10, -12],
      [0.28, 150, HIP - 1, 0, 60, 54, -14, 30, 10, -6, -12, -4],
      [0.7, 150, HIP, 0, 48, 50, -10, 30, 12, -8, -12, -6],
      [1, 150, HIP, 2, 40, 50, -10, 30, 12, -8, -12, -6],
    ],
  };
  // The ball rests on the hand, so it is above it, not beyond it.
  const above = ([t, x, y]) => [t, x, y - 6];
  const path = [...held(keeper, 0, 0.26, 0).map(above), ...arc(above([0.26, ...reach(keeper, 0.26)]), above([1, ...reach(keeper, 1)]), 56).slice(1)];
  return { seconds: 1.8, players: [keeper], ball: { size: 6, color: '#ffcf3f', path }, prop: 'shelves' };
}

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
