// Dagens ljus: blandar stilprovets blå timme (A2) och första sol (A3) efter
// klockans ljusläge k = 0..1. Värdena kommer från stilprov/moods.js.
import * as THREE from 'three';

export const PALETTE = {
  red: 0x7d3429, yellow: 0xb8944c, white: 0xc7ccd3, school: 0xc29b55, tree: 0x2a4840,
  snow: 0xe8edf4, orange: 0xd27b2e, blade: 0xb34a2c, church: 0xdedbd4, asphalt: 0x4b4f58,
  brick: 0x8a4a36, grey: 0x8d9298, hospital: 0xd8d3c6, factory: 0x5d6a72, green: 0x4d6b57, blue: 0x50698a,
  ice: 0x93a9c0, wood: 0x5a4636,
};

const BLUE_HOUR = {
  sunDir: [-0.55, 0.12, 0.83], sun: [0xc7a6c9, 0.55],
  hemiSky: 0x5f7cbc, hemiGround: 0x313a50, hemi: 1.7,
  fog: 0x56688c, fogNear: 28, fogFar: 190,
  sky: [0x0f1a36, 0x2d4775, 0xd98e6a],
  bloom: 0.55, windows: 1.7, lamps: 2.0,
  grade: { sat: 0.88, contrast: 1.08, lift: [0.01, 0.015, 0.035], gain: [1.0, 0.98, 1.0], vignette: 0.42, grain: 0.055 },
};
const FIRST_SUN = {
  sunDir: [-0.86, 0.15, 0.48], sun: [0xffad66, 3.4],
  hemiSky: 0x7189c0, hemiGround: 0xb9a597, hemi: 0.6,
  fog: 0xc9c9d6, fogNear: 40, fogFar: 240,
  sky: [0x34558f, 0x93a9d2, 0xf5b98a],
  bloom: 0.32, windows: 0.7, lamps: 0.6,
  grade: { sat: 0.92, contrast: 1.14, lift: [0.0, 0.015, 0.04], gain: [1.05, 1.0, 0.93], vignette: 0.34, grain: 0.045 },
};

const ca = new THREE.Color();
const cb = new THREE.Color();
const lerp = (a, b, k) => a + (b - a) * k;
const mixHex = (a, b, k, out) => out.copy(ca.setHex(a)).lerp(cb.setHex(b), k);
const mixArr = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// Fyller `out` med dagens ljus vid läge k. Återanvänder färgobjekt mellan anrop.
export function moodAt(k, out = createMood()) {
  const a = BLUE_HOUR;
  const b = FIRST_SUN;
  out.sunDir.set(...mixArr(a.sunDir, b.sunDir, k)).normalize();
  mixHex(a.sun[0], b.sun[0], k, out.sunColor);
  out.sunIntensity = lerp(a.sun[1], b.sun[1], k);
  mixHex(a.hemiSky, b.hemiSky, k, out.hemiSky);
  mixHex(a.hemiGround, b.hemiGround, k, out.hemiGround);
  out.hemi = lerp(a.hemi, b.hemi, k);
  mixHex(a.fog, b.fog, k, out.fog);
  out.fogNear = lerp(a.fogNear, b.fogNear, k);
  out.fogFar = lerp(a.fogFar, b.fogFar, k);
  out.sky.forEach((c, i) => mixHex(a.sky[i], b.sky[i], k, c));
  out.bloom = lerp(a.bloom, b.bloom, k);
  out.windows = lerp(a.windows, b.windows, k);
  out.lamps = lerp(a.lamps, b.lamps, k);
  for (const key of ['sat', 'contrast', 'vignette', 'grain']) out.grade[key] = lerp(a.grade[key], b.grade[key], k);
  out.grade.lift.set(...mixArr(a.grade.lift, b.grade.lift, k));
  out.grade.gain.set(...mixArr(a.grade.gain, b.grade.gain, k));
  return out;
}

export function createMood() {
  return {
    sunDir: new THREE.Vector3(), sunColor: new THREE.Color(), sunIntensity: 1,
    hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), hemi: 1,
    fog: new THREE.Color(), fogNear: 30, fogFar: 200,
    sky: [new THREE.Color(), new THREE.Color(), new THREE.Color()],
    bloom: 0.4, windows: 1, lamps: 1,
    grade: { sat: 1, contrast: 1, lift: new THREE.Vector3(), gain: new THREE.Vector3(1, 1, 1), vignette: 0, grain: 0 },
  };
}
