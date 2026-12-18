// Veckan: måndag till fredag, varje dag i en egen ort i Snöby kommun och
// med eget snöfall (level är ett id i src/game/levels). Kommunen
// betalar efter dagens betyg, och för pengarna köper man uppgraderingar
// till plogbilen mellan dagarna. Ren data, sparas av main.js.
import { TRUCK } from './truck.js';

export const DAYS = [
  { name: 'Måndag', level: 'snoby', town: 'Snöby', snow: 1.0, note: '30 cm nysnö i natt' },
  { name: 'Tisdag', level: 'sjoviken', town: 'Sjöviken', snow: 0.7, note: 'Lätt snöfall, 20 cm' },
  { name: 'Onsdag', level: 'centrum', town: 'Centrum', snow: 1.3, note: 'Ymnigt snöfall, 40 cm' },
  { name: 'Torsdag', level: 'sjukhuset', town: 'Sjukhusbacken', prep: 'på', snow: 0.85, note: '25 cm och lite blåst' },
  { name: 'Fredag', level: 'bruket', town: 'Bruket', prep: 'på', snow: 1.5, note: 'Snöstorm, 45 cm' },
];

export const UPGRADES = [
  { id: 'motor', name: 'Starkare motor', cost: 300, desc: '20 % mer dragkraft', apply: (s) => ({ ...s, engine: s.engine * 1.2 }) },
  { id: 'blad', name: 'Hårdmetallskär', cost: 250, desc: 'Bladet glider lättare genom snön', apply: (s) => ({ ...s, plowDrag: s.plowDrag * 0.75, loadDrag: s.loadDrag * 0.85 }) },
  { id: 'vinge', name: 'Sidovinge', cost: 400, desc: 'Bredare blad, 4,8 m i stället för 4,1', apply: (s) => ({ ...s, bladeHalf: s.bladeHalf + 0.35 }) },
];

export const PAY = { star: 150, bus: 50, car: 25, early: 100 };

export function createWeek() {
  return { version: 1, day: 1, budget: 0, upgrades: [], stars: [], paid: [] };
}

export const dayInfo = (week) => DAYS[Math.min(DAYS.length, week.day) - 1];
export const isLastDay = (week) => week.day >= DAYS.length;

// Dagens lön efter betyget. Betalas bara en gång per dag.
export function payForDay(week, rating) {
  const lines = [
    { label: `${rating.stars} stjärnor`, amount: rating.stars * PAY.star },
    rating.busOk ? { label: 'Bussen kom i tid', amount: PAY.bus } : null,
    rating.carsLeft ? { label: `${rating.carsLeft} grannar kom iväg`, amount: rating.carsLeft * PAY.car } : null,
    rating.early ? { label: 'Klart före 07:30', amount: PAY.early } : null,
  ].filter(Boolean);
  const total = lines.reduce((s, l) => s + l.amount, 0);
  if (!week.paid.includes(week.day)) {
    week.paid.push(week.day);
    week.budget += total;
    week.stars[week.day - 1] = rating.stars;
  }
  return { lines, total };
}

export function canBuy(week, id) {
  const u = UPGRADES.find((x) => x.id === id);
  return !!u && !week.upgrades.includes(id) && week.budget >= u.cost;
}

export function buy(week, id) {
  if (!canBuy(week, id)) return false;
  week.budget -= UPGRADES.find((x) => x.id === id).cost;
  week.upgrades.push(id);
  return true;
}

// Plogbilens egenskaper med köpta uppgraderingar
export function truckStats(week) {
  return UPGRADES.filter((u) => week.upgrades.includes(u.id)).reduce((s, u) => u.apply(s), { ...TRUCK });
}

export function nextDay(week) {
  week.day += 1;
  return week.day <= DAYS.length;
}

export function weekResult(week) {
  const total = week.stars.reduce((s, x) => s + (x ?? 0), 0);
  const max = DAYS.length * 3;
  const title = total >= 14 ? 'Snöbys bästa plogare' : total >= 10 ? 'Pålitlig plogare' : total >= 6 ? 'Det gick vägen' : 'Nästa vinter går bättre';
  return { total, max, title };
}

// Sparning som text; okänd eller trasig data ger en ny vecka
export function serialize(week) {
  return JSON.stringify(week);
}

export function parse(text) {
  try {
    const w = JSON.parse(text);
    if (w?.version !== 1 || !Number.isInteger(w.day)) return createWeek();
    return { ...createWeek(), ...w };
  } catch {
    return createWeek();
  }
}
