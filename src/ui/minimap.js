// Kartorna. Minikartan i hörnet följer plogbilen med norr uppåt och visar
// ett utsnitt runt den, så att gatunamnen får plats. M (eller ett klick på
// minikartan) öppnar en stor karta över hela orten. Gator som återstår att
// ploga är orange, plogade gator mörka, och plogbilen är en gul pil.
import { GRID, CELL, GROUND, GOALS, BUILDINGS, STREETS, footprint, cellsInShapes, cellIndex } from '../game/level.js';
import { CLEAR } from '../game/snow.js';

const VIEW = 64; // meter som minikartan visar i bredd och höjd
const MINI_PX = 200; // minikartans rasterupplösning

export function createMinimap(root, game) {
  // Dagens ort: spelytans kanter och gatornas mittlinjer för namnen [namn, x1, z1, x2, z2]
  const X1 = GRID.x0;
  const Z1 = GRID.z0;
  const X2 = GRID.x0 + GRID.nx * CELL;
  const Z2 = GRID.z0 + GRID.nz * CELL;
  const CENTERLINES = STREETS.map((s) => {
    const [a, b, c, d] = s.shapes[0].rect;
    return (d - b) > (c - a) ? [s.name, (a + c) / 2, b, (a + c) / 2, d] : [s.name, a, (b + d) / 2, c, (b + d) / 2];
  });
  const planned = new Uint8Array(GRID.nx * GRID.nz);
  for (const g of GOALS) for (const k of cellsInShapes(g.shapes, (k) => g.types.includes(game.snow.ground[k]))) planned[k] = 1;
  const rects = BUILDINGS.map(footprint);

  // Vad som ligger i varje snöruta räknas ut en gång: hus, planerad gata,
  // tomt eller annan mark. Ritningen blir då bara uppslag, utan att testa
  // alla hus för varje bildpunkt (det gav hack på iPhone).
  const KIND = { OTHER: 0, HOUSE: 1, PLANNED: 2, YARD: 3 };
  const kind = new Uint8Array(GRID.nx * GRID.nz);
  for (let k = 0; k < kind.length; k++) {
    kind[k] = planned[k] ? KIND.PLANNED : game.snow.ground[k] === GROUND.YARD ? KIND.YARD : KIND.OTHER;
  }
  for (const [a, b, c, d] of rects) {
    const i0 = Math.max(0, Math.ceil((a - X1) / CELL - 0.5));
    const i1 = Math.min(GRID.nx - 1, Math.floor((c - X1) / CELL - 0.5));
    const j0 = Math.max(0, Math.ceil((b - Z1) / CELL - 0.5));
    const j1 = Math.min(GRID.nz - 1, Math.floor((d - Z1) / CELL - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) kind[cellIndex(i, j)] = KIND.HOUSE;
  }

  // Färg för en punkt i världen, skriven direkt i bildens bytes
  function color(x, z, out, o) {
    let r = 214;
    let g = 222;
    let b = 236;
    if (x >= X1 && x < X2 && z >= Z1 && z < Z2) {
      const k = cellIndex(Math.floor((x - X1) / CELL), Math.floor((z - Z1) / CELL));
      const dep = game.snow.depth[k];
      const t = kind[k];
      if (t === KIND.HOUSE) { r = 64; g = 58; b = 70; }
      else if (t === KIND.PLANNED) {
        if (dep < CLEAR) { r = 70; g = 76; b = 90; } else { r = 232; g = 136; b = 56; }
      } else if (dep < CLEAR && t !== KIND.YARD) { r = 104; g = 110; b = 124; }
      else {
        const v = Math.min(1, dep / 0.8);
        r = 208 + v * 30; g = 216 + v * 26; b = 232 + v * 18;
      }
    }
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = 255;
  }

  function drawLabel(ctx, name, x, y, vertical, size) {
    ctx.save();
    ctx.translate(x, y);
    if (vertical) ctx.rotate(-Math.PI / 2);
    ctx.font = `700 ${size}px ui-rounded, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.32;
    ctx.strokeStyle = 'rgba(16, 22, 38, 0.9)';
    ctx.strokeText(name, 0, 0);
    ctx.fillStyle = '#f7f4ec';
    ctx.fillText(name, 0, 0);
    ctx.restore();
  }

  function drawTruck(ctx, x, y, size) {
    const t = game.truck;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI - t.heading);
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.3);
    ctx.lineTo(size * 0.85, size);
    ctx.lineTo(0, size * 0.45);
    ctx.lineTo(-size * 0.85, size);
    ctx.closePath();
    ctx.fillStyle = '#ffd24a';
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = size * 0.28;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // --- Minikartan ---
  const mini = document.createElement('div');
  mini.className = 'minimap panel';
  mini.title = 'Karta (M)';
  const raster = document.createElement('canvas');
  raster.width = raster.height = MINI_PX;
  const rctx = raster.getContext('2d');
  const rimg = rctx.createImageData(MINI_PX, MINI_PX);
  const view = document.createElement('canvas');
  view.width = view.height = MINI_PX * 2;
  const vctx = view.getContext('2d');
  const north = document.createElement('div');
  north.className = 'north';
  north.textContent = 'N';
  mini.append(view, north);
  root.appendChild(mini);

  // --- Stora kartan ---
  const big = document.createElement('div');
  big.className = 'bigmap hidden';
  const bigCanvas = document.createElement('canvas');
  const BIG_SCALE = 3; // pixlar per meter
  bigCanvas.width = Math.round((X2 - X1) * BIG_SCALE);
  bigCanvas.height = Math.round((Z2 - Z1) * BIG_SCALE);
  const bctx = bigCanvas.getContext('2d');
  const bigRaster = document.createElement('canvas');
  bigRaster.width = Math.round((X2 - X1) / (CELL * 2));
  bigRaster.height = Math.round((Z2 - Z1) / (CELL * 2));
  const brctx = bigRaster.getContext('2d');
  const bimg = brctx.createImageData(bigRaster.width, bigRaster.height);
  big.innerHTML = `<div class="bigmap-card panel"><div class="bigmap-head">${game.town} <span>orange: kvar att ploga · grått: plogat · M stänger</span></div></div>`;
  big.querySelector('.bigmap-card').appendChild(bigCanvas);
  root.appendChild(big);
  let bigOpen = false;
  const toggle = () => {
    bigOpen = !bigOpen;
    big.classList.toggle('hidden', !bigOpen);
    if (bigOpen) drawBig();
  };
  mini.addEventListener('click', toggle);
  big.addEventListener('click', toggle);
  addEventListener('keydown', (e) => { if (e.code === 'KeyM') toggle(); });

  let cx = game.truck.x;
  let cz = game.truck.z;
  function drawMini() {
    // Utsnittets mitt följer bilen men stannar vid kartans kanter
    cx = Math.max(X1 + VIEW / 2, Math.min(X2 - VIEW / 2, game.truck.x));
    cz = Math.max(Z1 + VIEW / 2, Math.min(Z2 - VIEW / 2, game.truck.z));
    const m = VIEW / MINI_PX;
    for (let py = 0; py < MINI_PX; py++) {
      for (let px = 0; px < MINI_PX; px++) color(cx - VIEW / 2 + (px + 0.5) * m, cz - VIEW / 2 + (py + 0.5) * m, rimg.data, (py * MINI_PX + px) * 4);
    }
    rctx.putImageData(rimg, 0, 0);
  }

  function overlayMini() {
    const s = view.width / VIEW;
    const X = (x) => (x - (cx - VIEW / 2)) * s;
    const Z = (z) => (z - (cz - VIEW / 2)) * s;
    vctx.imageSmoothingEnabled = true;
    vctx.drawImage(raster, 0, 0, view.width, view.height);
    for (const [name, x1, z1, x2, z2] of CENTERLINES) {
      const vertical = x1 === x2;
      // Namnet sätts på den del av gatan som syns, nära bilen
      const lo = vertical ? Math.max(z1, cz - VIEW / 2 + 9) : Math.max(x1, cx - VIEW / 2 + 9);
      const hi = vertical ? Math.min(z2, cz + VIEW / 2 - 9) : Math.min(x2, cx + VIEW / 2 - 9);
      if (lo > hi) continue;
      const along = Math.max(lo, Math.min(hi, vertical ? game.truck.z - 14 : game.truck.x - 14));
      const [x, z] = vertical ? [x1, along] : [along, z1];
      if (x < cx - VIEW / 2 || x > cx + VIEW / 2 || z < cz - VIEW / 2 || z > cz + VIEW / 2) continue;
      drawLabel(vctx, name, X(x), Z(z), vertical, 26);
    }
    drawTruck(vctx, X(game.truck.x), Z(game.truck.z), 13);
  }

  function drawBig() {
    const m = CELL * 2;
    for (let py = 0; py < bigRaster.height; py++) {
      for (let px = 0; px < bigRaster.width; px++) color(X1 + (px + 0.5) * m, Z1 + (py + 0.5) * m, bimg.data, (py * bigRaster.width + px) * 4);
    }
    brctx.putImageData(bimg, 0, 0);
    bctx.imageSmoothingEnabled = true;
    bctx.drawImage(bigRaster, 0, 0, bigCanvas.width, bigCanvas.height);
    const X = (x) => (x - X1) * BIG_SCALE;
    const Z = (z) => (z - Z1) * BIG_SCALE;
    for (const [name, x1, z1, x2, z2] of CENTERLINES) {
      const vertical = x1 === x2;
      drawLabel(bctx, name, X((x1 + x2) / 2), Z((z1 + z2) / 2), vertical, 20);
    }
    drawTruck(bctx, X(game.truck.x), Z(game.truck.z), 10);
  }

  let timer = 0;
  drawMini();
  return {
    toggle,
    update(game, dt) {
      timer -= dt;
      if (timer <= 0) {
        timer = 0.25;
        drawMini();
        if (bigOpen) drawBig();
      }
      overlayMini();
    },
  };
}
