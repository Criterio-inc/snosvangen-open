// Bildfrekvens på skärmen, för mätning i iOS-simulatorn och på riktig
// iPhone där webbläsarens utvecklarverktyg inte når. Slås på med ?fps i
// adressen eller VITE_FPS=1 vid bygget. Visar snitt, långsammaste 5 %,
// upplösning och hur många millisekunder per bild som går åt till
// spelreglerna, snöytan, ritandet och resten. Var femte sekund sparas en rad
// i localStorage (snosvangen.perf), som kan hämtas från telefonen med devicectl.

const KEY = 'snosvangen.perf';
// Telefonens värmeläge från iOS via appens skal (0 normal … 3 kritisk),
// -1 utanför iOS-appen. Läses var femte sekund.
const HEAT = ['normal', 'varm', 'het', 'kritisk'];
let heat = -1;
const readHeat = () => window.__TAURI_INTERNALS__?.invoke('thermal').then((v) => { heat = v; }, () => {});

export function createFpsMeter(root, view) {
  const el = document.createElement('div');
  el.className = 'fps-meter';
  el.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:9;'
    + 'padding:4px 10px;border-radius:8px;background:rgba(0,0,0,.6);color:#fff;'
    + 'font:600 11px ui-monospace,monospace;pointer-events:none;white-space:nowrap';
  root.appendChild(el);
  readHeat();
  const times = [];
  const costs = {};
  let frames = 0;
  let last = 0;
  let shown = 0;
  let saved = 0;
  // Loggen fortsätter över omstarter, så att inget spel skrivs över av en kort start
  let log = [];
  try { log = JSON.parse(localStorage.getItem(KEY))?.log ?? []; } catch { /* ny logg */ }
  const run = Date.now();

  return {
    // Tid i ms för en del av arbetet; summeras per bild
    cost(name, ms) {
      costs[name] = (costs[name] ?? 0) + ms;
    },
    frame(now, game) {
      if (last) times.push(now - last);
      last = now;
      frames++;
      while (times.length > 300) times.shift();
      if (now - shown < 1000 || times.length < 10) return;
      const sorted = [...times].sort((a, b) => a - b);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      const p95 = sorted[Math.floor(sorted.length * 0.95)];
      const per = Object.fromEntries(Object.entries(costs).map(([k, v]) => [k, +(v / frames).toFixed(2)]));
      const js = Object.values(per).reduce((a, b) => a + b, 0);
      const i = view.info();
      el.textContent = `${(1000 / avg).toFixed(0)} fps · p95 ${p95.toFixed(1)} · upplösn ${i.pixelRatio.toFixed(2)}${heat >= 0 ? ` · värme ${HEAT[heat] ?? heat}` : ''} · js ${js.toFixed(1)} ms (`
        + Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ') + ')';
      if (now - saved > 5000) {
        saved = now;
        readHeat();
        const t = game?.truck;
        log.push({ at: new Date().toISOString().slice(5, 19), run, s: Math.round(now / 1000), fps: +(1000 / avg).toFixed(1), p95, pr: i.pixelRatio, calls: i.calls, js: +js.toFixed(2), per, heat, speed: t ? +t.speed.toFixed(1) : 0, load: t ? +t.load.toFixed(1) : 0, plow: t ? +t.plowRate.toFixed(2) : 0 });
        while (log.length > 400) log.shift();
        try { localStorage.setItem(KEY, JSON.stringify({ ua: navigator.userAgent, log })); } catch { /* fullt eller privat läge */ }
      }
      shown = now;
      frames = 0;
      for (const k of Object.keys(costs)) costs[k] = 0;
    },
  };
}
