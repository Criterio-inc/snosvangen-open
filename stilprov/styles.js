// Tre stilar för samma scen. Allt som skiljer stilarna åt samlas här:
// material, avrundning, detaljnivå och efterbehandling.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Dämpad palett för de vuxnare varianterna
const MUTED = {
  red: 0x7d3429, yellow: 0xb8944c, white: 0xc7ccd3, school: 0xc29b55, tree: 0x2a4840,
  snow: 0xe8edf4, orange: 0xd27b2e, blade: 0xb34a2c, church: 0xdedbd4,
};

export const STYLES = {
  a: { name: 'Tecknad varm', smooth: true, round: 0.14, detail: 1, sphere: 3 },
  b: { name: 'Low-poly', smooth: false, round: 0, detail: 0.3, sphere: 0 },
  c: { name: 'Serietidning', smooth: true, round: 0.08, detail: 0.7, sphere: 2, toon: true },
  a2: { name: 'A2 · Blå timmen', smooth: true, round: 0.14, detail: 1, sphere: 3, windows: 1.7, lamps: 2.0, palette: MUTED },
  a3: { name: 'A3 · Första solen', smooth: true, round: 0.14, detail: 1, sphere: 3, windows: 0.7, lamps: 0.6, palette: MUTED },
};

export function makeKit(key) {
  const style = STYLES[key];
  let gradientMap = null;
  if (style.toon) {
    gradientMap = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
    gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
    gradientMap.needsUpdate = true;
  }
  const cache = new Map();

  function mat(color, o = {}) {
    const k = `${color}|${o.emissive ?? ''}|${o.ei ?? ''}|${o.rough ?? ''}|${o.metal ?? ''}|${o.opacity ?? ''}|${o.side ?? ''}|${o.map?.uuid ?? ''}`;
    if (cache.has(k)) return cache.get(k);
    const common = {
      color,
      map: o.map ?? null,
      emissive: o.emissive ?? 0x000000,
      emissiveIntensity: o.ei ?? 1,
      side: o.side ?? THREE.FrontSide,
    };
    const m = style.toon
      ? new THREE.MeshToonMaterial({ ...common, gradientMap })
      : new THREE.MeshStandardMaterial({
        ...common,
        roughness: o.rough ?? (style.smooth ? 0.72 : 0.95),
        metalness: o.metal ?? 0,
        flatShading: !style.smooth,
      });
    if (o.opacity !== undefined) {
      m.transparent = true;
      m.opacity = o.opacity;
    }
    cache.set(k, m);
    return m;
  }

  function mesh(geometry, material, cast = true) {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }

  function box(w, h, d, material, r = style.round) {
    const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
    const g = rr > 0.01 ? new RoundedBoxGeometry(w, h, d, 3, rr) : new THREE.BoxGeometry(w, h, d);
    return mesh(g, material);
  }

  // Antal segment för runda former, skalat efter stilens detaljnivå.
  const seg = (n) => Math.max(5, Math.round(n * style.detail));

  const pal = (name, fallback) => style.palette?.[name] ?? fallback;

  return { key, style, mat, mesh, box, seg, pal };
}
