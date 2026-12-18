// Plogbilen, byggd i kod: platt hytt som en riktig lastbil med grill,
// solskydd, ljusramp och dörrdekal, chassi med stegar och dieseltank, flak
// med sand och sandspridare, dubbla bakhjul och ett välvt blad med
// plogpinnar. Lacken har klarlack och speglar en miljökarta. Fronten pekar
// mot +z i modellens eget rum; vänster sida är +x.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from './mood.js';
import { TRUCK } from '../game/truck.js';
import { mergeStatic } from './merge.js';

const DARK = 0x24262b;
const STEEL = 0x9aa0a8;

function box(w, h, d, mat, r = 0.08) {
  const rr = Math.min(r, w / 2 - 0.005, h / 2 - 0.005, d / 2 - 0.005);
  const m = new THREE.Mesh(rr > 0.01 ? new RoundedBoxGeometry(w, h, d, 3, rr) : new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function cyl(r, len, mat, seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.castShadow = true;
  return m;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Dörrdekal med kommunens namn och ett litet vapen med snöflinga
const doorTexture = () => canvasTexture(512, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#f4f1ea';
  g.beginPath();
  g.moveTo(60, 50);
  g.lineTo(160, 50);
  g.lineTo(160, 140);
  g.quadraticCurveTo(110, 210, 110, 210);
  g.quadraticCurveTo(60, 140, 60, 140);
  g.closePath();
  g.fill();
  g.strokeStyle = '#2e5a8a';
  g.lineWidth = 9;
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    g.beginPath();
    g.moveTo(110 - Math.cos(a) * 40, 115 - Math.sin(a) * 40);
    g.lineTo(110 + Math.cos(a) * 40, 115 + Math.sin(a) * 40);
    g.stroke();
  }
  g.fillStyle = '#f4f1ea';
  g.font = 'bold 54px "Arial Rounded MT Bold", Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('SNÖBY', 190, 100);
  g.font = 'bold 40px "Arial Rounded MT Bold", Arial, sans-serif';
  g.fillText('KOMMUN', 192, 158);
});

// Röd-vit varningsmarkering bak
const stripeTexture = () => canvasTexture(256, 64, (g, w, h) => {
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#c0322a';
  for (let x = -h; x < w + h; x += 48) {
    g.beginPath();
    g.moveTo(x, h);
    g.lineTo(x + 24, h);
    g.lineTo(x + 24 + h, 0);
    g.lineTo(x + h, 0);
    g.closePath();
    g.fill();
  }
});

export function createTruckModel(envMap = null, bladeHalf = TRUCK.bladeHalf) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const env = (m, k = 0.6) => { m.envMap = envMap; m.envMapIntensity = k; return m; };
  const paint = env(new THREE.MeshPhysicalMaterial({ color: PALETTE.orange, roughness: 0.45, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.3 }), 0.28);
  const bladePaint = env(new THREE.MeshPhysicalMaterial({ color: PALETTE.blade, roughness: 0.5, metalness: 0.05, clearcoat: 0.3, side: THREE.DoubleSide }), 0.25);
  const dark = env(new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.75 }), 0.3);
  const black = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.9 });
  const steel = env(new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.35, metalness: 0.8 }), 0.6);
  const glass = env(new THREE.MeshPhysicalMaterial({ color: 0x1c2636, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.82 }), 1.2);
  const tire = new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.95 });
  const add = (m, x, y, z, parent = body) => { m.position.set(x, y, z); parent.add(m); return m; };

  // Chassi: balkar, stegar, dieseltank och stänkskydd
  for (const sx of [-1, 1]) add(box(0.22, 0.32, 7.6, black, 0.02), sx * 0.48, 0.95, -0.15);
  for (const sx of [-1, 1]) {
    add(box(0.32, 0.06, 0.5, steel, 0.02), sx * 1.18, 0.62, 3.25);
    add(box(0.32, 0.06, 0.5, steel, 0.02), sx * 1.18, 0.98, 3.25);
  }
  const tank = cyl(0.32, 1.2, steel, 24);
  tank.rotation.x = Math.PI / 2;
  add(tank, 1.05, 0.95, 1.2);
  for (const z of [-0.85, -3.75]) for (const sx of [-1, 1]) add(box(0.5, 0.55, 0.04, black, 0.01), sx * 0.95, 0.6, z);

  // Hytten
  add(box(2.5, 2.35, 2.25, paint, 0.2), 0, 2.38, 3.12);
  add(box(2.35, 0.95, 0.06, black, 0.03), 0, 2.95, 4.25);
  add(box(2.22, 0.85, 0.06, glass, 0.02), 0, 2.95, 4.27);
  for (const sx of [-1, 1]) {
    add(box(0.05, 0.85, 1.05, black, 0.02), sx * 1.255, 2.95, 3.45);
    add(box(0.06, 0.75, 0.95, glass, 0.02), sx * 1.262, 2.95, 3.45);
    const decal = doorTexture();
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshStandardMaterial({ map: decal, emissiveMap: decal, emissive: 0xffffff, emissiveIntensity: 0.35, transparent: true, roughness: 0.5 }));
    door.position.set(sx * 1.257, 1.95, 3.25);
    door.rotation.y = sx * Math.PI / 2;
    body.add(door);
  }
  // Grill med lameller, stötfångare och strålkastare
  add(box(1.9, 0.75, 0.06, black, 0.03), 0, 1.85, 4.25);
  for (let i = 0; i < 4; i++) add(box(1.78, 0.05, 0.05, dark, 0.01), 0, 1.58 + i * 0.18, 4.29);
  add(box(2.55, 0.38, 0.35, dark, 0.06), 0, 1.15, 4.3);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3d6, emissiveIntensity: 2.6 });
  const headlights = [-1, 1].map((sx) => add(box(0.42, 0.22, 0.06, headMat, 0.06), sx * 0.85, 1.2, 4.48));
  // Solskydd, ljusramp och roterande ljus
  add(box(2.35, 0.07, 0.45, black, 0.02), 0, 3.6, 4.3).rotation.x = 0.25;
  add(box(2.0, 0.14, 0.32, black, 0.04), 0, 3.66, 3.4);
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xfff1c8, emissive: 0xffe2a0, emissiveIntensity: 2.2 });
  for (const x of [-0.55, -0.18, 0.18, 0.55]) add(box(0.3, 0.12, 0.06, rampMat, 0.03), x, 3.66, 3.57);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xffa21a, emissive: 0xff8a00, emissiveIntensity: 3.5, transparent: true, opacity: 0.92 });
  for (const sx of [-1, 1]) {
    add(cyl(0.15, 0.08, black, 16), sx * 0.95, 3.66, 3.4);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), beaconMat);
    add(dome, sx * 0.95, 3.7, 3.4);
  }
  // Backspeglar som på en lastbil
  for (const sx of [-1, 1]) {
    add(box(0.42, 0.05, 0.05, black, 0.02), sx * 1.45, 3.0, 4.05);
    add(box(0.08, 0.55, 0.26, black, 0.03), sx * 1.68, 2.85, 4.05);
    add(box(0.02, 0.48, 0.2, glass, 0.01), sx * 1.68 - sx * 0.05, 2.85, 4.05);
  }

  // Föraren, som döljs när kameran sitter i hytten
  const driver = new THREE.Group();
  body.add(driver);
  const skin = new THREE.MeshStandardMaterial({ color: 0xe9b48f, roughness: 0.7 });
  add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), skin), 0.5, 2.9, 3.35, driver);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), black), 0.5, 2.96, 3.35, driver);
  add(box(0.7, 0.5, 0.35, new THREE.MeshStandardMaterial({ color: 0xc8e83a, roughness: 0.6 }), 0.08), 0.5, 2.45, 3.35, driver);

  // Instrumentbräda, ratt och termos syns bara inifrån
  const cab = new THREE.Group();
  cab.visible = false;
  body.add(cab);
  add(box(2.3, 0.32, 0.55, dark, 0.06), 0, 2.28, 3.9, cab);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 10, 28), black);
  wheelRing.rotation.x = -1.0;
  add(wheelRing, 0.5, 2.36, 3.75, cab);
  add(cyl(0.07, 0.26, steel, 16), -0.55, 2.57, 3.88, cab);
  const gauges = new THREE.MeshStandardMaterial({ color: 0x7fd0ff, emissive: 0x3aa0e0, emissiveIntensity: 1.4 });
  for (const x of [0.35, 0.65]) add(box(0.16, 0.08, 0.02, gauges, 0.01), x, 2.42, 3.63, cab);

  // Flaket med sand, ribbor och varningsmarkering bak
  add(box(2.5, 1.45, 4.6, paint, 0.1), 0, 1.98, -1.55);
  add(box(2.3, 0.3, 4.4, new THREE.MeshStandardMaterial({ color: 0x9b8a6e, roughness: 1 }), 0.05), 0, 2.6, -1.55);
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) add(box(0.06, 1.35, 0.1, paint, 0.02), sx * 1.27, 1.98, -3.5 + i * 0.95);
  const stripes = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.45), new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.6 }));
  stripes.position.set(0, 1.55, -3.86);
  stripes.rotation.y = Math.PI;
  body.add(stripes);
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff3322, emissive: 0xff2010, emissiveIntensity: 2 });
  for (const sx of [-1, 1]) add(box(0.28, 0.16, 0.06, tailMat, 0.03), sx * 1.0, 1.15, -3.88);
  // Sandspridaren med sin snurrande tallrik
  add(box(0.9, 0.45, 0.5, dark, 0.06), 0, 0.95, -4.05);
  const spinner = add(cyl(0.32, 0.05, steel, 24), 0, 0.66, -4.1);

  // Hjul: enkla fram, dubbla bak, med fälg och nav
  const wheels = [];
  const tireGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.34, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.36, 18);
  rimGeo.rotateZ(Math.PI / 2);
  const nutGeo = new THREE.BoxGeometry(0.38, 0.06, 0.06);
  const makeWheel = (x, z, front) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(tireGeo, tire);
    t.castShadow = true;
    g.add(t);
    g.add(new THREE.Mesh(rimGeo, steel));
    for (let i = 0; i < 3; i++) {
      const n = new THREE.Mesh(nutGeo, dark);
      n.rotation.x = (i * Math.PI) / 3;
      g.add(n);
    }
    add(g, x, 0.56, z);
    wheels.push({ group: g, front });
  };
  for (const sx of [-1, 1]) {
    makeWheel(sx * 1.08, 3.05, true);
    for (const z of [-1.55, -2.85]) {
      makeWheel(sx * 1.08, z, false);
      makeWheel(sx * 0.72, z, false);
    }
    add(box(0.5, 0.08, 2.4, black, 0.03), sx * 1.0, 1.2, -2.2); // stänkskärm över boggin
  }

  // Bladets fäste: platta och hydraulcylindrar
  add(box(1.6, 0.6, 0.12, black, 0.03), 0, 0.95, 4.52);
  for (const sx of [-1, 1]) {
    const ram = cyl(0.07, 0.75, steel, 12);
    ram.rotation.x = Math.PI / 2 - 0.25;
    add(ram, sx * 0.55, 1.05, 4.75);
  }

  // Bladet: välvd skiva, gummiskär nertill, rör upptill, ribbor bak och plogpinnar
  const blade = new THREE.Group();
  const r = 1.3;
  const arc = 1.3;
  const half = bladeHalf;
  const bladeGeo = new THREE.CylinderGeometry(r, r, half * 2, 32, 1, true, Math.PI - arc / 2, arc);
  bladeGeo.rotateZ(Math.PI / 2);
  const face = new THREE.Mesh(bladeGeo, bladePaint);
  face.castShadow = true;
  face.position.z = r;
  blade.add(face);
  const edgeY = r * Math.sin(arc / 2);
  const edgeZ = r - r * Math.cos(arc / 2);
  const topTube = cyl(0.07, half * 2 + 0.05, dark, 12);
  topTube.rotation.z = Math.PI / 2;
  add(topTube, 0, edgeY, edgeZ, blade);
  add(box(half * 2 + 0.04, 0.16, 0.12, black, 0.02), 0, -edgeY + 0.04, edgeZ + 0.02, blade);
  for (let i = -3; i <= 3; i++) add(box(0.06, edgeY * 1.6, 0.28, dark, 0.02), (i / 3) * (half - 0.2), 0, -0.2, blade); // ribbor på baksidan
  const markerMat = new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff4a10, emissiveIntensity: 0.6, roughness: 0.5 });
  for (const sx of [-1, 1]) {
    add(cyl(0.025, 1.3, black, 8), sx * (half - 0.05), edgeY + 0.65, edgeZ, blade);
    add(cyl(0.045, 0.3, markerMat, 10), sx * (half - 0.05), edgeY + 1.2, edgeZ, blade);
  }
  const bladeMount = new THREE.Group();
  bladeMount.position.set(0, 0.85, TRUCK.bladeOffset);
  bladeMount.add(blade);
  body.add(bladeMount);

  // Ljuskällor som följer bilen
  const beam = new THREE.SpotLight(0xfff0d0, 30, 34, 0.55, 0.7, 1.4);
  beam.position.set(0, 2.2, 4.6);
  beam.target.position.set(0, 0, 18);
  body.add(beam, beam.target);
  const flash = new THREE.PointLight(0xff8a1a, 0, 10, 1.5);
  flash.position.set(0, 4.3, 3.4);
  body.add(flash);

  // Färre ritanrop: delar som sitter fast slås ihop, grupp för grupp, så att
  // hjul och blad fortfarande kan röra sig var för sig
  for (const g of [body, driver, cab, blade, ...wheels.map((w) => w.group)]) {
    mergeStatic(g, { tile: Infinity, shallow: true, skip: [...headlights, spinner] });
  }

  let spin = 0;
  let lift = 0;
  let disc = 0;
  return {
    root,
    setCab(inside) {
      cab.visible = inside;
      driver.visible = !inside;
      for (const h of headlights) h.visible = !inside;
    },
    // pose: interpolerad position; truck: spelets plogbil
    update(pose, truck, time, dt, mood) {
      root.position.set(pose.x, 0, pose.z);
      root.rotation.y = pose.heading;
      spin += (truck.speed * dt) / 0.56;
      const steerAngle = truck.steer * TRUCK.maxSteer * 0.7;
      for (const w of wheels) w.group.rotation.set(spin, w.front ? steerAngle : 0, 0, 'YXZ');
      // Spelets vinkel >0 betyder att högra änden släpar; modellens högra sida är -x
      blade.rotation.y = -truck.bladeAngle;
      lift += ((truck.bladeDown ? 0 : 0.55) - lift) * Math.min(1, dt * 6);
      bladeMount.position.y = 0.85 + lift;
      disc += dt * (Math.abs(truck.speed) > 0.5 ? 14 : 2);
      spinner.rotation.y = disc;
      body.rotation.z = -truck.steer * Math.min(1, Math.abs(truck.speed) / 10) * 0.03;
      body.rotation.x = -Math.max(-0.02, Math.min(0.02, truck.load * 0.006));
      const pulse = 0.5 + 0.5 * Math.sin(time * 9);
      beaconMat.emissiveIntensity = 1.2 + pulse * 3.5;
      flash.intensity = (4 + pulse * 10) * mood.lamps;
      beam.intensity = 30 * mood.lamps;
    },
  };
}
