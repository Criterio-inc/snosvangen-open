// Snön som ett rutnät av djup i meter. Bladet tar snön under sig och lägger
// den som last framför bilen. Lasten rinner av längs bladet och läggs i en
// vall bortom den släpande änden. Lyfts bladet eller backar man faller
// lasten där bladet står.
import { CELL, GRID, GROUND, buildGroundMap, cellIndex, toCell, cellX, cellZ } from './level.js';
import { bladeEnds, forward, right } from './truck.js';

export const BASE_DEPTH = 0.32; // på gator och trottoarer
export const YARD_DEPTH = 0.42; // tomterna har mer snö och drivor, så gatan syns som en sänka
export const RESIDUE = 0.012; // tunt lager som bladet lämnar
export const CLEAR = 0.06; // under detta räknas rutan som plogad
const AREA = CELL * CELL;
const REACH = 0.3; // hur långt från bladlinjen rutor plogas helt
const EDGE = 0.75; // mjuk slänt utanför REACH där bladet tar en del (kantutjämning)
const REPOSE = 0.32; // största höjdskillnad mellan grannrutor i en vall
const MAX_PILE = 1.6;

// factor: dagens snöfall relativt en vanlig dag (veckans dagar skiljer sig)
export function createSnow(rnd, { packing = true, factor = 1 } = {}) {
  const n = GRID.nx * GRID.nz;
  const depth = new Float32Array(n);
  const ground = buildGroundMap();
  for (let j = 0; j < GRID.nz; j++) {
    for (let i = 0; i < GRID.nx; i++) {
      // Lite drivor: mjukt brus från två vågor plus slump, mer på tomterna
      const x = cellX(i);
      const z = cellZ(j);
      const k = cellIndex(i, j);
      const yard = ground[k] === GROUND.YARD;
      const wave = Math.sin(x * 0.35 + z * 0.11) * 0.025 + Math.sin(z * 0.23 - x * 0.07) * 0.02;
      const drift = yard ? Math.sin(x * 0.13 - z * 0.09) * 0.06 + Math.sin(z * 0.07 + x * 0.21) * 0.04 : 0;
      depth[k] = ((yard ? YARD_DEPTH : BASE_DEPTH) + wave + drift + (rnd() - 0.5) * 0.012) * factor;
    }
  }
  // dirtyBox: rutor som ändrats sedan vyn senast ritade om snön [i1, j1, i2, j2]
  return { depth, ground, packing, dirty: true, version: 0, dirtyBox: [0, 0, GRID.nx - 1, GRID.nz - 1] };
}

export function totalVolume(snow) {
  let v = 0;
  for (let k = 0; k < snow.depth.length; k++) v += snow.depth[k];
  return v * AREA;
}

// Ett steg: bladet plogar, lasten rinner av, hjulen packar
export function plowStep(snow, truck, dt) {
  truck.plowRate = 0;
  truck.spillRate = 0;
  const blade = bladeEnds(truck);
  const moving = Math.abs(truck.speed) > 0.05;

  if (truck.bladeDown && truck.speed > 0.05) {
    const vol = scrape(snow, blade.leading, blade.trailing, blade.normal);
    truck.load += vol;
    truck.plowRate = vol / dt;
  }

  if (truck.load > 1e-5) {
    if (!truck.bladeDown) {
      // Lyft bladet: lasten faller där bladet står
      deposit(snow, blade.center[0], blade.center[1], truck.load, 1.4);
      truck.load = 0;
    } else if (truck.speed < -0.3) {
      // Backa: lasten blir kvar som en hög framför där bladet var
      const v = Math.min(truck.load, 2.5 * dt);
      deposit(snow, blade.center[0], blade.center[1], v, 1.3);
      truck.load -= v;
    } else if (moving) {
      spill(snow, truck, blade, dt);
    }
  }

  if (snow.packing && moving) packWheels(snow, truck);
}

// Tar snön inom REACH från bladlinjen och returnerar volymen. Bara snö
// framför bladet (längs normalen n) tas, så vallen bakom änden får ligga kvar.
function scrape(snow, a, b, [nx, nz]) {
  const [ax, az] = a;
  const [bx, bz] = b;
  const outer = REACH + EDGE;
  const [i1, j1] = toCell(Math.min(ax, bx) - outer, Math.min(az, bz) - outer);
  const [i2, j2] = toCell(Math.max(ax, bx) + outer, Math.max(az, bz) + outer);
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let vol = 0;
  for (let j = Math.max(0, j1); j <= Math.min(GRID.nz - 1, j2); j++) {
    for (let i = Math.max(0, i1); i <= Math.min(GRID.nx - 1, i2); i++) {
      const x = cellX(i);
      const z = cellZ(j);
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
      const ex = ax + dx * t - x;
      const ez = az + dz * t - z;
      const e2 = ex * ex + ez * ez;
      if (e2 > outer * outer) continue;
      // Bakom bladet tas inget, utom vid den ledande änden (t = 0) som tar åt sidan.
      // Då får vallen bakom den släpande änden ligga kvar.
      if (t > 0 && -(ex * nx + ez * nz) < -0.12) continue;
      const k = cellIndex(i, j);
      // Innanför REACH blir bara resten kvar; i kanten en mjuk slänt
      const e = Math.sqrt(e2);
      const keep = e <= REACH ? 0 : (e - REACH) / EDGE;
      const target = RESIDUE + keep * keep * (3 - 2 * keep) * (snow.depth[k] - RESIDUE);
      const take = snow.depth[k] - target;
      if (take > 1e-4) {
        vol += take * AREA;
        snow.depth[k] = target;
      }
    }
  }
  if (vol > 0) markDirty(snow, i1, j1, i2, j2);
  return vol;
}

