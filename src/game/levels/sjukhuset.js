// Sjukhusbacken, torsdagens ort: sjukhuset på kullen. Sjukhusvägen går
// förbi med bussen, akutens infart måste vara öppen, och besökare och
// personal behöver sina parkeringar. Vårdvägen och Bergsgatan leder dit.
// På andra sidan vägen ligger apoteket och radhusen.
import { GROUND, rect, circle, hm } from './shapes.js';

const LAMPS = [
  ...[44, 18, -16, -32].map((z) => ({ x: -4.6, z, side: 1 })),
  ...[42, 28, 8, -8, -33, -46].map((z) => ({ x: 5.9, z, side: -1 })),
  ...[-12, -26].map((x) => ({ x, z: -39.4, side: 0, dz: -1 })),
  ...[-12, -26].map((x) => ({ x, z: 33.6, side: 0, dz: -1 })),
  // Vid akutens infart
  { x: -18.8, z: -11.6, side: 0, dz: 1 }, { x: -18.8, z: 0.6, side: 0, dz: -1 },
];

export default {
  id: 'sjukhuset',
  town: 'Sjukhusbacken',
  grid: { x0: -40, z0: -66, nx: 254, nz: 440 }, // x -40..36, z -66..66
  start: { x: 1.8, z: 54, heading: Math.PI },

  streets: [
    {
      id: 'sjukhusvagen', name: 'Sjukhusvägen', passes: 2, width: 7, walk: 2,
      shapes: [rect(-3.5, -56, 3.5, 56), circle(0, -56, 9), circle(0, 56, 9)],
      lanes: [{ id: 'ost', name: 'norrut', shapes: [rect(0, -56, 3.5, 56)] }, { id: 'vast', name: 'söderut', shapes: [rect(-3.5, -56, 0, 56)] }],
    },
    { id: 'vardvagen', name: 'Vårdvägen', passes: 1, width: 3.6, shapes: [rect(-34, -44.8, -3.5, -41.2), circle(-3.5, -41.2, 4.5)] },
    { id: 'bergsgatan', name: 'Bergsgatan', passes: 1, width: 3.6, shapes: [rect(-34, 28.2, -3.5, 31.8), circle(-3.5, 31.8, 4.5)] },
  ],
  walks: [rect(3.5, -50, 5.5, 50)],
  areas: [
    // Akutens infart: ambulanserna kör in här, den ska vara först plogad
    { id: 'akuten', name: 'Akutens infart', type: GROUND.BAY, shape: rect(-18.5, -10, -3.5, -1) },
    { id: 'besok', name: 'Besöksparkeringen', type: GROUND.PARKING, shape: rect(-34, -56, -14, -44.8) },
    { id: 'personal', name: 'Personalparkeringen', type: GROUND.PARKING, shape: rect(-34, 10, -14, 28.2) },
    { id: 'busskuren', name: 'Busshållplatsen', type: GROUND.BAY, shape: rect(3.5, -26, 6.5, -14) },
  ],

  driveways: [
    { id: 'radhus1', name: 'Radhusens uppfart', rect: [5.5, 48.4, 10, 51.6] },
    { id: 'radhus2', name: 'Doktorns uppfart', rect: [5.5, 33.4, 10, 36.6] },
    { id: 'radhus3', name: 'Barnmorskans uppfart', rect: [5.5, 18.4, 10, 21.6] },
  ],
  cars: [
    { id: 'radhus1', owner: 'Granne Nilsson', driveway: 'radhus1', x: 8.0, z: 50, leaveAt: hm(6, 40), color: 0x8a2e2a },
    { id: 'radhus2', owner: 'Doktorn', driveway: 'radhus2', x: 8.0, z: 35, leaveAt: hm(6, 30), color: 0xc8c4ba },
    { id: 'radhus3', owner: 'Barnmorskan', driveway: 'radhus3', x: 8.0, z: 20, leaveAt: hm(6, 50), color: 0x2f4f6f },
  ],
  carLane: { x: -1.8, goneZ: 80 },

  bus: { street: 'Sjukhusvägen', x: 1.8, bayX: 5.0, fromZ: 60, stopZ: -20, goneZ: -70, bay: 'busskuren', hint: 'Är östra sidan av Sjukhusvägen plogad?' },

  buildings: [
    { kind: 'hospital', x: -26, z: -14, w: 30, d: 14, h: 12.4, floors: 4, color: 'hospital', side: 1, roof: 'flat', sign: 'SJUKHUSET', signColors: ['#f2eee4', '#b0302a'] },
    { kind: 'hospital', x: -26.5, z: 4.5, w: 7, d: 10, h: 4.0, color: 'hospital', side: 1, roof: 'flat', sign: 'AKUT', signColors: ['#b0302a', '#ffffff'] },
    // Östra sidan: apotek och radhus
    { kind: 'shop', x: 14, z: -36, w: 9, d: 7, h: 4.0, color: 'green', side: -1, roof: 'flat', sign: 'APOTEK', signColors: ['#2f6b3a', '#ffffff'] },
    { kind: 'house', x: 13, z: 50, w: 6, d: 6, h: 6.0, floors: 2, color: 'brick', side: -1 },
    { kind: 'house', x: 13, z: 35, w: 6, d: 6, h: 6.0, floors: 2, color: 'brick', side: -1 },
    { kind: 'house', x: 13, z: 20, w: 6, d: 6, h: 6.0, floors: 2, color: 'brick', side: -1 },
    { kind: 'house', x: 14, z: 0, w: 10, d: 8, h: 8.4, floors: 3, color: 'white', side: -1, roof: 'flat' },
    { kind: 'shelter', x: 7.6, z: -20, w: 1.6, d: 4.5, h: 2.4, color: 'shelter', side: -1 },
    // Väster om parkeringarna
    { kind: 'house', x: -36, z: 40, w: 6, d: 5, h: 3.2, color: 'red', side: 1 },
  ],
  lamps: LAMPS,
  trees: [
    [-10, 16], [-10, 22], [-10, -50], [-10, -30], [-36, -36], [-36, 0], [-38, -60],
    [18, 44], [18, 28], [19, 12], [20, -18], [22, -48], [-22, 50], [-14, 58],
  ],

  corners: [
    { x: -4.9, z: -39.4, names: ['Sjukhusvägen', 'Vårdvägen'] },
    { x: -4.9, z: 26.4, names: ['Sjukhusvägen', 'Bergsgatan'] },
  ],
  labels: [['Sjukhusvägen', 0, 40], ['Sjukhusvägen', 0, 0], ['Sjukhusvägen', 0, -40], ['Vårdvägen', -18, -43], ['Bergsgatan', -18, 30], ['Akutens infart', -11, -5.5]],

  people: {
    kids: [['female-a', -16, -46.6, Math.PI], ['male-a', -18.4, -46.4, Math.PI], ['female-b', 8.6, -18.4, -Math.PI / 2], ['male-b', 8.4, -21.2, -Math.PI / 2]],
    teacher: null,
    walkers: [['female-c', hm(6, 15), 4.5, 48, -48], ['male-c', hm(6, 30), 4.5, 30, -48], ['female-a', hm(6, 45), 4.5, 14, -48], ['male-b', hm(7, 0), 4.5, 6, -48]],
  },

  scenery: { church: null, lake: null },
  props: [
    // Ambulansen i garaget vid akuten och en container för tvätten
    { x: -15, z: 5.5, w: 2.4, d: 5.6, h: 2.5, color: 0xf2f2ee, solid: true },
    { x: -36, z: -32, w: 2.4, d: 5, h: 2.4, color: 'blue', solid: true },
  ],
};
