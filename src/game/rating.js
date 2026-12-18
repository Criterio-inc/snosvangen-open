// Morgonens betyg. Dagen avgörs när orten vaknar 07:30, eller tidigare om
// hela planen blir klar. Stjärnorna kommer från hur mycket som är plogat;
// varje igenplogad uppfart kostar en stjärna, för grannen är sur, och en
// buss som fastnat i snön kostar också en.
import { DAY, formatClock } from './clock.js';

export const MAX_STARS = 3;

const TITLES = [
  'Orten är insnöad',
  'Några kommer fram',
  'Nästan alla kommer fram',
  (town) => `${town} är farbart`,
];

export function rateDay({ goals, driveways, progress, allDoneAt, minutes, bus = null, cars = [], town = 'Snöby' }) {
  const base = progress >= 0.95 ? 3 : progress >= 0.75 ? 2 : progress >= 0.45 ? 1 : 0;
  const blocked = driveways.filter((d) => d.blocked).map((d) => d.name);
  const stars = Math.max(0, base - blocked.length - (bus?.stuck ? 1 : 0));
  const early = allDoneAt !== null && allDoneAt < DAY.wake;
  return {
    stars,
    title: early && stars === MAX_STARS ? 'Tidig fågel' : typeof TITLES[stars] === 'function' ? TITLES[stars](town) : TITLES[stars],
    progress,
    doneGoals: goals.filter((g) => g.done).map((g) => g.name),
    openGoals: goals.filter((g) => !g.done).map((g) => g.name),
    blocked,
    early,
    doneAt: allDoneAt === null ? null : formatClock(allDoneAt),
    at: formatClock(minutes),
    bus: busLine(bus),
    busOk: !!bus && bus.arrivedAt !== null && !bus.late && !bus.stuck,
    carsLeft: cars.filter((c) => c.phase === 'gone' || c.phase === 'driving').length,
    carsTotal: cars.length,
  };
}

function busLine(bus) {
  if (!bus || bus.phase === 'waiting') return null;
  if (bus.arrivedAt === null) return bus.stuck ? 'Bussen fastnade i snön' : 'Bussen är på väg';
  const when = formatClock(bus.arrivedAt);
  if (bus.stuck) return `Bussen fastnade i snön och kom ${when}`;
  if (bus.late) return `Bussen blev sen och kom ${when}`;
  return `Bussen kom i tid ${when}${bus.atBay ? ', inne i fickan' : ''}`;
}
