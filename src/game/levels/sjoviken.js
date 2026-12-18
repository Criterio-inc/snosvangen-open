// Sjöviken, tisdagens ort: en by vid sjön. Strandvägen går längs vattnet
// med bussen, och från den går återvändsgator: Hamnvägen ner till
// båthamnen med sjöbodarna, Badvägen till vändplanen vid badplatsen och
// Kyrkbacken upp till kyrkans parkering. Här får man vända på
// vändplanerna i stället för att köra runt ett kvarter. Sjön ligger i väster.
import { GROUND, rect, circle, hm } from './shapes.js';

const LAMPS = [
  // Västra sidan av Strandvägen, armen mot gatan
  ...[45, 25, 5, -12, -30, -48].map((z) => ({ x: -4.6, z, side: 1 })),
  // Östra trottoaren, mellan uppfarterna och busskurens ficka
  ...[28, 8, -9, -38].map((z) => ({ x: 5.9, z, side: -1 })),
  // Längs återvändsgatorna
  ...[-13, -24].map((x) => ({ x, z: -16.6, side: 0, dz: -1 })),
  ...[-11, -21].map((x) => ({ x, z: 28.4, side: 0, dz: 1 })),
  ...[12, 24].map((x) => ({ x, z: -41.4, side: 0, dz: -1 })),
];

