// Mätprogram för telefonen (VITE_BENCH=matris vid bygget). Bilen står still
// och några inställningar provas i tur och ordning, tio sekunder var. Då
// syns vad som kostar mest på just den telefonen. Resultatet visas på
// skärmen och sparas i localStorage (snosvangen.bench), som kan hämtas från
// telefonen med devicectl.

// Bilen står still, så att scenen är densamma i alla steg. Telefonen körs
// först varm en minut (mobilkretsar ger full fart bara en kort stund), sedan
// växlas utgångsläget (BASE) med ett alternativ i taget, så att en långsam
// nedgång över tid syns som skillnad mellan grannar och inte som vinst.
const BASE = { pixelRatio: 1.25, bloom: true, post: true, shadows: true, truckLights: true, snow: true };
const WARMUP = 60000;
const STEPS = [
  ['bas 1,25', {}],
  ['upplösning 1,0', { pixelRatio: 1.0 }],
  ['bas 1,25', {}],
  ['utan glöd', { bloom: false }],
  ['bas 1,25', {}],
  ['utan skuggor', { shadows: false }],
  ['bas 1,25', {}],
  ['1,0 utan skuggor', { pixelRatio: 1.0, shadows: false }],
  ['bas 1,25', {}],
];

export function runBenchMatrix(view) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;top:40px;transform:translateX(-50%);z-index:10;padding:8px 12px;'
    + 'border-radius:10px;background:rgba(0,0,0,.72);color:#fff;font:600 12px/1.5 ui-monospace,monospace;white-space:pre;pointer-events:none';
  document.body.appendChild(box);
  view.tune({ adaptive: false, ...BASE });
  const results = [];
  let step = 0;
  let times = [];
  let last = 0;
  let phaseStart = performance.now();
  const WARM = 2500;
  const MEASURE = 10000;
  const show = (extra = '') => { box.textContent = results.map((r) => `${r.fps.toFixed(1).padStart(5)} fps  p95 ${r.p95.toFixed(1).padStart(5)} ms  ${r.name}`).join('\n') + extra; };

  function frame(now) {
    if (step >= STEPS.length) return;
    const t = now - phaseStart;
    const warm = step === 0 ? WARMUP : WARM;
    if (t > warm && last) times.push(now - last);
    last = now;
    if (t > warm + MEASURE) {
      const s = [...times].sort((a, b) => a - b);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      results.push({ name: STEPS[step][0], fps: 1000 / avg, p95: s[Math.floor(s.length * 0.95)] });
      try { localStorage.setItem('snosvangen.bench', JSON.stringify({ at: new Date().toISOString(), ua: navigator.userAgent, results })); } catch { /* inget */ }
      step++;
      times = [];
      phaseStart = now;
      if (step < STEPS.length) view.tune({ ...BASE, ...STEPS[step][1] });
      show(step < STEPS.length ? `\nmäter: ${STEPS[step][0]} …` : '\nKLART');
    }
    requestAnimationFrame(frame);
  }
  show(`värmer upp en minut, sedan: ${STEPS[0][0]} …`);
  requestAnimationFrame(frame);
}
