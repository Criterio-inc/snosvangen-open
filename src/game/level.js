// Dagens ort som ren data. Varje ort ligger i src/game/levels/ och väljs
// med useLevel() innan spelet skapas (main.js gör det efter veckans dag).
// Allt som exporteras här är levande bindningar: efter useLevel() ser alla
// moduler den nya ortens gator, hus och lyktor. Snöby är förvalt, så att
// tester och verktyg fungerar utan att välja ort.
import { GROUND, rect } from './levels/shapes.js';
import snoby from './levels/snoby.js';
import sjoviken from './levels/sjoviken.js';
import centrum from './levels/centrum.js';
import sjukhuset from './levels/sjukhuset.js';
import bruket from './levels/bruket.js';

export { GROUND };
export const CELL = 0.3; // snörutans sida i meter

export const LEVELS = { snoby, sjoviken, centrum, sjukhuset, bruket };

export let LEVEL;
export let GRID;
export let START;
export let STREETS;
export let DRIVEWAYS;
export let CARS;
export let CAR_LANE;
export let BUS_ROUTE;
export let SURFACES;
export let GOALS;
export let BUILDINGS;
export let LAMPS;
export let TREES;
export let OBSTACLES;

const shapeRect = (s) => s.rect ?? [s.circle[0] - s.circle[2], s.circle[1] - s.circle[2], s.circle[0] + s.circle[2], s.circle[1] + s.circle[2]];
// side: åt vilket håll fasaden vetter. 1/-1 = ±x, 0 = söder (+z), 2 = norr (-z)
export const footprint = (b) => (b.side === 0 || b.side === 2
  ? [b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2]
  : [b.x - b.d / 2, b.z - b.w / 2, b.x + b.d / 2, b.z + b.w / 2]);

// Väljer ort: ett id ur LEVELS eller en egen definition
export function useLevel(def) {
  const L = typeof def === 'string' ? LEVELS[def] : def;
  if (!L) throw new Error(`Okänd ort: ${def}`);
  LEVEL = L;
  GRID = L.grid;
  START = L.start;
  STREETS = L.streets;
  DRIVEWAYS = L.driveways;
  CARS = L.cars;
  CAR_LANE = L.carLane;
  BUS_ROUTE = L.bus;
  BUILDINGS = L.buildings;
  LAMPS = L.lamps;
  TREES = L.trees;
  // Markytor; senare rader skriver över tidigare
  SURFACES = [
    ...(L.walks ?? []).map((shape) => ({ type: GROUND.WALK, shape })),
    ...STREETS.flatMap((s) => s.shapes.map((shape) => ({ type: GROUND.STREET, shape }))),
    ...(L.areas ?? []).map((a) => ({ type: a.type, shape: a.shape })),
    ...DRIVEWAYS.map((d) => ({ type: GROUND.DRIVEWAY, shape: rect(...d.rect) })),
  ];
  // Delmål: gatorna och ytorna med egna namn
  GOALS = [
    ...STREETS.map((s) => ({ id: s.id, name: s.name, passes: s.passes, shapes: s.shapes, lanes: s.lanes, types: [GROUND.STREET] })),
    ...(L.areas ?? []).filter((a) => a.name).map((a) => ({ id: a.id, name: a.name, passes: 1, shapes: [a.shape], types: [a.type] })),
  ];
  OBSTACLES = [
    ...BUILDINGS.map((b) => ({ rect: footprint(b) })),
    ...LAMPS.map((l) => ({ rect: [l.x - 0.15, l.z - 0.15, l.x + 0.15, l.z + 0.15] })),
    ...TREES.map(([x, z]) => ({ rect: [x - 0.5, z - 0.5, x + 0.5, z + 0.5] })),
    ...(L.props ?? []).filter((p) => p.solid).map((p) => ({ rect: [p.x - p.w / 2, p.z - p.d / 2, p.x + p.w / 2, p.z + p.d / 2] })),
  ];
  return L;
}
useLevel(snoby);

export const cellIndex = (i, j) => j * GRID.nx + i;
export const cellX = (i) => GRID.x0 + (i + 0.5) * CELL;
export const cellZ = (j) => GRID.z0 + (j + 0.5) * CELL;
export const toCell = (x, z) => [Math.floor((x - GRID.x0) / CELL), Math.floor((z - GRID.z0) / CELL)];

export function inShape(s, x, z) {
  if (s.rect) {
    const [x1, z1, x2, z2] = s.rect;
    return x >= x1 && x <= x2 && z >= z1 && z <= z2;
  }
  const [cx, cz, r] = s.circle;
  return (x - cx) ** 2 + (z - cz) ** 2 <= r * r;
}

// Alla rutor vars mittpunkt ligger i någon av formerna (utan dubbletter)
export function cellsInShapes(shapes, filter = () => true) {
  const seen = new Set();
  for (const s of shapes) {
    const [x1, z1, x2, z2] = shapeRect(s);
    const [i1, j1] = toCell(x1, z1);
    const [i2, j2] = toCell(x2, z2);
    for (let j = Math.max(0, j1); j <= Math.min(GRID.nz - 1, j2); j++) {
      for (let i = Math.max(0, i1); i <= Math.min(GRID.nx - 1, i2); i++) {
        const k = cellIndex(i, j);
        if (!seen.has(k) && inShape(s, cellX(i), cellZ(j)) && filter(k)) seen.add(k);
      }
    }
  }
  return [...seen];
}

export const cellsInRect = (r, filter) => cellsInShapes([{ rect: r }], filter);

export function buildGroundMap() {
  const ground = new Uint8Array(GRID.nx * GRID.nz);
  for (const s of SURFACES) for (const c of cellsInShapes([s.shape])) ground[c] = s.type;
  return ground;
}
