// Ritar samma scen i vald stil (?style=a|b|c|a2|a3) och sätter window.__ready
// när bilden är klar, så att shoot.mjs kan ta skärmbilden.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { makeKit } from './styles.js';
import { MOODS } from './moods.js';
import { buildWorld } from './scene.js';
import { buildTruck } from './truck.js';

const params = new URLSearchParams(location.search);
const key = params.get('style') ?? 'a';
const W = Number(params.get('w') ?? innerWidth);
const H = Number(params.get('h') ?? innerHeight);
const kit = makeKit(key);
const mood = MOODS[key];

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = mood.neutral ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = mood.exposure;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(...mood.fog);

const sunDir = new THREE.Vector3(...mood.sunDir).normalize();
const sun = new THREE.DirectionalLight(...mood.sun);
sun.position.copy(sunDir).multiplyScalar(90).add(new THREE.Vector3(0, 0, -15));
sun.target.position.set(0, 0, -15);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 4;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(...mood.hemi));

scene.add(buildWorld(kit, sunDir, mood.sky));
const truck = buildTruck(kit);
truck.rotation.y = -0.06;
scene.add(truck);

// Strålkastare och varningsljus på bilen
const beam = new THREE.SpotLight(0xfff0d0, 18 * (kit.style.lamps ?? 1), 30, 0.5, 0.7, 1.4);
beam.position.set(0, 2.2, 4.4);
beam.target.position.set(0, 0, 18);
scene.add(beam, beam.target);
const flash = new THREE.PointLight(0xff8a1a, 7, 9, 1.5);
flash.position.set(0, 4.2, 2.4);
scene.add(flash);

const cam = mood.camera;
const camera = new THREE.PerspectiveCamera(cam.fov, W / H, 0.1, 900);
camera.position.set(...cam.pos);
camera.lookAt(...cam.look);

// Filmisk färgton: mättnad, kontrast, färgade skuggor och högdagrar, vinjett och korn
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSat: { value: 1 },
    uContrast: { value: 1 },
    uLift: { value: new THREE.Vector3() },
    uGain: { value: new THREE.Vector3(1, 1, 1) },
    uVig: { value: 0 },
    uGrain: { value: 0 },
    uRes: { value: new THREE.Vector2(W, H) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uContrast, uVig, uGrain; uniform vec3 uLift, uGain; uniform vec2 uRes; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uContrast + 0.5;
      c = c * uGain + uLift * (1.0 - c);
      vec2 d = vUv - 0.5;
      c *= 1.0 - uVig * dot(d, d) * 2.4;
      float n = fract(sin(dot(vUv * uRes, vec2(12.9898, 78.233))) * 43758.5453);
      c += (n - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

let draw;
if (mood.post === 'bloom') {
  const composer = new EffectComposer(renderer);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, W, H);
  ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.0 });
  ao.blendIntensity = 0.85;
  composer.addPass(ao);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), ...mood.bloom));
  composer.addPass(new OutputPass());
  if (mood.grade) {
    const grade = new ShaderPass(GradeShader);
    const g = mood.grade;
    grade.uniforms.uSat.value = g.sat;
    grade.uniforms.uContrast.value = g.contrast;
    grade.uniforms.uLift.value.set(...g.lift);
    grade.uniforms.uGain.value.set(...g.gain);
    grade.uniforms.uVig.value = g.vignette;
    grade.uniforms.uGrain.value = g.grain;
    composer.addPass(grade);
  }
  draw = () => composer.render();
} else if (mood.post === 'outline') {
  const effect = new OutlineEffect(renderer, { defaultThickness: 0.0055, defaultColor: [0.12, 0.1, 0.16] });
  draw = () => effect.render(scene, camera);
} else {
  draw = () => renderer.render(scene, camera);
}

requestAnimationFrame(() => {
  draw();
  requestAnimationFrame(() => {
    draw();
    window.__ready = true;
  });
});
