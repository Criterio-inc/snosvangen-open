// Orten runt Storgatan: hus, skola, busskur, gatlyktor med ljuspölar,
// granar, kyrkan i fjärran och berg. Byggs en gång från level.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDINGS, LAMPS, TREES, GRID, CELL, LEVEL } from '../game/level.js';
import { BASE_DEPTH, YARD_DEPTH } from '../game/snow.js';
import { PALETTE } from './mood.js';
import { mulberry32 } from '../core/random.js';

const cache = new Map();
function mat(color, o = {}) {
  const key = `${color}|${o.emissive ?? ''}|${o.rough ?? ''}|${o.opacity ?? ''}`;
  if (!cache.has(key)) {
    cache.set(key, new THREE.MeshStandardMaterial({
      color, roughness: o.rough ?? 0.8, emissive: o.emissive ?? 0, emissiveIntensity: o.ei ?? 1,
      transparent: o.opacity !== undefined, opacity: o.opacity ?? 1,
    }));
  }
  return cache.get(key);
}

function box(w, h, d, material, r = 0.06) {
  const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  const m = new THREE.Mesh(rr > 0.01 ? new RoundedBoxGeometry(w, h, d, 2, rr) : new THREE.BoxGeometry(w, h, d), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function createTown() {
  const group = new THREE.Group();
  // Varje hus tänder fönstren när de som bor där vaknar
  const wakeRnd = mulberry32(2024);
  const houses = [];
  const lampMat = mat(0xffe2a8, { emissive: 0xffc870, ei: 3 });

  for (const b of BUILDINGS) {
    if (b.kind === 'shelter') group.add(buildShelter(b));
    else {
      const windowMat = new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.8, emissive: 0xffb84d, emissiveIntensity: 1.8 });
      // Några är morgonpigga redan 05:00, de flesta vaknar mellan 05:20 och 06:40.
      // Sjukhus och fabrik har nattskift och är tända hela tiden.
      const awake = { school: 6 * 60 + 30, shop: 6 * 60 + 15, hospital: 0, factory: 0 };
      const wakeAt = awake[b.kind] ?? (wakeRnd() < 0.25 ? 0 : 5 * 60 + 20 + wakeRnd() * 80);
      houses.push({ windowMat, wakeAt, on: 0 });
      group.add(buildHouse(b, windowMat));
    }
  }

  // Gatlyktor. Ljuspölarna i snön ritas av snöytan (snowSurface.js).
  const pole = mat(0x3a3d44, { rough: 0.6 });
  for (const l of LAMPS) {
    const ax = l.side ?? 0;
    const az = l.dz ?? 0;
    const p = box(0.14, 4.6, 0.14, pole, 0.04);
    p.position.set(l.x, 2.3, l.z);
    group.add(p);
    const arm = box(ax ? 0.9 : 0.1, 0.1, az ? 0.9 : 0.1, pole, 0.03);
    arm.position.set(l.x + ax * 0.4, 4.55, l.z + az * 0.4);
    group.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), lampMat);
    bulb.position.set(l.x + ax * 0.8, 4.4, l.z + az * 0.8);
    group.add(bulb);
  }

  group.add(buildTrees());
  const scenery = LEVEL.scenery ?? {};
  if (scenery.church) group.add(buildChurch(...scenery.church));
  if (scenery.lake) group.add(buildLake(scenery.lake));
  for (const p of LEVEL.props ?? []) group.add(buildProp(p));
  group.add(buildHills());

  return {
    group,
    apply(mood, minutes = 0, dt = 0) {
      for (const h of houses) {
        // Ljuset tänds mjukt på ett par sekunder
        const target = minutes >= h.wakeAt ? 1 : 0;
        h.on += Math.sign(target - h.on) * Math.min(Math.abs(target - h.on), dt * 1.5);
        h.windowMat.emissiveIntensity = 0.03 + 1.8 * mood.windows * h.on;
        h.windowMat.color.setHex(h.on > 0.5 ? 0xffd98a : 0x3a4458);
      }
      lampMat.emissiveIntensity = 3 * mood.lamps;
    },
  };
}

