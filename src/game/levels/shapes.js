// Byggstenar för orternas kartor. Former: { rect: [x1, z1, x2, z2] } eller
// { circle: [x, z, r] }. Norr är -z, öster är +x.

// Markslag under snön
export const GROUND = { YARD: 0, STREET: 1, WALK: 2, BAY: 3, PARKING: 4, DRIVEWAY: 5 };

export const rect = (x1, z1, x2, z2) => ({ rect: [x1, z1, x2, z2] });
export const circle = (x, z, r) => ({ circle: [x, z, r] });

// Lyktor med jämna mellanrum längs en linje. side/dz: åt vilket håll armen pekar
export function lampRow(n, from, step, at) {
  return Array.from({ length: n }, (_, i) => at(from + i * step));
}

// Klockslag i minuter efter midnatt
export const hm = (h, m) => h * 60 + m;
