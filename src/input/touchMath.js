// Ren matematik för pekkontrollerna, utan DOM, så att den kan testas i node.

// Styrspaken: hur långt tummen dragits i sidled (px) blir rattutslag -1..1.
// Vänster ger +1, som A-tangenten. En liten dödzon i mitten och en mjuk kurva
// gör att små rörelser ger små utslag.
export const STICK = { radius: 58, dead: 0.08, curve: 1.35 };

export function stickToSteer(dx, s = STICK) {
  const n = Math.max(-1, Math.min(1, dx / s.radius));
  const a = Math.abs(n);
  if (a < s.dead) return 0;
  const v = ((a - s.dead) / (1 - s.dead)) ** s.curve;
  return -Math.sign(n) * v;
}

// Tangentbord och pekskärm kan användas samtidigt (iPad med tangentbord).
// Det som trycks på pekskärmen läggs ovanpå tangenterna.
export function mergeControls(keys, touch, out = {}) {
  out.throttle = Math.max(-1, Math.min(1, keys.throttle + touch.throttle));
  out.steer = Math.max(-1, Math.min(1, keys.steer + touch.steer));
  out.blade = keys.blade || touch.blade;
  out.angle = touch.angle || keys.angle;
  return out;
}

// En kort knapptryckning kan börja och sluta mellan två simuleringssteg.
// Knappen räknas därför som nedtryckt minst HOLD_MS efter att den släppts.
export const HOLD_MS = 120;
export const isHeld = (pressed, releasedAt, now) => pressed || now - releasedAt < HOLD_MS;

// Nyp med två fingrar i fågelvyn: avståndet mellan fingrarna blir zoom.
// Fingrarna isär (större avstånd) ger lägre kamera, som på en karta.
export const pinchFactor = (before, after) => (after > 0 && before > 0 ? before / after : 1);
