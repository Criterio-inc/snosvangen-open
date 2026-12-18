// Tester för orternas kartor. Varje ort i LEVELS kontrolleras: att plogbilen
// startar på en gata, att alla delmål går att nå, att hus, lyktor och träd
// inte står på gatorna, att uppfarterna ansluter till en gata, att bussen har
// en väg och att en kort körning fungerar. Körs från sim-test.mjs.
import {
  LEVELS, useLevel, GRID, GROUND, CELL, START, STREETS, GOALS, DRIVEWAYS, CARS, CAR_LANE, BUS_ROUTE,
  BUILDINGS, LAMPS, TREES, LEVEL, footprint, buildGroundMap, cellsInShapes, cellsInRect, toCell, cellIndex,
} from '../src/game/level.js';
import { createGame, tickGame } from '../src/game/state.js';
import { STEP } from '../src/core/loop.js';
import { DAYS } from '../src/game/week.js';

const DRIVABLE = [GROUND.STREET, GROUND.BAY, GROUND.PARKING, GROUND.DRIVEWAY];

export function levelTests(check) {
  check('Orter: varje veckodag har en ort', DAYS.every((d) => LEVELS[d.level]) && new Set(DAYS.map((d) => d.level)).size === DAYS.length);

  for (const id of Object.keys(LEVELS)) {
    useLevel(id);
    const name = `Ort ${LEVEL.town}`;
    const ground = buildGroundMap();
    const at = (x, z) => {
      const [i, j] = toCell(x, z);
      return i < 0 || j < 0 || i >= GRID.nx || j >= GRID.nz ? -1 : ground[cellIndex(i, j)];
    };

    check(`${name}: lagom stor spelyta`, GRID.nx * GRID.nz <= 135000, `${GRID.nx}x${GRID.nz}`);
    check(`${name}: plogbilen startar på en gata`, at(START.x, START.z) === GROUND.STREET);

    // Alla delmål har rutor av sitt slag
    const thin = GOALS.filter((g) => cellsInShapes(g.shapes, (k) => g.types.includes(ground[k])).length < 40);
    check(`${name}: alla delmål har yta`, thin.length === 0, thin.map((g) => g.id).join(', '));
    check(`${name}: 4 till 7 delmål`, GOALS.length >= 4 && GOALS.length <= 7, GOALS.length);

    // Allt körbart hänger ihop med starten
    const seen = new Uint8Array(ground.length);
    const [si, sj] = toCell(START.x, START.z);
    const queue = [cellIndex(si, sj)];
    seen[queue[0]] = 1;
    while (queue.length) {
      const k = queue.pop();
      const i = k % GRID.nx;
      const j = (k - i) / GRID.nx;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= GRID.nx || nj >= GRID.nz) continue;
        const nk = cellIndex(ni, nj);
        if (!seen[nk] && (DRIVABLE.includes(ground[nk]) || ground[nk] === GROUND.WALK)) { seen[nk] = 1; queue.push(nk); }
      }
    }
    const cut = GOALS.filter((g) => cellsInShapes(g.shapes, (k) => g.types.includes(ground[k]) && !seen[k]).length > 20);
    check(`${name}: alla delmål går att nå från starten`, cut.length === 0, cut.map((g) => g.id).join(', '));

    // Hus, lyktor och träd står inte på något körbart
    // (busskurar står med flit på trottoaren vid fickan)
    const blocking = BUILDINGS.filter((b) => b.kind !== 'shelter' && cellsInRect(footprint(b), (k) => DRIVABLE.includes(ground[k]) || ground[k] === GROUND.WALK).length > 0);
    check(`${name}: inga hus på gator eller trottoarer`, blocking.length === 0, blocking.map((b) => `${b.kind} ${b.x},${b.z}`).join('; '));
    const lampsOn = LAMPS.filter((l) => DRIVABLE.includes(at(l.x, l.z)));
    check(`${name}: inga lyktor på gatan`, lampsOn.length === 0, lampsOn.map((l) => `${l.x},${l.z}`).join('; '));
    const treesOn = TREES.filter(([x, z]) => at(x, z) > GROUND.YARD);
    check(`${name}: inga träd på gator`, treesOn.length === 0, treesOn.map((t) => t.join(',')).join('; '));

    // Uppfarterna ansluter till en gata i väster, bilarna står på dem
    const loose = DRIVEWAYS.filter((d) => {
      const zMid = (d.rect[1] + d.rect[3]) / 2;
      for (let x = d.rect[0] - 0.2; x > d.rect[0] - 3; x -= 0.3) if (at(x, zMid) === GROUND.STREET) return false;
      return true;
    });
    check(`${name}: uppfarterna ansluter till en gata`, loose.length === 0, loose.map((d) => d.id).join(', '));
    const carsOff = CARS.filter((c) => {
      const d = DRIVEWAYS.find((x) => x.id === c.driveway);
      return !d || c.x < d.rect[0] || c.x > d.rect[2] || c.z < d.rect[1] || c.z > d.rect[3];
    });
    check(`${name}: bilarna står på sina uppfarter`, carsOff.length === 0, carsOff.map((c) => c.id).join(', '));
    const laneOk = CARS.every((c) => at(CAR_LANE.x, c.z) === GROUND.STREET);
    check(`${name}: bilarna har ett körfält att köra ut i`, laneOk);

    // Bussens väg går på gatan och fickan finns vid hållplatsen
    if (BUS_ROUTE) {
      let offRoad = 0;
      for (let z = BUS_ROUTE.fromZ - 2; z > BUS_ROUTE.stopZ; z -= 1) if (at(BUS_ROUTE.x, z) !== GROUND.STREET) offRoad++;
      check(`${name}: bussen kör på gatan`, offRoad === 0, `${offRoad} m utanför`);
      check(`${name}: busskuren har en ficka`, GOALS.some((g) => g.id === BUS_ROUTE.bay) && at(BUS_ROUTE.bayX, BUS_ROUTE.stopZ) === GROUND.BAY);
    }

    // Skyltar och namn hör till ortens gator
    const names = new Set([...STREETS.map((s) => s.name), ...(LEVEL.areas ?? []).map((a) => a.name)]);
    const strays = [...(LEVEL.corners ?? []).flatMap((c) => c.names), ...(LEVEL.labels ?? []).map((l) => l[0])].filter((n) => !names.has(n));
    check(`${name}: skyltarna har ortens gatunamn`, strays.length === 0, strays.join(', '));

    // En kort körning: bilen rullar iväg från starten och inget blir NaN
    const g = createGame({ town: LEVEL.town });
    for (let i = 0; i < 4 / STEP; i++) tickGame(g, STEP, { throttle: 1 });
    const t = g.truck;
    check(`${name}: plogbilen kommer iväg från starten`, Number.isFinite(t.x) && Math.hypot(t.x - START.x, t.z - START.z) > 5, `${Math.hypot(t.x - START.x, t.z - START.z).toFixed(1)} m`);
    check(`${name}: snön ligger på hela spelytan`, g.snow.depth.length === GRID.nx * GRID.nz && GRID.nx * CELL > 30);
  }
  useLevel('snoby');
}
