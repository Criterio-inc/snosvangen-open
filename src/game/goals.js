// Delmål och uppfarter. Ett delmål är klart när nästan alla dess rutor är
// plogade; då kommer plinget. Breda gator har körfält som plogas i varsitt
// drag. En uppfart blir igenplogad om vallen hamnar där.
import { GOALS, DRIVEWAYS, cellsInRect, cellsInShapes } from './level.js';
import { CLEAR } from './snow.js';

export const DONE_AT = 0.88; // kanten mot vallen får ha lite snö kvar
const BLOCKED_AT = 0.4; // medeldjup i uppfarten som räknas som igenplogad

export function createGoals(snow) {
  return GOALS.map((g) => {
    const ok = (k) => g.types.includes(snow.ground[k]);
    return {
      id: g.id,
      name: g.name,
      passes: g.passes,
      cells: Int32Array.from(cellsInShapes(g.shapes, ok)),
      lanes: (g.lanes ?? []).map((l) => ({ id: l.id, name: l.name, cells: Int32Array.from(cellsInShapes(l.shapes, ok)), progress: 0, done: false })),
      progress: 0,
      done: false,
    };
  });
}

export function createDriveways() {
  return DRIVEWAYS.map((d) => ({ id: d.id, name: d.name, cells: Int32Array.from(cellsInRect(d.rect)), fill: 0, blocked: false }));
}

function share(cells, snow) {
  if (!cells.length) return 1;
  let clear = 0;
  for (const k of cells) if (snow.depth[k] < CLEAR) clear++;
  return clear / cells.length;
}

export function updateGoals(goals, snow, events) {
  for (const g of goals) {
    for (const lane of g.lanes) {
      lane.progress = share(lane.cells, snow);
      if (!lane.done && lane.progress >= DONE_AT) {
        lane.done = true;
        events.emit('laneDone', { goal: g, lane });
      }
    }
    g.progress = share(g.cells, snow);
    if (!g.done && g.progress >= DONE_AT) {
      g.done = true;
      events.emit('goalDone', g);
      if (goals.every((x) => x.done)) events.emit('allDone', goals);
    }
  }
}

export function updateDriveways(driveways, snow, events) {
  for (const d of driveways) {
    let sum = 0;
    for (const k of d.cells) sum += snow.depth[k];
    d.fill = d.cells.length ? sum / d.cells.length : 0;
    if (!d.blocked && d.fill > BLOCKED_AT) {
      d.blocked = true;
      events.emit('drivewayBlocked', d);
    } else if (d.blocked && d.fill < BLOCKED_AT * 0.5) {
      d.blocked = false;
      events.emit('drivewayCleared', d);
    }
  }
}

// Andel av alla delmålens rutor som är plogade
export function overallProgress(goals) {
  let n = 0;
  let sum = 0;
  for (const g of goals) {
    n += g.cells.length;
    sum += g.progress * g.cells.length;
  }
  return n ? sum / n : 0;
}
