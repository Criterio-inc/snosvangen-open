// Plogbilen: orange hytt, flak med sand, sex hjul, ljusramp och ett välvt
// plogblad snett framför. Fronten pekar mot +z.
import * as THREE from 'three';

const ORANGE = 0xf08a24;
const DARK = 0x2b2d33;
const STEEL = 0x8c9099;

export function buildTruck(kit) {
  const { mat, box, mesh, seg, pal } = kit;
  const truck = new THREE.Group();
  const orange = mat(pal('orange', ORANGE), { rough: 0.45 });
  const dark = mat(DARK, { rough: 0.8 });
  const steel = mat(STEEL, { rough: 0.4, metal: 0.4 });
  const glass = mat(0x24324a, { rough: 0.1, opacity: 0.72 });
  const tire = mat(0x1d1e22, { rough: 0.95 });

  const add = (m, x, y, z) => { m.position.set(x, y, z); truck.add(m); return m; };

  // Chassi, hytt och flak
  add(box(2.2, 0.5, 7.6, dark), 0, 0.95, -0.2);
  add(box(2.5, 2.1, 2.3, orange), 0, 2.25, 2.3);
  add(box(2.42, 0.9, 1.1, orange), 0, 1.45, 3.75); // nos
  add(box(2.0, 0.55, 0.12, dark, 0.02), 0, 1.5, 4.32); // grill
  add(box(2.55, 0.28, 0.35, dark), 0, 0.95, 4.3); // stötfångare
  add(box(2.55, 1.5, 4.3, orange), 0, 2.0, -1.55); // flak
  add(box(2.3, 0.35, 4.0, mat(0x9b8a6e, { rough: 1 }), 0.05), 0, 2.72, -1.55); // sand

  // Rutor
  add(box(2.3, 1.05, 0.06, glass, 0.02), 0, 2.75, 3.46);
  for (const sx of [-1, 1]) {
    const side = box(0.06, 0.9, 1.3, glass, 0.02);
    add(side, sx * 1.26, 2.75, 2.65);
  }

  // Föraren: huvud med mössa bakom vindrutan
  const head = mesh(new THREE.SphereGeometry(0.26, seg(18), seg(14)), mat(0xe9b48f));
  add(head, -0.45, 2.75, 2.75);
  const cap = mesh(new THREE.SphereGeometry(0.28, seg(18), seg(10), 0, Math.PI * 2, 0, Math.PI / 2), mat(0x22252b));
  add(cap, -0.45, 2.82, 2.75);
  add(box(0.7, 0.5, 0.35, mat(0xd7ff3a, { rough: 0.6 }), 0.08), -0.45, 2.35, 2.75); // varselväst

  // Ljusramp och roterande ljus
  add(box(2.1, 0.16, 0.4, dark, 0.05), 0, 3.42, 2.7);
  const warm = mat(0xfff1c8, { emissive: 0xffe2a0, ei: 2.2 });
  for (const x of [-0.75, -0.25, 0.25, 0.75]) add(box(0.36, 0.2, 0.12, warm, 0.04), x, 3.42, 2.92);
  const beacon = mat(0xffa21a, { emissive: 0xff8a00, ei: 3.5 });
  for (const sx of [-1, 1]) {
    const b = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.28, seg(16)), beacon);
    add(b, sx * 1.0, 3.62, 2.4);
  }
  // Strålkastare
  const head1 = mat(0xffffff, { emissive: 0xfff3d6, ei: 2.6 });
  for (const sx of [-1, 1]) add(box(0.42, 0.26, 0.1, head1, 0.05), sx * 0.85, 1.95, 4.32);
  const tail = mat(0xff3322, { emissive: 0xff2010, ei: 2 });
  for (const sx of [-1, 1]) add(box(0.3, 0.18, 0.08, tail, 0.03), sx * 1.0, 1.4, -3.76);

  // Backspeglar
  for (const sx of [-1, 1]) {
    add(box(0.5, 0.06, 0.06, dark, 0.02), sx * 1.48, 2.85, 3.2);
    add(box(0.12, 0.5, 0.28, dark, 0.04), sx * 1.75, 2.75, 3.2);
  }

  // Hjul
  const wheelGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.46, seg(24));
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.48, seg(14));
  hubGeo.rotateZ(Math.PI / 2);
  for (const z of [2.7, -1.0, -2.35]) {
    for (const sx of [-1, 1]) {
      add(mesh(wheelGeo, tire), sx * 1.12, 0.58, z);
      add(mesh(hubGeo, steel), sx * 1.14, 0.58, z);
    }
  }

  // Plogbladet: en välvd skiva vars insida vetter framåt
  const blade = new THREE.Group();
  const r = 1.25;
  const arc = 1.25;
  const bladeGeo = new THREE.CylinderGeometry(r, r, 3.9, seg(28), 1, true, Math.PI - arc / 2, arc);
  bladeGeo.rotateZ(Math.PI / 2);
  const face = mesh(bladeGeo, mat(pal('blade', 0xe2501e), { rough: 0.5, side: THREE.DoubleSide }));
  face.position.z = r;
  blade.add(face);
  const topEdge = box(3.95, 0.16, 0.22, dark, 0.05);
  topEdge.position.set(0, r * Math.sin(arc / 2), r - r * Math.cos(arc / 2));
  blade.add(topEdge);
  const cutEdge = box(3.95, 0.1, 0.2, steel, 0.03);
  cutEdge.position.set(0, -r * Math.sin(arc / 2), r - r * Math.cos(arc / 2));
  blade.add(cutEdge);
  for (const sx of [-0.9, 0.9]) {
    const arm = box(0.16, 0.16, 1.1, dark, 0.04);
    arm.position.set(sx, 0, -0.5);
    blade.add(arm);
  }
  blade.position.set(0, 0.82, 5.0);
  blade.rotation.y = 0.38;
  truck.add(blade);

  return truck;
}
