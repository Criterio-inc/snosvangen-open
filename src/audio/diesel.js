// Sexcylindrig diesel för plogbilen, byggd som Vidas motor men tyngre:
//  - tändpulser: ett pulståg med många övertoner, sex tändningar per två varv
//  - ojämn gång: amplituden gungar lite, mest på tomgång
//  - avgaser: bandbrus som grindas av tändningarna
//  - dieselknack: kort ljust brus i tändtakt, tydligast på tomgång
//  - kropp: låg sinus på halva tändfrekvensen
//  - turbo: svag vissling som stiger med varv och gas
// En automatlåda växlar efter farten, så varvet faller vid varje uppväxling.
// Allt går genom mjuk distorsion, en bastopp och ett lågpass som öppnar
// med gas och last.

const GEARS = [0, 2.6, 5.2, 8.2, 11.5, 16]; // m/s där växlarna tar vid
const IDLE = 650;
const RED = 1900;

export function createDiesel(ctx, out, white) {
  const now = ctx.currentTime;
  const noise = () => {
    const n = ctx.createBufferSource();
    n.buffer = white;
    n.loop = true;
    n.start(now, Math.random() * 2);
    return n;
  };

  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 1023) * 2 - 1;
    curve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6);
  }
  shaper.curve = curve;
  shaper.oversample = '2x';
  const body = ctx.createBiquadFilter();
  body.type = 'peaking';
  body.frequency.value = 95;
  body.Q.value = 1;
  body.gain.value = 7;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 500;
  lowpass.Q.value = 0.7;
  const level = ctx.createGain();
  level.gain.value = 0;
  const bus = ctx.createGain();
  bus.gain.value = 0.9;
  bus.connect(shaper).connect(body).connect(lowpass).connect(level).connect(out);

  // Tändpulser: smalare puls än bensinmotorn ger hårdare, knackigare ton
  const N = 48;
  const re = new Float32Array(N + 1);
  const im = new Float32Array(N + 1);
  for (let n = 1; n <= N; n++) im[n] = (Math.sin(n * Math.PI * 0.2) / n) * (n === 3 ? 1.5 : 1);
  const fire = ctx.createOscillator();
  fire.setPeriodicWave(ctx.createPeriodicWave(re, im));
  const fireAm = ctx.createGain();
  fireAm.gain.value = 0.5;
  fire.connect(fireAm).connect(bus);
  const cam = ctx.createOscillator();
  const camDepth = ctx.createGain();
  camDepth.gain.value = 0.15;
  cam.connect(camDepth).connect(fireAm.gain);

  // Avgaser
  const exhFilter = ctx.createBiquadFilter();
  exhFilter.type = 'bandpass';
  exhFilter.frequency.value = 180;
  exhFilter.Q.value = 0.8;
  const exhAm = ctx.createGain();
  exhAm.gain.value = 0.5;
  const exhGate = ctx.createOscillator();
  exhGate.type = 'square';
  const gateDepth = ctx.createGain();
  gateDepth.gain.value = 0.5;
  exhGate.connect(gateDepth).connect(exhAm.gain);
  const exhLevel = ctx.createGain();
  exhLevel.gain.value = 0.4;
  noise().connect(exhFilter).connect(exhAm).connect(exhLevel).connect(bus);

  // Dieselknack: ljust brus i tändtakt, går förbi lågpasset
  const knockFilter = ctx.createBiquadFilter();
  knockFilter.type = 'bandpass';
  knockFilter.frequency.value = 2600;
  knockFilter.Q.value = 1.4;
  const knockAm = ctx.createGain();
  knockAm.gain.value = 0;
  const knockGate = ctx.createOscillator();
  knockGate.type = 'square';
  const knockDepth = ctx.createGain();
  knockDepth.gain.value = 1;
  knockGate.connect(knockDepth).connect(knockAm.gain);
  const knockLevel = ctx.createGain();
  knockLevel.gain.value = 0;
  noise().connect(knockFilter).connect(knockAm).connect(knockLevel).connect(out);

  // Kropp
  const thrum = ctx.createOscillator();
  thrum.type = 'sine';
  const thrumGain = ctx.createGain();
  thrumGain.gain.value = 0.35;
  thrum.connect(thrumGain).connect(bus);

  // Turbovissling
  const turbo = ctx.createOscillator();
  turbo.type = 'sine';
  const turboGain = ctx.createGain();
  turboGain.gain.value = 0;
  turbo.connect(turboGain).connect(out);

  for (const o of [fire, cam, exhGate, knockGate, thrum, turbo]) o.start(now);

  let gear = 1;
  let rpm = IDLE;
  let shiftDip = 0;
  let jitter = 0;

  return {
    get rpm() { return rpm; },
    get gear() { return gear; },
    // speed m/s, throttle -1..1, load 0..1 (snö på bladet), dt sekunder
    update({ speed, throttle, load }, dt) {
      const t = ctx.currentTime;
      const v = Math.abs(speed);
      // Automatlåda med lite hysteres
      while (gear < GEARS.length - 1 && v > GEARS[gear] * 1.02) {
        gear++;
        shiftDip = 0.18;
      }
      while (gear > 1 && v < GEARS[gear - 1] * 0.85) gear--;
      const lo = GEARS[gear - 1];
      const hi = GEARS[gear];
      const inGear = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
      const gas = Math.abs(throttle);
      const target = IDLE + inGear * (RED - IDLE) * 0.85 + gas * 160 + load * 120;
      rpm += (target - rpm) * Math.min(1, dt * 6);
      shiftDip = Math.max(0, shiftDip - dt);
      jitter += ((Math.random() - 0.5) * 0.015 - jitter * 0.6) * Math.min(1, dt * 8);
      const r = rpm * (1 + jitter) * (1 - shiftDip * 0.6);
      const f = r / 20; // sex cylindrar, fyrtakt: tre tändningar per varv
      fire.frequency.setTargetAtTime(f, t, 0.05);
      cam.frequency.setTargetAtTime(f / 6, t, 0.05);
      exhGate.frequency.setTargetAtTime(f, t, 0.05);
      knockGate.frequency.setTargetAtTime(f, t, 0.05);
      thrum.frequency.setTargetAtTime(f / 2, t, 0.05);
      exhFilter.frequency.setTargetAtTime(120 + f * 2.2, t, 0.1);
      const strain = Math.max(0, gas - inGear * 0.5) + load * 0.6; // gas i låg fart eller tung last
      lowpass.frequency.setTargetAtTime(280 + gas * 900 + strain * 500, t, 0.1);
      camDepth.gain.setTargetAtTime(0.2 - gas * 0.12, t, 0.2);
      exhLevel.gain.setTargetAtTime(0.3 + gas * 0.35 + strain * 0.25, t, 0.1);
      knockLevel.gain.setTargetAtTime(0.012 + (1 - gas) * 0.018, t, 0.2);
      const shiftQuiet = shiftDip > 0 ? 0.55 : 1;
      level.gain.setTargetAtTime((0.07 + gas * 0.06 + strain * 0.03) * shiftQuiet, t, 0.08);
      const norm = (r - IDLE) / (RED - IDLE);
      turbo.frequency.setTargetAtTime(1800 + norm * 2600, t, 0.2);
      turboGain.gain.setTargetAtTime(gas * Math.max(0, norm) * 0.01, t, 0.25);
    },
  };
}
