// Vyn: renderare, scen, ljus och kamera, plus snöytan, orten, plogbilen och
// snömolnet. Läser spelets tillstånd, ändrar det aldrig.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { moodAt, createMood } from './mood.js';
import { createSky } from './sky.js';
import { createPost } from './post.js';
import { createSnowSurface } from './snowSurface.js';
import { createTown } from './town.js';
import { createTruckModel } from './truckModel.js';
import { createSpray } from './spray.js';
import { createChase, CAMERA_NAMES } from './chase.js';
import { createPeople } from './people.js';
import { createTraffic } from './traffic.js';
import { createSigns } from './signs.js';
import { mergeStatic } from './merge.js';
import { QUALITY } from './quality.js';
import { createAdaptiveScale } from '../core/adaptive.js';

// quality: en nivå ur quality.js (dator eller mobil)
export function createView(container, game, peopleModels, quality = QUALITY.hog) {
  const renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance' });
  const maxRatio = Math.min(devicePixelRatio, quality.pixelRatio);
  let scaler = quality.adaptive
    ? createAdaptiveScale({ start: maxRatio, min: Math.min(maxRatio, quality.minPixelRatio), max: maxRatio })
    : null;
  renderer.setPixelRatio(maxRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Att läsa tillbaka shaderfel tvingar Safari att vänta på kompileringen,
  // vilket ger hack på iPhone. Bara i utvecklingsläget.
  renderer.debug.checkShaderErrors = !!import.meta.env.DEV;
  renderer.info.autoReset = false; // räkna hela bilden, inte bara sista efterbehandlingen
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x56688c, 30, 200);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 900);

  // Solen följer bilen så att skuggkartan alltid täcker det man ser
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowMap, quality.shadowMap);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 200 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  // Skuggan kan ritas om varannan bild (mobilen); solen rör sig långsamt
  sun.shadow.autoUpdate = quality.shadowEvery <= 1;
  let shadowFrame = 0;
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(sun, sun.target, hemi);

  const sky = createSky();
  const snow = createSnowSurface(game.snow, { stride: quality.snowStride, lampCount: quality.lampPools });
  const town = createTown();
  const merged = mergeStatic(town.group);
  // Tomma husgrupper som blev kvar behövs inte
  for (const g of [...town.group.children]) if (g.isGroup && !g.children.length) g.removeFromParent();
  // Miljökarta bara för plogbilens lack och metall, så att den glänser
  const envMap = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const truck = createTruckModel(envMap, game.truck.stats.bladeHalf);
  // Blinkljusets sken (punktljus) kostar i varje bildpunkt; av på mobilen
  if (quality.truckFlash === false) truck.root.traverse((o) => { if (o.isPointLight) o.visible = false; });
  const spray = createSpray();
  const people = createPeople(peopleModels);
  const traffic = createTraffic(game);
  const signs = createSigns();
  scene.add(sky.mesh, snow.mesh, snow.outer, town.group, truck.root, spray.points, spray.chunks, people.group, traffic.group, signs.group);
  const chase = createChase(camera);

  const post = createPost(renderer, scene, camera, quality.bloomDiv);
  // Kompilera alla shaders vid start, även för det som syns först senare
  // (bussen, bilarna, hytten), så att inget kompileras mitt i plogningen
  const hidden = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  renderer.compile(scene, camera);
  for (const o of hidden) o.visible = false;
  post.resize(innerWidth, innerHeight);
  const mood = createMood();
  const pose = { x: 0, z: 0, heading: 0 };
  let lastTime = null;
  let lastFrame = 0;
  let usePost = true; // mätprogrammet kan rita utan efterbehandling

  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    post.resize(innerWidth, innerHeight);
  }
  addEventListener('resize', resize);

  return {
    renderer,
    scene,
    camera,
    cameraOverride: null, // { pos, look } för debugbilder
    snowSurface: snow,
    // Växlar kamera och returnerar dess namn
    nextCamera() {
      const mode = chase.next();
      truck.setCab(mode === 'hytt');
      return CAMERA_NAMES[mode];
    },
    // Nyp på pekskärm: >1 höjer fågelvyns kamera, <1 sänker den
    zoomBy(f) { chase.zoomBy(f); },
    setCamera(mode) {
      chase.mode = mode;
      truck.setCab(chase.mode === 'hytt');
      return chase.mode;
    },
    // alpha (0..1) är andelen mellan förra och nuvarande simuleringssteg
    // meter (valfri): tar emot tider för delarna, för mätning på telefonen
    render(game, alpha, meter = null) {
      let tm = meter ? performance.now() : 0;
      const lap = (name) => { if (meter) { const n = performance.now(); meter.cost(name, n - tm); tm = n; } };
      const t = game.truck;
      const time = game.t;
      // Effekter (snömoln, hjul, kamera) går i verklig tid mellan bilderna
      const now = performance.now() / 1000;
      const dt = lastTime === null ? 1 / 60 : Math.min(0.1, now - lastTime);
      lastTime = now;
      const px = t.prevX ?? t.x;
      const pz = t.prevZ ?? t.z;
      const ph = t.prevHeading ?? t.heading;
      pose.x = px + (t.x - px) * alpha;
      pose.z = pz + (t.z - pz) * alpha;
      pose.heading = ph + (t.heading - ph) * alpha;

      moodAt(game.light, mood);
      sun.color.copy(mood.sunColor);
      sun.intensity = mood.sunIntensity;
      sun.target.position.set(pose.x, 0, pose.z);
      sun.position.copy(mood.sunDir).multiplyScalar(90).add(sun.target.position);
      hemi.color.copy(mood.hemiSky);
      hemi.groundColor.copy(mood.hemiGround);
      hemi.intensity = mood.hemi;
      scene.fog.color.copy(mood.fog);
      // Fågelvyn ser från 95 m höjd; tunnare dis så att orten inte blir blek
      const fogScale = chase.mode === 'fagel' ? 2.6 : 1;
      signs.labels.visible = chase.mode === 'fagel';
      scene.fog.near = mood.fogNear * fogScale;
      scene.fog.far = mood.fogFar * fogScale;
      sky.apply(mood);
      town.apply(mood, game.minutes, dt);
      snow.apply(mood);
      post.apply(mood);

      lap('stämning');
      snow.focus(pose.x, pose.z);
      snow.update();
      lap('snöyta');
      truck.update(pose, t, time, dt, mood);
      spray.update(t, dt, game.light, game.snow);
      people.update(game, now);
      traffic.update(game, dt);
      lap('figurer');
      chase.update(pose, t.speed, dt);
      if (this.cameraOverride) {
        camera.position.set(...this.cameraOverride.pos);
        camera.lookAt(...this.cameraOverride.look);
      }
      sky.mesh.position.copy(camera.position);

      if (!sun.shadow.autoUpdate && shadowFrame++ % quality.shadowEvery === 0) sun.shadow.needsUpdate = true;
      renderer.info.reset();
      if (usePost) post.render(time + alpha / 60);
      else renderer.render(scene, camera);
      lap('rita');

      // Mobilen sänker eller höjer upplösningen efter bildfrekvensen
      const ms = performance.now();
      if (scaler && lastFrame) {
        const next = scaler.update(ms - lastFrame);
        if (next) {
          renderer.setPixelRatio(next);
          post.setPixelRatio(next);
          resize();
        }
      }
      lastFrame = ms;
    },
    // För mätprogrammet: ställ in en sak i taget
    tune({ pixelRatio, adaptive, bloom, shadows, truckLights, snow: snowOn, post: postOn } = {}) {
      if (postOn !== undefined) usePost = postOn;
      if (adaptive === false) scaler = null;
      if (pixelRatio) {
        renderer.setPixelRatio(pixelRatio);
        post.setPixelRatio(pixelRatio);
        resize();
      }
      if (bloom !== undefined) post.setBloom(bloom);
      if (shadows !== undefined) sun.castShadow = shadows;
      if (truckLights !== undefined) truck.root.traverse((o) => { if (o.isLight) o.visible = truckLights && (quality.truckFlash !== false || !o.isPointLight); });
      if (snowOn !== undefined) snow.mesh.visible = snowOn;
    },
    info() {
      const i = renderer.info.render;
      return { calls: i.calls, triangles: i.triangles, pixelRatio: renderer.getPixelRatio(), quality: quality.name, townMeshes: merged };
    },
  };
}
