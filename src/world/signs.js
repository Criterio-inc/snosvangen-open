// Det som visar var gatorna går: orange plogkäppar längs kanterna, blå
// gatuskyltar i korsningarna och stora gatunamn som syns i fågelvyn.
import * as THREE from 'three';
import { STREETS, DRIVEWAYS, LAMPS, LEVEL } from '../game/level.js';
import { BASE_DEPTH } from '../game/snow.js';

const STICK_EVERY = 8;

// Plogkäppar ställs parallellt med gatans långsida, en bit utanför kanten
function stickPositions() {
  const out = [];
  const near = (x, z, list, r) => list.some(([a, b]) => Math.hypot(a - x, b - z) < r);
  const lamps = LAMPS.map((l) => [l.x, l.z]);
  const inStreet = (x, z) => STREETS.some((s) => s.shapes.some((sh) => {
    if (sh.rect) return x > sh.rect[0] - 0.2 && x < sh.rect[2] + 0.2 && z > sh.rect[1] - 0.2 && z < sh.rect[3] + 0.2;
    return Math.hypot(x - sh.circle[0], z - sh.circle[1]) < sh.circle[2] + 0.3;
  }));
  const inDriveway = (x, z) => DRIVEWAYS.some((d) => x > d.rect[0] - 1 && x < d.rect[2] + 1 && z > d.rect[1] - 1 && z < d.rect[3] + 1);
  for (const s of STREETS) {
    const r = s.shapes[0].rect;
    const alongZ = r[3] - r[1] > r[2] - r[0];
    const margin = s.walk ? s.walk + 0.6 : 0.5; // utanför trottoaren där det finns en
    const sides = alongZ ? [r[0] - margin, r[2] + margin] : [r[1] - margin, r[3] + margin];
    const [from, to] = alongZ ? [r[1], r[3]] : [r[0], r[2]];
    for (const side of sides) {
      for (let a = from + STICK_EVERY / 2; a < to; a += STICK_EVERY) {
        const [x, z] = alongZ ? [side, a] : [a, side];
        if (inStreet(x, z) || inDriveway(x, z) || near(x, z, lamps, 1.2)) continue;
        out.push([x, z]);
      }
    }
  }
  return out;
}

function signTexture(name) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = '#1f4f96';
  g.fillRect(0, 0, 512, 112);
  g.strokeStyle = '#f4f1ea';
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 96);
  g.fillStyle = '#f4f1ea';
  g.font = 'bold 60px "Arial Rounded MT Bold", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 256, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function labelSprite(name) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d');
  g.font = 'bold 120px "Arial Rounded MT Bold", Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 18;
  g.strokeStyle = 'rgba(20, 26, 44, 0.85)';
  g.strokeText(name, 512, 100);
  g.fillStyle = '#f4f1ea';
  g.fillText(name, 512, 100);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: 0xb8b4ac, depthTest: false, fog: false, transparent: true }));
  s.scale.set(22, 4.1, 1);
  s.renderOrder = 6;
  return s;
}

export function createSigns() {
  const group = new THREE.Group();

  // Plogkäppar: svart pinne med orange topp och vitt reflexband
  const spots = stickPositions();
  const stickGeo = new THREE.CylinderGeometry(0.025, 0.03, 1.5, 6);
  const topGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.38, 8);
  const bandGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.08, 8);
  const sticks = new THREE.InstancedMesh(stickGeo, new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.8 }), spots.length);
  const tops = new THREE.InstancedMesh(topGeo, new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff4a10, emissiveIntensity: 0.5, roughness: 0.5 }), spots.length);
  const bands = new THREE.InstancedMesh(bandGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 }), spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  spots.forEach(([x, z], i) => {
    // Lite olika lutning, som käppar brukar stå
    q.setFromAxisAngle(new THREE.Vector3(Math.sin(i * 1.7), 0, Math.cos(i * 2.3)).normalize(), 0.04);
    sticks.setMatrixAt(i, m.compose(new THREE.Vector3(x, BASE_DEPTH + 0.55, z), q, one));
    tops.setMatrixAt(i, m.compose(new THREE.Vector3(x, BASE_DEPTH + 1.18, z), q, one));
    bands.setMatrixAt(i, m.compose(new THREE.Vector3(x, BASE_DEPTH + 0.92, z), q, one));
  });
  for (const mesh of [sticks, tops, bands]) {
    mesh.castShadow = true;
    group.add(mesh);
  }

  // Gatuskyltar i korsningarna: stolpe med en skylt per gata
  const pole = new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.4, metalness: 0.6 });
  // Gatan går längs z om dess första rektangel är längre åt det hållet
  const alongZ = new Map(STREETS.map((s) => {
    const r = s.shapes[0].rect;
    return [s.name, r[3] - r[1] > r[2] - r[0]];
  }));
  for (const c of LEVEL.corners ?? []) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 8), pole);
    p.position.set(c.x, BASE_DEPTH + 1.3, c.z);
    p.castShadow = true;
    group.add(p);
    c.names.forEach((name, i) => {
      const along = alongZ.get(name) ?? false;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(along ? 0.05 : 2.0, 0.45, along ? 2.0 : 0.05), new THREE.MeshStandardMaterial({ color: 0x1f4f96, roughness: 0.5 }));
      const tex = signTexture(name);
      const face = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 });
      // Texten på båda långsidorna
      plate.material = along
        ? [face, face, plate.material, plate.material, plate.material, plate.material]
        : [plate.material, plate.material, plate.material, plate.material, face, face];
      plate.position.set(c.x, BASE_DEPTH + 2.6 - i * 0.52, c.z);
      plate.castShadow = true;
      group.add(plate);
    });
  }

  // Gatunamn över gatorna, bara i fågelvyn
  const labels = new THREE.Group();
  for (const [name, x, z] of LEVEL.labels ?? []) {
    const l = labelSprite(name);
    l.position.set(x, 6, z);
    labels.add(l);
  }
  labels.visible = false;
  group.add(labels);

  return { group, labels };
}
