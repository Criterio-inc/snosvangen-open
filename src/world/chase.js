// Kamerorna: bakifrån (följer bilen och hänger efter i svängar), hytt
// (förarens ögon) och fågelvy (fast vinkel snett ovanifrån för överblick,
// lite som Sim City, med zoom på scrollhjulet). C växlar.
import * as THREE from 'three';

export const CAMERA_MODES = ['bak', 'hytt', 'fagel'];
export const CAMERA_NAMES = { bak: 'Bakifrån', hytt: 'Hytten', fagel: 'Fågelvy' };

const FOV = { bak: 42, hytt: 64, fagel: 36 };
const EYE = [0.5, 2.85, 3.35]; // förarens ögon i bilens eget rum (vänster sida)

export function createChase(camera) {
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const target = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  let heading = null;
  let mode = 'bak';
  let snap = true;
  let zoom = 1;

  const zoomBy = (f) => {
    if (mode !== 'fagel') return;
    zoom = Math.max(0.35, Math.min(1.6, zoom * f));
  };
  addEventListener('wheel', (e) => zoomBy(Math.exp(e.deltaY * 0.001)), { passive: true });

  return {
    zoomBy,
    get mode() { return mode; },
    set mode(m) {
      if (!CAMERA_MODES.includes(m) || m === mode) return;
      mode = m;
      snap = true;
      camera.fov = FOV[m];
      camera.updateProjectionMatrix();
    },
    next() {
      this.mode = CAMERA_MODES[(CAMERA_MODES.indexOf(mode) + 1) % CAMERA_MODES.length];
      snap = true;
      return mode;
    },
    update(pose, speed, dt) {
      if (heading === null) heading = pose.heading;
      let diff = pose.heading - heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      heading += diff * Math.min(1, dt * 2.6);
      const fx = Math.sin(pose.heading);
      const fz = Math.cos(pose.heading);

      if (mode === 'hytt') {
        // Förarens ögon: vänster sida av hytten, tittar längs vägen
        const rx = -fz; // bilens högra sida är (-cos h, sin h); vänster är motsatt
        const rz = fx;
        camera.position.set(
          pose.x + fx * EYE[2] - rx * EYE[0],
          EYE[1],
          pose.z + fz * EYE[2] - rz * EYE[0],
        );
        camera.lookAt(pose.x + fx * 30, 1.2, pose.z + fz * 30);
        pos.copy(camera.position);
        snap = false;
        return;
      }

      if (mode === 'fagel') {
        // Högt och nästan rakt ovanifrån, med en liten lutning så att husen syns
        target.set(pose.x + 9 * zoom, 95 * zoom, pose.z + 17 * zoom);
        lookTarget.set(pose.x + fx * 4, 0, pose.z + fz * 4);
      } else {
        const hx = Math.sin(heading);
        const hz = Math.cos(heading);
        const back = 16 + Math.max(0, speed) * 0.25;
        target.set(pose.x - hx * back, 8.6 + Math.max(0, speed) * 0.08, pose.z - hz * back);
        lookTarget.set(pose.x + fx * 9, 1.0, pose.z + fz * 9);
      }
      if (snap || !pos.lengthSq()) {
        pos.copy(target);
        look.copy(lookTarget);
        snap = false;
      }
      pos.lerp(target, Math.min(1, dt * 5));
      look.lerp(lookTarget, Math.min(1, dt * 7));
      camera.position.copy(pos);
      camera.lookAt(look);
    },
  };
}
