// Fast tidssteg för simuleringen, skilt från ritandet. advance() är ren och
// kan köras i node: den stegar simuleringen och anropar render med alpha
// (0..1) mellan förra och nuvarande steg, för mjuk interpolering.

export const STEP = 1 / 60;
export const MAX_STEPS_PER_FRAME = 8;

export function createLoop({ update, render = () => {}, step = STEP, maxSteps = MAX_STEPS_PER_FRAME }) {
  let acc = 0;
  let steps = 0;
  let raf = 0;
  let last = 0;

  function advance(dt) {
    acc += Math.min(Math.max(dt, 0), step * maxSteps);
    let n = 0;
    while (acc >= step && n < maxSteps) {
      update(step);
      acc -= step;
      n++;
    }
    if (n === maxSteps) acc = Math.min(acc, step);
    steps += n;
    render(acc / step);
    return n;
  }

  function frame(now) {
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    advance(dt);
    raf = requestAnimationFrame(frame);
  }

  return {
    advance,
    get steps() { return steps; },
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
}
