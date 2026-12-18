// Sätter ihop stilprov till ett jämförelseark: docs/stil/stilprov-ark-<stilar>.png
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'docs', 'stil');
const label = { a: 'A · Tecknad varm', b: 'B · Low-poly', c: 'C · Serietidning', a2: 'A2 · Blå timmen', a3: 'A3 · Första solen' };
// npm run ark -- a a2 a3  (första bilden blir stor, standard a b c)
const keys = process.argv.slice(2).length ? process.argv.slice(2) : ['a', 'b', 'c'];
const name = keys.join('-');
const imgs = await Promise.all(keys.map(async (k) =>
  `<figure><img src="data:image/png;base64,${(await readFile(join(dir, `prov-${k}.png`))).toString('base64')}"><figcaption>${label[k]}</figcaption></figure>`));

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  defaultViewport: { width: 1600, height: 1680 },
});
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; background: #1d2230; font: 600 30px/1.2 -apple-system, system-ui, sans-serif; color: #f4f1ea;
      display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 16px; box-sizing: border-box; }
    figure { margin: 0; position: relative; }
    figure:first-child { grid-column: 1 / -1; }
    img { width: 100%; display: block; border-radius: 10px; }
    figcaption { position: absolute; left: 14px; top: 12px; background: rgba(20,24,36,.78); padding: 6px 14px; border-radius: 8px; }
  </style>${imgs.join('')}`);
  const height = await page.evaluate(() => document.body.scrollHeight);
  await page.setViewport({ width: 1600, height });
  await page.screenshot({ path: join(dir, `stilprov-ark-${name}.png`) });
  console.log(join(dir, `stilprov-ark-${name}.png`));
} finally {
  await browser.close();
}
