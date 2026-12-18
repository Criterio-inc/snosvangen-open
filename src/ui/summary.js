// Morgonens betyg som en ruta mitt på skärmen: stjärnor, rubrik, vad som
// blev klart, vem som är sur och dagens lön. Spelet pausas medan rutan
// visas; man kan ploga vidare, gå till nästa dag eller börja om dagen.

export function createSummary(root, { onContinue, onRestart, onNext }) {
  const el = document.createElement('div');
  el.className = 'summary hidden';
  root.appendChild(el);
  let open = false;

  function close() {
    el.classList.add('hidden');
    open = false;
    onContinue();
  }

  function next() {
    el.classList.add('hidden');
    open = false;
    onNext();
  }

  addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.code === 'Enter' || e.code === 'Escape') close();
    if (e.code === 'KeyR') onRestart();
    if (e.code === 'KeyN') next();
  });

  return {
    get open() { return open; },
    // extra: { pay: { lines, total }, budget, nextLabel } från veckan
    show(r, extra = {}) {
      const stars = Array.from({ length: 3 }, (_, i) => `<span class="${i < r.stars ? 'on' : ''}">★</span>`).join('');
      const when = r.doneAt ? `Allt klart ${r.doneAt}` : `Orten vaknade ${r.at}`;
      el.innerHTML = `
        <div class="summary-card panel">
          <div class="summary-when">${when}</div>
          <div class="stars">${stars}</div>
          <h2>${r.title}</h2>
          <div class="summary-pct">${Math.round(r.progress * 100)} % av dagens plan</div>
          <ul class="summary-list">
            ${r.doneGoals.map((n) => `<li class="ok">${n}</li>`).join('')}
            ${r.openGoals.map((n) => `<li class="open">${n}</li>`).join('')}
            ${r.blocked.map((n) => `<li class="bad">${n} är igenplogad</li>`).join('')}
            ${r.bus ? `<li class="${r.busOk ? 'ok' : r.bus.includes('fastnade') ? 'bad' : 'open'}">${r.bus}</li>` : ''}
            ${r.carsTotal ? `<li class="${r.carsLeft === r.carsTotal ? 'ok' : 'open'}">${r.carsLeft} av ${r.carsTotal} grannar kom iväg till jobbet</li>` : ''}
          </ul>
          ${extra.pay ? `<div class="pay">
            ${extra.pay.lines.map((l) => `<div><span>${l.label}</span><span>${l.amount} kr</span></div>`).join('')}
            <div class="pay-total"><span>Dagens lön</span><span>${extra.pay.total} kr</span></div>
            <div class="pay-budget"><span>I kassan</span><span>${extra.budget} kr</span></div>
          </div>` : ''}
          <div class="summary-buttons">
            ${extra.nextLabel ? `<button class="primary" data-act="next">${extra.nextLabel} <kbd>N</kbd></button>` : ''}
            <button data-act="continue">Ploga vidare <kbd>Enter</kbd></button>
            <button data-act="restart">Börja om <kbd>R</kbd></button>
          </div>
        </div>`;
      el.querySelector('[data-act="continue"]').onclick = close;
      el.querySelector('[data-act="restart"]').onclick = onRestart;
      el.querySelector('[data-act="next"]')?.addEventListener('click', next);
      el.classList.remove('hidden');
      open = true;
    },
  };
}
