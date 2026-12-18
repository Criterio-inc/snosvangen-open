// Spelets ikoner ur actionbilden, utan ram: bilden går ända ut i kanten.
// Rundade hörn där webbläsare och Mac vill ha det, hel kvadrat för iOS
// hemskärm (iOS rundar själv). Spel följer inte ikonfamiljens gröna platta.
//
//   node scripts/ikoner.mjs   (källa grafik/snosvangen-ikon-1024.png)
//   npx tauri icon src-tauri/app-icon.png -o src-tauri/icons   (Mac-ikonerna)
// OBS: tauri icon skriver även AppIcon-*.png i src-tauri/gen/apple. iOS ska
// ha den hela bilden (icon.png där), så ta bort de filerna efteråt:
//   git rm src-tauri/gen/apple/Assets.xcassets/AppIcon.appiconset/AppIcon-*.png
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const sharp = createRequire(`${homedir()}/`)('sharp');

const SRC = 'grafik/snosvangen-ikon-1024.png';
const square = (size) => sharp(SRC).resize(size, size).png().toBuffer();

// Rundad ruta med genomskinliga hörn. inner: rutans sida, canvas: bildens sida
async function rounded(size, inner = size, radius = 0.225) {
  const r = Math.round(inner * radius);
  const mask = Buffer.from(`<svg width="${inner}" height="${inner}"><rect width="${inner}" height="${inner}" rx="${r}" ry="${r}"/></svg>`);
  const tile = await sharp(SRC).resize(inner, inner).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  if (inner === size) return tile;
  const pad = Math.round((size - inner) / 2);
  return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: tile, left: pad, top: pad }]).png().toBuffer();
}

// favicon.ico med inbäddade PNG-bilder (16, 32, 48)
async function ico(sizes) {
  const pngs = await Promise.all(sizes.map((s) => rounded(s)));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(s % 256, e); head.writeUInt8(s % 256, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += pngs[i].length;
  });
  return Buffer.concat([head, ...pngs]);
}

mkdirSync('public', { recursive: true });
writeFileSync('public/favicon.ico', await ico([16, 32, 48]));
writeFileSync('public/apple-touch-icon.png', await square(180));
writeFileSync('public/icon-192.png', await rounded(192));
writeFileSync('public/icon-512.png', await rounded(512));
writeFileSync('public/icon-512-maskable.png', await square(512));
// macOS: rundad ruta 824 på 1024 genomskinlig yta, som Apples egna appar
writeFileSync('src-tauri/app-icon.png', await rounded(1024, 824, 185 / 824));
console.log('Ikoner skrivna: public/ och src-tauri/app-icon.png');
