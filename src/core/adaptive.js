// Upplösning som följer bildfrekvensen. Går bilderna för långsamt sänks
// upplösningen ett snäpp. Skärmen ger högst 60 bilder i sekunden, så ett
// överskott syns aldrig; går det jämnt i 60 en stund provar vi i stället att
// höja ett halvt snäpp, men väntar längre efter en sänkning så att det inte
// pendlar. Skärmen visar 60 eller 40 bilder och inget mittemellan, så ett
// litet steg ger ofta ingen synlig vinst; därför får upplösningen sänkas upp
// till tre steg i rad innan vi bedömer om det hjälpte. Hjälper det inte
// (något annat än upplösningen bromsar) går den tillbaka till där serien
// började, och nya sänkningar väntar en stund. Ren logik utan grafik.

export function createAdaptiveScale({ start, min, max, step = 0.1, slowMs = 19, smoothMs = 17.6, window = 1.5, cooldown = 20, blocked = 30 }) {
  let scale = start;
  let sum = 0;
  let count = 0;
  let elapsed = 0;
  let calm = 0; // sekunder sedan senaste ändringen
  let wait = 0; // sekunder att vänta innan höjning efter en sänkning
  let check = null; // { from, avg, steps } under en serie sänkningar: hjälpte de?
  let noDrop = 0; // sekunder kvar då sänkning inte provas
  let ceiling = Infinity; // en upplösning som visat sig för tung, spärrad en stund
  let ceilingLeft = 0;

  return {
    get scale() { return scale; },
    // frameMs: tiden för senaste bilden. Returnerar ny skala eller null.
    update(frameMs) {
      if (!(frameMs > 0) || frameMs > 250) return null; // flikbyte, paus
      sum += frameMs;
      count++;
      elapsed += frameMs / 1000;
      calm += frameMs / 1000;
      noDrop = Math.max(0, noDrop - frameMs / 1000);
      ceilingLeft = Math.max(0, ceilingLeft - frameMs / 1000);
      if (ceilingLeft === 0) ceiling = Infinity;
      if (elapsed < window) return null;
      const avg = sum / count;
      sum = count = elapsed = 0;
      let next = scale;
      if (check) {
        const { from, avg: before, steps } = check;
        if (avg <= before * 0.92) {
          // Det hjälpte: behåll, och höj inte tillbaka till den tunga nivån på en minut
          check = null;
          ceiling = from;
          ceilingLeft = 60;
        }
        else if (steps < 3 && scale > min) {
          // Ingen vinst än: ett steg till i samma serie
          scale = +Math.max(min, scale - step).toFixed(3);
          check = { from, avg: before, steps: steps + 1 };
          calm = 0;
          return scale;
        } else {
          // Ingen vinst efter tre steg: tillbaka dit serien började
          check = null;
          noDrop = blocked;
          wait = 0;
          scale = from;
          calm = 0;
          return scale;
        }
      }
      if (avg > slowMs && scale > min && noDrop === 0) {
        next = Math.max(min, scale - step);
        wait = cooldown;
        check = { from: scale, avg, steps: 1 };
      } else if (avg < smoothMs && scale < max && calm > window * 4 + wait && scale + step / 2 < ceiling - 1e-6) {
        next = Math.min(max, scale + step / 2);
        wait = 0;
      }
      if (next === scale) return null;
      scale = +next.toFixed(3);
      calm = 0;
      return scale;
    },
  };
}
