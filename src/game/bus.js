// Morgonbussen. Den går 06:05 från ortens södra ände, kör norrut (-z) i
// östra körfältet på huvudgatan och stannar vid busskuren. Vägen står i
// ortens data (BUS_ROUTE: x, bayX, fromZ, stopZ, goneZ, bay). I djup snö
// kryper den fram, och står plogbilen i vägen väntar den. Är fickan plogad
// svänger den in där. Orter utan buss har ingen BUS_ROUTE.
import { GRID, BUS_ROUTE, cellIndex, toCell } from './level.js';

export const BUS = {
  start: 6 * 60 + 5,
  lateAfter: 6 * 60 + 17,
  speed: 8.5, // m/s på plogad väg
  dwell: 12, // sekunder vid hållplatsen
  halfLength: 5.6,
  halfWidth: 1.3,
};

export function createBus() {
  if (!BUS_ROUTE) return null;
  return {
    route: BUS_ROUTE,
    phase: 'waiting', // waiting, toStop, atStop, leaving, gone
    x: BUS_ROUTE.x,
    z: BUS_ROUTE.fromZ,
    heading: Math.PI,
    speed: 0,
    slowFor: 0,
    stuck: false,
    blockedFor: 0,
    arrivedAt: null,
    atBay: false,
    late: false,
    wait: 0,
  };
}

// Medeldjup under bussens framhjul
function snowAhead(snow, bus) {
  let sum = 0;
  let n = 0;
  for (const dx of [-0.9, 0, 0.9]) {
    const [i, j] = toCell(bus.x + dx, bus.z - BUS.halfLength + 1);
    if (i < 0 || j < 0 || i >= GRID.nx || j >= GRID.nz) continue;
    sum += snow.depth[cellIndex(i, j)];
    n++;
  }
  return n ? sum / n : 0;
}

export function stepBus(bus, game, dt) {
  const { events, truck } = game;
  if (!bus || bus.phase === 'gone') return;
  const R = bus.route;
  if (bus.phase === 'waiting') {
    if (game.minutes < BUS.start) return;
    // Kör inte ut från depån om plogbilen står i vägen där bussen dyker upp
    if (Math.hypot(truck.x - R.x, truck.z - R.fromZ) < BUS.halfLength + 9) return;
    bus.phase = 'toStop';
    events.emit('busComing', bus);
  }

  if (bus.phase === 'atStop') {
    bus.speed = 0;
    bus.wait -= dt;
    if (bus.wait <= 0) {
      bus.phase = 'leaving';
      events.emit('busLeft', bus);
    }
    return;
  }

  // Fart efter snön framför hjulen: full fart på plogat, krypfart i djup snö
  const depth = snowAhead(game.snow, bus);
  let target = BUS.speed * Math.max(0.12, Math.min(1, 1 - (depth - 0.06) / 0.28));
  // Plogbilen framför i samma körfält: bussen väntar
  const ahead = bus.z - truck.z;
  const sameLane = Math.abs(truck.x - bus.x) < 3.2;
  if (sameLane && ahead > 0 && ahead < BUS.halfLength + 9) {
    target = 0;
    bus.blockedFor += dt;
    if (bus.blockedFor > 3) {
      events.emit('busBlocked', bus);
      bus.blockedFor = -6; // tutar igen om en stund
    }
  } else {
    bus.blockedFor = 0;
  }
  // Inbromsning mot hållplatsen
  if (bus.phase === 'toStop') target = Math.min(target, Math.max(1.2, (bus.z - R.stopZ) * 0.7));
  const acc = target > bus.speed ? 2.5 : 5;
  bus.speed += Math.sign(target - bus.speed) * Math.min(Math.abs(target - bus.speed), acc * dt);
  bus.z -= bus.speed * dt;

  if (target > 0 && target < 2 && bus.phase === 'toStop') {
    bus.slowFor += dt;
    if (!bus.stuck && bus.slowFor > 25 && depth > 0.15) {
      bus.stuck = true;
      events.emit('busStuck', bus);
    }
  }

  // Svänger in i fickan om den är plogad, annars stannar den på gatan
  const bay = game.goals.find((g) => g.id === R.bay);
  const toStop = bus.z - R.stopZ;
  const wantX = bus.phase === 'toStop' && toStop < 16 && bay && bay.progress > 0.6 ? R.bayX : R.x;
  bus.x += (wantX - bus.x) * Math.min(1, dt * 1.2);

  if (bus.phase === 'toStop' && toStop <= 0.3) {
    bus.phase = 'atStop';
    bus.arrivedAt = game.minutes;
    bus.atBay = Math.abs(bus.x - R.bayX) < 1;
    bus.late = game.minutes > BUS.lateAfter;
    bus.wait = BUS.dwell;
    events.emit('busArrived', bus);
  }
  if (bus.phase === 'leaving' && bus.z < R.goneZ) bus.phase = 'gone';
}

export function busRect(bus) {
  if (!bus || bus.phase === 'waiting' || bus.phase === 'gone') return null;
  return [bus.x - BUS.halfWidth, bus.z - BUS.halfLength, bus.x + BUS.halfWidth, bus.z + BUS.halfLength];
}

