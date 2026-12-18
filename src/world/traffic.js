// Bussen och grannarnas bilar, ritade efter spelets tillstånd. Bilarna har
// en snöhätta medan de står insnöade; den blåser av när de kör iväg.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BASE_DEPTH } from '../game/snow.js';
import { PALETTE } from './mood.js';
import { mergeStatic } from './merge.js';

const mats = new Map();
function mat(color, o = {}) {
  const key = `${color}|${o.emissive ?? ''}|${o.ei ?? ''}|${o.opacity ?? ''}`;
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshStandardMaterial({
      color, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0.1, emissive: o.emissive ?? 0, emissiveIntensity: o.ei ?? 1,
      transparent: o.opacity !== undefined, opacity: o.opacity ?? 1,
    }));
  }
  return mats.get(key);
}
function box(w, h, d, material, r = 0.12) {
  const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, rr), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function wheels(group, xs, z, r = 0.38, width = 0.3) {
  const geo = new THREE.CylinderGeometry(r, r, width, 16);
  geo.rotateZ(Math.PI / 2);
  for (const x of xs) for (const sz of [-1, 1]) {
    const w = new THREE.Mesh(geo, mat(0x1d1e22, { rough: 0.95 }));
    w.position.set(x, r, sz * z);
    w.castShadow = true;
    group.add(w);
  }
}

// Bilens nos pekar mot +x i modellens rum
function makeCar(color) {
  const g = new THREE.Group();
  const paint = mat(color, { rough: 0.35, metal: 0.3 });
  const glass = mat(0x22303f, { rough: 0.1, opacity: 0.85 });
  const body = box(4.2, 0.75, 1.75, paint, 0.22);
  body.position.y = 0.72;
  g.add(body);
  const cabin = box(2.3, 0.62, 1.6, glass, 0.18);
  cabin.position.set(-0.2, 1.35, 0);
  g.add(cabin);
  const roof = box(2.1, 0.12, 1.55, paint, 0.05);
  roof.position.set(-0.2, 1.68, 0);
  g.add(roof);
  for (const sz of [-1, 1]) {
    const lamp = box(0.08, 0.16, 0.36, mat(0xfff3d6, { emissive: 0xfff0c8, ei: 1.2 }), 0.03);
    lamp.position.set(2.1, 0.8, sz * 0.6);
    g.add(lamp);
    const tail = box(0.08, 0.14, 0.32, mat(0xff3322, { emissive: 0xff2010, ei: 1.5 }), 0.03);
    tail.position.set(-2.1, 0.85, sz * 0.62);
    g.add(tail);
  }
  wheels(g, [1.35, -1.35], 0.82, 0.34, 0.24);
  // Snöhättan: tjock på taket och motorhuven
  const snow = new THREE.Group();
  const white = mat(PALETTE.snow, { rough: 0.9, metal: 0 });
  const cap = box(2.3, 0.28, 1.7, white, 0.14);
  cap.position.set(-0.2, 1.86, 0);
  snow.add(cap);
  const hood = box(1.5, 0.22, 1.7, white, 0.1);
  hood.position.set(1.35, 1.18, 0);
  snow.add(hood);
  const trunk = box(0.9, 0.2, 1.7, white, 0.1);
  trunk.position.set(-1.7, 1.18, 0);
  snow.add(trunk);
  g.add(snow);
  return { group: g, snow };
}

// Bussens nos pekar mot -z (norrut), som i spelet
function makeBus() {
  const g = new THREE.Group();
  const red = mat(0xb23a2e, { rough: 0.45, metal: 0.2 });
  const white = mat(0xeeeae0, { rough: 0.5 });
  const glass = mat(0x2a3a4e, { rough: 0.1, emissive: 0xffd28a, ei: 0.35 });
  const body = box(2.55, 2.5, 11.2, red, 0.3);
  body.position.y = 1.65;
  g.add(body);
  const stripe = box(2.6, 0.3, 11.0, white, 0.05);
  stripe.position.y = 1.15;
  g.add(stripe);
  for (const sx of [-1, 1]) {
    const band = box(0.06, 0.95, 9.4, glass, 0.03);
    band.position.set(sx * 1.29, 2.15, 0.4);
    g.add(band);
  }
  const front = box(2.3, 1.3, 0.06, glass, 0.03);
  front.position.set(0, 2.1, -5.62);
  g.add(front);
  // Linjeskylt
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#141414';
  x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#ffb21a';
  x.font = 'bold 40px "Arial Rounded MT Bold", Arial, sans-serif';
  x.textBaseline = 'middle';
  x.fillText('1  Centrum', 14, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), new THREE.MeshBasicMaterial({ map: t }));
  sign.position.set(0, 2.95, -5.66);
  sign.rotation.y = Math.PI;
  g.add(sign);
  for (const sx of [-1, 1]) {
    const lamp = box(0.4, 0.22, 0.08, mat(0xffffff, { emissive: 0xfff3d6, ei: 2.4 }), 0.04);
    lamp.position.set(sx * 0.9, 0.85, -5.64);
    g.add(lamp);
  }
  const roofSnow = box(2.4, 0.18, 10.6, mat(PALETTE.snow, { rough: 0.9, metal: 0 }), 0.08);
  roofSnow.position.y = 3.0;
  g.add(roofSnow);
  const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const z of [-3.6, 3.4]) for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, mat(0x1d1e22, { rough: 0.95 }));
    w.position.set(sx * 1.12, 0.5, z);
    w.castShadow = true;
    g.add(w);
  }
  return g;
}

export function createTraffic(game) {
  const group = new THREE.Group();
  const bus = makeBus();
  mergeStatic(bus, { tile: Infinity, shallow: true });
  bus.visible = false;
  group.add(bus);
  const cars = game.cars.map((c) => {
    const car = makeCar(c.color);
    // Karossen och snöhättan slås ihop var för sig, hättan blåser av
    mergeStatic(car.group, { tile: Infinity, shallow: true });
    mergeStatic(car.snow, { tile: Infinity, shallow: true });
    group.add(car.group);
    return { id: c.id, ...car, blow: 0 };
  });
  const y = BASE_DEPTH - 0.28;

  return {
    group,
    update(game, dt) {
      const b = game.bus;
      bus.visible = !!b && b.phase !== 'waiting' && b.phase !== 'gone';
      if (b) {
        bus.position.set(b.x, y, b.z);
        bus.rotation.y = (b.x - b.route.x) * -0.08; // lite vinkel när den svänger in i fickan
      }
      for (const view of cars) {
        const c = game.cars.find((x) => x.id === view.id);
        view.group.visible = c.phase !== 'gone';
        view.group.position.set(c.x, y, c.z);
        // Spelets heading 0 = söderut (+z); modellens nos pekar mot +x
        view.group.rotation.y = c.heading - Math.PI / 2;
        // Snöhättan blåser av när bilen kör
        if (c.phase === 'turning' || c.phase === 'driving') view.blow = Math.min(1, view.blow + dt * 0.8);
        view.snow.visible = view.blow < 1;
        view.snow.position.y = view.blow * 0.4;
        view.snow.scale.setScalar(1 - view.blow * 0.6);
      }
    },
  };
}