// h.roof 'flat' ger platt tak (affärer, sjukhus, fabrik), h.floors antal
// våningar med fönster, h.sign en skylt på fasaden
function buildHouse(h, windowMat) {
  const g = new THREE.Group();
  const color = PALETTE[h.color] ?? PALETTE.red;
  const school = h.kind === 'school';
  const flat = h.roof === 'flat';
  // w längs fasaden (z), d in från gatan (x). Fasaden vetter mot side.
  const body = box(h.d, h.h, h.w, mat(color, { rough: 0.85 }));
  body.position.y = h.h / 2;
  g.add(body);
  const trim = mat(0xf2eee4, { rough: 0.7 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const t = box(0.22, h.h, 0.22, trim, 0.03);
    t.position.set(sx * h.d / 2, h.h / 2, sz * h.w / 2);
    g.add(t);
  }
  if (flat) {
    // Platt tak med takfot och ett lager snö
    const eave = box(h.d + 0.4, 0.35, h.w + 0.4, mat(0x3d3f45), 0.04);
    eave.position.y = h.h + 0.17;
    g.add(eave);
    const snowTop = box(h.d + 0.2, 0.3, h.w + 0.2, mat(PALETTE.snow, { rough: 0.85 }), 0.12);
    snowTop.position.y = h.h + 0.45;
    snowTop.castShadow = true;
    g.add(snowTop);
  }
  // Sadeltak med nock längs fasaden och snö på
  const roofH = flat ? 0 : school ? 2.4 : 2.0;
  if (!flat) {
    const tri = new THREE.Shape();
    tri.moveTo(-h.d / 2 - 0.5, 0);
    tri.lineTo(0, roofH);
    tri.lineTo(h.d / 2 + 0.5, 0);
    tri.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(tri, { depth: h.w + 0.6, bevelEnabled: false });
    roofGeo.translate(0, 0, -(h.w + 0.6) / 2);
    const roof = new THREE.Mesh(roofGeo, mat(0x3d3f45));
    roof.position.y = h.h;
    roof.castShadow = true;
    g.add(roof);
    const snowGeo = roofGeo.clone();
    snowGeo.scale(1.04, 0.55, 1.03);
    const snowRoof = new THREE.Mesh(snowGeo, mat(PALETTE.snow, { rough: 0.85 }));
    snowRoof.position.y = h.h + roofH * 0.47;
    snowRoof.castShadow = true;
    g.add(snowRoof);
    const chimney = box(0.6, 1.4, 0.6, mat(0x7a3528), 0.05);
    chimney.position.set(-h.d * 0.15, h.h + roofH * 0.8, h.w * 0.22);
    g.add(chimney);
  }

  // Fönster på fasaden och baksidan
  const rnd = mulberry32(Math.round(h.x * 13 + h.z * 7 + 1000));
  const dark = mat(0x34405a, { rough: 0.2 });
  const floors = h.floors ?? (school ? 2 : 1);
  const cols = Math.max(2, Math.round(h.w / 2.2));
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < cols; i++) {
      const z = -h.w / 2 + (i + 0.5) * (h.w / cols);
      const y = 1.6 + f * 2.6;
      for (const sx of [1, -1]) {
        const frame = box(0.1, 1.3, 1.05, trim, 0.03);
        frame.position.set(sx * (h.d / 2 + 0.04), y, z);
        g.add(frame);
        const glass = box(0.12, 1.05, 0.8, rnd() < 0.7 ? windowMat : dark, 0.02);
        glass.position.set(sx * (h.d / 2 + 0.05), y, z);
        g.add(glass);
      }
    }
  }
  const door = box(0.12, 2.0, 1.0, mat(0x2f4a3a), 0.04);
  door.position.set(h.d / 2 + 0.05, 1.0, h.w * 0.3);
  g.add(door);
  if (h.sign) {
    // Skylten lyser lite, så att den syns i mörkret
    const [bg, fg] = h.signColors ?? ['#f2eee4', '#2b2f38'];
    const width = Math.min(h.w * 0.8, 1.2 + h.sign.length * 0.62);
    const tex = textTexture(h.sign, bg, fg);
    const plate = box(0.1, 0.9, width, mat(0xffffff, { rough: 0.5 }), 0.02);
    plate.material = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.5 });
    plate.position.set(h.d / 2 + 0.08, h.h - 0.6, 0);
    g.add(plate);
  }
  g.position.set(h.x, BASE_DEPTH - 0.2, h.z);
  // Modellens +x är fasaden; vrid så att den vetter mot gatan (side 0: mot +z, 2: mot -z)
  g.rotation.y = { [-1]: Math.PI, 1: 0, 0: -Math.PI / 2, 2: Math.PI / 2 }[h.side] ?? 0;
  return g;
}

