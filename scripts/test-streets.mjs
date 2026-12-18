// Tester för gatunätet, efter Pärs regel: en bred gata plogas en gång åt
// varje håll med vallen mot varsin kant, en smal gata bara åt ett håll.
// En enkel autopilot kör plogbilen genom punkter. Körs från sim-test.mjs.
import { createGame, tickGame } from '../src/game/state.js';
import { STEP } from '../src/core/loop.js';
import { cellsInRect } from '../src/game/level.js';
import { BASE_DEPTH, CLEAR } from '../src/game/snow.js';
import { DONE_AT } from '../src/game/goals.js';

// Styr mot nästa punkt; byter punkt inom 2,5 m. Returnerar antal steg.
export function drivePath(g, points, { maxSeconds = 120, speed = 1 } = {}) {
  let i = 0;
  let n = 0;
  while (i < points.length && n < maxSeconds / STEP) {
    const [px, pz] = points[i];
    const t = g.truck;
    const dx = px - t.x;
    const dz = pz - t.z;
    if (dx * dx + dz * dz < 2.5 * 2.5) { i++; continue; }
    const want = Math.atan2(dx, dz);
    const diff = Math.atan2(Math.sin(want - t.heading), Math.cos(want - t.heading));
    const steer = Math.max(-1, Math.min(1, diff * 2.5));
    tickGame(g, STEP, { throttle: Math.abs(diff) > 0.6 ? speed * 0.5 : speed, steer });
    n++;
  }
  return { reached: i >= points.length, seconds: n * STEP };
}

const clearShare = (g, r) => {
  const c = cellsInRect(r);
  return c.filter((k) => g.snow.depth[k] < CLEAR).length / c.length;
};
const mean = (g, r) => {
  const c = cellsInRect(r);
  return c.reduce((s, k) => s + g.snow.depth[k], 0) / c.length;
};

export function streetTests(check) {
  // Storgatan: norrut i östra körfältet, vänd i norra vändplanen, söderut i västra
  {
    const g = createGame();
    const up = drivePath(g, [[1.8, -50]]);
    const oneLane = clearShare(g, [-3.5, -45, 3.5, 45]);
    const turn = drivePath(g, [[5.5, -57], [6, -64], [2, -68], [-3, -67.5], [-6, -63], [-5, -57], [-1.8, -50]]);
    const down = drivePath(g, [[-1.8, 54]]);
    const both = clearShare(g, [-3.5, -45, 3.5, 45]);
    const east = mean(g, [3.6, -40, 5.4, 40]);
    const west = mean(g, [-5.4, -40, -3.6, 40]);
    check('Gator: autopiloten tar sig runt Storgatan', up.reached && turn.reached && down.reached, `${up.seconds.toFixed(0)}+${turn.seconds.toFixed(0)}+${down.seconds.toFixed(0)} s`);
    check('Gator: ett drag tar ungefär halva Storgatan', oneLane > 0.4 && oneLane < 0.7, oneLane.toFixed(2));
    check('Gator: två drag ger plogad Storgatan', both > 0.9, both.toFixed(2));
    check('Gator: vallar mot båda kanterna', east > BASE_DEPTH * 1.3 && west > BASE_DEPTH * 1.3, `öst ${east.toFixed(2)} väst ${west.toFixed(2)}`);
    check('Gator: en Storgatan tar 1–3 minuter', up.seconds + turn.seconds + down.seconds < 180, `${(up.seconds + turn.seconds + down.seconds).toFixed(0)} s`);
  }

  // Kyrkvägen: ett drag västerut räcker
  {
    const g = createGame();
    Object.assign(g.truck, { x: -6, z: -51, heading: -Math.PI / 2 });
    const r = drivePath(g, [[-37, -51]]);
    const share = clearShare(g, [-34, -52.8, -10, -49.2]);
    check('Gator: smal gata plogas i ett drag', r.reached && share >= DONE_AT, share.toFixed(3));
  }
}
