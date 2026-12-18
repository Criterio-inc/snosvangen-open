// Efterbehandling: glöd runt lampor och en filmisk färgton med vinjett och
// korn. Samma ton som stilprovet A2/A3, men styrd av dagens ljus.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSat: { value: 1 },
    uContrast: { value: 1 },
    uLift: { value: new THREE.Vector3() },
    uGain: { value: new THREE.Vector3(1, 1, 1) },
    uVig: { value: 0 },
    uGrain: { value: 0 },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uContrast, uVig, uGrain, uTime; uniform vec3 uLift, uGain; uniform vec2 uRes; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uContrast + 0.5;
      c = c * uGain + uLift * (1.0 - c);
      vec2 d = vUv - 0.5;
      c *= 1.0 - uVig * dot(d, d) * 2.4;
      float n = fract(sin(dot(vUv * uRes + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
      c += (n - 0.5) * uGrain;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

// bloomDiv: glöden räknas i 1/2 (dator) eller 1/4 (mobil) av upplösningen
export function createPost(renderer, scene, camera, bloomDiv = 2) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(size.clone().multiplyScalar(1 / bloomDiv), 0.4, 0.55, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  return {
    render(time) {
      grade.uniforms.uTime.value = time;
      composer.render();
    },
    setPixelRatio(r) {
      composer.setPixelRatio(r);
    },
    setBloom(on) { bloom.enabled = on; },
    resize(w, h) {
      composer.setSize(w, h);
      bloom.resolution.set(w / bloomDiv, h / bloomDiv);
      grade.uniforms.uRes.value.set(w, h);
    },
    apply(mood) {
      bloom.strength = mood.bloom;
      const u = grade.uniforms;
      u.uSat.value = mood.grade.sat;
      u.uContrast.value = mood.grade.contrast;
      u.uLift.value.copy(mood.grade.lift);
      u.uGain.value.copy(mood.grade.gain);
      u.uVig.value = mood.grade.vignette;
      u.uGrain.value = mood.grade.grain;
    },
  };
}
