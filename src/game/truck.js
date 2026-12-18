// Plogbilen som enkel fordonsmodell: fart, styrning med cykelmodell och ett
// motstånd som växer med snön på bladet. Fronten pekar längs (sin h, cos h);
// ökande heading svänger åt vänster.

export const TRUCK = {
  length: 7.6,
  width: 2.5,
  wheelbase: 4.6,
  bladeOffset: 4.9, // bladets mitt framför bilens mitt
  bladeHalf: 2.05, // 4,1 m blad, som ett riktigt frontblad
  bladeAngle: 0.38, // vinkeln när bladet är vinklat åt ett håll
  maxSteer: 0.72, // ger svängradie ~6 m, som en riktig lastbil
  steerRate: 3.2,
  engine: 4.2, // m/s² vid full gas utan last
  brake: 9,
  reverse: 2.4,
  maxReverse: 5,
  roll: 0.32, // fartberoende motstånd, ger toppfart ~13 m/s
  loadDrag: 0.45, // per m³ snö på bladet
  plowDrag: 0.06, // per m³/s snö som bladet tar
};

// stats: plogbilens egenskaper, TRUCK eller med veckans uppgraderingar
export function createTruck({ x, z, heading }, stats = TRUCK) {
  const S = stats;
  return {
    x, z, heading,
    stats,
    speed: 0,
    steer: 0,
    bladeDown: true,
    bladeTarget: S.bladeAngle, // >0: snön går åt höger
    bladeAngle: S.bladeAngle,
    load: 0, // m³ snö som skjuts framför bladet
    plowRate: 0, // m³/s som bladet tog senaste steget
    spillRate: 0,
    spillX: 0,
    spillZ: 0,
    lastBlade: false,
  };
}

export const forward = (t) => [Math.sin(t.heading), Math.cos(t.heading)];
export const right = (t) => [-Math.cos(t.heading), Math.sin(t.heading)];

// Bladets ändpunkter. Den släpande änden (dit snön går) kommer först.
export function bladeEnds(t) {
  const S = t.stats ?? TRUCK;
  const [fx, fz] = forward(t);
  const [rx, rz] = right(t);
  const cx = t.x + fx * S.bladeOffset;
  const cz = t.z + fz * S.bladeOffset;
  const a = t.bladeAngle;
  const ux = rx * Math.cos(a) - fx * Math.sin(a);
  const uz = rz * Math.cos(a) - fz * Math.sin(a);
  const h = S.bladeHalf;
  const rightEnd = [cx + ux * h, cz + uz * h];
  const leftEnd = [cx - ux * h, cz - uz * h];
  // Normalen pekar framåt, vinkelrätt mot bladet
  const normal = [fx * Math.cos(a) + rx * Math.sin(a), fz * Math.cos(a) + rz * Math.sin(a)];
  return { center: [cx, cz], trailing: a >= 0 ? rightEnd : leftEnd, leading: a >= 0 ? leftEnd : rightEnd, dir: [ux, uz], normal };
}

// input: { throttle -1..1, steer -1..1, blade (håll för att lyfta/sänka), angle -1|0|1 }
export function stepTruck(t, input, dt) {
  const S = t.stats ?? TRUCK;
  const throttle = input.throttle ?? 0;

  // Mellanslag växlar bladet upp och ner, Q/E vinklar det
  if (input.blade && !t.lastBlade) t.bladeDown = !t.bladeDown;
  t.lastBlade = !!input.blade;
  if (input.angle) t.bladeTarget = input.angle > 0 ? S.bladeAngle : -S.bladeAngle;
  t.bladeAngle += Math.sign(t.bladeTarget - t.bladeAngle) * Math.min(Math.abs(t.bladeTarget - t.bladeAngle), 1.6 * dt);

  let acc = 0;
  if (throttle > 0) acc = t.speed < -0.2 ? S.brake : S.engine * throttle;
  else if (throttle < 0) acc = t.speed > 0.2 ? -S.brake : -S.reverse;
  acc -= S.roll * t.speed;

  // Snön på och framför bladet bromsar bara när man kör
  const resist = S.loadDrag * t.load + S.plowDrag * t.plowRate;
  const before = t.speed;
  t.speed += acc * dt;
  if (Math.abs(t.speed) > 1e-3) {
    const drag = Math.sign(t.speed) * resist * dt;
    t.speed = Math.abs(drag) >= Math.abs(t.speed) && throttle === 0 ? 0 : t.speed - drag;
  }
  if (throttle === 0 && Math.abs(t.speed) < 0.08) t.speed = 0;
  if (Math.sign(before) !== Math.sign(t.speed) && throttle === 0) t.speed = 0;
  t.speed = Math.max(t.speed, -S.maxReverse);

  // Styrning: mjuk ratt, mindre utslag i fart
  const target = input.steer ?? 0;
  t.steer += Math.sign(target - t.steer) * Math.min(Math.abs(target - t.steer), S.steerRate * dt);
  const wheel = t.steer * S.maxSteer / (1 + Math.abs(t.speed) * 0.04);
  t.heading += (t.speed / S.wheelbase) * Math.tan(wheel) * dt;

  const [fx, fz] = forward(t);
  t.x += fx * t.speed * dt;
  t.z += fz * t.speed * dt;
}