// Lasten rinner mot den släpande änden och läggs bortom den
function spill(snow, truck, blade, dt) {
  const v = Math.max(0, truck.speed);
  const slant = Math.abs(Math.sin(truck.bladeAngle));
  const over = Math.max(0, truck.load - 2.6);
  const rate = truck.load * (slant * v * 0.35 + 0.15) + over * 2;
  const vol = Math.min(truck.load, rate * dt);
  if (vol <= 0) return;
  const [ux, uz] = blade.dir;
  const s = truck.bladeAngle >= 0 ? 1 : -1;
  const [fx, fz] = forward(truck);
  const px = blade.trailing[0] + ux * s * 1.2 - fx * 0.45;
  const pz = blade.trailing[1] + uz * s * 1.2 - fz * 0.45;
  deposit(snow, px, pz, vol, 0.75);
  truck.load -= vol;
  truck.spillRate = vol / dt;
  truck.spillX = px;
  truck.spillZ = pz;
}

// Lägger volym som en mjuk kulle och låter den rasa till en rimlig vinkel
export function deposit(snow, x, z, vol, radius) {
  const [ci, cj] = toCell(x, z);
  const r = Math.ceil(radius / CELL);
  const cells = [];
  let wsum = 0;
  for (let j = cj - r; j <= cj + r; j++) {
    for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= GRID.nx || j >= GRID.nz) continue;
      const d2 = (cellX(i) - x) ** 2 + (cellZ(j) - z) ** 2;
      if (d2 > radius * radius) continue;
      const w = 1 - d2 / (radius * radius);
      cells.push([cellIndex(i, j), w]);
      wsum += w;
    }
  }
  if (!cells.length) return; // utanför rutnätet: snön försvinner över kanten
  for (const [k, w] of cells) snow.depth[k] += (vol / AREA) * (w / wsum);
  relax(snow, ci - r - 2, cj - r - 2, ci + r + 2, cj + r + 2);
  markDirty(snow, ci - r - 2, cj - r - 2, ci + r + 2, cj + r + 2);
}

// Rasar branta kanter till grannarna så att vallar får naturlig form
function relax(snow, i1, j1, i2, j2) {
  const d = snow.depth;
  for (let pass = 0; pass < 3; pass++) {
    for (let j = Math.max(1, j1); j <= Math.min(GRID.nz - 2, j2); j++) {
      for (let i = Math.max(1, i1); i <= Math.min(GRID.nx - 2, i2); i++) {
        const k = cellIndex(i, j);
        const limit = d[k] > MAX_PILE ? 0 : REPOSE;
        for (const n of [k - 1, k + 1, k - GRID.nx, k + GRID.nx]) {
          const diff = d[k] - d[n];
          if (diff > limit) {
            const move = (diff - limit) * 0.25;
            d[k] -= move;
            d[n] += move;
          }
        }
      }
    }
  }
}

// Hjulen packar snön till spår där bladet inte gått
function packWheels(snow, truck) {
  const [fx, fz] = forward(truck);
  const [rx, rz] = right(truck);
  for (const [along, side] of [[2.7, 1.1], [2.7, -1.1], [-1.7, 1.1], [-1.7, -1.1]]) {
    const [i, j] = toCell(truck.x + fx * along + rx * side, truck.z + fz * along + rz * side);
    if (i < 0 || j < 0 || i >= GRID.nx || j >= GRID.nz) continue;
    const k = cellIndex(i, j);
    const packed = Math.max(0.09, snow.depth[k] * 0.55);
    if (snow.depth[k] > packed) {
      snow.depth[k] = packed;
      markDirty(snow, i, j, i, j);
    }
  }
}

function markDirty(snow, i1, j1, i2, j2) {
  snow.dirty = true;
  snow.version++;
  const b = snow.dirtyBox;
  snow.dirtyBox = b
    ? [Math.min(b[0], i1), Math.min(b[1], j1), Math.max(b[2], i2), Math.max(b[3], j2)]
    : [i1, j1, i2, j2];
}

