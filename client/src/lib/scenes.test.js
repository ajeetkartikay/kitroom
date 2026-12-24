import { describe, expect, it } from 'vitest';
import { reach } from './body.js';
import { CATEGORIES } from './categories.js';
import { SCENES, showFor } from './scenes.js';

function ballAt(sport, time) {
  const { path } = SCENES[sport].ball;
  const next = Math.max(1, path.findIndex((p) => p[0] >= time));
  const [[t0, x0, y0], [t1, x1, y1]] = [path[next - 1], path[next]];
  const p = (time - t0) / (t1 - t0);
  return [x0 + (x1 - x0) * p, y0 + (y1 - y0) * p];
}
const gap = (sport, player, time, beyond) => {
  const [[bx, by], [px, py]] = [ballAt(sport, time), reach(SCENES[sport].players[player], time, beyond)];
  return Math.hypot(bx - px, by - py);
};

describe('the ball meets the player', () => {
  it.each([
    // sport, player, moment, distance from hand to where the ball should be
    ['Cricket', 0, 0.1, 2], ['Cricket', 0, 0.24, 2], // in the bowler's hand, until released
    ['Cricket', 1, 0.41, 17], // the middle of the bat
    ['Badminton', 0, 0, 21], ['Badminton', 1, 0.5, 21], ['Badminton', 0, 1, 21],
    ['Table tennis', 0, 0, 8], ['Table tennis', 1, 0.5, 8], ['Table tennis', 0, 1, 8],
    ['Volleyball', 0, 0, 8], ['Volleyball', 1, 0.5, 8], ['Volleyball', 0, 1, 8],
    ['Basketball', 0, 0, 8], ['Basketball', 0, 0.3, 8], ['Basketball', 0, 0.43, 8],
  ])('%s, player %i at %f', (sport, player, time, beyond) => expect(gap(sport, player, time, beyond)).toBeLessThan(1.5));

  it('table tennis: bounces on the far half, after crossing above the net', () => {
    expect(ballAt('Table tennis', 0.32)).toEqual([204, 99.5]);
    const crossing = SCENES['Table tennis'].ball.path.find(([, x]) => x >= 160);
    expect(crossing[2]).toBeLessThan(90); // the net reaches y = 93
  });
});

it.each(CATEGORIES)('%s: times run from 0 to 1 and the last pose is the first, so it repeats without a jump', (sport) => {
  const { players, ball } = SCENES[sport];
  for (const list of [...players.map((p) => p.poses), ...(ball ? [ball.path] : [])]) {
    expect(list[0][0]).toBe(0);
    expect(list.every(([t], i) => i === 0 || t >= list[i - 1][0])).toBe(true);
  }
  for (const { poses } of players) {
    const [first, last] = [poses[0].slice(1), poses.at(-1).slice(1)];
    expect(poses.at(-1)[0]).toBe(1);
    // Angles may differ by a full turn, which looks the same.
    last.forEach((v, i) => expect(Math.abs(v - first[i]) % 360).toBe(0));
  }
  expect(showFor(sport)).toBeGreaterThan(2);
  expect(showFor(sport)).toBeLessThan(4);
});
