// Ljus, himmel, dimma, kamera och färgton per stil. A2 och A3 är de
// "vuxnare" varianterna av A: dämpad palett, mer dis och en filmisk ton.
const BASE_CAMERA = { pos: [6.5, 4.0, 15.5], look: [-0.6, 1.2, -7], fov: 40 };
const INDIE_CAMERA = { pos: [8.2, 3.2, 19.5], look: [-0.9, 1.3, -8], fov: 33 };

const DAWN = {
  sunDir: [-0.42, 0.32, 0.85],
  sun: [0xffc896, 2.4],
  hemi: [0x9fb4e8, 0xf0d6c4, 0.95],
  fog: [0xf2c0a4, 60, 260],
  sky: [0x27407a, 0x8d97c9, 0xffb487],
  exposure: 1.05,
  camera: BASE_CAMERA,
};

export const MOODS = {
  a: { ...DAWN, post: 'bloom', bloom: [0.45, 0.6, 0.86] },
  b: { ...DAWN, hemi: [0x9fb4e8, 0xf0d6c4, 1.05] },
  c: { ...DAWN, sun: [0xffd6b0, 1.9], exposure: 0.95, neutral: true, post: 'outline' },

  // Blå timmen kvart i sex: solen är inte uppe, orten lyser varmt i det blå
  a2: {
    sunDir: [-0.55, 0.12, 0.83],
    sun: [0xc7a6c9, 0.55],
    hemi: [0x5f7cbc, 0x313a50, 1.7],
    fog: [0x56688c, 28, 190],
    sky: [0x0f1a36, 0x2d4775, 0xd98e6a],
    exposure: 1.0,
    camera: INDIE_CAMERA,
    post: 'bloom',
    bloom: [0.55, 0.55, 0.82],
    grade: { sat: 0.88, contrast: 1.08, lift: [0.01, 0.015, 0.035], gain: [1.0, 0.98, 1.0], vignette: 0.42, grain: 0.055 },
  },

  // Första solen halv åtta: lågt guldljus, långa blå skuggor, dis i luften
  a3: {
    sunDir: [-0.86, 0.15, 0.48],
    sun: [0xffad66, 3.4],
    hemi: [0x7189c0, 0xb9a597, 0.6],
    fog: [0xc9c9d6, 40, 240],
    sky: [0x34558f, 0x93a9d2, 0xf5b98a],
    exposure: 1.0,
    camera: INDIE_CAMERA,
    post: 'bloom',
    bloom: [0.32, 0.6, 0.88],
    grade: { sat: 0.92, contrast: 1.14, lift: [0.0, 0.015, 0.04], gain: [1.05, 1.0, 0.93], vignette: 0.34, grain: 0.045 },
  },
};
