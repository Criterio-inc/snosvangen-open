// Bildfrekvens i riktig Chrome med grafikkort. Mät aldrig i Claudes
// webbläsarpanel: den pausar ritandet och ger fel siffror.
//
//   npm run bench                     dev-server startas automatiskt, 10 s
//   npm run bench -- --seconds 20 --time 06:30 --headless --idle --url http://…
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback;
};
const seconds = Number(arg('seconds', 10));
const time = arg('time', null);
const headless = process.argv.includes('--headless');
const idle = process.argv.includes('--idle'); // annars plogar bilen under mätningen
const query = arg('query', ''); // t.ex. ort=bruket&q=mobil
const chrome = arg('chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');

let server = null;
let url = arg('url', null);
if (!url) {
  server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
  await server.listen();
  url = server.resolvedUrls.local[0];
}

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: headless ? 'new' : false,
  defaultViewport: { width: 1440, height: 860 },
  args: ['--window-size=1440,960', '--use-angle=metal', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const t0 = Date.now();
  await page.goto(url + (query ? `?${query}` : ''), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.SNO?.ready, { timeout: 60_000 });
  const loadSeconds = (Date.now() - t0) / 1000;
  if (time) await page.evaluate((t) => window.SNO.setTime(t), time);
  if (!idle) await page.evaluate(() => window.SNO.hold({ throttle: 1, steer: 0.02 }));

  const frames = await page.evaluate((ms) => new Promise((resolve) => {
    const times = [];
    let last = performance.now();
    const end = last + ms;
    const tick = (now) => {
      times.push(now - last);
      last = now;
      if (now < end) requestAnimationFrame(tick); else resolve(times.slice(5));
    };
    requestAnimationFrame(tick);
  }), seconds * 1000);
  const state = await page.evaluate(() => window.SNO.state());

  const sorted = [...frames].sort((a, b) => a - b);
  const avg = frames.reduce((s, v) => s + v, 0) / frames.length;
  const p = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  console.log(`Laddning ${loadSeconds.toFixed(1)} s · ${frames.length} bilder på ${seconds} s`);
  console.log(`Snitt ${(1000 / avg).toFixed(0)} fps (${avg.toFixed(1)} ms) · p95 ${p(0.95).toFixed(1)} ms · värst ${sorted.at(-1).toFixed(1)} ms`);
  console.log(`Ritanrop ${state.calls} · trianglar ${state.triangles} · klocka ${state.clock} min · ljus ${state.light}`);
  console.log(`Kvalitet ${state.quality} · pixelratio ${state.pixelRatio} · orten ${state.townMeshes?.before} delar → ${state.townMeshes?.after} nät`);
  if (errors.length) console.log(`Fel i sidan: ${errors.slice(0, 5).join(' | ')}`);
} finally {
  await browser.close();
  await server?.close();
}
