// Snöytan: ett nät med en punkt per snöruta. Djupet laddas upp som textur
// och lyfter punkterna i shadern; normalen räknas ur grannarna. Där snön är
// borta syns marken under: asfalt, trottoar, parkering eller trädgård.
import * as THREE from 'three';
import { GRID, CELL, GROUND, LAMPS } from '../game/level.js';
import { YARD_DEPTH } from '../game/snow.js';
import { PALETTE } from './mood.js';

const GROUND_COLORS = {
  [GROUND.YARD]: 0x4a4436,
  [GROUND.STREET]: 0x3e4249,
  [GROUND.WALK]: 0x7d7f83,
  [GROUND.BAY]: 0x464a52,
  [GROUND.PARKING]: 0x45484f,
  [GROUND.DRIVEWAY]: 0x6a6258,
};

// Valfritt: stride 2 ger en punkt varannan ruta (en fjärdedel så många
// trianglar, för mobilen; ljuset räknas ändå per bildpunkt ur djupet).
// lampCount: hur många av de närmaste gatlyktorna som ger ljuspöl i snön.
const strideList = (n, stride) => {
  const list = [];
  for (let i = 0; i < n; i += stride) list.push(i);
  if (list.at(-1) !== n - 1) list.push(n - 1);
  return list;
};

