// Snöby, måndagens ort: kvarteret kring Storgatan. Storgatan är bred och
// plogas i två drag, ett åt varje håll med vallen mot varsin kant, och har
// vändplaner i båda ändar. Runt kvarteret går tre smala gator i ett drag.
import { GROUND, rect, circle, hm } from './shapes.js';

// Östra trottoarens lyktor står mellan uppfarterna och busskurens ficka
const LAMPS = [41, 20, 9, -23, -35, -49].map((z) => ({ x: 5.9, z, side: -1 }));
for (let z = 30; z > -46; z -= 18) LAMPS.push({ x: -5.9, z, side: 1 });
for (let x = -12; x > -38; x -= 13) {
  LAMPS.push({ x, z: -47.8, side: 0, dz: -1 });
  LAMPS.push({ x: x - 4, z: 35.8, side: 0, dz: 1 });
}
for (let z = 26; z > -48; z -= 20) LAMPS.push({ x: -36.8, z, side: -1 });

export default {
  id: 'snoby',
  town: 'Snöby',
  grid: { x0: -50, z0: -73, nx: 227, nz: 487 }, // x -50..18, z -73..73
  // Startar i östra körfältet vid södra vändplanen, på väg norrut
  start: { x: 1.8, z: 56, heading: Math.PI },

  // passes: hur många drag gatan behöver. walk: trottoarens bredd
  streets: [
    {
      id: 'storgatan', name: 'Storgatan', passes: 2, width: 7, walk: 2,
      shapes: [rect(-3.5, -61, 3.5, 61), circle(0, -61, 9), circle(0, 61, 9)],
      lanes: [{ id: 'ost', name: 'norrut', shapes: [rect(0, -61, 3.5, 61)] }, { id: 'vast', name: 'söderut', shapes: [rect(-3.5, -61, 0, 61)] }],
    },
    { id: 'kyrkvagen', name: 'Kyrkvägen', passes: 1, width: 3.6, shapes: [rect(-40, -52.8, -3.5, -49.2), circle(-3.5, -49.2, 4.5)] },
    { id: 'backgatan', name: 'Bäckgatan', passes: 1, width: 3.6, shapes: [rect(-41.8, -52.8, -38.2, 40.8), circle(-38.2, -49.2, 4.5), circle(-38.2, 37.2, 4.5)] },
    { id: 'sodravagen', name: 'Södra vägen', passes: 1, width: 3.6, shapes: [rect(-40, 37.2, -3.5, 40.8), circle(-3.5, 37.2, 4.5)] },
  ],
  walks: [rect(3.5, -55, 5.5, 55), rect(-5.5, -46, -3.5, 34)],
  // Ytor som läggs efter gatorna, med egna delmål
  areas: [
    { id: 'busskuren', name: 'Busskuren', type: GROUND.BAY, shape: rect(3.5, -20, 6.5, -8) },
    { id: 'skolan', name: 'Skolans parkering', type: GROUND.PARKING, shape: rect(-30, -61, -14, -52.8) },
  ],

  driveways: [
    { id: 'lindqvist', name: 'Lindqvists uppfart', rect: [5.5, 43.4, 10, 46.6] },
    { id: 'berg', name: 'Bergs uppfart', rect: [5.5, 23.4, 10, 26.6] },
    { id: 'nyman', name: 'Nymans uppfart', rect: [5.5, 3.4, 10, 6.6] },
    { id: 'holm', name: 'Holms uppfart', rect: [5.5, -31.6, 10, -28.4] },
  ],
  // Grannarnas bilar backar ut åt väster till laneX och kör söderut (+z)
  cars: [
    { id: 'lindqvist', owner: 'Lindqvist', driveway: 'lindqvist', x: 8.0, z: 45, leaveAt: hm(6, 35), color: 0x8a2e2a },
    { id: 'berg', owner: 'Berg', driveway: 'berg', x: 8.0, z: 25, leaveAt: hm(6, 45), color: 0x2f4f6f },
    { id: 'nyman', owner: 'Nyman', driveway: 'nyman', x: 8.0, z: 5, leaveAt: hm(6, 55), color: 0xc8c4ba },
    { id: 'holm', owner: 'Holm', driveway: 'holm', x: 8.0, z: -30, leaveAt: hm(7, 5), color: 0x3d5a3d },
  ],
  carLane: { x: -1.8, goneZ: 80 },

  // Bussen kör norrut (-z) i östra körfältet och svänger in i fickan
  bus: { street: 'Storgatan', x: 1.8, bayX: 5.0, fromZ: 60, stopZ: -14, goneZ: -70, bay: 'busskuren', hint: 'Är östra sidan av Storgatan plogad?' },

  // side: åt vilket håll fasaden vetter (±x, 0 = mot +z)
  buildings: [
    { kind: 'house', x: 13, z: 45, w: 6, d: 6, h: 3.2, color: 'red', side: -1 },
    { kind: 'house', x: 13, z: 25, w: 6, d: 6, h: 3.4, color: 'yellow', side: -1 },
    { kind: 'house', x: 13, z: 5, w: 6, d: 6, h: 3.1, color: 'red', side: -1 },
    { kind: 'house', x: 13, z: -30, w: 6, d: 6, h: 3.3, color: 'white', side: -1 },
    { kind: 'house', x: -11, z: 24, w: 6.5, d: 6, h: 3.2, color: 'white', side: 1 },
    { kind: 'house', x: -11, z: 4, w: 6.5, d: 6, h: 3.4, color: 'yellow', side: 1 },
    { kind: 'house', x: -11, z: -16, w: 6.5, d: 6, h: 3.1, color: 'red', side: 1 },
    { kind: 'house', x: -11, z: -36, w: 6.5, d: 6, h: 3.3, color: 'yellow', side: 1 },
    { kind: 'house', x: -31, z: 22, w: 6, d: 6, h: 3.2, color: 'red', side: -1 },
    { kind: 'house', x: -31, z: -2, w: 6, d: 6, h: 3.3, color: 'white', side: -1 },
    { kind: 'house', x: -31, z: -26, w: 6, d: 6, h: 3.1, color: 'red', side: -1 },
    { kind: 'house', x: -47, z: 10, w: 6, d: 5, h: 3.2, color: 'yellow', side: 1 },
    { kind: 'house', x: -47, z: -20, w: 6, d: 5, h: 3.2, color: 'red', side: 1 },
    { kind: 'school', x: -22, z: -67, w: 12, d: 9, h: 6.2, color: 'school', side: 0, sign: 'SKOLA' },
    { kind: 'shelter', x: 7.6, z: -14, w: 1.6, d: 4.5, h: 2.4, color: 'shelter', side: -1 },
  ],
  lamps: LAMPS,
  trees: [
    [16.5, 55], [16, 35], [16.5, 15], [16, -6], [16.5, -20], [15.5, -45],
    [-20, 30], [-21, 10], [-20, -8], [-21, -40], [-24, 2],
    [-45.5, 30], [-46, -5], [-45, -40], [-35, -62], [-9, -64],
  ],

  // Gatuskyltar i korsningarna. along: gatan går längs z
  corners: [
    { x: -6.4, z: -47.4, names: ['Storgatan', 'Kyrkvägen'] },
    { x: -6.4, z: 35.6, names: ['Storgatan', 'Södra vägen'] },
    { x: -36.6, z: -47.4, names: ['Bäckgatan', 'Kyrkvägen'] },
    { x: -36.6, z: 35.6, names: ['Bäckgatan', 'Södra vägen'] },
  ],
  labels: [['Storgatan', 0, 45], ['Storgatan', 0, 0], ['Storgatan', 0, -42], ['Kyrkvägen', -21, -51], ['Bäckgatan', -40, 18], ['Bäckgatan', -40, -28], ['Södra vägen', -21, 39]],

  // Folk: barn [modell, x, z, vridning] (två första vid skolan, två sista
  // vid busskuren och kliver på bussen), läraren, och fotgängare
  // [modell, från klockslag, x, z, till z] som går norrut på trottoaren
  people: {
    kids: [['female-a', -16.5, -55.2, 0], ['male-a', -18.4, -55.6, 0.2], ['female-b', 8.6, -12.4, -Math.PI / 2], ['male-b', 8.4, -15.2, -Math.PI / 2]],
    teacher: [-22, -61.6, 0],
    walkers: [['male-c', hm(6, 25), 4.5, 42, -50], ['female-c', hm(6, 40), -4.5, 30, -46], ['male-b', hm(6, 55), 4.5, 2, -50], ['female-a', hm(7, 5), -4.5, -10, -46]],
  },

  // Landskapet runt orten
  scenery: { church: [-34, -104, 0.4], lake: null },
};
