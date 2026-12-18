// ---------------------------------------------------------------------------
// Tester utan grafik: kör spellogiken i node och kontrollerar reglerna.
// Kör med: npm test   (eller npm test -- klocka för bara tester som matchar)
// Ny spelmekanik får test samma dag.
// ---------------------------------------------------------------------------
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mulberry32, hashSeed } from '../src/core/random.js';
import { createLoop, STEP } from '../src/core/loop.js';
import { createEvents } from '../src/core/events.js';
import { DAY, minutesAt, lightAt, formatClock, hasWoken } from '../src/game/clock.js';
import { createGame, tickGame } from '../src/game/state.js';
import { plowTests } from './test-plow.mjs';
import { streetTests } from './test-streets.mjs';
import { dayTests } from './test-day.mjs';
import { lifeTests } from './test-life.mjs';
import { weekTests } from './test-week.mjs';
import { touchTests } from './test-touch.mjs';
import { qualityTests } from './test-quality.mjs';
import { levelTests } from './test-levels.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const only = process.argv[2]?.toLowerCase();
const results = [];
const check = (name, ok, info = '') => {
  if (!only || name.toLowerCase().includes(only)) results.push({ name, ok: !!ok, info });
};
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// Slump: samma frö ger samma följd, olika frön olika
{
  const a = mulberry32(42);
  const b = mulberry32(42);
  const c = mulberry32(43);
  const sa = Array.from({ length: 5 }, a);
  const sb = Array.from({ length: 5 }, b);
  const sc = Array.from({ length: 5 }, c);
  check('Slump: upprepbar', sa.every((v, i) => v === sb[i]));
  check('Slump: frön skiljer', sa.some((v, i) => v !== sc[i]));
  check('Slump: inom 0..1', sa.every((v) => v >= 0 && v < 1));
  check('Slump: hashSeed stabil', hashSeed('Snöby:1') === hashSeed('Snöby:1') && hashSeed('Snöby:1') !== hashSeed('Snöby:2'));
}

// Loopen: fast steg oavsett bildfrekvens, och alpha mellan stegen
{
  let n = 0;
  let alpha = -1;
  const loop = createLoop({ update: () => n++, render: (a) => { alpha = a; } });
  for (let i = 0; i < 30; i++) loop.advance(1 / 30);
  check('Loop: 30 fps ger 60 steg/s', n === 60, `steg ${n}`);
  n = 0;
  for (let i = 0; i < 144; i++) loop.advance(1 / 144);
  check('Loop: 144 fps ger ~60 steg/s', Math.abs(n - 60) <= 1, `steg ${n}`);
  check('Loop: alpha inom 0..1', alpha >= 0 && alpha < 1, `alpha ${alpha}`);
  n = 0;
  loop.advance(5);
  check('Loop: lång paus begränsas', n <= 8, `steg ${n}`);
}

// Händelser
{
  const ev = createEvents();
  let got = null;
  const off = ev.on('x', (d) => { got = d; });
  ev.emit('x', 7);
  off();
  ev.emit('x', 9);
  check('Händelser: on, emit och off', got === 7);
}

// Klockan
{
  check('Klocka: börjar 05:00', formatClock(minutesAt(0)) === '05:00');
  check('Klocka: orten vaknar 07:30', formatClock(minutesAt(DAY.realSeconds)) === '07:30');
  check('Klocka: mjuk efter uppvaknandet', minutesAt(DAY.realSeconds + 60) > DAY.wake && minutesAt(DAY.realSeconds + 60) < DAY.wake + 10);
  let mono = true;
  let prevM = -1;
  let prevL = -1;
  for (let t = 0; t < DAY.realSeconds * 2; t += 1) {
    const m = minutesAt(t);
    const l = lightAt(t);
    if (m < prevM || l < prevL) mono = false;
    prevM = m;
    prevL = l;
  }
  check('Klocka: tid och ljus går bara framåt', mono);
  check('Klocka: blå timmen vid start', lightAt(0) === 0 && lightAt(DAY.realSeconds * 0.2) === 0);
  check('Klocka: full sol när orten vaknar', near(lightAt(DAY.realSeconds), 1));
  check('Klocka: format', formatClock(6 * 60 + 5.9) === '06:05');
  check('Klocka: väcker inte för tidigt', !hasWoken(DAY.realSeconds - 0.01) && hasWoken(DAY.realSeconds));
}

// Spelets tillstånd
{
  const g = createGame({ town: 'Snöby', day: 1 });
  let woken = 0;
  g.events.on('woken', () => woken++);
  const steps = Math.ceil(DAY.realSeconds / STEP) + 10;
  for (let i = 0; i < steps; i++) tickGame(g, STEP);
  check('Spel: orten vaknar en gång', g.woken && woken === 1, `woken ${woken}`);
  const a = createGame({ town: 'Snöby', day: 3 });
  const b = createGame({ town: 'Snöby', day: 3 });
  check('Spel: samma ort och dag ger samma slump', a.rnd() === b.rnd());
  const p = createGame();
  p.paused = true;
  tickGame(p, 1);
  check('Spel: paus stoppar tiden', p.t === 0);
}

// Plogbilen, snön, vallen, delmålen och krockarna
plowTests(check);
streetTests(check);
dayTests(check);
lifeTests(check);
weekTests(check);
touchTests(check);
qualityTests(check);
levelTests(check);

// Arkitektur: spelregler och kärna importerar aldrig three, och inga filer över 500 rader
{
  const offenders = [];
  const long = [];
  async function walk(dir) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) await walk(p);
      else if (/\.(js|mjs)$/.test(e.name)) {
        const text = await readFile(p, 'utf8');
        const rel = p.slice(root.length);
        if (/^src\/(game|core)\//.test(rel) && /from ['"]three/.test(text)) offenders.push(rel);
        const lines = text.split('\n').length;
        if (lines > 500) long.push(`${rel} (${lines})`);
      }
    }
  }
  await walk(join(root, 'src'));
  await walk(join(root, 'scripts'));
  check('Arkitektur: game och core utan three', offenders.length === 0, offenders.join(', '));
  check('Arkitektur: inga filer över 500 rader', long.length === 0, long.join(', '));
}

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.info && !r.ok ? `  (${r.info})` : ''}`);
console.log(`\n${results.length - failed.length}/${results.length} gick igenom`);
process.exit(failed.length ? 1 : 0);