export function createSnowSurface(snow, { stride = 1, lampCount = LAMPS.length } = {}) {
  const { nx, nz, x0, z0 } = GRID;
  const cols = strideList(nx, stride);
  const rows = strideList(nz, stride);
  const mx = cols.length;
  const mz = rows.length;
  const pos = new Float32Array(mx * mz * 3);
  const cell = new Float32Array(mx * mz * 2);
  for (let j = 0; j < mz; j++) {
    for (let i = 0; i < mx; i++) {
      const k = j * mx + i;
      pos[k * 3] = x0 + (cols[i] + 0.5) * CELL;
      pos[k * 3 + 2] = z0 + (rows[j] + 0.5) * CELL;
      cell[k * 2] = cols[i];
      cell[k * 2 + 1] = rows[j];
    }
  }
  const index = new Uint32Array((mx - 1) * (mz - 1) * 6);
  let n = 0;
  for (let j = 0; j < mz - 1; j++) {
    for (let i = 0; i < mx - 1; i++) {
      const a = j * mx + i;
      const b = a + 1;
      const c = a + mx;
      const d = c + 1;
      index.set([a, c, b, b, c, d], n);
      n += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCell', new THREE.BufferAttribute(cell, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x0 + nx * CELL, 3, z0 + nz * CELL));
  geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());

  // Vyn ritar en utjämnad kopia av djupet (7x7 gauss, ~0,9 m) så att
  // plogkanter och vallar blir mjuka i stället för trappsteg av 30 cm-rutor.
  // Spelet räknar fortfarande på de råa rutorna.
  const smooth = new Float32Array(nx * nz);
  const tmp = new Float32Array(nx * nz);
  // Halvprecision går alltid att filtrera linjärt i WebGL2 (32-bitars flyttal
  // kräver ett tillägg som inte alla datorer har)
  const half = new Uint16Array(nx * nz);
  const depthTex = new THREE.DataTexture(half, nx, nz, THREE.RedFormat, THREE.HalfFloatType);
  // Linjär filtrering så att fragmentshadern kan läsa höjden mellan rutorna
  depthTex.minFilter = depthTex.magFilter = THREE.LinearFilter;
  depthTex.needsUpdate = true;

  const groundData = new Uint8Array(nx * nz * 4);
  const col = new THREE.Color();
  for (let k = 0; k < nx * nz; k++) {
    col.setHex(GROUND_COLORS[snow.ground[k]] ?? GROUND_COLORS[GROUND.YARD], THREE.SRGBColorSpace);
    col.convertLinearToSRGB();
    // Alfa markerar körbar yta (gata, ficka, parkering) för en svag ton i snön
    const road = [GROUND.STREET, GROUND.BAY, GROUND.PARKING].includes(snow.ground[k]) ? 255 : 0;
    groundData.set([col.r * 255, col.g * 255, col.b * 255, road], k * 4);
  }
  const groundTex = new THREE.DataTexture(groundData, nx, nz, THREE.RGBAFormat);
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.minFilter = groundTex.magFilter = THREE.LinearFilter;
  groundTex.needsUpdate = true;

  const lampPower = { value: 0.3 };
  // Ljuspölarnas mitt under varje lykta. Med färre än alla väljs de närmaste
  // plogbilen varje bild (focus), resten syns ändå inte i kamerans dis.
  const lampSpots = LAMPS.map((l) => new THREE.Vector2(l.x + (l.side ?? 0) * 0.8, l.z + (l.dz ?? 0) * 0.8));
  const lamps = Math.min(lampCount, lampSpots.length);
  const lampUniform = { value: lampSpots.slice(0, lamps).map((v) => v.clone()) };
  const byDistance = lampSpots.map((v, i) => ({ v, i, d: 0 }));
  const material = new THREE.MeshStandardMaterial({ color: PALETTE.snow, roughness: 0.86 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDepth = { value: depthTex };
    shader.uniforms.uGround = { value: groundTex };
    shader.uniforms.uDims = { value: new THREE.Vector2(nx, nz) };
    shader.uniforms.uOrigin = { value: new THREE.Vector2(x0, z0) };
    shader.uniforms.uSize = { value: new THREE.Vector2(nx * CELL, nz * CELL) };
    shader.uniforms.uLamps = lampUniform;
    shader.uniforms.uLampPower = lampPower;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aCell;
        uniform sampler2D uDepth;
        uniform vec2 uDims;
        varying float vDepth;
        varying vec2 vGroundUv;
        varying vec2 vXZ;
        float sAt(ivec2 c) { return texelFetch(uDepth, clamp(c, ivec2(0), ivec2(uDims) - 1), 0).r; }`)
      .replace('#include <beginnormal_vertex>', `
        ivec2 cc = ivec2(aCell + 0.5);
        float hL = sAt(cc + ivec2(-1, 0));
        float hR = sAt(cc + ivec2(1, 0));
        float hD = sAt(cc + ivec2(0, -1));
        float hU = sAt(cc + ivec2(0, 1));
        vec3 objectNormal = normalize(vec3(hL - hR, ${(2 * CELL).toFixed(3)}, hD - hU));`)
      .replace('#include <begin_vertex>', `
        vDepth = sAt(cc);
        vGroundUv = (aCell + 0.5) / uDims;
        vXZ = position.xz;
        vec3 transformed = vec3(position.x, vDepth, position.z);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uGround;
        uniform sampler2D uDepth;
        uniform vec2 uOrigin;
        uniform vec2 uSize;
        uniform vec2 uLamps[${lamps}];
        uniform float uLampPower;
        float snowHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float snowNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(snowHash(i), snowHash(i + vec2(1.0, 0.0)), u.x), mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        varying float vDepth;
        varying vec2 vGroundUv;
        varying vec2 vXZ;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Höjd och lutning per bildpunkt ur den utjämnade snön, så att ljuset
        // inte får trappsteg av nätets trianglar
        vec2 duv = vec2(${CELL.toFixed(2)}) / uSize;
        vec2 suv = (vXZ - uOrigin) / uSize;
        float pDepth = texture2D(uDepth, suv).r;
        float pL = texture2D(uDepth, suv - vec2(duv.x, 0.0)).r;
        float pR = texture2D(uDepth, suv + vec2(duv.x, 0.0)).r;
        float pD = texture2D(uDepth, suv - vec2(0.0, duv.y)).r;
        float pU = texture2D(uDepth, suv + vec2(0.0, duv.y)).r;
        vec3 snowNormalW = normalize(vec3(pL - pR, ${(2 * CELL).toFixed(2)}, pD - pU));
        // Knölig yta i vallarnas branta sidor: brus i lutningen
        float steep = 1.0 - smoothstep(0.75, 0.97, snowNormalW.y);
        vec2 lumpP = vXZ * 3.2;
        float lx = snowNoise(lumpP + vec2(0.05, 0.0)) - snowNoise(lumpP - vec2(0.05, 0.0));
        float lz = snowNoise(lumpP + vec2(0.0, 0.05)) - snowNoise(lumpP - vec2(0.0, 0.05));
        snowNormalW = normalize(snowNormalW + vec3(lx, 0.0, lz) * (0.18 + steep * 2.5));
        float snowAmt = smoothstep(0.02, 0.08, pDepth);
        // Mjuka färgskiftningar och lite grå packad snö i hjulspår och tunna lager
        float drift = snowNoise(vXZ * 0.35) * 0.6 + snowNoise(vXZ * 1.7) * 0.4;
        diffuseColor.rgb *= mix(0.93, 1.03, drift);
        float packed = smoothstep(0.05, 0.1, pDepth) * (1.0 - smoothstep(0.12, 0.2, pDepth));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.86, 0.88), packed * 0.7);
        vec4 groundTexel = texture2D(uGround, vGroundUv);
        vec3 groundCol = groundTexel.rgb;
        // Snön på gatorna är plattare och lite gråare än på tomterna
        diffuseColor.rgb *= mix(1.0, 0.93, groundTexel.a);
        // Plogad yta: mörk mark med ett tunt, ljust skimmer av snö kvar
        groundCol = mix(groundCol, diffuseColor.rgb, 0.12 + smoothstep(0.0, 0.02, pDepth) * 0.25);
        diffuseColor.rgb = mix(groundCol, diffuseColor.rgb, snowAmt);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // Varma ljuspölar under gatlyktorna
        float pool = 0.0;
        for (int i = 0; i < ${lamps}; i++) {
          vec2 d = vXZ - uLamps[i];
          pool += exp(-dot(d, d) / 4.5);
        }
        totalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * pool * uLampPower * (0.35 + 0.65 * snowAmt);
        // Glitter: enstaka korn som blinkar till när kameran rör sig
        vec2 grain = floor(vXZ * 28.0);
        float twinkle = snowHash(grain + floor(cameraPosition.xz * 1.5 + cameraPosition.y));
        totalEmissiveRadiance += vec3(1.0, 0.97, 0.9) * step(0.9965, twinkle) * snowAmt * 0.9;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize((viewMatrix * vec4(snowNormalW, 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.5, roughnessFactor, snowAmt);`);
  };

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.frustumCulled = false;

  // Orörd snö runt rutnätet
  const outer = new THREE.Group();
  const outerMat = new THREE.MeshStandardMaterial({ color: PALETTE.snow, roughness: 0.86 });
  const x1 = x0 + CELL / 2;
  const x2 = x0 + (nx - 0.5) * CELL;
  const z1 = z0 + CELL / 2;
  const z2 = z0 + (nz - 0.5) * CELL;
  const far = 500;
  for (const [ax, az, bx, bz] of [[-far, -far, far, z1], [-far, z2, far, far], [-far, z1, x1, z2], [x2, z1, far, z2]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(bx - ax, bz - az), outerMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set((ax + bx) / 2, YARD_DEPTH, (az + bz) / 2);
    p.receiveShadow = true;
    outer.add(p);
  }

  const KERNEL = [0.035, 0.11, 0.21, 0.29, 0.21, 0.11, 0.035];
  const R = 3;
  // Jämnar ut rutorna i rektangeln (plus marginal) från snow.depth till smooth
  function blur([i1, j1, i2, j2]) {
    const a = Math.max(0, i1 - R * 2);
    const b = Math.min(nx - 1, i2 + R * 2);
    const c = Math.max(0, j1 - R * 2);
    const d = Math.min(nz - 1, j2 + R * 2);
    const src = snow.depth;
    for (let j = c; j <= d; j++) {
      const row = j * nx;
      for (let i = Math.max(0, a - R); i <= Math.min(nx - 1, b + R); i++) {
        let v = 0;
        for (let k = -R; k <= R; k++) v += src[row + Math.min(nx - 1, Math.max(0, i + k))] * KERNEL[k + R];
        tmp[row + i] = v;
      }
    }
    for (let j = Math.max(0, c + 0); j <= d; j++) {
      for (let i = a; i <= b; i++) {
        let v = 0;
        for (let k = -R; k <= R; k++) v += tmp[Math.min(nz - 1, Math.max(0, j + k)) * nx + i] * KERNEL[k + R];
        smooth[j * nx + i] = v;
        half[j * nx + i] = THREE.DataUtils.toHalfFloat(v);
      }
    }
  }
  // Första utjämningen: hela fältet (tmp behöver alla rader först)
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      let v = 0;
      for (let k = -R; k <= R; k++) v += snow.depth[j * nx + Math.min(nx - 1, Math.max(0, i + k))] * KERNEL[k + R];
      tmp[j * nx + i] = v;
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      let v = 0;
      for (let k = -R; k <= R; k++) v += tmp[Math.min(nz - 1, Math.max(0, j + k)) * nx + i] * KERNEL[k + R];
      smooth[j * nx + i] = v;
      half[j * nx + i] = THREE.DataUtils.toHalfFloat(v);
    }
  }
  snow.dirtyBox = null;

  let version = -1;
  return {
    mesh,
    outer,
    smooth, // för felsökning
    half,
    apply(mood) {
      lampPower.value = 0.07 * mood.lamps;
    },
    // Närmaste lyktorna till (x, z), när inte alla får plats
    focus(x, z) {
      if (lamps === lampSpots.length) return;
      for (const e of byDistance) e.d = (e.v.x - x) ** 2 + (e.v.y - z) ** 2;
      byDistance.sort((a, b) => a.d - b.d);
      for (let i = 0; i < lamps; i++) lampUniform.value[i].copy(byDistance[i].v);
    },
    update() {
      if (snow.version !== version) {
        if (snow.dirtyBox) {
          blur(snow.dirtyBox);
          snow.dirtyBox = null;
        }
        depthTex.needsUpdate = true;
        version = snow.version;
      }
    },
  };
}
