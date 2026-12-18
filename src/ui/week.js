// Veckans skärmar: dagskortet när en dag börjar, verkstaden där man köper
// uppgraderingar mellan dagarna och veckans resultat efter fredag.
import { DAYS, UPGRADES, canBuy, buy, weekResult } from '../game/week.js';

function overlay(root) {
  const el = document.createElement('div');
  el.className = 'summary hidden';
  root.appendChild(el);
  return el;
}

const kr = (n) => `${n.toLocaleString('sv-SE')} kr`;

export function createWeekScreens(root) {
  const card = overlay(root);
  const shop = overlay(root);
  const end = overlay(root);
  let onKey = null;
  addEventListener('keydown', (e) => onKey?.(e));

  function close(el) {
    el.classList.add('hidden');
    onKey = null;
  }

  return {
    // Dagskortet: dag, snöfall och vad plogbilen har. Valfri tangent startar.
    showDay(week, onStart) {
      const day = DAYS[week.day - 1];
      const owned = UPGRADES.filter((u) => week.upgrades.includes(u.id)).map((u) => u.name);
      card.innerHTML = `
        <div class="summary-card panel day-card">
          <div class="summary-when">Dag ${week.day} av ${DAYS.length}</div>
          <h2>${day.name} ${day.prep ?? 'i'} ${day.town}</h2>
          <div class="summary-pct">${day.note}</div>
          <ul class="summary-list">
            <li class="ok">Plogbilen: ${owned.length ? owned.join(', ') : 'som från fabriken'}</li>
            <li class="open">Kassan: ${kr(week.budget)}</li>
          </ul>
          <div class="summary-buttons"><button class="primary" data-act="go">Börja ploga <kbd>valfri tangent</kbd></button></div>
        </div>`;
      card.classList.remove('hidden');
      const go = () => { close(card); onStart(); };
      card.querySelector('[data-act="go"]').onclick = go;
      setTimeout(() => { onKey = () => go(); }, 250);
    },

    // Verkstaden: köp uppgraderingar för dagens lön, sedan nästa dag
    showShop(week, onDone) {
      const render = () => {
        shop.innerHTML = `
          <div class="summary-card panel shop-card">
            <div class="summary-when">Verkstaden</div>
            <h2>Kassan: ${kr(week.budget)}</h2>
            <ul class="shop-list">
              ${UPGRADES.map((u, i) => {
                const owned = week.upgrades.includes(u.id);
                const can = canBuy(week, u.id);
                return `<li class="${owned ? 'owned' : can ? '' : 'poor'}">
                  <div><b>${u.name}</b><span>${u.desc}</span></div>
                  <button data-id="${u.id}" ${owned || !can ? 'disabled' : ''}>${owned ? 'Köpt' : `${kr(u.cost)} <kbd>${i + 1}</kbd>`}</button>
                </li>`;
              }).join('')}
            </ul>
            <div class="summary-buttons"><button class="primary" data-act="next">Till ${DAYS[week.day]?.name ?? 'nästa dag'} <kbd>Enter</kbd></button></div>
          </div>`;
        shop.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { if (buy(week, b.dataset.id)) render(); }; });
        shop.querySelector('[data-act="next"]').onclick = done;
      };
      const done = () => { close(shop); onDone(); };
      render();
      shop.classList.remove('hidden');
      onKey = (e) => {
        if (e.code === 'Enter') done();
        const i = Number(e.key) - 1;
        if (UPGRADES[i] && buy(week, UPGRADES[i].id)) render();
      };
    },

    // Veckans resultat efter fredag
    showEnd(week, onNewWeek) {
      const r = weekResult(week);
      end.innerHTML = `
        <div class="summary-card panel">
          <div class="summary-when">Veckan är slut</div>
          <div class="stars week-stars">${'★'.repeat(r.total)}<span>${'★'.repeat(r.max - r.total)}</span></div>
          <h2>${r.title}</h2>
          <div class="summary-pct">${r.total} av ${r.max} stjärnor · ${kr(week.budget)} kvar i kassan</div>
          <ul class="summary-list">
            ${DAYS.map((d, i) => `<li class="${(week.stars[i] ?? 0) >= 2 ? 'ok' : 'open'}">${d.name}: ${'★'.repeat(week.stars[i] ?? 0) || 'inga stjärnor'}</li>`).join('')}
          </ul>
          <div class="summary-buttons"><button class="primary" data-act="new">Ny vecka <kbd>Enter</kbd></button></div>
        </div>`;
      end.classList.remove('hidden');
      end.querySelector('[data-act="new"]').onclick = onNewWeek;
      onKey = (e) => { if (e.code === 'Enter') onNewWeek(); };
    },
  };
}
