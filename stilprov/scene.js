// Den gemensamma scenen: en bit svensk småort i gryningen. Vägen bakom
// plogbilen är plogad, framför ligger orörd snö och till höger växer vallen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SNOW = 0xf3f6fb;
const ROAD_HALF = 4.1;
const DEPTH = 0.38; // orörd snö

export function groundH(x, z) {
  if (Math.abs(x) < ROAD_HALF && z < 0.3) return -0.04;
  const far = Math.max(0, Math.abs(x) - 9);
  return DEPTH
    + far * 0.05 * (1 + Math.sin(z * 0.045 + x * 0.02))
    + Math.sin(x * 0.19) * Math.cos(z * 0.15) * 0.22 * Math.min(1, far / 8);
}

// Slår ihop många små former till en mesh (fungerar i alla stilar, även konturer)
function merged(kit, parts, material) {
  const m = kit.mesh(mergeGeometries(parts), material);
  return m;
}

function lump(kit, x, y, z, sx, sy, sz, rnd) {
  const g = new THREE.IcosahedronGeometry(1, Math.min(kit.style.sphere, 2));
  g.scale(sx, sy, sz);
  g.rotateY(rnd() * Math.PI);
  g.translate(x, y, z);
  if (g.index) return g.toNonIndexed();
  return g;
}

function roadTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#4b4f58';
  g.fillRect(0, 0, 256, 1024);
  const rnd = mulberry32(7);
  for (let i = 0; i < 2600; i++) {
    const v = 70 + rnd() * 40;
    g.fillStyle = `rgba(${v},${v + 2},${v + 8},0.5)`;
    g.fillRect(rnd() * 256, rnd() * 1024, 2, 2);
  }
  // Snörester i längsgående stråk
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(240,244,250,${0.15 + rnd() * 0.4})`;
    const x = rnd() * 256;
    g.fillRect(x, rnd() * 1024, 1 + rnd() * 5, 30 + rnd() * 220);
  }
  // Kanterna: tunt snölager där bladet inte nådde
  const edge = g.createLinearGradient(0, 0, 256, 0);
  edge.addColorStop(0, 'rgba(240,244,250,0.85)');
  edge.addColorStop(0.08, 'rgba(240,244,250,0)');
  edge.addColorStop(0.92, 'rgba(240,244,250,0)');
  edge.addColorStop(1, 'rgba(240,244,250,0.85)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 256, 1024);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 5);
  t.anisotropy = 8;
  return t;
}

function signTexture(lines) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128 * lines.length;
  const g = c.getContext('2d');
  lines.forEach(([text, n], i) => {
    const y = i * 128;
    g.fillStyle = '#2a5aa0';
    g.fillRect(0, y + 6, 512, 116);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.strokeRect(10, y + 16, 492, 96);
    g.fillStyle = '#ffffff';
    g.font = 'bold 64px "Arial Rounded MT Bold", Arial, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(text, 36, y + 66);
    g.fillText(String(n), 440, y + 66);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildWorld(kit, sunDir, skyColors) {
  const { mat, box, mesh, seg, pal } = kit;
  const world = new THREE.Group();
  const rnd = mulberry32(42);
  const snow = mat(pal('snow', SNOW), { rough: 0.85 });

  // Marken
  const size = 260;
  const n = kit.style.smooth ? 260 : 90;
  const geo = new THREE.PlaneGeometry(size, size, n, n);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -60);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundH(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  world.add(mesh(geo, snow, false));

  // Plogad väg bakom bilen och skarp snökant till vänster
  const road = mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 90), mat(0xffffff, { map: roadTexture(), rough: 0.6 }), false);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.005, -44.7);
  road.material.userData.outlineParameters = { visible: false };
  world.add(road);
  const bank = box(0.5, DEPTH + 0.05, 90, snow, 0.12);
  bank.position.set(-ROAD_HALF - 0.1, DEPTH / 2 - 0.02, -44.7);
  world.add(bank);
  // Orörd snö framför bladet, med en mjuk kant
  const front = box(ROAD_HALF * 2 + 0.6, DEPTH + 0.05, 40, snow, 0.15);
  front.position.set(0, DEPTH / 2 - 0.02, 20.8);
  world.add(front);

  // Vallen till höger och snön som trycks framför bladet
  const lumps = [];
  for (let z = -78; z < 1.5; z += 0.55) {
    const grow = Math.min(1, (z + 78) / 20);
    for (let k = 0; k < 2; k++) {
      lumps.push(lump(kit, ROAD_HALF + 0.6 + rnd() * 1.1, 0.1 + rnd() * 0.2, z + (rnd() - 0.5) * 0.8,
        0.6 + rnd() * 0.8, ((0.35 + rnd() * 0.45) * grow + 0.12) * (k ? 0.7 : 1), 0.6 + rnd() * 0.9, rnd));
    }
  }
  // Snön rullar längs bladets insida och växer mot högra änden
  for (let i = 0; i < 70; i++) {
    const t = rnd();
    const x = -1.7 + t * 3.6 + (rnd() - 0.5) * 0.3;
    const z = 5.9 - t * 1.25 + 0.3 + rnd() * 0.45;
    const s = 0.18 + t * 0.32 + rnd() * 0.2;
    lumps.push(lump(kit, x, 0.15 + t * 0.4 + rnd() * 0.25, z, s * (0.8 + rnd() * 0.5), s * (0.7 + t * 0.6), s * (0.8 + rnd() * 0.5), rnd));
  }
  world.add(merged(kit, lumps, snow));

  // Snö som yr upp ur bladets högra ände
  const spray = [];
  for (let i = 0; i < 160; i++) {
    const t = rnd();
    const x = 2.0 + t * 2.8 + (rnd() - 0.5) * 0.5;
    const y = 0.9 + Math.sin(t * Math.PI * 0.9) * 1.3 + (rnd() - 0.5) * 0.4;
    const z = 4.3 - t * 1.0 + (rnd() - 0.5) * 0.9;
    const s = 0.04 + rnd() * 0.1 * (1 - t * 0.4);
    spray.push(lump(kit, x, y, z, s, s, s, rnd));
  }
  const sprayMesh = merged(kit, spray, snow);
  sprayMesh.castShadow = false;
  world.add(sprayMesh);

  // Hus, skola och kyrka
  const houses = [
    { x: -12, z: -9, w: 7, d: 6, h: 3.1, c: pal('red', 0x9e2f23), r: 0.15 },
    { x: -13, z: -23, w: 6.5, d: 6, h: 3.4, c: pal('yellow', 0xe2b04a), r: -0.1 },
    { x: 11.5, z: -17, w: 7, d: 6.5, h: 3.2, c: pal('red', 0x9e2f23), r: 0.05 },
    { x: -15, z: -38, w: 7.5, d: 6, h: 3.3, c: pal('white', 0xdfe6ee), r: 0.2 },
    { x: 13, z: -42, w: 15, d: 8, h: 6.2, c: pal('school', 0xe8bf55), r: -0.05, school: true },
    { x: -9.5, z: -55, w: 6, d: 5.5, h: 3, c: pal('red', 0x9e2f23), r: 0 },
  ];
  for (const h of houses) world.add(buildHouse(kit, h));
  world.add(buildChurch(kit, -26, -78));

  // Granar
  const trees = [];
  const caps = [];
  const placeTree = (x, z, s) => {
    const y = groundH(x, z);
    const levels = 3;
    for (let k = 0; k < levels; k++) {
      const rad = (1.5 - k * 0.38) * s;
      const hh = (2.0 - k * 0.3) * s;
      const cy = y + 0.8 * s + k * 1.15 * s + hh / 2;
      const g = new THREE.ConeGeometry(rad, hh, seg(14));
      g.translate(x, cy, z);
      trees.push(g.toNonIndexed());
      const cg = new THREE.ConeGeometry(rad * 0.72, hh * 0.38, seg(14));
      cg.translate(x, cy + hh * 0.33, z);
      caps.push(cg.toNonIndexed());
    }
    const trunk = new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 1.0 * s, seg(8));
    trunk.translate(x, y + 0.45 * s, z);
    trees.push(trunk.toNonIndexed());
  };
  const near = [[-8, 1], [-9.5, -4], [9, -6], [-18, -14], [18, -10], [19, -28], [-20, -30], [7.2, -30], [-7, -46]];
  for (const [x, z] of near) placeTree(x, z, 0.9 + rnd() * 0.5);
  for (let i = 0; i < 110; i++) {
    const x = (rnd() < 0.5 ? -1 : 1) * (22 + rnd() * 70);
    const z = 20 - rnd() * 150;
    placeTree(x, z, 1 + rnd() * 0.9);
  }
  world.add(merged(kit, trees, mat(pal('tree', 0x2e5a3e), { rough: 0.9 })));
  world.add(merged(kit, caps, snow));

  // Gatlyktor med varmt sken
  const bulb = mat(0xffe2a8, { emissive: 0xffc870, ei: 3 });
  const pole = mat(0x3a3d44, { rough: 0.6 });
  for (const z of [-4, -24, -44]) {
    const p = box(0.14, 4.6, 0.14, pole, 0.04);
    p.position.set(-5.3, 2.3, z);
    world.add(p);
    const arm = box(0.9, 0.1, 0.1, pole, 0.03);
    arm.position.set(-4.9, 4.55, z);
    world.add(arm);
    const b = mesh(new THREE.SphereGeometry(0.2, seg(14), seg(10)), bulb, false);
    b.position.set(-4.5, 4.4, z);
    world.add(b);
    const light = new THREE.PointLight(0xffc27a, 14 * (kit.style.lamps ?? 1), 16, 1.6);
    light.position.set(-4.5, 4.2, z);
    world.add(light);
  }

  // Vägvisare
  const post = box(0.16, 3.4, 0.16, pole, 0.04);
  post.position.set(-5.6, 1.7, 7.5);
  world.add(post);
  const signMat = mat(0xffffff, { map: signTexture([['SKOLA', 1], ['CENTRUM', 2]]), rough: 0.5 });
  const sign = box(2.2, 1.1, 0.08, signMat, 0.03);
  sign.position.set(-4.6, 2.9, 7.5);
  sign.rotation.y = -0.5;
  world.add(sign);

  // Avlägsna berg
  const hills = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.SphereGeometry(1, seg(24), seg(12), 0, Math.PI * 2, 0, Math.PI / 2);
    const s = 40 + rnd() * 40;
    g.scale(s, 12 + rnd() * 20, s * 0.7);
    g.translate(-170 + i * 44 + rnd() * 20, -2, -230 - rnd() * 40);
    hills.push(g.toNonIndexed());
  }
  const hillMesh = merged(kit, hills, mat(0xe4ebf5, { rough: 1 }));
  hillMesh.castShadow = false;
  world.add(hillMesh);

  world.add(buildSky(sunDir, skyColors));
  world.add(buildSnowfall(rnd));
  return world;
}

function buildHouse(kit, h) {
  const { mat, box, mesh } = kit;
  const g = new THREE.Group();
  const y0 = groundH(h.x, h.z) - 0.2;
  const body = box(h.w, h.h, h.d, mat(h.c, { rough: 0.85 }), 0.06);
  body.position.y = h.h / 2;
  g.add(body);
  const trim = mat(0xf7f3ea, { rough: 0.7 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const t = box(0.22, h.h, 0.22, trim, 0.03);
    t.position.set(sx * (h.w / 2), h.h / 2, sz * (h.d / 2));
    g.add(t);
  }
  // Sadeltak med snö
  const roofH = h.school ? 2.4 : 2.0;
  const tri = new THREE.Shape();
  tri.moveTo(-h.d / 2 - 0.5, 0);
  tri.lineTo(0, roofH);
  tri.lineTo(h.d / 2 + 0.5, 0);
  tri.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(tri, { depth: h.w + 0.6, bevelEnabled: false });
  roofGeo.translate(0, 0, -(h.w + 0.6) / 2);
  roofGeo.rotateY(Math.PI / 2);
  const roof = mesh(roofGeo, mat(0x3d3f45, { rough: 0.8 }));
  roof.position.y = h.h;
  g.add(roof);
  const snowGeo = roofGeo.clone();
  snowGeo.scale(1.04, 0.55, 1.03);
  const snowRoof = mesh(snowGeo, mat(kit.pal('snow', SNOW), { rough: 0.85 }));
  snowRoof.position.y = h.h + roofH * 0.47;
  g.add(snowRoof);
  const chimney = box(0.6, 1.4, 0.6, mat(0x8a3b2c), 0.05);
  chimney.position.set(h.w * 0.22, h.h + roofH * 0.8, -h.d * 0.15);
  g.add(chimney);

  // Fönster med varmt ljus och vita karmar
  const lit = mat(0xffd98a, { emissive: 0xffb84d, ei: 1.8 * (kit.style.windows ?? 1) });
  const dark = mat(0x34405a, { rough: 0.2 });
  const floors = h.school ? 2 : 1;
  const cols = Math.max(2, Math.round(h.w / 2.2));
  const rnd = mulberry32(Math.round(h.x * 13 + h.z * 7));
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < cols; i++) {
      const x = -h.w / 2 + (i + 0.5) * (h.w / cols);
      const y = 1.6 + f * 2.6;
      for (const side of [1, -1]) {
        const frame = box(1.05, 1.3, 0.1, trim, 0.03);
        frame.position.set(x, y, side * (h.d / 2 + 0.04));
        g.add(frame);
        const glass = box(0.8, 1.05, 0.12, rnd() < 0.7 ? lit : dark, 0.02);
        glass.position.set(x, y, side * (h.d / 2 + 0.05));
        g.add(glass);
      }
    }
  }
  const door = box(1.0, 2.0, 0.12, mat(0x2f4a3a), 0.04);
  door.position.set(h.w * 0.3, 1.0, h.d / 2 + 0.05);
  g.add(door);
  if (h.school) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const x2 = c.getContext('2d');
    x2.fillStyle = '#f7f3ea';
    x2.fillRect(0, 0, 512, 128);
    x2.fillStyle = '#2b2f38';
    x2.font = 'bold 84px "Arial Rounded MT Bold", Arial, sans-serif';
    x2.textAlign = 'center';
    x2.textBaseline = 'middle';
    x2.fillText('SKOLA', 256, 68);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const plate = box(3.6, 0.9, 0.1, mat(0xffffff, { map: t }), 0.02);
    plate.position.set(0, h.h - 0.6, h.d / 2 + 0.08);
    g.add(plate);
  }
  g.position.set(h.x, y0, h.z);
  g.rotation.y = h.r + (h.x > 0 ? -Math.PI / 2 : Math.PI / 2);
  return g;
}

function buildChurch(kit, x, z) {
  const { mat, box, mesh, seg } = kit;
  const g = new THREE.Group();
  const white = mat(kit.pal('church', 0xf4f1ea), { rough: 0.8 });
  const roofMat = mat(0x3a3c42, { rough: 0.8 });
  const nave = box(8, 6, 16, white, 0.08);
  nave.position.y = 3;
  g.add(nave);
  const tri = new THREE.Shape();
  tri.moveTo(-4.4, 0);
  tri.lineTo(0, 3.6);
  tri.lineTo(4.4, 0);
  tri.closePath();
  const rg = new THREE.ExtrudeGeometry(tri, { depth: 16.6, bevelEnabled: false });
  rg.translate(0, 0, -8.3);
  const roof = mesh(rg, roofMat);
  roof.position.y = 6;
  g.add(roof);
  const tower = box(4, 12, 4, white, 0.08);
  tower.position.set(0, 6, 9.5);
  g.add(tower);
  const spire = mesh(new THREE.ConeGeometry(2.6, 9, kit.style.smooth ? 8 : 4), roofMat);
  spire.position.set(0, 16.5, 9.5);
  spire.rotation.y = Math.PI / 4;
  g.add(spire);
  const ball = mesh(new THREE.SphereGeometry(0.3, seg(12), seg(8)), mat(0xd9b44a, { metal: 0.6, rough: 0.3 }));
  ball.position.set(0, 21.2, 9.5);
  g.add(ball);
  g.position.set(x, groundH(x, z) - 0.2, z);
  g.rotation.y = 0.5;
  return g;
}

function buildSky(sunDir, [top, mid, low]) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: sunDir.clone().normalize() },
      uTop: { value: new THREE.Color(top) },
      uMid: { value: new THREE.Color(mid) },
      uLow: { value: new THREE.Color(low) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uSun, uTop, uMid, uLow; varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -0.1, 1.0);
        vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.22, h));
        c = mix(c, uTop, smoothstep(0.22, 0.75, h));
        float s = max(dot(normalize(vDir), uSun), 0.0);
        c += vec3(1.0, 0.7, 0.42) * pow(s, 6.0) * 0.35 + vec3(1.0, 0.95, 0.85) * pow(s, 1400.0) * 1.5;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.outlineParameters = { visible: false };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), mat);
  sky.renderOrder = -1;
  return sky;
}

function buildSnowfall(rnd) {
  const count = 1800;
  const p = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    p[i * 3] = (rnd() - 0.5) * 50;
    p[i * 3 + 1] = rnd() * 16;
    p[i * 3 + 2] = 14 - rnd() * 50;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false });
  m.userData.outlineParameters = { visible: false };
  return new THREE.Points(g, m);
}
