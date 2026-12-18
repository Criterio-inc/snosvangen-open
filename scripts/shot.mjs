// Skärmbilder ur spelet i riktig Chrome, styrda med debugkrokarna.
//
//   npm run shot -- --steps "1,0,6; 1,0.4,1.5" --time 06:30 --out docs/shots/plog.png
//
// Varje steg är gas,ratt,sekunder[,bladvinkel]. Startar en egen dev-server.
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback;
};
const steps = arg('steps', '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => s.split(',').map(Number));
const time = arg('time', null);
const out = resolve(arg('out', 'docs/shots/shot.png'));
const W = Number(arg('w', 1600));
const H = Number(arg('h', 900));
const DPR = Number(arg('dpr', 1)); // 2 eller 3 för App Store-bilder
const top = process.argv.includes('--top'); // rakt uppifrån över bilen
const cam = arg('camera', null); // bak, hytt eller fagel
const teleport = arg('teleport', null); // x,z,heading
const wait = Number(arg('wait', 750)); // ms verklig tid innan bilden tas
const code = arg('eval', null); // valfri kod med S = window.SNO, körs efter stegen
const query = arg('query', ''); // t.ex. q=mobil&touch

const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  defaultViewport: { width: W, height: H, deviceScaleFactor: DPR },
  args: ['--use-angle=metal'],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.resolvedUrls.local[0] + (query ? `?${query}` : ''), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.SNO?.ready, { timeout: 60_000 });
  const result = await page.evaluate(async (steps, time, top, cam, teleport, wait, code) => {
    const S = window.SNO;
    S.hold({}); // stäng av tangentbordet medan skriptet kör
    if (time) S.setTime(time);
    if (cam) S.camera(cam);
    if (teleport) S.teleport(...teleport.split(',').map(Number));
    for (const [throttle, steer, seconds, angle = 0] of steps) S.drive(Math.round(seconds * 60), { throttle, steer, angle });
    if (code) new Function('S', code)(S);
    if (top) {
      const t = S.game.truck;
      S.view.cameraOverride = { pos: [t.x + 0.01, 22, t.z + 6], look: [t.x, 0, t.z + 6] };
    }
    // Låt kamera och snömoln hinna ikapp i verklig tid
    for (let i = 0; i < wait / 16; i++) {
      S.view.render(S.game, 1);
      await new Promise((r) => setTimeout(r, 16));
    }
    S.view.render(S.game, 1);
    const canvas = document.querySelector('#app canvas');
    return { state: S.state(), png: canvas.toDataURL('image/png') };
  }, steps, time, top, cam, teleport, wait, code);
  // HUD:en ligger i DOM ovanpå canvasen, så ta hela sidan också
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out.replace(/\.png$/, '-3d.png'), Buffer.from(result.png.split(',')[1], 'base64'));
  await page.screenshot({ path: out });
  console.log(out);
  console.log(JSON.stringify(result.state));
  if (errors.length) console.log('Fel:', errors.slice(0, 5).join(' | '));
} finally {
  await browser.close();
  await server.close();
}
