// Dagens klocka. Dagen börjar 05:00 i blå timmen och orten vaknar 07:30.
// Klockan är mjuk: när orten vaknat fortsätter tiden långsamt och dagen
// betygsätts, men den tar aldrig slut med ett misslyckande.

export const DAY = {
  start: 5 * 60, // minuter efter midnatt
  wake: 7 * 60 + 30,
  realSeconds: 8 * 60, // speltid från start till att orten vaknar
  overtimeRate: 0.25, // klockans fart efter uppvaknandet, relativt före
};

// Klockslag i minuter efter t sekunders speltid
export function minutesAt(t) {
  const span = DAY.wake - DAY.start;
  const rate = span / DAY.realSeconds;
  if (t <= DAY.realSeconds) return DAY.start + Math.max(0, t) * rate;
  return DAY.wake + (t - DAY.realSeconds) * rate * DAY.overtimeRate;
}

// Ljusets läge 0..1: 0 är blå timmen (stilprov A2), 1 är första solen (A3)
export function lightAt(t) {
  const x = Math.min(1, Math.max(0, t / DAY.realSeconds));
  const k = (x - 0.25) / 0.65; // mörkt en stund, sedan gryning, sol före uppvaknandet
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
}

export function formatClock(minutes) {
  const m = Math.floor(minutes) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function hasWoken(t) {
  return t >= DAY.realSeconds;
}
