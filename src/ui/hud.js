// Gränssnittet ovanpå spelet: klockan, dagens plan med delmål, korta
// meddelanden och tangenthjälp de första sekunderna. Skriver bara till DOM
// när något ändras.
import { formatClock } from '../game/clock.js';
import { BUS_ROUTE } from '../game/level.js';

export function createHud(root, game) {
  root.innerHTML = `
    <div class="plan panel">
      <div class="plan-head">Dagens plan</div>
      <ul class="goals">${game.goals.map((g) => `
        <li data-id="${g.id}"><span class="check"></span><span class="name">${g.name}${g.lanes.length ? `<span class="lanes">${g.lanes.map((l) => `<b data-lane="${l.id}" title="${l.name}">${l.id === 'ost' ? '↑' : '↓'}</b>`).join('')}</span>` : ''}</span><span class="bar"><i></i></span></li>`).join('')}
      </ul>
      <div class="total"><span class="bar"><i></i></span><span class="pct">0 %</span></div>
    </div>
    <div class="clock panel"><span class="time">05:00</span><span class="town">${game.dayName ? `${game.dayName} · ` : ''}${game.town}</span></div>
    <div class="toasts"></div>
    <div class="hints panel">
      <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> kör</span>
      <span><kbd>Q</kbd><kbd>E</kbd> vinkla bladet</span>
      <span><kbd>mellanslag</kbd> lyft bladet</span>
      <span><kbd>C</kbd> kamera</span>
      <span><kbd>M</kbd> karta</span>
    </div>`;
  const time = root.querySelector('.time');
  const rows = new Map([...root.querySelectorAll('.goals li')].map((li) => [li.dataset.id, li]));
  const totalBar = root.querySelector('.total i');
  const pct = root.querySelector('.pct');
  const toasts = root.querySelector('.toasts');
  const hints = root.querySelector('.hints');
  let shownTime = '';
  let shownPct = -1;
  const shownGoal = new Map();
  let drivenFor = 0;

  function toast(text, kind = '') {
    const el = document.createElement('div');
    el.className = `toast panel ${kind}`;
    el.textContent = text;
    toasts.appendChild(el);
    setTimeout(() => el.classList.add('out'), 3200);
    setTimeout(() => el.remove(), 3800);
  }

  game.events.on('goalDone', (g) => {
    rows.get(g.id)?.classList.add('done', 'flash');
    setTimeout(() => rows.get(g.id)?.classList.remove('flash'), 1200);
    toast(`${g.name} är klar`, 'good');
  });
  game.events.on('laneDone', ({ goal, lane }) => {
    rows.get(goal.id)?.querySelector(`[data-lane="${lane.id}"]`)?.classList.add('done');
    if (!goal.done) toast(`${goal.name} ${lane.name} klar. Vänd och ta andra sidan!`);
  });
  game.events.on('allDone', () => toast('Hela planen är klar. Snyggt plogat!', 'good'));
  game.events.on('drivewayBlocked', (d) => toast(`Hoppsan, vallen hamnade i ${d.name.toLowerCase()}`, 'bad'));
  game.events.on('drivewayCleared', (d) => toast(`${d.name} är fri igen`));
  game.events.on('woken', () => toast('Orten vaknar'));
  game.events.on('busComing', () => toast(`Bussen går från depån. ${BUS_ROUTE?.hint ?? ''}`.trim()));
  game.events.on('busBlocked', () => toast('Bussen tutar bakom dig'));
  game.events.on('busStuck', () => toast('Bussen har fastnat i snön', 'bad'));
  game.events.on('busArrived', (b) => toast(b.late ? 'Bussen kom fram, men sent' : 'Bussen kom i tid till busskuren', b.late ? '' : 'good'));
  game.events.on('carLeaving', (c) => toast(`${c.owner} åker till jobbet. Tack för fri uppfart!`, 'good'));
  game.events.on('carWaiting', (c) => toast(`${c.owner} kommer inte ut, uppfarten är igenplogad`, 'bad'));

  return {
    toast,
    update(game, dt = 1 / 60) {
      const text = formatClock(game.minutes);
      if (text !== shownTime) {
        time.textContent = text;
        shownTime = text;
      }
      for (const g of game.goals) {
        const p = Math.round(g.progress * 100);
        if (shownGoal.get(g.id) !== p) {
          rows.get(g.id).querySelector('.bar i').style.width = `${p}%`;
          shownGoal.set(g.id, p);
        }
      }
      const total = Math.round(game.progress * 100);
      if (total !== shownPct) {
        totalBar.style.width = `${total}%`;
        pct.textContent = `${total} %`;
        shownPct = total;
      }
      // Tangenthjälpen tonar bort när man kört en stund
      if (Math.abs(game.truck.speed) > 1) drivenFor += dt;
      hints.classList.toggle('gone', drivenFor > 12);
    },
  };
}
