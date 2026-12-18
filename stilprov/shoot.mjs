// Tar skärmbilder av de tre stilproven i riktig Chrome och lägger dem i
// ../docs/stil/. Startar en egen liten filserver, så ingen dev-server behövs.
//
//   npm run shoot            alla tre
//   npm run shoot -- a       bara stil A
import http from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = join(root, '..', 'docs', 'stil');
const only = process.argv.slice(2).find((a) => /^(a|b|c|a2|a3)$/.test(a));
const styles = only ? [only] : ['a', 'b', 'c', 'a2', 'a3'];
const W = 1600;
const H = 900;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png' };

const server = http.createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (path === '/') path = '/index.html';
  try {
    const body = await readFile(join(root, path));
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
await mkdir(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: process.argv.includes('--headful') ? false : 'new',
  protocolTimeout: 60_000,
  defaultViewport: { width: W, height: H },
  args: ['--use-angle=metal'],
});
try {
  for (const s of styles) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('404')) errors.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(`http://127.0.0.1:${port}/?style=${s}&w=${W}&h=${H}`, { waitUntil: 'domcontentloaded' });
    try {
      await page.waitForFunction(() => window.__ready, { timeout: 60_000 });
    } catch {
      console.error(`Stil ${s} blev aldrig klar`, errors);
      continue;
    }
    const file = join(out, `prov-${s}.png`);
    // Skärmbild via canvasen: page.screenshot hänger sig med WebGL i huvudlös Chrome
    const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'));
    await writeFile(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log(`${file}${errors.length ? `  (${errors.length} meddelanden: ${errors.slice(0, 3).join(' | ')})` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