export default {
  id: 'sjoviken',
  town: 'Sjöviken',
  grid: { x0: -42, z0: -68, nx: 267, nz: 454 }, // x -42..38, z -68..68
  start: { x: 1.8, z: 52, heading: Math.PI },

  streets: [
    {
      id: 'strandvagen', name: 'Strandvägen', passes: 2, width: 7, walk: 2,
      shapes: [rect(-3.5, -56, 3.5, 56), circle(0, -56, 9), circle(0, 56, 9)],
      lanes: [{ id: 'ost', name: 'norrut', shapes: [rect(0, -56, 3.5, 56)] }, { id: 'vast', name: 'söderut', shapes: [rect(-3.5, -56, 0, 56)] }],
    },
    { id: 'hamnvagen', name: 'Hamnvägen', passes: 1, width: 3.6, shapes: [rect(-30, -22, -3.5, -18.4), circle(-3.5, -18.4, 4.5)] },
    { id: 'badvagen', name: 'Badvägen', passes: 1, width: 3.6, shapes: [rect(-28, 30.2, -3.5, 33.8), circle(-28, 32, 5), circle(-3.5, 30.2, 4.5)] },
    { id: 'kyrkbacken', name: 'Kyrkbacken', passes: 1, width: 3.6, shapes: [rect(3.5, -46.8, 30, -43.2)] },
  ],
  walks: [rect(3.5, -50, 5.5, 50)],
  areas: [
    { id: 'busskuren', name: 'Busskuren', type: GROUND.BAY, shape: rect(3.5, -26, 6.5, -14) },
    { id: 'hamnen', name: 'Båthamnens parkering', type: GROUND.PARKING, shape: rect(-40, -32, -28, -8) },
    { id: 'kyrkan', name: 'Kyrkans parkering', type: GROUND.PARKING, shape: rect(20, -62, 34, -46.8) },
  ],

  driveways: [
    { id: 'strom', name: 'Ströms uppfart', rect: [5.5, 36.4, 10, 39.6] },
    { id: 'ek', name: 'Eks uppfart', rect: [5.5, 16.4, 10, 19.6] },
    { id: 'fisk', name: 'Fiskarns uppfart', rect: [5.5, -3.6, 10, -0.4] },
  ],
  cars: [
    { id: 'strom', owner: 'Ström', driveway: 'strom', x: 8.0, z: 38, leaveAt: hm(6, 40), color: 0x2f4f6f },
    { id: 'ek', owner: 'Ek', driveway: 'ek', x: 8.0, z: 18, leaveAt: hm(6, 50), color: 0x8a2e2a },
    { id: 'fisk', owner: 'Fiskarn', driveway: 'fisk', x: 8.0, z: -2, leaveAt: hm(7, 0), color: 0xc8c4ba },
  ],
  carLane: { x: -1.8, goneZ: 80 },

  bus: { street: 'Strandvägen', x: 1.8, bayX: 5.0, fromZ: 60, stopZ: -20, goneZ: -70, bay: 'busskuren', hint: 'Är östra sidan av Strandvägen plogad?' },

  // side 2: fasaden mot norr (-z)
  buildings: [
    // Östra sidan av Strandvägen
    { kind: 'house', x: 13, z: 38, w: 6, d: 6, h: 3.3, color: 'white', side: -1 },
    { kind: 'house', x: 13, z: 18, w: 6, d: 6, h: 3.1, color: 'red', side: -1 },
    { kind: 'house', x: 13, z: -2, w: 6, d: 6, h: 3.4, color: 'yellow', side: -1 },
    { kind: 'house', x: 13, z: -32, w: 7, d: 6, h: 3.2, color: 'blue', side: -1 },
    { kind: 'shelter', x: 7.6, z: -20, w: 1.6, d: 4.5, h: 2.4, color: 'shelter', side: -1 },
    // Västra sidan, mot Strandvägen
    { kind: 'house', x: -11, z: 15, w: 6.5, d: 6, h: 3.2, color: 'red', side: 1 },
    { kind: 'house', x: -11, z: -2, w: 6.5, d: 6, h: 3.3, color: 'white', side: 1 },
    { kind: 'house', x: -11, z: -40, w: 6.5, d: 6, h: 3.1, color: 'yellow', side: 1 },
    // Längs Badvägen, på båda sidor
    { kind: 'house', x: -12, z: 24, w: 6.5, d: 6, h: 3.2, color: 'yellow', side: 0 },
    { kind: 'house', x: -20, z: 40, w: 6.5, d: 6, h: 3.1, color: 'red', side: 2 },
    { kind: 'house', x: -10, z: 40, w: 6.5, d: 6, h: 3.4, color: 'green', side: 2 },
    // Sjöbodarna och kiosken vid hamnen
    { kind: 'house', x: -37.5, z: -45, w: 5, d: 4, h: 2.8, color: 'red', side: -1 },
    { kind: 'house', x: -37.5, z: 5, w: 5, d: 4, h: 2.8, color: 'red', side: -1 },
    { kind: 'house', x: -37.5, z: 13, w: 5, d: 4, h: 2.6, color: 'red', side: -1 },
    { kind: 'shop', x: -34, z: -37, w: 6, d: 5, h: 3.2, color: 'blue', side: 0, roof: 'flat', sign: 'KIOSK', signColors: ['#e2b23a', '#1f2a3a'] },
  ],
  lamps: LAMPS,
  trees: [
    [18, 48], [18.5, 28], [18, 8], [18.5, -14], [17, -52],
    [-20, 8], [-21, -8], [-24, -48], [-16, -55],
    [-38, 24], [-38.5, 36], [-37, 48], [-33, 58], [-20, 55], [-13, 64],
    [28, 30], [30, 5], [32, -20], [34, -38],
  ],

  corners: [
    { x: -4.9, z: -16.6, names: ['Strandvägen', 'Hamnvägen'] },
    { x: -4.9, z: 28.4, names: ['Strandvägen', 'Badvägen'] },
    { x: 6.4, z: -41.4, names: ['Strandvägen', 'Kyrkbacken'] },
  ],
  labels: [['Strandvägen', 0, 40], ['Strandvägen', 0, 0], ['Strandvägen', 0, -40], ['Hamnvägen', -17, -20], ['Badvägen', -16, 32], ['Kyrkbacken', 17, -45]],

  people: {
    // Två barn vid bryggan i hamnen, två vid busskuren
    kids: [['female-a', -38.6, -21.4, -Math.PI / 2], ['male-a', -38.8, -19.2, -Math.PI / 2], ['female-b', 8.6, -18.4, -Math.PI / 2], ['male-b', 8.4, -21.2, -Math.PI / 2]],
    teacher: null,
    walkers: [['male-c', hm(6, 25), 4.5, 45, -48], ['female-c', hm(6, 45), 4.5, 30, -48], ['male-b', hm(7, 0), 4.5, 10, -48]],
  },

  scenery: { church: [28, -82, 0], lake: [-170, -120, -42.5, 120] },
  props: [
    // Bryggan ut på isen och upp- och nervända båtar vid sjöbodarna
    { x: -50, z: -20, w: 15, d: 2.4, h: 0.3, color: 'wood', y: 0.44 },
    { x: -40.4, z: -2, w: 1.4, d: 4, h: 0.6, color: 'blue', solid: true },
    { x: -40.6, z: 28, w: 1.4, d: 4, h: 0.6, color: 'red', solid: true },
    { x: -40.2, z: -52, w: 1.4, d: 4, h: 0.6, color: 'green', solid: true },
  ],
};
