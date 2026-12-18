// Krockar mellan plogbilen och hus, lyktor och träd. Bilen är tre cirklar
// längs kroppen plus bladets ändar; hinder är rektanglar.
import { OBSTACLES, GRID, CELL } from './level.js';
import { TRUCK, forward, bladeEnds } from './truck.js';

const BODY = [[-2.8, 1.3], [0, 1.3], [2.8, 1.3]]; // [avstånd framåt, radie]
const MARGIN = 1.0;

// Returnerar krockens styrka (m/s som gick förlorad), 0 om ingen krock.
// extra: rörliga hinder som rektanglar (bussen, bilarna).
export function collideTruck(t, extra = []) {
  const [fx, fz] = forward(t);
  const blade = bladeEnds(t);
  const probes = [
    ...BODY.map(([a, r]) => [t.x + fx * a, t.z + fz * a, r]),
    // Bladet: ändarna, mitten och kvartspunkterna
    ...[0, 0.25, 0.5, 0.75, 1].map((k) => [
      blade.leading[0] + (blade.trailing[0] - blade.leading[0]) * k,
      blade.leading[1] + (blade.trailing[1] - blade.leading[1]) * k,
      0.35,
    ]),
  ];
  let hit = 0;
  const all = extra.length ? OBSTACLES.concat(extra.map((rect) => ({ rect }))) : OBSTACLES;
  for (const [px, pz, r] of probes) {
    for (const o of all) {
      const [x1, z1, x2, z2] = o.rect;
      const cx = Math.max(x1, Math.min(px, x2));
      const cz = Math.max(z1, Math.min(pz, z2));
      const dx = px - cx;
      const dz = pz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      const d = Math.sqrt(d2) || 1e-4;
      const push = r - d;
      const nx = d2 ? dx / d : (px < (x1 + x2) / 2 ? -1 : 1);
      const nz = d2 ? dz / d : 0;
      t.x += nx * push;
      t.z += nz * push;
      hit = Math.max(hit, push);
    }
  }
  // Rutnätets kant är en osynlig vägg
  const xMin = GRID.x0 + MARGIN;
  const xMax = GRID.x0 + GRID.nx * CELL - MARGIN;
  const zMin = GRID.z0 + MARGIN;
  const zMax = GRID.z0 + GRID.nz * CELL - MARGIN;
  const reach = TRUCK.bladeOffset + 0.5;
  for (const [px, pz] of [[t.x + fx * reach, t.z + fz * reach], [t.x - fx * 3.4, t.z - fz * 3.4]]) {
    if (px < xMin) { t.x += xMin - px; hit = Math.max(hit, xMin - px); }
    if (px > xMax) { t.x -= px - xMax; hit = Math.max(hit, px - xMax); }
    if (pz < zMin) { t.z += zMin - pz; hit = Math.max(hit, zMin - pz); }
    if (pz > zMax) { t.z -= pz - zMax; hit = Math.max(hit, pz - zMax); }
  }
  if (hit > 0.01) {
    const lost = Math.abs(t.speed) * 0.7;
    t.speed *= 0.3;
    return lost;
  }
  return 0;
}
