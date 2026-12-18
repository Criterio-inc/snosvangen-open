// Tester för pekkontrollerna: matematiken bakom spaken, knapparna och nypet,
// och att en kort tryckning på bladknappen växlar bladet precis en gång.
import { stickToSteer, mergeControls, isHeld, pinchFactor, STICK, HOLD_MS } from '../src/input/touchMath.js';
import { createTruck, stepTruck } from '../src/game/truck.js';
import { STEP } from '../src/core/loop.js';

const keysIdle = { throttle: 0, steer: 0, blade: false, angle: 0 };

export function touchTests(check) {
  check('Pek: spaken i mitten styr inte', stickToSteer(0) === 0 && stickToSteer(STICK.radius * 0.05) === 0);
  check('Pek: spaken åt vänster svänger vänster (som A)', stickToSteer(-STICK.radius) === 1);
  check('Pek: spaken åt höger svänger höger (som D)', stickToSteer(STICK.radius) === -1);
  check('Pek: spaken går inte förbi fullt utslag', stickToSteer(-STICK.radius * 3) === 1);
  const half = -stickToSteer(STICK.radius / 2);
  check('Pek: halvt drag ger mindre än halvt utslag', half > 0.2 && half < 0.5, half.toFixed(3));
  let rising = true;
  for (let dx = 0, prev = 0; dx <= STICK.radius; dx += 2) {
    const v = -stickToSteer(dx);
    if (v < prev) rising = false;
    prev = v;
  }
  check('Pek: utslaget växer jämnt med draget', rising);

  const m = mergeControls({ throttle: 1, steer: 0, blade: false, angle: 0 }, { throttle: 1, steer: 0.4, blade: true, angle: -1 });
  check('Pek: tangenter och pek läggs ihop inom -1..1', m.throttle === 1 && m.steer === 0.4 && m.blade && m.angle === -1);
  check('Pek: utan pek gäller tangenterna', mergeControls({ throttle: -1, steer: 1, blade: true, angle: 1 }, keysIdle).angle === 1);

  check('Pek: knapp räknas nedtryckt en kort stund efter släpp', isHeld(false, 1000, 1000 + HOLD_MS - 1) && !isHeld(false, 1000, 1000 + HOLD_MS + 1));
  check('Pek: nyp isär zoomar in', pinchFactor(100, 200) === 0.5 && pinchFactor(200, 100) === 2 && pinchFactor(0, 100) === 1);

  // Ett snabbt tryck (30 ms) på bladknappen mellan två bildrutor: bladet ska
  // lyftas en gång, inte missas och inte flimra upp och ner
  {
    const t = createTruck({ x: 0, z: 0, heading: 0 });
    const pressedAt = 1005;
    const releasedAt = 1035;
    let toggles = 0;
    let last = t.bladeDown;
    for (let now = 1000; now < 1400; now += STEP * 1000) {
      const pressed = now >= pressedAt && now < releasedAt;
      const blade = isHeld(pressed, now >= releasedAt ? releasedAt : -1e9, now);
      stepTruck(t, { ...keysIdle, blade }, STEP);
      if (t.bladeDown !== last) { toggles++; last = t.bladeDown; }
    }
    check('Pek: kort tryck på bladknappen lyfter bladet en gång', toggles === 1 && !t.bladeDown, `växlingar ${toggles}`);
  }

  // Kör med pekkontrollerna: gas och spaken åt vänster svänger vänster
  {
    const t = createTruck({ x: 0, z: 0, heading: 0 });
    for (let i = 0; i < 3 / STEP; i++) stepTruck(t, mergeControls(keysIdle, { throttle: 1, steer: stickToSteer(-STICK.radius), blade: false, angle: 0 }), STEP);
    check('Pek: gas och spak vänster kör framåt och svänger vänster', t.speed > 5 && t.heading > 0.3, `fart ${t.speed.toFixed(1)}, kurs ${t.heading.toFixed(2)}`);
  }
}
