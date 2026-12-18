// Bruket, fredagens ort: industriområdet vid bruket. Bruksvägen går förbi
// fabrikshallen med bussen till skiftbytet. Lastgården framför hallen och
// lagerplanen med containrarna är stora ytor i veckans djupaste snö.
// Verkstadsgatan leder till lagret, Sågvägen till sågverket, och på andra
// sidan vägen bor brukets folk i röda arbetarbostäder.
import { GROUND, rect, circle, hm } from './shapes.js';

const LAMPS = [
  ...[44, 22, -24, -44].map((z) => ({ x: -4.6, z, side: 1 })),
  ...[44, 30, 14, -8, -30, -44].map((z) => ({ x: 5.9, z, side: -1 })),
  ...[-12, -26].map((x) => ({ x, z: -30.6, side: 0, dz: -1 })),
  ...[-12, -24].map((x) => ({ x, z: 28.4, side: 0, dz: 1 })),
  // Strålkastare i lastgårdens hörn
  { x: -18.4, z: -19.6, side: 1 }, { x: -18.4, z: 15.6, side: 1 },
];

export default {
  id: 'bruket',
  town: 'Bruket',
  grid: { x0: -42, z0: -68, nx: 260, nz: 453 }, // x -42..36, z -68..68
  start: { x: 1.8, z: 54, heading: Math.PI },

  streets: [
    {
      id: 'bruksvagen', name: 'Bruksvägen', passes: 2, width: 7, walk: 2,
      shapes: [rect(-3.5, -56, 3.5, 56), circle(0, -56, 9), circle(0, 56, 9)],
      lanes: [{ id: 'ost', name: 'norrut', shapes: [rect(0, -56, 3.5, 56)] }, { id: 'vast', name: 'söderut', shapes: [rect(-3.5, -56, 0, 56)] }],
    },
    { id: 'verkstadsgatan', name: 'Verkstadsgatan', passes: 1, width: 3.6, shapes: [rect(-38, -36, -3.5, -32.4), circle(-3.5, -32.4, 4.5)] },
    { id: 'sagvagen', name: 'Sågvägen', passes: 1, width: 3.6, shapes: [rect(-34, 30.2, -3.5, 33.8), circle(-34, 32, 5), circle(-3.5, 30.2, 4.5)] },
  ],
  walks: [rect(3.5, -50, 5.5, 50)],
  areas: [
    { id: 'lastgarden', name: 'Lastgården', type: GROUND.PARKING, shape: rect(-17, -18, -3.5, 14) },
    { id: 'lagret', name: 'Lagerplanen', type: GROUND.PARKING, shape: rect(-38, -54, -16, -36) },
    { id: 'busskuren', name: 'Busshållplatsen', type: GROUND.BAY, shape: rect(3.5, -26, 6.5, -14) },
  ],

  driveways: [
    { id: 'bostad1', name: 'Ankarbergs uppfart', rect: [5.5, 48.4, 10, 51.6] },
    { id: 'bostad2', name: 'Smedens uppfart', rect: [5.5, 34.4, 10, 37.6] },
    { id: 'bostad3', name: 'Förmannens uppfart', rect: [5.5, 20.4, 10, 23.6] },
    { id: 'bostad4', name: 'Kassörskans uppfart', rect: [5.5, 4.4, 10, 7.6] },
  ],
  cars: [
    { id: 'bostad1', owner: 'Ankarberg', driveway: 'bostad1', x: 8.0, z: 50, leaveAt: hm(6, 30), color: 0x3d5a3d },
    { id: 'bostad2', owner: 'Smeden', driveway: 'bostad2', x: 8.0, z: 36, leaveAt: hm(6, 40), color: 0x8a2e2a },
    { id: 'bostad3', owner: 'Förmannen', driveway: 'bostad3', x: 8.0, z: 22, leaveAt: hm(6, 50), color: 0xc8c4ba },
    { id: 'bostad4', owner: 'Kassörskan', driveway: 'bostad4', x: 8.0, z: 6, leaveAt: hm(7, 0), color: 0x2f4f6f },
  ],
  carLane: { x: -1.8, goneZ: 80 },

  bus: { street: 'Bruksvägen', x: 1.8, bayX: 5.0, fromZ: 60, stopZ: -20, goneZ: -70, bay: 'busskuren', hint: 'Är östra sidan av Bruksvägen plogad? Skiftet börjar sju.' },

  buildings: [
    { kind: 'factory', x: -28.5, z: -2, w: 34, d: 18, h: 10.4, floors: 3, color: 'factory', side: 1, roof: 'flat', sign: 'SNÖBY BRUK', signColors: ['#2b2f38', '#e8b04a'] },
    { kind: 'factory', x: -27, z: 47, w: 14, d: 10, h: 6.2, floors: 2, color: 'red', side: 2, roof: 'flat', sign: 'SÅGVERK', signColors: ['#f2eee4', '#5a2a22'] },
    // Östra sidan: kontoret och arbetarbostäderna
    { kind: 'house', x: 14, z: -10, w: 9, d: 7, h: 6.2, floors: 2, color: 'white', side: -1, sign: 'KONTOR' },
    { kind: 'house', x: 13, z: 50, w: 6, d: 6, h: 3.2, color: 'red', side: -1 },
    { kind: 'house', x: 13, z: 36, w: 6, d: 6, h: 3.2, color: 'red', side: -1 },
    { kind: 'house', x: 13, z: 22, w: 6, d: 6, h: 3.3, color: 'red', side: -1 },
    { kind: 'house', x: 13, z: 6, w: 6, d: 6, h: 3.1, color: 'red', side: -1 },
    { kind: 'shelter', x: 7.6, z: -20, w: 1.6, d: 4.5, h: 2.4, color: 'shelter', side: -1 },
  ],
  lamps: LAMPS,
  trees: [
    [18, 43], [18.5, 29], [18, 14], [20, -30], [24, -48], [-40, 24], [-12, 42], [-10, 60], [-40, -62], [-12, -63],
  ],

  corners: [
    { x: -4.9, z: -30.6, names: ['Bruksvägen', 'Verkstadsgatan'] },
    { x: -4.9, z: 28.4, names: ['Bruksvägen', 'Sågvägen'] },
  ],
  labels: [['Bruksvägen', 0, 40], ['Bruksvägen', 0, 0], ['Bruksvägen', 0, -40], ['Verkstadsgatan', -20, -34], ['Sågvägen', -18, 32], ['Lastgården', -10, -2], ['Lagerplanen', -27, -45]],

  people: {
    // Barn som ska till skolbussen, och folk på väg till skiftet
    kids: [['female-a', 8.4, 26.6, -Math.PI / 2], ['male-a', 8.6, 24.8, -Math.PI / 2], ['female-b', 8.6, -18.4, -Math.PI / 2], ['male-b', 8.4, -21.2, -Math.PI / 2]],
    teacher: null,
    walkers: [['male-c', hm(6, 20), 4.5, 46, -48], ['male-b', hm(6, 30), 4.5, 32, -48], ['female-c', hm(6, 40), 4.5, 18, -48], ['male-a', hm(6, 50), 4.5, 2, -48]],
  },

  scenery: { church: null, lake: null },
  props: [
    // Containrar vid lagerplanen och virkesstaplar vid sågverket
    { x: -34, z: -58.5, w: 6, d: 2.4, h: 2.6, color: 'blue', solid: true },
    { x: -26, z: -58.5, w: 6, d: 2.4, h: 2.6, color: 'red', solid: true },
    { x: -18, z: -58.5, w: 6, d: 2.4, h: 2.6, color: 'green', solid: true },
    { x: -40.4, z: -46, w: 2.4, d: 6, h: 2.6, color: 'grey', solid: true },
    { x: -16, z: 41, w: 7, d: 2.6, h: 1.3, color: 'wood', solid: true },
    { x: -16, z: 45, w: 7, d: 2.6, h: 1.1, color: 'wood', solid: true },
  ],
};
