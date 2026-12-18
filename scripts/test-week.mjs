// Tester för steg 5: veckan med lön, uppgraderingar och snöfall. Körs från sim-test.mjs.
import { createWeek, payForDay, buy, canBuy, truckStats, nextDay, weekResult, serialize, parse, DAYS, UPGRADES, dayInfo } from '../src/game/week.js';
import { createGame } from '../src/game/state.js';
import { createTruck, stepTruck, TRUCK, bladeEnds } from '../src/game/truck.js';
import { totalVolume } from '../src/game/snow.js';
import { STEP } from '../src/core/loop.js';

const rating = (o = {}) => ({ stars: 2, busOk: true, carsLeft: 3, early: false, ...o });

export function weekTests(check) {
  {
    const w = createWeek();
    const pay = payForDay(w, rating());
    payForDay(w, rating()); // samma dag igen ska inte ge mer
    check('Vecka: lön efter betyget', pay.total === 2 * 150 + 50 + 3 * 25 && w.budget === pay.total, `${pay.total} / ${w.budget}`);
    check('Vecka: lön bara en gång per dag', w.budget === 425 && w.stars[0] === 2);
    check('Vecka: köp drar av pengar', buy(w, 'vinge') && w.budget === 25 && w.upgrades.includes('vinge'));
    check('Vecka: för lite pengar räcker inte till motorn', !canBuy(w, 'motor'));
    w.budget = 1000;
    check('Vecka: samma sak kan inte köpas två gånger', !buy(w, 'vinge') && w.budget === 1000);
  }
  {
    const w = createWeek();
    w.upgrades = UPGRADES.map((u) => u.id);
    const s = truckStats(w);
    check('Uppgradering: motor, blad och vinge påverkar bilen', s.engine > TRUCK.engine && s.plowDrag < TRUCK.plowDrag && s.bladeHalf > TRUCK.bladeHalf);
    const fast = createTruck({ x: 0, z: 0, heading: 0 }, s);
    const base = createTruck({ x: 0, z: 0, heading: 0 });
    fast.load = base.load = 2;
    for (let i = 0; i < 8 / STEP; i++) { stepTruck(fast, { throttle: 1 }, STEP); stepTruck(base, { throttle: 1 }, STEP); }
    check('Uppgradering: starkare motor ger högre fart med last', fast.speed > base.speed + 0.5, `${fast.speed.toFixed(2)} mot ${base.speed.toFixed(2)}`);
    const e = bladeEnds(fast);
    const width = Math.hypot(e.leading[0] - e.trailing[0], e.leading[1] - e.trailing[1]);
    check('Uppgradering: sidovingen gör bladet 4,8 m', Math.abs(width - 4.8) < 0.01, width.toFixed(2));
  }
  {
    const calm = createGame({ snowFactor: 0.7 });
    const storm = createGame({ snowFactor: 1.5 });
    const ratio = totalVolume(storm.snow) / totalVolume(calm.snow);
    check('Vecka: snöstorm ger mer snö', Math.abs(ratio - 1.5 / 0.7) < 0.01, ratio.toFixed(2));
    check('Vecka: fem dagar med växlande snö', DAYS.length === 5 && new Set(DAYS.map((d) => d.snow)).size === 5);
  }
  {
    const w = createWeek();
    let more = true;
    for (let d = 0; d < 5; d++) { payForDay(w, rating({ stars: 3 })); more = nextDay(w); }
    check('Vecka: efter fredag är veckan slut', !more && w.day === 6);
    const r = weekResult(w);
    check('Vecka: alla stjärnor ger bästa titeln', r.total === 15 && r.title === 'Snöbys bästa plogare', `${r.total} ${r.title}`);
    check('Vecka: dagens namn', dayInfo({ day: 3 }).name === 'Onsdag');
  }
  {
    const w = createWeek();
    w.budget = 777;
    const back = parse(serialize(w));
    check('Sparning: veckan sparas och läses tillbaka', back.budget === 777 && back.day === 1);
    check('Sparning: trasig data ger en ny vecka', parse('{trasig').day === 1 && parse('{"version":9}').budget === 0);
  }
}
