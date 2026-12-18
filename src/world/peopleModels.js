// Laddar människomodellerna (CC0): Kenney Mini Characters och en kvinna från
// Quaternius med riktig vinkning. make() ger en klon i rätt längd med egen
// animationsspelare, och kan sätta en stickad mössa på huvudet.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const BASE = `${import.meta.env.BASE_URL}assets/people/`;
const FILES = {
  'female-a': 'character-female-a.glb',
  'female-b': 'character-female-b.glb',
  'female-c': 'character-female-c.glb',
  'male-a': 'character-male-a.glb',
  'male-b': 'character-male-b.glb',
  'male-c': 'character-male-c.glb',
  teacher: 'quaternius-casual-woman.glb',
};

export async function loadPeopleModels() {
  const loader = new GLTFLoader();
  const entries = await Promise.all(Object.entries(FILES).map(async ([key, file]) => {
    const gltf = await loader.loadAsync(BASE + file);
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(gltf.scene, true);
    return [key, { gltf, height: box.max.y - box.min.y, minY: box.min.y }];
  }));
  const models = Object.fromEntries(entries);

  return {
    // height i meter; hat: färg på mössan (eller null)
    make(key, { height = 1.7, hat = null } = {}) {
      const m = models[key];
      const inner = clone(m.gltf.scene);
      const s = height / m.height;
      inner.scale.setScalar(s);
      inner.position.y = -m.minY * s;
      inner.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false; // animerade figurer har fel gränslåda
        }
      });
      if (hat !== null) addHat(inner, hat);
      const group = new THREE.Group();
      group.add(inner);
      const mixer = new THREE.AnimationMixer(inner);
      const clips = new Map(m.gltf.animations.map((c) => [c.name.replace('CharacterArmature|', ''), c]));
      let current = null;
      return {
        group,
        mixer,
        play(name, { fade = 0.25, speed = 1 } = {}) {
          const clip = clips.get(name);
          if (!clip) return;
          const action = mixer.clipAction(clip);
          action.timeScale = speed;
          if (current === action) return;
          action.reset().fadeIn(fade).play();
          current?.fadeOut(fade);
          current = action;
        },
        setSpeed(speed) { if (current) current.timeScale = speed; },
      };
    },
  };
}

// Stickad mössa med tofs, fäst i huvudbenet så att den följer med
function addHat(root, color) {
  const head = root.getObjectByName('head') ?? root.getObjectByName('Head');
  if (!head) return;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((o) => { if (o.isMesh && /head/i.test(o.name)) box.expandByObject(o, true); });
  if (box.isEmpty()) return;
  // Mössans läge och storlek räknas om till huvudbenets eget rum
  const headScale = new THREE.Vector3();
  head.getWorldScale(headScale);
  const width = (box.max.x - box.min.x) / headScale.x;
  const top = head.worldToLocal(new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2));
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const hat = new THREE.Mesh(new THREE.SphereGeometry(width * 0.47, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), material);
  hat.scale.set(1, 1.05, 1);
  hat.position.copy(top);
  hat.position.y -= width * 0.2;
  hat.castShadow = true;
  head.add(hat);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(width * 0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf2eee4, roughness: 1 }));
  pom.position.copy(top);
  pom.position.y += width * 0.27;
  head.add(pom);
}
