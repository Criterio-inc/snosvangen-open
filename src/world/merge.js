// Slår ihop orter av små delar (väggar, knutar, tak, skorstenar, lyktstolpar)
// till ett fåtal stora nät, ett per material och ruta. Det ser likadant ut
// men grafikkortet får några tiotal ritanrop i stället för flera hundra.
// Rutorna gör att det som ligger bakom kameran fortfarande kan hoppas över.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'uv'];

function prepare(geometry, matrix) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(g.attributes)) if (!KEEP.includes(name)) g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.morphAttributes = {};
  g.clearGroups();
  g.applyMatrix4(matrix);
  return g;
}

// root: gruppen som slås ihop. tile: rutans storlek i meter.
// shallow: bara nät som ligger direkt i root (för delar som rör sig, som
// plogbilens hjul och blad, slås varje rörlig grupp ihop för sig).
// skip: nät som ska lämnas ifred (de som tänds, släcks eller snurrar).
// Returnerar antal nät före och efter.
export function mergeStatic(root, { tile = 48, shallow = false, skip = [] } = {}) {
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const merged = [];
  const pos = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    if ((shallow && o.parent !== root) || skip.includes(o)) return;
    o.getWorldPosition(pos);
    const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${Math.floor(pos.x / tile)},${Math.floor(pos.z / tile)}`;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, cast: o.castShadow, receive: o.receiveShadow, parts: [] });
    buckets.get(key).parts.push(prepare(o.geometry, new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld)));
    merged.push(o);
  });
  for (const o of merged) o.removeFromParent();
  for (const b of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(b.parts), b.material);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    root.add(mesh);
    for (const p of b.parts) p.dispose();
  }
  return { before: merged.length, after: buckets.size };
}
