// The tune as the teeth of a music box: 16 to a turn of the handle, and 32 notes last two turns.
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const TEETH = 16;
export function notes(tune) {
  const all = tune.split(/\s+/).filter((c) => /^([A-Ga-g]|-)$/.test(c)), long = all.length >= 2 * TEETH ? 2 * TEETH : TEETH, l = all.slice(0, long); while (l.length < long) l.push("-");
  return l.map((c) => (c === "-" ? null : 523.25 * 2 ** ((STEP[c.toUpperCase()] + (c === c.toLowerCase() ? 12 : 0)) / 12)));
}
// Which teeth the handle passed on its way, in that order. Turning back plays it backwards.
export function passed(from, to, most = 4) {
  const a = Math.floor((from * TEETH) / 360), b = Math.floor((to * TEETH) / 360), out = [];
  if (b > a) for (let k = Math.max(a + 1, b - most + 1); k <= b; k++) out.push(k); else for (let k = Math.min(a, b + most); k > b; k--) out.push(k);
  return out;
}
// What a tooth plays: its note, and a soft one an octave lower on every fourth.
export const tooth = (tune, k) => { const n = tune.length, i = ((k % n) + n) % n, high = tune[i]; return { high, low: i % 4 === 0 && high ? high / 2 : null }; };
