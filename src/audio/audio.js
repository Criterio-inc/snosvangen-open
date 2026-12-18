// Ljudet görs i koden med WebAudio: dieselmotor, bladets skrap mot asfalten,
// snöns brus, tryckluftsbromsar, backvarnare, ett pling när ett delmål
// blir klart och en duns vid krock.
import { createDiesel } from './diesel.js';
// Webbläsare tillåter ljud först efter en knapptryckning, så unlock()
// anropas vid första input.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engine = null;
  let scrape = null;
  let noise = null;
  let beeper = null;
  let beepGain = null;
  let movedFast = false;
  let lastTime = 0;

  function noiseBuffer() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function build() {
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);

    // Dieselmotorn byggs i diesel.js
    noise = noiseBuffer();
    engine = createDiesel(ctx, master, noise);

    // Backvarnare: pip pip när plogbilen backar
    beeper = ctx.createOscillator();
    beeper.type = 'square';
    beeper.frequency.value = 1040;
    const beepFilter = ctx.createBiquadFilter();
    beepFilter.type = 'lowpass';
    beepFilter.frequency.value = 2400;
    beepGain = ctx.createGain();
    beepGain.gain.value = 0;
    beeper.connect(beepFilter).connect(beepGain).connect(master);
    beeper.start();

    // Skrap och snöbrus: filtrerat brus
    const make = (type, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(master);
      src.start();
      return g;
    };
    scrape = { metal: make('bandpass', 1900, 3), snow: make('lowpass', 700, 0.7) };
  }

  function hiss() {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    src.connect(hp).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + 0.8);
  }

  return {
    unlock() {
      if (!ctx) {
        ctx = new AudioContext();
        build();
      }
      return ctx.resume();
    },
    get ready() { return !!ctx && ctx.state === 'running'; },

    // Anropas varje bild med plogbilens läge
    update(truck, throttle) {
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const dt = lastTime ? Math.min(0.1, t - lastTime) : 0;
      lastTime = t;
      const load = Math.min(1, truck.load / 2.5);
      engine.update({ speed: truck.speed, throttle, load }, dt);
      // Tryckluftsbromsarna pyser när bilen stannar
      if (Math.abs(truck.speed) > 1.5) movedFast = true;
      if (movedFast && Math.abs(truck.speed) < 0.15) {
        hiss();
        movedFast = false;
      }
      // Backvarnaren: halv sekund på, halv av
      const backing = truck.speed < -0.2;
      beepGain.gain.setTargetAtTime(backing && (t % 1) < 0.5 ? 0.035 : 0, t, 0.01);
      const plowing = truck.bladeDown && truck.speed > 0.3;
      const metal = plowing ? Math.min(0.12, 0.02 + truck.speed * 0.008) : 0;
      scrape.metal.gain.setTargetAtTime(metal, t, 0.06);
      scrape.snow.gain.setTargetAtTime(Math.min(0.45, truck.plowRate * 0.05 + truck.spillRate * 0.08), t, 0.08);
    },

    // Klockspel med två deltoner, som en liten belöning
    chime() {
      if (!ctx) return;
      const t = ctx.currentTime;
      for (const [freq, delay] of [[880, 0], [1318.5, 0.12], [1760, 0.24]]) {
        for (const mult of [1, 2.76]) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.frequency.value = freq * mult;
          g.gain.setValueAtTime(0, t + delay);
          g.gain.linearRampToValueAtTime(mult === 1 ? 0.16 : 0.04, t + delay + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 1.4);
          o.connect(g).connect(master);
          o.start(t + delay);
          o.stop(t + delay + 1.5);
        }
      }
    },

    // Busstuta: två toner samtidigt, kort och lite sur
    honk() {
      if (!ctx) return;
      const t = ctx.currentTime;
      for (const freq of [349, 440]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const f = ctx.createBiquadFilter();
        o.type = 'square';
        o.frequency.value = freq;
        f.type = 'lowpass';
        f.frequency.value = 1400;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.06, t + 0.02);
        g.gain.setValueAtTime(0.06, t + 0.45);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        o.connect(f).connect(g).connect(master);
        o.start(t);
        o.stop(t + 0.65);
      }
    },

    bump(strength) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(90, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
      g.gain.setValueAtTime(Math.min(0.5, strength * 0.06), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.4);
    },
  };
}
