// Grannarnas bilar står insnöade på uppfarterna. Var och en åker till jobbet
// vid sin tid, men bara om uppfarten är fri; annars står grannen och väntar.
// Bilen backar ut åt väster på huvudgatan och kör söderut (+z) ur orten,
// i körfältet CAR_LANE.x tills den passerat CAR_LANE.goneZ.
import { CARS, CAR_LANE } from './level.js';

const BACK_SPEED = 2.2;
const DRIVE_SPEED = 9;
export const CAR = { halfLength: 2.2, halfWidth: 0.9 };

export function createCars() {
  return CARS.map((c) => ({
    ...c,
    phase: 'parked', // parked, waiting, backing, turning, driving, gone
    heading: Math.PI / 2, // nosen mot huset
    leftAt: null,
  }));
}

export function stepCars(cars, game, dt) {
  const LANE_X = CAR_LANE.x;
  const GONE_Z = CAR_LANE.goneZ;
  for (const car of cars) {
    if (car.phase === 'gone') continue;
    const driveway = game.driveways.find((d) => d.id === car.driveway);
    if (car.phase === 'parked' || car.phase === 'waiting') {
      if (game.minutes < car.leaveAt) continue;
      if (driveway?.blocked) {
        if (car.phase === 'parked') {
          car.phase = 'waiting';
          game.events.emit('carWaiting', car);
        }
        continue;
      }
      car.phase = 'backing';
      game.events.emit('carLeaving', car);
    }
    if (car.phase === 'backing') {
      car.x -= BACK_SPEED * dt;
      if (car.x <= LANE_X + 2.5) car.phase = 'turning';
    } else if (car.phase === 'turning') {
      // Svänger nosen söderut (heading 0) medan den rullar till körfältet
      car.heading = Math.max(0, car.heading - dt * 1.4);
      car.x += (LANE_X - car.x) * Math.min(1, dt * 2);
      car.z += dt * 1.5;
      if (car.heading === 0) car.phase = 'driving';
    } else if (car.phase === 'driving') {
      car.z += DRIVE_SPEED * dt;
      car.x += (LANE_X - car.x) * Math.min(1, dt * 2);
      if (car.z > GONE_Z) {
        car.phase = 'gone';
        car.leftAt = game.minutes;
        game.events.emit('carLeft', car);
      }
    }
  }
}

// Parkerade och backande bilar är hinder för plogbilen
export function carRects(cars) {
  return cars
    .filter((c) => c.phase === 'parked' || c.phase === 'waiting' || c.phase === 'backing')
    .map((c) => [c.x - CAR.halfLength, c.z - CAR.halfWidth, c.x + CAR.halfLength, c.z + CAR.halfWidth]);
}