function buildShelter(b) {
  const g = new THREE.Group();
  const frame = mat(0x2c3a4a, { rough: 0.5 });
  const glass = mat(0x9fb8d0, { rough: 0.1, opacity: 0.35 });
  const back = box(0.08, 2.1, b.d, glass, 0.01);
  back.position.set(b.w / 2 - 0.1, 1.15, 0);
  g.add(back);
  for (const sz of [-1, 1]) {
    const side = box(b.w - 0.2, 2.1, 0.08, glass, 0.01);
    side.position.set(0, 1.15, sz * (b.d / 2 - 0.05));
    g.add(side);
    const post = box(0.1, 2.3, 0.1, frame, 0.02);
    post.position.set(-b.w / 2 + 0.1, 1.15, sz * (b.d / 2 - 0.05));
    g.add(post);
  }
  const roof = box(b.w + 0.3, 0.14, b.d + 0.3, frame, 0.03);
  roof.position.set(0, 2.3, 0);
  g.add(roof);
  const snowTop = box(b.w + 0.2, 0.18, b.d + 0.2, mat(PALETTE.snow), 0.08);
  snowTop.position.set(0, 2.45, 0);
  g.add(snowTop);
  const bench = box(0.5, 0.08, b.d - 1, mat(0x7a5a3a), 0.02);
  bench.position.set(b.w / 2 - 0.45, 0.5, 0);
  g.add(bench);
  const sign = box(0.06, 0.6, 0.6, new THREE.MeshStandardMaterial({ map: textTexture('BUSS', '#e2b23a', '#1f2a3a', 64), roughness: 0.5 }), 0.02);
  sign.position.set(-b.w / 2 - 0.4, 2.6, -b.d / 2);
  g.add(sign);
  const signPost = box(0.08, 2.4, 0.08, frame, 0.02);
  signPost.position.set(-b.w / 2 - 0.4, 1.2, -b.d / 2);
  g.add(signPost);
  g.position.set(b.x, BASE_DEPTH - 0.1, b.z);
  return g;
}

