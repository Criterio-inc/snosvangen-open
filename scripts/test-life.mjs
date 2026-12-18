// Tester för steg 4: morgonbussen och grannarnas bilar. Körs från sim-test.mjs.
import { createGame, tickGame } from '../src/game/state.js';
import { rateDay } from '../src/game/rating.js';
import { BUS } from '../src/game/bus.js';
import { minutesAt } from '../src/game/clock.js';
import { STEP } from '../src/core/loop.js';
import { cellsInRect, CARS } from '../src/game/level.js';

// Speltid som ger ett visst klockslag
const tAt = (minutes) => {
  let lo = 0;
  let hi = 4000;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (minutesAt(mid) < minutes) lo = mid; else hi = mid;
  }
  return lo;
};
const run = (g, seconds, input = {}) => { for (let i = 0; i < seconds / STEP; i++) tickGame(g, STEP, input); };
const clear = (g, r) => { for (const k of cellsInRect(r)) g.snow.depth[k] = 0; };
const parkTruck = (g) => Object.assign(g.truck, { x: -20, z: 45, heading: 0, speed: 0 });

export function lifeTests(check) {
  // Plogat östra körfält och ficka: bussen kommer i tid och svänger in
  {
    const g = createGame();
    parkTruck(g);
    clear(g, [0, -40, 3.5, 70]);
    clear(g, [3.5, -20, 6.5, -8]);
    g.t = tAt(BUS.start - 1);
    run(g, 2);
    const waited = g.bus.phase === 'waiting';
    let arrived = null;
    g.events.on('busArrived', (b) => { arrived = { ...b }; });
    run(g, 40);
    check('Buss: väntar till 06:05', waited);
    check('Buss: kommer i tid på plogad väg', arrived && !arrived.late && !arrived.stuck, arrived ? `${arrived.arrivedAt.toFixed(0)} min` : 'kom aldrig');
    check('Buss: svänger in i plogad ficka', arrived?.atBay === true);
    run(g, 40);
    check('Buss: åker vidare efter hållplatsen', g.bus.phase === 'leaving' || g.bus.phase === 'gone', g.bus.phase);
  }

  // Oplogat: bussen kryper och fastnar, och det kostar en stjärna
  {
    const g = createGame();
    parkTruck(g);
    g.t = tAt(BUS.start);
    let stuck = 0;
    g.events.on('busStuck', () => stuck++);
    run(g, 60);
    check('Buss: fastnar i djup snö', g.bus.stuck && stuck === 1 && g.bus.arrivedAt === null, `z ${g.bus.z.toFixed(1)}`);
    const r = rateDay({ ...g, progress: 0.97 });
    check('Buss: fast buss kostar en stjärna', r.stars === 2 && /fastnade/.test(r.bus), `${r.stars} ${r.bus}`);
  }

  // Plogbilen står kvar vid starten: bussen kör inte ut ovanpå den
  {
    const g = createGame();
    g.t = tAt(BUS.start + 1);
    run(g, 3);
    const stillWaiting = g.bus.phase === 'waiting';
    const z0 = g.truck.z;
    run(g, 3, { throttle: 1 });
    check('Buss: dyker inte upp ovanpå plogbilen', stillWaiting && g.truck.z < z0 - 3, `${g.bus.phase}, bilen flyttade ${(z0 - g.truck.z).toFixed(1)} m`);
  }

  // Plogbilen i körfältet: bussen väntar bakom och tutar
  {
    const g = createGame();
    clear(g, [0, -40, 3.5, 70]);
    Object.assign(g.truck, { x: 1.8, z: 30, heading: Math.PI, speed: 0 });
    g.t = tAt(BUS.start);
    let honks = 0;
    g.events.on('busBlocked', () => honks++);
    run(g, 20);
    const gap = g.bus.z - g.truck.z;
    check('Buss: väntar bakom plogbilen', gap > BUS.halfLength + 3 && g.bus.speed < 0.1, `avstånd ${gap.toFixed(1)}`);
    check('Buss: tutar när den väntar', honks >= 1, `tut ${honks}`);
  }

  // Bilarna: fri uppfart betyder att grannen kommer iväg, igenplogad inte
  {
    const g = createGame();
    parkTruck(g);
    const lind = g.driveways.find((d) => d.id === 'lindqvist');
    for (const k of lind.cells) g.snow.depth[k] = 0.9; // vallen hamnade i uppfarten
    g.t = tAt(CARS[0].leaveAt + 0.5);
    let waiting = null;
    let left = [];
    g.events.on('carWaiting', (c) => { waiting = c.id; });
    g.events.on('carLeft', (c) => left.push(c.id));
    run(g, 5);
    const berg = g.cars.find((c) => c.id === 'berg');
    check('Bilar: grannen väntar på sin tid', berg.phase === 'parked', berg.phase);
    run(g, 25);
    const car = g.cars.find((c) => c.id === 'lindqvist');
    check('Bilar: igenplogad uppfart, grannen kommer inte iväg', car.phase === 'waiting' && waiting === 'lindqvist', car.phase);
    for (const k of lind.cells) g.snow.depth[k] = 0;
    run(g, 30);
    check('Bilar: när uppfarten plogats åker grannen', car.phase === 'gone' && left.includes('lindqvist'), car.phase);
  }

  // Plogbilen kan inte köra igenom en parkerad bil
  {
    const g = createGame();
    const car = g.cars[0];
    Object.assign(g.truck, { x: 0, z: car.z, heading: Math.PI / 2, speed: 0 });
    run(g, 5, { throttle: 1 });
    const front = g.truck.x + 4.9;
    check('Bilar: plogbilen krockar med parkerad bil', front < car.x - 2.2 + 0.6, front.toFixed(2));
  }
}
