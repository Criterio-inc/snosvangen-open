// Himmel som gradient från horisont till zenit, med solglöd. Färgerna sätts
// varje bildruta från dagens ljus (mood.js).
import * as THREE from 'three';

export function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: new THREE.Vector3(0, 0.2, 1) },
      uTop: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uLow: { value: new THREE.Color() },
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
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;

  return {
    mesh,
    apply(mood) {
      material.uniforms.uSun.value.copy(mood.sunDir);
      material.uniforms.uTop.value.copy(mood.sky[0]);
      material.uniforms.uMid.value.copy(mood.sky[1]);
      material.uniforms.uLow.value.copy(mood.sky[2]);
    },
  };
}
