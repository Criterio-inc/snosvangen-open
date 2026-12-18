// Tangentbord till ett kontrollobjekt som spellogiken läser:
// { throttle: -1..1, steer: -1..1, blade: bool, angle: -1|0|1 }.
// WASD eller piltangenter kör, Q/E vinklar bladet, mellanslag lyfter det.
// Allt ska gå att spela med tangentbord och styrplatta, utan högerklick.
// På pekskärm läggs pekkontrollerna (touch.js) ovanpå via attach().
import { mergeControls } from './touchMath.js';

const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  blade: ['Space'],
  angleLeft: ['KeyQ'],
  angleRight: ['KeyE'],
};

export function createInput(target = window) {
  const held = new Set();
  const listeners = new Set();
  const isGameKey = (code) => Object.values(KEYS).some((list) => list.includes(code));
  let override = null;
  let touch = null;

  target.addEventListener('keydown', (e) => {
    if (isGameKey(e.code)) e.preventDefault();
    if (!held.has(e.code)) for (const fn of listeners) fn(e.code);
    held.add(e.code);
  });
  target.addEventListener('keyup', (e) => held.delete(e.code));
  target.addEventListener('blur', () => held.clear());

  const any = (list) => list.some((code) => held.has(code));
  const controls = { throttle: 0, steer: 0, blade: false, angle: 0 };
  const merged = { throttle: 0, steer: 0, blade: false, angle: 0 };

  return {
    read() {
      if (override) return override;
      controls.throttle = (any(KEYS.up) ? 1 : 0) - (any(KEYS.down) ? 1 : 0);
      controls.steer = (any(KEYS.left) ? 1 : 0) - (any(KEYS.right) ? 1 : 0);
      controls.blade = any(KEYS.blade);
      controls.angle = (any(KEYS.angleRight) ? 1 : 0) - (any(KEYS.angleLeft) ? 1 : 0);
      return touch ? mergeControls(controls, touch.read(), merged) : controls;
    },
    attach(source) { touch = source; },
    onPress(fn) { listeners.add(fn); },
    // För debug och bench: kör med fasta kontroller i stället för tangentbordet
    hold(input) { override = input ? { throttle: 0, steer: 0, blade: false, angle: 0, ...input } : null; },
  };
}
