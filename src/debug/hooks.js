// Debugkrokar på window.SNO, bara i dev. Behövs för att Claude ska kunna
// verifiera i den dolda förhandsvisningen, där requestAnimationFrame pausas.
//
//   SNO.drive(n, input)  stega n fasta steg med givna kontroller och rita
//   SNO.hold(input)      kör med fasta kontroller i den vanliga loopen (null släpper)
//   SNO.camera('fagel')  byt kamera: bak, hytt eller fagel
//   SNO.state()          en sammanfattning av spelets tillstånd
//   SNO.setTime('06:45') hoppa till ett klockslag (ändrar ljuset)
//   SNO.teleport(x, z, heading)  flytta plogbilen
//   SNO.controls()       vad tangentbord och pekkontroller ger just nu
import { DAY, minutesAt } from '../game/clock.js';
import { STEP } from '../core/loop.js';
import { tickGame } from '../game/state.js';

export function installHooks({ game, view, hud, loop, input, startDay = () => {} }) {
  // Debugstyrning hoppar över dagskortet
  const skipIntro = () => {
    startDay();
    document.getElementById('splash')?.remove();
    document.querySelector('.day-card')?.closest('.summary')?.classList.add('hidden');
  };
  window.SNO = {
    game,
    view,
    ready: true,
    drive(n = 1, controls = {}) {
      skipIntro();
      for (let i = 0; i < n; i++) tickGame(game, STEP, controls);
      for (let i = 0; i < 3; i++) view.render(game, 1); // låt kamera och effekter hinna ikapp
      hud.update(game);
      return this.state();
    },
    controls() {
      return { ...input.read() };
    },
    // Stega n steg med det som tangentbord och pekkontroller ger
    driveInput(n = 1) {
      skipIntro();
      for (let i = 0; i < n; i++) tickGame(game, STEP, input.read());
      for (let i = 0; i < 3; i++) view.render(game, 1);
      return this.state();
    },
    camera(mode) {
      return view.setCamera(mode);
    },
    hold(controls) {
      skipIntro();
      input.hold(controls);
      return this.state();
    },
    state() {
      const t = game.truck;
      return {
        t: +game.t.toFixed(2),
        clock: +game.minutes.toFixed(1),
        light: +game.light.toFixed(3),
        truck: { x: +t.x.toFixed(2), z: +t.z.toFixed(2), heading: +t.heading.toFixed(3), speed: +t.speed.toFixed(2), load: +t.load.toFixed(2), bladeDown: t.bladeDown },
        progress: +game.progress.toFixed(3),
        goals: Object.fromEntries(game.goals.map((g) => [g.id, +g.progress.toFixed(2)])),
        blocked: game.driveways.filter((d) => d.blocked).map((d) => d.id),
        steps: loop.steps,
        ...view.info(),
      };
    },
    setTime(hhmm) {
      const [h, m] = hhmm.split(':').map(Number);
      const target = h * 60 + m;
      // Klockan är monoton, så binärsök speltiden som ger klockslaget
      let lo = 0;
      let hi = DAY.realSeconds * 4;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (minutesAt(mid) < target) lo = mid; else hi = mid;
      }
      game.t = lo;
      return this.drive(1);
    },
    teleport(x, z, heading = game.truck.heading) {
      Object.assign(game.truck, { x, z, heading, speed: 0, prevX: x, prevZ: z, prevHeading: heading });
      return this.drive(1);
    },
  };
}
