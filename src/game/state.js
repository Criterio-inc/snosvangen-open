// Spelets tillstånd som ren data. Allt här går att köra i node utan grafik;
// importera aldrig three i src/game eller src/core.
import { mulberry32, hashSeed } from '../core/random.js';
import { createEvents } from '../core/events.js';
import { minutesAt, lightAt, hasWoken } from './clock.js';
import { START } from './level.js';
import { createTruck, stepTruck } from './truck.js';
import { createSnow, plowStep } from './snow.js';
import { createGoals, createDriveways, updateGoals, updateDriveways, overallProgress } from './goals.js';
import { collideTruck } from './collide.js';
import { rateDay } from './rating.js';
import { createBus, stepBus, busRect } from './bus.js';
import { createCars, stepCars, carRects } from './cars.js';

const CHECK_EVERY = 0.25; // sekunder mellan kontroller av delmål och uppfarter

// snowFactor och stats kommer från veckan (week.js): dagens snöfall och
// plogbilens uppgraderingar
export function createGame({ town = 'Snöby', day = 1, packing = true, snowFactor = 1, stats } = {}) {
  const seed = hashSeed(`${town}:${day}`);
  const rnd = mulberry32(seed);
  const snow = createSnow(rnd, { packing, factor: snowFactor });
  return {
    town,
    day,
    seed,
    rnd,
    events: createEvents(),
    t: 0, // speltid i sekunder
    minutes: minutesAt(0),
    light: lightAt(0),
    woken: false,
    paused: false,
    truck: createTruck(START, stats),
    snow,
    goals: createGoals(snow),
    driveways: createDriveways(),
    bus: createBus(),
    cars: createCars(),
    progress: 0,
    checkIn: 0,
    allDoneAt: null, // klockslag när hela planen blev klar
    dayOver: false, // dagen är betygsatt, men man får ploga vidare
    rating: null,
  };
}

// Ett fast steg. input är { throttle, steer, blade, angle } från input-lagret.
export function tickGame(game, dt, input = {}) {
  if (game.paused) return;
  game.t += dt;
  game.minutes = minutesAt(game.t);
  game.light = lightAt(game.t);
  if (!game.woken && hasWoken(game.t)) {
    game.woken = true;
    game.events.emit('woken', { minutes: game.minutes });
  }

  const truck = game.truck;
  // Förra stegets läge, så att vyn kan rita mjukt mellan stegen
  truck.prevX = truck.x;
  truck.prevZ = truck.z;
  truck.prevHeading = truck.heading;
  stepTruck(truck, input, dt);
  const moving = carRects(game.cars);
  const bus = busRect(game.bus);
  if (bus) moving.push(bus);
  const bump = collideTruck(truck, moving);
  if (bump > 1.5) game.events.emit('bump', { strength: bump });
  plowStep(game.snow, truck, dt);

  game.checkIn -= dt;
  if (game.checkIn <= 0) {
    game.checkIn = CHECK_EVERY;
    updateGoals(game.goals, game.snow, game.events);
    updateDriveways(game.driveways, game.snow, game.events);
    game.progress = overallProgress(game.goals);
    if (game.allDoneAt === null && game.goals.every((g) => g.done)) game.allDoneAt = game.minutes;
    // Dagen avgörs när orten vaknar eller när hela planen är klar
    if (!game.dayOver && (game.woken || game.allDoneAt !== null)) {
      game.dayOver = true;
      game.rating = rateDay(game);
      game.events.emit('dayEnd', game.rating);
    }
  }

  // Bussen och bilarna efter kontrollen, så att de ser uppfarternas läge
  stepBus(game.bus, game, dt);
  stepCars(game.cars, game, dt);
}
