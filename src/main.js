// Startpunkt: kopplar ihop spellogik, vy, gränssnitt, input och ljud.
import './style.css';
import { createLoop } from './core/loop.js';
import { createGame, tickGame } from './game/state.js';
import { createView } from './world/view.js';
import { createHud } from './ui/hud.js';
import { createInput } from './input/input.js';
import { createTouchControls, wantsTouch } from './input/touch.js';
import { pickQuality } from './world/quality.js';
import { useLevel } from './game/level.js';
import { createAudio } from './audio/audio.js';
import { createSummary } from './ui/summary.js';
import { createMinimap } from './ui/minimap.js';
import { loadPeopleModels } from './world/peopleModels.js';
import { createWeekScreens } from './ui/week.js';
import { parse, serialize, createWeek, dayInfo, truckStats, payForDay, isLastDay, nextDay, DAYS } from './game/week.js';

// Veckan sparas i webbläsaren; går det inte spelar man ändå
const SPLASH_MIN = 2800; // actionbilden syns minst så här länge (ms)
const splashStart = performance.now();
const STORE = 'snosvangen.week.v1';
const loadWeek = () => { try { return parse(localStorage.getItem(STORE)); } catch { return createWeek(); } };
const saveWeek = (w) => { try { localStorage.setItem(STORE, serialize(w)); } catch { /* privat läge */ } };
const week = loadWeek();
const weekOver = week.day > DAYS.length;
const info = { ...dayInfo(week) }; // kopia, så att provläget inte ändrar veckan

// Dagens ort väljs innan något annat läser kartan. I utvecklingsläget kan
// ?ort=sjoviken i adressen välja en annan ort för att prova den.
const ortParam = import.meta.env.DEV ? new URLSearchParams(location.search).get('ort') : null;
const trial = ortParam ? DAYS.find((d) => d.level === ortParam) : null;
if (trial) Object.assign(info, { level: trial.level, town: trial.town });
useLevel(info.level);
const splashText = document.querySelector('.splash-text');
if (splashText) splashText.textContent = `Laddar ${info.town} …`;
const game = createGame({ town: info.town, day: Math.min(week.day, DAYS.length), snowFactor: info.snow, stats: truckStats(week) });
game.dayName = info.name;
game.paused = true; // tills dagskortet stängs
const peopleModels = await loadPeopleModels();
const view = createView(document.getElementById('app'), game, peopleModels, pickQuality());
const hud = createHud(document.getElementById('hud'), game);
const minimap = createMinimap(document.getElementById('hud'), game);
const input = createInput();
const audio = createAudio();

input.onPress((code) => {
  audio.unlock();
  if (code === 'KeyC') hud.toast(`Kamera: ${view.nextCamera()}`);
});
addEventListener('pointerdown', () => audio.unlock(), { once: true });
// iOS släpper fram ljudet först när fingret lyfts
addEventListener('touchend', () => audio.unlock(), { once: true });

// Pekkontroller på iPhone och iPad, eller med ?touch i adressen
let touch = null;
const enableTouch = () => {
  if (touch) return;
  document.documentElement.classList.add('touch');
  touch = createTouchControls(document.getElementById('hud'), view.renderer.domElement, {
    press: () => audio.unlock(),
    camera: () => hud.toast(`Kamera: ${view.nextCamera()}`),
    zoom: (f) => view.zoomBy(f),
  });
  input.attach(touch);
};
if (wantsTouch()) enableTouch();
// En dator med pekskärm får kontrollerna när man rör skärmen första gången
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') enableTouch(); });
game.events.on('goalDone', () => audio.chime());

// Dagskortet, verkstaden och veckans slut
const screens = createWeekScreens(document.getElementById('hud'));
let started = false;
const startDay = () => {
  if (started) return;
  started = true;
  game.paused = false;
  audio.unlock();
};
const newWeek = () => {
  try { localStorage.removeItem(STORE); } catch { /* inget sparat */ }
  location.reload();
};
// Actionbilden ligger kvar tills allt laddats och minst SPLASH_MIN gått, sedan dagskortet
const splash = document.getElementById('splash');
setTimeout(() => {
  splash?.classList.add('out');
  setTimeout(() => splash?.remove(), 1000);
  if (weekOver) screens.showEnd(week, newWeek);
  else if (!started) screens.showDay(week, startDay);
}, Math.max(0, SPLASH_MIN - (performance.now() - splashStart)));

// Morgonens betyg pausar dagen: lönen betalas, sedan nästa dag eller ploga vidare
const summary = createSummary(document.getElementById('hud'), {
  onContinue: () => { game.paused = false; },
  onRestart: () => location.reload(),
  onNext: () => {
    if (isLastDay(week)) {
      nextDay(week);
      saveWeek(week);
      screens.showEnd(week, newWeek);
    } else {
      screens.showShop(week, () => {
        nextDay(week);
        saveWeek(week);
        location.reload();
      });
    }
  },
});
game.events.on('dayEnd', (rating) => {
  game.paused = true;
  const pay = payForDay(week, rating);
  saveWeek(week);
  const nextLabel = isLastDay(week) ? 'Veckans resultat' : `Verkstaden och ${DAYS[week.day].name}`;
  setTimeout(() => { audio.chime(); summary.show(rating, { pay, budget: week.budget, nextLabel }); }, 900);
});
game.events.on('bump', (b) => audio.bump(b.strength));
game.events.on('busBlocked', () => audio.honk());
game.events.on('busArrived', (b) => { if (!b.late) audio.chime(); });

// Bildfrekvens på skärmen (?fps), och i mätbygget (VITE_BENCH) kör bilen själv
const fpsOn = new URLSearchParams(location.search).has('fps') || import.meta.env.VITE_FPS || import.meta.env.VITE_BENCH;
const fps = fpsOn ? (await import('./debug/fps.js')).createFpsMeter(document.body, view) : null;
if (import.meta.env.VITE_BENCH) {
  setTimeout(() => {
    document.querySelectorAll('.summary').forEach((el) => el.classList.add('hidden'));
    startDay();
    const matrix = import.meta.env.VITE_BENCH === 'matris';
    // Matrisen mäter med parkerad bil (samma scen i alla steg), annars kör bilen runt
    input.hold(matrix ? {} : { throttle: 1, steer: 0.35 });
    if (matrix) import('./debug/benchMatrix.js').then((m) => m.runBenchMatrix(view));
  }, SPLASH_MIN + 1500);
}

let lastFrame = performance.now();
const loop = createLoop({
  update: (dt) => {
    const t0 = fps ? performance.now() : 0;
    tickGame(game, dt, input.read());
    if (fps) fps.cost('regler', performance.now() - t0);
  },
  render: (alpha) => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    view.render(game, alpha, fps);
    const t1 = fps ? performance.now() : 0;
    hud.update(game, dt);
    minimap.update(game, dt);
    touch?.update(game.truck);
    audio.update(game.truck, input.read().throttle);
    if (fps) fps.cost('hud', performance.now() - t1);
    fps?.frame(now, game);
  },
});
loop.start();

if (import.meta.env.DEV) {
  const { installHooks } = await import('./debug/hooks.js');
  installHooks({ game, view, hud, loop, input, startDay });
}
