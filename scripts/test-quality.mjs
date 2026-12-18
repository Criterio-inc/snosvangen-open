// Tester för upplösningen som följer bildfrekvensen på mobilen.
import { createAdaptiveScale } from '../src/core/adaptive.js';

// ms: fast bildtid, eller en funktion av upplösningen (grafikbunden telefon)
const run = (s, ms, seconds) => {
  const at = typeof ms === 'function' ? ms : () => ms;
  for (let t = 0; t < seconds * 1000;) {
    const f = at(s.scale);
    s.update(f);
    t += f;
  }
  return s.scale;
};
// Bildtiden växer med antalet bildpunkter, men skärmen ger högst 60 bilder
const gpu = (msAtFull) => (scale) => Math.max(16.7, msAtFull * (scale / 1.6) ** 2);

export function qualityTests(check) {
  {
    const s = createAdaptiveScale({ start: 1.6, min: 0.85, max: 1.6 });
    check('Kvalitet: 60 fps behåller full upplösning', run(s, 16.7, 10) === 1.6);
  }
  {
    const s = createAdaptiveScale({ start: 1.6, min: 0.85, max: 1.6 });
    const low = run(s, gpu(30), 6);
    check('Kvalitet: 33 fps sänker upplösningen', low < 1.6 && low >= 0.85, low);
    const heavy = createAdaptiveScale({ start: 1.6, min: 0.85, max: 1.6 });
    check('Kvalitet: sänker aldrig under golvet', run(heavy, gpu(120), 60) === 0.85);
    const back = run(s, 10, 30);
    check('Kvalitet: lätt bild höjer igen, aldrig över taket', back > 0.85 && back <= 1.6, back);
  }
  {
    // Skärmen ger högst 60 bilder: efter en tung stund ska upplösningen
    // krypa tillbaka till taket när det går jämnt i 60 igen
    const s = createAdaptiveScale({ start: 1.6, min: 0.85, max: 1.6 });
    run(s, gpu(40), 5);
    const dropped = s.scale;
    const after = run(s, 16.7, 120);
    check('Kvalitet: åter till full upplösning vid jämna 60 fps', dropped < 1.6 && after === 1.6, `${dropped} → ${after}`);
  }
  {
    // Grafikbunden telefon som klarar ungefär 1,3: får inte pendla varannan sekund
    const s = createAdaptiveScale({ start: 1.6, min: 0.85, max: 1.6 });
    const at = gpu(26);
    let changes = 0;
    for (let t = 0; t < 120000;) {
      const ms = at(s.scale);
      if (s.update(ms) !== null) changes++;
      t += ms;
    }
    check('Kvalitet: hittar en nivå som håller utan att pendla ofta', changes < 20 && s.scale <= 1.45, `${changes} ändringar, ${s.scale}`);
  }
  {
    // Telefon där något annat än upplösningen bromsar (Pärs iPhone, 45 fps
    // vid alla upplösningar): sänkningen ska tas tillbaka, inte gå mot golvet
    const s = createAdaptiveScale({ start: 1.6, min: 0.85, max: 1.6 });
    let lowest = 1.6;
    for (let t = 0; t < 120000; t += 22) { s.update(22); lowest = Math.min(lowest, s.scale); }
    check('Kvalitet: sänkning utan vinst tas tillbaka', s.scale === 1.6 && lowest >= 1.3, `nu ${s.scale}, lägst ${lowest}`);
  }
  {
    // 120 Hz-skärm: 40 fps (25 ms) ända tills bildtiden går under 16,7 ms,
    // som på iPhonen där 1,25 räcker men 1,35 inte gör det
    const s = createAdaptiveScale({ start: 1.6, min: 0.85, max: 1.6 });
    const steps = (scale) => (scale > 1.3 ? 25 : 16.7);
    const final = run(s, steps, 30);
    check('Kvalitet: hittar ner till en upplösning som ger 60 trots trappsteg', final <= 1.3 && final >= 1.2, final);
  }
  {
    const s = createAdaptiveScale({ start: 1.2, min: 0.85, max: 1.6 });
    check('Kvalitet: enstaka paus (flikbyte) påverkar inte', s.update(5000) === null && s.scale === 1.2);
  }
  {
    // Gränsfall: bilder på 17 ms ska varken sänka eller höja, ingen pendling
    const s = createAdaptiveScale({ start: 1.6, min: 0.85, max: 1.6 });
    let changes = 0;
    for (let t = 0; t < 60000; t += 17) if (s.update(17) !== null) changes++;
    check('Kvalitet: stabil bildfrekvens ger ingen pendling', changes === 0);
  }
}
