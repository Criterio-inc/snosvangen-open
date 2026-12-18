// Snö som yr: kastas ut ur bladets släpande ände när vallen byggs, och ett
// lättare moln framför bladet när det tar djup snö. Där snön landar blir det
// små klumpar kvar, så att vallen ser plogad ut. Ren effekt, påverkar inte
// spelet, så här får Math.random användas.
import * as THREE from 'three';
import { bladeEnds, forward } from '../game/truck.js';
import { GRID, cellIndex, toCell } from '../game/level.js';
import { PALETTE } from './mood.js';

const MAX = 1800;
const GRAVITY = 9;
const CHUNKS = 700;

export function createSpray() {
  const pos = new Float32Array(MAX * 3);
  const vel = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX);
  const age = new Float32Array(MAX);
  const alpha = new Float32Array(MAX);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uSize: { value: 520 }, uColor: { value: new THREE.Color(0xf2f5fa) } },
    vertexShader: `attribute float aAlpha; varying float vA; uniform float uSize;
      void main(){ vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = uSize * (0.06 + 0.1 * aAlpha) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; uniform vec3 uColor;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d); if (r > 0.25) discard;
        gl_FragColor = vec4(uColor, vA * (1.0 - r * 4.0)); }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  let next = 0;
  let carry = 0;
  let cloudCarry = 0;
  // Klumpar i vallen: instanser som läggs där kastad snö landar
  const chunkMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: PALETTE.snow, roughness: 0.9 }), CHUNKS);
  chunkMesh.castShadow = false;
  chunkMesh.receiveShadow = true;
  chunkMesh.frustumCulled = false;
  const chunkY = new Float32Array(CHUNKS).fill(-10);
  const chunkXZ = new Float32Array(CHUNKS * 2);
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CHUNKS; i++) chunkMesh.setMatrixAt(i, hidden);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let nextChunk = 0;
  let checkAt = 0;
  const depthAt = (snow, x, z) => {
    const [i, j] = toCell(x, z);
    return i >= 0 && j >= 0 && i < GRID.nx && j < GRID.nz ? snow.depth[cellIndex(i, j)] : 0.32;
  };
  function addChunk(x, y, z) {
    const i = nextChunk;
    nextChunk = (nextChunk + 1) % CHUNKS;
    const r = 0.035 + Math.random() * 0.06;
    q.setFromEuler(e.set(Math.random() * 3, Math.random() * 3, Math.random() * 3));
    m4.compose(v.set(x, y - r * 0.2, z), q, sc.set(r, r * (0.45 + Math.random() * 0.3), r));
    chunkMesh.setMatrixAt(i, m4);
    chunkY[i] = y;
    chunkXZ[i * 2] = x;
    chunkXZ[i * 2 + 1] = z;
    chunkMesh.instanceMatrix.needsUpdate = true;
  }

  function emit(x, y, z, vx, vy, vz, l) {
    const i = next;
    next = (next + 1) % MAX;
    pos.set([x, y, z], i * 3);
    vel.set([vx, vy, vz], i * 3);
    life[i] = l;
    age[i] = 0;
  }

  return {
    points,
    chunks: chunkMesh,
    update(truck, dt, light, snow) {
      const blade = bladeEnds(truck);
      const [fx, fz] = forward(truck);
      const [ux, uz] = blade.dir;
      const s = truck.bladeAngle >= 0 ? 1 : -1;
      // Vallen: partiklar i proportion till hur mycket snö som rinner av
      carry += Math.min(truck.spillRate * 140, 1800) * dt;
      while (carry >= 1) {
        carry -= 1;
        const t = Math.random();
        const ex = blade.trailing[0] - ux * s * t * 1.2;
        const ez = blade.trailing[1] - uz * s * t * 1.2;
        const out = 2 + Math.random() * 3.5;
        emit(ex, 0.6 + Math.random() * 0.7, ez,
          ux * s * out + fx * truck.speed * 0.6 + (Math.random() - 0.5),
          2 + Math.random() * 3.5,
          uz * s * out + fz * truck.speed * 0.6 + (Math.random() - 0.5),
          0.6 + Math.random() * 0.7);
      }
      // Moln framför bladet när det tar snö
      cloudCarry += Math.min(truck.plowRate * 25, 500) * dt;
      while (cloudCarry >= 1) {
        cloudCarry -= 1;
        const t = Math.random() * 2 - 1;
        emit(blade.center[0] + ux * t * 1.9 + fx * 0.5, 0.4 + Math.random() * 0.6, blade.center[1] + uz * t * 1.9 + fz * 0.5,
          fx * truck.speed * 1.05 + (Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 1.6, fz * truck.speed * 1.05 + (Math.random() - 0.5) * 1.5,
          0.35 + Math.random() * 0.4);
      }
      for (let i = 0; i < MAX; i++) {
        if (age[i] >= life[i]) { alpha[i] = 0; continue; }
        age[i] += dt;
        vel[i * 3 + 1] -= GRAVITY * dt;
        const drag = Math.exp(-dt * 1.2);
        vel[i * 3] *= drag;
        vel[i * 3 + 2] *= drag;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        // Landar på snön: blir ibland en klump och försvinner
        const ground = depthAt(snow, pos[i * 3], pos[i * 3 + 2]);
        if (vel[i * 3 + 1] < 0 && pos[i * 3 + 1] <= ground + 0.03) {
          if (Math.random() < 0.05 && ground > 0.12) addChunk(pos[i * 3], ground, pos[i * 3 + 2]);
          age[i] = life[i];
          alpha[i] = 0;
          continue;
        }
        const k = age[i] / life[i];
        alpha[i] = (1 - k) * Math.min(1, k * 8) * 0.9;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
      // Klumpar som plogats bort eller sjunkit under ytan göms, några per bild
      for (let n = 0; n < 80; n++) {
        const i = checkAt;
        checkAt = (checkAt + 1) % CHUNKS;
        if (chunkY[i] < -5) continue;
        if (depthAt(snow, chunkXZ[i * 2], chunkXZ[i * 2 + 1]) < chunkY[i] - 0.12) {
          chunkMesh.setMatrixAt(i, hidden);
          chunkY[i] = -10;
          chunkMesh.instanceMatrix.needsUpdate = true;
        }
      }
      material.uniforms.uColor.value.setRGB(0.75 + 0.2 * light, 0.8 + 0.17 * light, 0.92 + 0.06 * light);
    },
  };
}
