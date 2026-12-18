// Tester för steg 3: körfält per drag och morgonens betyg. Körs från sim-test.mjs.
import { createGame, tickGame } from '../src/game/state.js';
import { rateDay } from '../src/game/rating.js';
import { STEP } from '../src/core/loop.js';
import { DAY } from '../src/game/clock.js';
import { drivePath } from './test-streets.mjs';

export function dayTests(check) {
  // Körfälten: ett drag norrut gör östra körfältet klart, inte västra
  {
    const g = createGame();
    const lanes = [];
    g.events.on('laneDone', (e) => lanes.push(e.lane.id));
    drivePath(g, [[1.8, -50]]);
    tickGame(g, STEP);
    const street = g.goals.find((x) => x.id === 'storgatan');
    const ost = street.lanes.find((l) => l.id === 'ost');
    const vast = street.lanes.find((l) => l.id === 'vast');
    check('Dag: Storgatan har två körfält', street.lanes.length === 2 && street.passes === 2);
    check('Dag: drag norrut ger östra körfältet', ost.progress > 0.8 && vast.progress < 0.3, `öst ${ost.progress.toFixed(2)} väst ${vast.progress.toFixed(2)}`);
  }

  // Betyget som ren regel
  {
    const goals = [{ name: 'A', done: true }, { name: 'B', done: false }];
    const free = [{ name: 'Lindqvists uppfart', blocked: false }];
    const blocked = [{ name: 'Lindqvists uppfart', blocked: true }];
    const r3 = rateDay({ goals, driveways: free, progress: 0.97, allDoneAt: null, minutes: DAY.wake });
    const r2 = rateDay({ goals, driveways: free, progress: 0.8, allDoneAt: null, minutes: DAY.wake });
    const r0 = rateDay({ goals, driveways: free, progress: 0.2, allDoneAt: null, minutes: DAY.wake });
    const sur = rateDay({ goals, driveways: blocked, progress: 0.97, allDoneAt: null, minutes: DAY.wake });
    const early = rateDay({ goals, driveways: free, progress: 1, allDoneAt: DAY.wake - 30, minutes: DAY.wake - 30 });
    check('Betyg: tre stjärnor när nästan allt är plogat', r3.stars === 3, String(r3.stars));
    check('Betyg: två stjärnor vid 80 %', r2.stars === 2, String(r2.stars));
    check('Betyg: noll stjärnor vid 20 %', r0.stars === 0, String(r0.stars));
    check('Betyg: igenplogad uppfart kostar en stjärna', sur.stars === 2 && sur.blocked.length === 1, String(sur.stars));
    check('Betyg: klart före 07:30 blir Tidig fågel', early.early && early.title === 'Tidig fågel' && early.doneAt === '07:00', `${early.title} ${early.doneAt}`);
  }

  // Dagen avgörs en gång, när orten vaknar
  {
    const g = createGame();
    let ends = 0;
    g.events.on('dayEnd', () => ends++);
    for (let i = 0; i < (DAY.realSeconds + 2) / STEP; i++) tickGame(g, STEP);
    check('Dag: betyget kommer när orten vaknar', g.dayOver && ends === 1 && g.rating.stars === 0, `ends ${ends}`);
  }

  // ...eller direkt när hela planen är klar
  {
    const g = createGame();
    let rating = null;
    g.events.on('dayEnd', (r) => { rating = r; });
    for (const goal of g.goals) for (const k of goal.cells) g.snow.depth[k] = 0;
    for (let i = 0; i < 20; i++) tickGame(g, STEP);
    check('Dag: hela planen klar avgör dagen direkt', rating && rating.stars === 3 && rating.early, rating ? `${rating.stars} ${rating.title}` : 'inget betyg');
  }
}
