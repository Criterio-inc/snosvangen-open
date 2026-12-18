// Tester för fas 4: plogbilen, snön, vallen, delmålen och krockarna.
// Körs från sim-test.mjs.
import { createTruck, stepTruck, TRUCK, bladeEnds } from '../src/game/truck.js';
import { createGame, tickGame } from '../src/game/state.js';
import { totalVolume, deposit, BASE_DEPTH, CLEAR } from '../src/game/snow.js';
import { updateGoals, updateDriveways } from '../src/game/goals.js';
import { createEvents } from '../src/core/events.js';
import { STEP } from '../src/core/loop.js';
import { START, BUILDINGS, cellIndex, toCell, cellsInRect } from '../src/game/level.js';

const run = (t, input, seconds) => { for (let i = 0; i < seconds / STEP; i++) stepTruck(t, input, STEP); };
const play = (g, input, seconds) => { for (let i = 0; i < seconds / STEP; i++) tickGame(g, STEP, input); };
const depthAt = (g, x, z) => { const [i, j] = toCell(x, z); return g.snow.depth[cellIndex(i, j)]; };
const meanDepth = (g, rect) => { const c = cellsInRect(rect); return c.reduce((s, k) => s + g.snow.depth[k], 0) / c.length; };

export function plowTests(check) {
  // Fordonet
  {
    const t = createTruck({ x: 0, z: 0, heading: 0 });
    run(t, { throttle: 1 }, 12);
    check('Bil: toppfart utan snö 11–14 m/s', t.speed > 11 && t.speed < 14, t.speed.toFixed(2));
    const h0 = t.heading;
    run(t, { throttle: 1, steer: 1 }, 1);
    check('Bil: vänster ratt svänger vänster', t.heading > h0 + 0.2, (t.heading - h0).toFixed(2));
    run(t, { throttle: -1 }, 3);
    check('Bil: bromsar till stopp', t.speed <= 0.2, t.speed.toFixed(2));
    run(t, { throttle: -1 }, 8);
    check('Bil: backar högst 5 m/s', t.speed < 0 && t.speed >= -TRUCK.maxReverse, t.speed.toFixed(2));
    const loaded = createTruck({ x: 0, z: 0, heading: 0 });
    loaded.load = 2;
    run(loaded, { throttle: 1 }, 12);
    check('Bil: last på bladet sänker farten', loaded.speed < 11, loaded.speed.toFixed(2));
    const b = createTruck({ x: 0, z: 0, heading: 0 });
    stepTruck(b, { blade: true }, STEP);
    stepTruck(b, { blade: true }, STEP);
    const up = !b.bladeDown;
    stepTruck(b, {}, STEP);
    stepTruck(b, { blade: true }, STEP);
    check('Bil: mellanslag växlar bladet en gång per tryck', up && b.bladeDown);
    const a = createTruck({ x: 0, z: 0, heading: 0 });
    run(a, { angle: -1 }, 1);
    const ends = bladeEnds(a);
    check('Bil: Q vinklar bladet så snön går åt vänster', a.bladeAngle < -0.3 && ends.trailing[0] > ends.leading[0]);
  }

  // Snön och vallen. Bilen startar i högerfilen på väg norrut (-z), så
  // bilens högra sida är +x
  {
    const g = createGame({ packing: false });
    const before = totalVolume(g.snow);
    play(g, { throttle: 1 }, 5);
    const z = g.truck.z + 9;
    const path = depthAt(g, g.truck.x, z);
    const rightSide = meanDepth(g, [g.truck.x + 2.6, z - 6, g.truck.x + 4.4, z + 6]);
    const leftSide = meanDepth(g, [g.truck.x - 4.5, z - 6, g.truck.x - 3.2, z + 6]);
    check('Snö: bladet plogar körbanan', path < CLEAR, path.toFixed(3));
    check('Snö: vallen växer till höger', rightSide > BASE_DEPTH * 1.6, rightSide.toFixed(2));
    check('Snö: vänster sida orörd', Math.abs(leftSide - BASE_DEPTH) < 0.06, leftSide.toFixed(2));
    const after = totalVolume(g.snow) + g.truck.load;
    check('Snö: ingen snö försvinner', Math.abs(after - before) / before < 0.002, `${before.toFixed(1)} → ${after.toFixed(1)}`);

    const speeds = [];
    for (let i = 0; i < 4 / STEP; i++) { tickGame(g, STEP, { throttle: 1 }); speeds.push(g.truck.speed); }
    const avg = speeds.reduce((s, v) => s + v, 0) / speeds.length;
    check('Snö: plogfart 4,5–10 m/s', avg > 4.5 && avg < 10, avg.toFixed(2));

    const load = g.truck.load;
    const c = bladeEnds(g.truck).center;
    const was = depthAt(g, c[0], c[1]);
    play(g, { blade: true }, STEP);
    play(g, {}, 0.5);
    check('Snö: lyft blad tappar lasten där bladet står', load > 0.05 && g.truck.load === 0 && depthAt(g, c[0], c[1]) > was + 0.05, `last ${load.toFixed(2)}`);
  }
  {
    const g = createGame({ packing: false });
    play(g, { angle: -1 }, 1);
    play(g, { throttle: 1 }, 5);
    const z = g.truck.z + 9;
    const leftSide = meanDepth(g, [g.truck.x - 4.4, z - 6, g.truck.x - 2.6, z + 6]);
    check('Snö: vinklat åt vänster ger vall till vänster', leftSide > BASE_DEPTH * 1.6, leftSide.toFixed(2));
  }
  {
    const g = createGame({ packing: false });
    const before = totalVolume(g.snow);
    play(g, { blade: true }, STEP);
    play(g, { throttle: 1 }, 4);
    check('Snö: lyft blad plogar inget', g.truck.load === 0 && Math.abs(totalVolume(g.snow) - before) < 1e-3);
  }
  {
    const g = createGame();
    play(g, { blade: true }, STEP);
    play(g, { throttle: 1 }, 3);
    const tz = g.truck.z - 1;
    check('Snö: hjulen lämnar spår', depthAt(g, g.truck.x - 1.1, tz) < BASE_DEPTH * 0.7);
  }

  // Delmål och uppfarter
  {
    const g = createGame();
    const events = createEvents();
    const done = [];
    let all = 0;
    events.on('goalDone', (x) => done.push(x.id));
    events.on('allDone', () => all++);
    for (const k of g.goals[1].cells) g.snow.depth[k] = 0;
    updateGoals(g.goals, g.snow, events);
    updateGoals(g.goals, g.snow, events);
    check('Delmål: pling en gång när ytan är plogad', done.length === 1 && done[0] === g.goals[1].id && all === 0, done.join(','));
    for (const goal of g.goals) for (const k of goal.cells) g.snow.depth[k] = 0;
    updateGoals(g.goals, g.snow, events);
    check('Delmål: allDone när allt är klart', all === 1 && g.goals.every((x) => x.done));
    check('Delmål: alla har rutor', g.goals.every((x) => x.cells.length > 100), g.goals.map((x) => x.cells.length).join(','));

    let blocked = null;
    events.on('drivewayBlocked', (d) => { blocked = d.id; });
    deposit(g.snow, 7.8, 45, 4, 1.4);
    updateDriveways(g.driveways, g.snow, events);
    check('Uppfart: vall i uppfarten märks', blocked === 'lindqvist', String(blocked));
  }

  // Krockar
  {
    const g = createGame();
    const house = BUILDINGS[0]; // östra sidan, fasaden mot gatan
    const front0 = house.x - house.d / 2;
    g.truck.x = 2;
    g.truck.z = house.z;
    g.truck.heading = Math.PI / 2; // mot +x, rakt mot huset
    let bumps = 0;
    g.events.on('bump', () => bumps++);
    play(g, { throttle: 1 }, 6);
    const front = g.truck.x + TRUCK.bladeOffset;
    check('Krock: bilen kör inte in i huset', front < front0 + 0.5, front.toFixed(2));
    check('Krock: krocken märks', bumps >= 1 || g.truck.speed < 2, `bumps ${bumps}`);
  }

  // En minut från start: kör norrut och se att Storgatan börjar bli klar
  {
    const g = createGame();
    let nan = false;
    const t0 = performance.now();
    for (let i = 0; i < 20 / STEP; i++) {
      tickGame(g, STEP, { throttle: 1, steer: g.truck.x > START.x + 0.3 ? 0.15 : g.truck.x < START.x - 0.3 ? -0.15 : 0 });
      if (!Number.isFinite(g.truck.x + g.truck.z + g.truck.speed)) nan = true;
    }
    const ms = (performance.now() - t0) / (20 / STEP);
    const street = g.goals.find((x) => x.id === 'storgatan');
    check('Minuten: Storgatan börjar bli plogad', street.progress > 0.15, street.progress.toFixed(2));
    check('Minuten: inga trasiga tal', !nan);
    check('Minuten: ett steg tar under 1 ms', ms < 1, `${ms.toFixed(3)} ms`);
  }
}
