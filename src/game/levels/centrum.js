// Centrum, onsdagens ort: kommunens centrum i rutnät. Kungsgatan är bred
// med trottoarer på båda sidor och bussen. Väster om den ligger torget med
// Kåpp, Pösten och Handlarbanken, öster om den ICKA med sin stora parkering.
// Kyrkogatan, Drottninggatan och Skolgatan går runt kvarteret, och skolan
// ligger i söder. Torget och parkeringen är stora ytor som tar flera drag.
import { GROUND, rect, circle, hm } from './shapes.js';

const LAMPS = [
  // Västra trottoaren (torget har egna lyktor i hörnen)
  ...[50, 34, -26, -38].map((z) => ({ x: -5.9, z, side: 1 })),
  // Östra trottoaren, mellan uppfarter, ficka och parkering
  ...[42, 28, 8, -6, -28].map((z) => ({ x: 5.9, z, side: -1 })),
  // Kring kvarteret
  ...[-12, -24].map((x) => ({ x, z: -41.4, side: 0, dz: -1 })),
  ...[-12, -24].map((x) => ({ x, z: 18.4, side: 0, dz: 1 })),
  ...[-30, -10, 8].map((z) => ({ x: -28.4, z, side: -1 })),
  // Torgets hörn
  { x: -25.4, z: -12.6, side: 0, dz: 1 }, { x: -25.4, z: 8.6, side: 0, dz: -1 },
];

