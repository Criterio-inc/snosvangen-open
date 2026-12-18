// Pekkontroller för iPhone och iPad i liggande läge. Vänster tumme styr med
// en spak, höger tumme har gas och broms, och mitt nere sitter bladet:
// vinkla vallen åt vänster eller höger och lyft bladet. Uppe till höger
// finns kameraknappen, ett tryck på minikartan öppnar stora kartan och
// nyp med två fingrar zoomar i fågelvyn.
//
// Visas bara på pekskärm (eller med ?touch i adressen). Ger samma
// kontrollobjekt som tangentbordet: { throttle, steer, blade, angle }.
import './touch.css';
import { STICK, stickToSteer, isHeld, pinchFactor } from './touchMath.js';

// Ikoner ur Lucide (ISC-licens), samma bibliotek som i husets andra appar
const capture = (el, id) => { try { el.setPointerCapture(id); } catch { /* syntetiska händelser i tester */ } };
const svg = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON = {
  camera: svg('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'),
  left: svg('<path d="m15 18-6-6 6-6"/>'),
  right: svg('<path d="m9 18 6-6-6-6"/>'),
  lift: svg('<path d="M5 3h14"/><path d="m18 13-6-6-6 6"/><path d="M12 7v14"/>'),
};

export function wantsTouch() {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('touch')) return true;
  return typeof matchMedia !== 'undefined' && matchMedia('(any-pointer: coarse)').matches;
}

// canvas: spelets rityta, för nypzoom. on: { camera(), zoom(factor) }
export function createTouchControls(root, canvas, on = {}) {
  const el = document.createElement('div');
  el.className = 'touch-ui';
  el.innerHTML = `
    <div class="t-stick-zone"><div class="t-stick"><i></i></div><span class="t-label">Styr</span></div>
    <div class="t-blade">
      <button class="t-btn" data-k="angleLeft" aria-label="Vallen till vänster">${ICON.left}<span>Vall</span></button>
      <button class="t-btn" data-k="blade" aria-label="Lyft eller sänk bladet">${ICON.lift}<span class="t-lift">Lyft</span></button>
      <button class="t-btn" data-k="angleRight" aria-label="Vallen till höger"><span>Vall</span>${ICON.right}</button>
    </div>
    <div class="t-pedals">
      <button class="t-btn t-brake" data-k="brake">Broms<small>och back</small></button>
      <button class="t-btn t-gas" data-k="gas">Gas</button>
    </div>
    <div class="t-top">
      <button class="t-btn t-round" data-act="camera" aria-label="Byt kamera">${ICON.camera}</button>
    </div>
    <div class="t-rotate panel">Vrid till liggande för att ploga</div>`;
  root.appendChild(el);

  // --- Knappar som hålls ned ---
  const keys = {};
  for (const b of el.querySelectorAll('[data-k]')) {
    const k = { pressed: false, releasedAt: -1e9, id: null };
    keys[b.dataset.k] = k;
    const up = (e) => {
      if (e.pointerId !== k.id) return;
      k.pressed = false;
      k.id = null;
      k.releasedAt = performance.now();
      b.classList.remove('down');
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      capture(b, e.pointerId);
      k.pressed = true;
      k.id = e.pointerId;
      b.classList.add('down');
      on.press?.();
    });
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
  }
  for (const b of el.querySelectorAll('[data-act]')) {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      on.press?.();
      on[b.dataset.act]?.();
    });
  }

  // --- Styrspaken: följer tummen dit den sätts ned i vänstra fältet ---
  const zone = el.querySelector('.t-stick-zone');
  const stick = el.querySelector('.t-stick');
  const knob = stick.querySelector('i');
  let stickId = null;
  let ox = 0;
  let steer = 0;
  const place = (x, y) => {
    const r = zone.getBoundingClientRect();
    stick.style.left = `${x - r.left}px`;
    stick.style.top = `${y - r.top}px`;
  };
  const home = () => {
    stick.style.left = '';
    stick.style.top = '';
    knob.style.transform = '';
    stick.classList.remove('active');
  };
  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    e.preventDefault();
    capture(zone, e.pointerId);
    stickId = e.pointerId;
    ox = e.clientX;
    place(e.clientX, e.clientY);
    stick.classList.add('active');
    on.press?.();
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const dx = Math.max(-STICK.radius, Math.min(STICK.radius, e.clientX - ox));
    knob.style.transform = `translateX(${dx}px)`;
    steer = stickToSteer(dx);
  });
  const release = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    steer = 0;
    home();
  };
  zone.addEventListener('pointerup', release);
  zone.addEventListener('pointercancel', release);

  // --- Nyp med två fingrar på själva spelytan ---
  const fingers = new Map();
  let spread = 0;
  const distance = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.addEventListener('pointerdown', (e) => {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) spread = distance();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size !== 2) return;
    const d = distance();
    on.zoom?.(pinchFactor(spread, d));
    spread = d;
  });
  const lift = (e) => fingers.delete(e.pointerId);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);

  // På telefonen är planen en rad; ett tryck fäller ut hela listan
  root.querySelector('.plan')?.addEventListener('pointerdown', (e) => {
    e.currentTarget.classList.toggle('open');
  });

  // iOS: ingen förstoring, markering eller lång-tryck-meny i spelet
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  const liftLabel = el.querySelector('.t-lift');
  const angleL = el.querySelector('[data-k="angleLeft"]');
  const angleR = el.querySelector('[data-k="angleRight"]');
  const controls = { throttle: 0, steer: 0, blade: false, angle: 0 };
  const held = (k, now) => isHeld(keys[k].pressed, keys[k].releasedAt, now);
  let shownDown = null;
  let shownSide = null;

  return {
    el,
    read(now = performance.now()) {
      controls.throttle = (held('gas', now) ? 1 : 0) - (held('brake', now) ? 1 : 0);
      controls.steer = steer;
      controls.blade = held('blade', now);
      controls.angle = (held('angleRight', now) ? 1 : 0) - (held('angleLeft', now) ? 1 : 0);
      return controls;
    },
    // Knapparna visar hur bladet står just nu
    update(truck) {
      if (truck.bladeDown !== shownDown) {
        shownDown = truck.bladeDown;
        liftLabel.textContent = shownDown ? 'Lyft' : 'Sänk';
        el.querySelector('[data-k="blade"]').classList.toggle('on', !shownDown);
      }
      const side = truck.bladeTarget > 0 ? 1 : -1;
      if (side !== shownSide) {
        shownSide = side;
        angleL.classList.toggle('on', side < 0);
        angleR.classList.toggle('on', side > 0);
      }
    },
  };
}