function buildTrees() {
  const rnd = mulberry32(99);
  const greens = [];
  const caps = [];
  const trunks = [];
  const place = (x, z, s) => {
    const y = BASE_DEPTH - 0.1;
    for (let k = 0; k < 3; k++) {
      const rad = (1.5 - k * 0.38) * s;
      const hh = (2.0 - k * 0.3) * s;
      const cy = y + 0.8 * s + k * 1.15 * s + hh / 2;
      greens.push(new THREE.ConeGeometry(rad, hh, 14).translate(x, cy, z));
      caps.push(new THREE.ConeGeometry(rad * 0.72, hh * 0.38, 14).translate(x, cy + hh * 0.33, z));
    }
    trunks.push(new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 1.0 * s, 8).translate(x, y + 0.45 * s, z));
  };
  for (const [x, z] of TREES) place(x, z, 1 + rnd() * 0.4);
  // Skogen runt orten: bara utanför spelytan, så att inga träd hamnar på
  // gatorna eller i kvarteret (de har ingen krock)
  const x1 = GRID.x0 - 3;
  const x2 = GRID.x0 + GRID.nx * CELL + 3;
  const z1 = GRID.z0 - 3;
  const z2 = GRID.z0 + GRID.nz * CELL + 3;
  const lake = LEVEL.scenery?.lake;
  const onLake = (x, z) => lake && x > lake[0] - 4 && x < lake[2] + 4 && z > lake[1] - 4 && z < lake[3] + 4;
  let placed = 0;
  let tries = 0;
  while (placed < 160 && tries++ < 5000) {
    const x = x1 - 80 + rnd() * (x2 - x1 + 160);
    const z = z1 - 60 + rnd() * (z2 - z1 + 120);
    if ((x > x1 && x < x2 && z > z1 && z < z2) || onLake(x, z)) continue;
    place(x, z, 1 + rnd() * 0.9);
    placed++;
  }
  const g = new THREE.Group();
  for (const [parts, material] of [[greens, mat(PALETTE.tree, { rough: 0.9 })], [caps, mat(PALETTE.snow, { rough: 0.85 })], [trunks, mat(0x4a3a2c)]]) {
    const m = new THREE.Mesh(mergeGeometries(parts), material);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

// Sjön: is med lite snö, platt över den orörda snön utanför spelytan
function buildLake([x1, z1, x2, z2]) {
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), mat(PALETTE.ice, { rough: 0.35 }));
  ice.rotation.x = -Math.PI / 2;
  ice.position.set((x1 + x2) / 2, YARD_DEPTH + 0.02, (z1 + z2) / 2);
  ice.receiveShadow = true;
  return ice;
}

// Enkla föremål: bryggor, lastpallar, containrar, sopkärl
function buildProp(p) {
  const m = box(p.w, p.h, p.d, mat(PALETTE[p.color] ?? p.color ?? PALETTE.wood, { rough: 0.8 }), Math.min(0.08, p.h / 3));
  m.position.set(p.x, (p.y ?? BASE_DEPTH - 0.1) + p.h / 2, p.z);
  if (p.snow !== false) {
    const top = box(p.w * 0.96, 0.16, p.d * 0.96, mat(PALETTE.snow, { rough: 0.85 }), 0.06);
    top.position.y = p.h / 2 + 0.06;
    m.add(top);
  }
  return m;
}

function buildChurch(x, z, rot = 0.4) {
  const g = new THREE.Group();
  const white = mat(PALETTE.church);
  const roofMat = mat(0x3a3c42);
  const nave = box(8, 6, 16, white, 0.08);
  nave.position.y = 3;
  g.add(nave);
  const tower = box(4, 12, 4, white, 0.08);
  tower.position.set(0, 6, 9.5);
  g.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 8), roofMat);
  spire.position.set(0, 16.5, 9.5);
  spire.rotation.y = Math.PI / 8;
  g.add(spire);
  const tri = new THREE.Shape();
  tri.moveTo(-4.4, 0);
  tri.lineTo(0, 3.6);
  tri.lineTo(4.4, 0);
  tri.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 16.6, bevelEnabled: false }).translate(0, 0, -8.3), roofMat);
  roof.position.y = 6;
  g.add(roof);
  g.position.set(x, BASE_DEPTH - 0.2, z);
  g.rotation.y = rot;
  return g;
}

function buildHills() {
  const rnd = mulberry32(7);
  const parts = [];
  for (let i = 0; i < 10; i++) {
    const s = 50 + rnd() * 50;
    parts.push(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(s, 14 + rnd() * 22, s * 0.7)
      .translate(-220 + i * 48 + rnd() * 20, 0, -260 - rnd() * 40));
  }
  const m = new THREE.Mesh(mergeGeometries(parts), mat(0xdde4ee, { rough: 1 }));
  m.receiveShadow = false;
  return m;
}

function textTexture(text, bg, fg, size = 84) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = fg;
  g.font = `bold ${size}px "Arial Rounded MT Bold", Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