export default {
  id: 'centrum',
  town: 'Centrum',
  grid: { x0: -42, z0: -70, nx: 273, nz: 467 }, // x -42..40, z -70..70
  start: { x: 1.8, z: 56, heading: Math.PI },

  streets: [
    {
      id: 'kungsgatan', name: 'Kungsgatan', passes: 2, width: 7, walk: 2,
      shapes: [rect(-3.5, -58, 3.5, 58), circle(0, -58, 9), circle(0, 58, 9)],
      lanes: [{ id: 'ost', name: 'norrut', shapes: [rect(0, -58, 3.5, 58)] }, { id: 'vast', name: 'söderut', shapes: [rect(-3.5, -58, 0, 58)] }],
    },
    { id: 'kyrkogatan', name: 'Kyrkogatan', passes: 1, width: 3.6, shapes: [rect(-32, -46.8, -3.5, -43.2), circle(-3.5, -43.2, 4.5), circle(-32, -45, 4.5)] },
    { id: 'drottninggatan', name: 'Drottninggatan', passes: 1, width: 3.6, shapes: [rect(-33.8, -45, -30.2, 22)] },
    { id: 'skolgatan', name: 'Skolgatan', passes: 1, width: 3.6, shapes: [rect(-32, 20.2, -3.5, 23.8), circle(-3.5, 20.2, 4.5), circle(-32, 22, 4.5)] },
  ],
  walks: [rect(3.5, -52, 5.5, 52), rect(-5.5, -40, -3.5, 16)],
  areas: [
    { id: 'torget', name: 'Torget', type: GROUND.PARKING, shape: rect(-24, -12, -3.5, 8) },
    { id: 'icka', name: 'ICKA:s parkering', type: GROUND.PARKING, shape: rect(3.5, -48, 24, -32) },
    { id: 'busskuren', name: 'Busshållplatsen', type: GROUND.BAY, shape: rect(3.5, -22, 6.5, -10) },
  ],

  driveways: [
    { id: 'lund', name: 'Lunds uppfart', rect: [5.5, 46.4, 10, 49.6] },
    { id: 'sjoberg', name: 'Sjöbergs uppfart', rect: [5.5, 33.4, 10, 36.6] },
    { id: 'wik', name: 'Wiks uppfart', rect: [5.5, 18.4, 10, 21.6] },
  ],
  cars: [
    { id: 'lund', owner: 'Lund', driveway: 'lund', x: 8.0, z: 48, leaveAt: hm(6, 35), color: 0x3d5a3d },
    { id: 'sjoberg', owner: 'Sjöberg', driveway: 'sjoberg', x: 8.0, z: 35, leaveAt: hm(6, 50), color: 0x8a2e2a },
    { id: 'wik', owner: 'Wik', driveway: 'wik', x: 8.0, z: 20, leaveAt: hm(7, 5), color: 0x2f4f6f },
  ],
  carLane: { x: -1.8, goneZ: 80 },

  bus: { street: 'Kungsgatan', x: 1.8, bayX: 5.0, fromZ: 62, stopZ: -16, goneZ: -72, bay: 'busskuren', hint: 'Är östra sidan av Kungsgatan plogad?' },

  buildings: [
    // Kring torget
    { kind: 'shop', x: -14, z: -21, w: 14, d: 8, h: 4.2, color: 'green', side: 0, roof: 'flat', sign: 'KÅPP', signColors: ['#2f6b3a', '#f2eee4'] },
    { kind: 'shop', x: -10, z: 13, w: 8, d: 6, h: 4.0, color: 'yellow', side: 2, roof: 'flat', sign: 'PÖSTEN', signColors: ['#e2b23a', '#1f3a6a'] },
    { kind: 'shop', x: -21, z: 13, w: 7, d: 6, h: 4.0, color: 'grey', side: 2, roof: 'flat', sign: 'HANDLARBANKEN', signColors: ['#1f3a6a', '#f2eee4'] },
    { kind: 'house', x: -12, z: -34, w: 12, d: 8, h: 8.4, floors: 3, color: 'brick', side: 1, roof: 'flat' },
    { kind: 'house', x: -27, z: -3, w: 6, d: 5, h: 6.2, floors: 2, color: 'white', side: 1 },
    // ICKA och husen på östra sidan
    { kind: 'shop', x: 30, z: -40, w: 16, d: 10, h: 5.0, color: 'red', side: -1, roof: 'flat', sign: 'ICKA', signColors: ['#c8322a', '#f7e8c8'] },
    { kind: 'house', x: 13, z: 48, w: 6, d: 6, h: 3.2, color: 'yellow', side: -1 },
    { kind: 'house', x: 13, z: 35, w: 6, d: 6, h: 3.3, color: 'white', side: -1 },
    { kind: 'house', x: 13, z: 20, w: 6, d: 6, h: 3.1, color: 'red', side: -1 },
    { kind: 'house', x: 14, z: 2, w: 9, d: 8, h: 8.4, floors: 3, color: 'brick', side: -1, roof: 'flat' },
    { kind: 'shelter', x: 7.6, z: -16, w: 1.6, d: 4.5, h: 2.4, color: 'shelter', side: -1 },
    // Väster om Drottninggatan och skolan i söder
    { kind: 'house', x: -39, z: -25, w: 7, d: 5, h: 6.2, floors: 2, color: 'yellow', side: 1 },
    { kind: 'house', x: -39, z: 0, w: 7, d: 5, h: 6.0, floors: 2, color: 'red', side: 1 },
    { kind: 'school', x: -18, z: 34, w: 12, d: 9, h: 6.2, color: 'school', side: 2, sign: 'SKOLA' },
  ],
  lamps: LAMPS,
  trees: [
    [18, 42], [18, 28], [19, 14], [30, -18], [34, -2],
    [-38, 34], [-30, 44], [-8, 42], [-40, -52], [-16, -56],
  ],

  corners: [
    { x: -6.4, z: -41.4, names: ['Kungsgatan', 'Kyrkogatan'] },
    { x: -6.4, z: 18.4, names: ['Kungsgatan', 'Skolgatan'] },
    { x: -28.6, z: -41.4, names: ['Drottninggatan', 'Kyrkogatan'] },
    { x: -28.6, z: 18.4, names: ['Drottninggatan', 'Skolgatan'] },
  ],
  labels: [['Kungsgatan', 0, 40], ['Kungsgatan', 0, 0], ['Kungsgatan', 0, -40], ['Kyrkogatan', -18, -45], ['Drottninggatan', -32, -14], ['Skolgatan', -18, 22], ['Torget', -14, -2]],

  people: {
    kids: [['female-a', -16, 28.6, Math.PI], ['male-a', -19, 28.4, Math.PI], ['female-b', 8.6, -14.4, -Math.PI / 2], ['male-b', 8.4, -17.2, -Math.PI / 2]],
    teacher: [-18, 29.2, Math.PI],
    walkers: [['male-c', hm(6, 20), 4.5, 50, -50], ['female-c', hm(6, 35), -4.5, 14, -38], ['male-b', hm(6, 50), 4.5, 26, -50], ['female-a', hm(7, 0), -4.5, 10, -38]],
  },

  scenery: { church: [-20, -88, 0.2], lake: null },
  props: [
    // Bänkar på torget och kundvagnsgarage vid ICKA
    { x: -16, z: -1, w: 2, d: 0.6, h: 0.5, color: 'wood', solid: true },
    { x: -8, z: -1, w: 2, d: 0.6, h: 0.5, color: 'wood', solid: true },
    { x: 24.6, z: -28, w: 1.2, d: 4, h: 2, color: 'grey', solid: true },
  ],
};
