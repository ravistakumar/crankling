// Every sound is made here from plain waves and noise. There are no audio files.
let ctx = null, out = null, creak = null, muted = false;
export const isMuted = () => muted;
export function mute(v) { muted = v; if (out) out.gain.value = v ? 0 : 0.8; }
let noise = null;
export function wake() {
  if (!ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -12; out.connect(soft).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // The creak: a slow saw wave, like wood that sticks and slips, through two wooden resonances.
    const saw = ctx.createOscillator(), g = ctx.createGain(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(); saw.type = "sawtooth"; saw.frequency.value = 30; a.type = b.type = "bandpass"; a.frequency.value = 620; a.Q.value = 9; b.frequency.value = 1150; b.Q.value = 12; g.gain.value = 0; saw.connect(a).connect(g); saw.connect(b).connect(g); g.connect(out); saw.start(); creak = { saw, g, a };
  }
  if (ctx.state === "suspended") ctx.resume();
}
export function turning(speed, load) { // degrees a second, and 0 to 1 for how hard the cams push right now
  if (!creak) return; const v = Math.min(1, Math.abs(speed) / 360), t = ctx.currentTime; creak.saw.frequency.setTargetAtTime(14 + v * 60, t, 0.05); creak.a.frequency.setTargetAtTime(480 + load * 420, t, 0.06); creak.g.gain.setTargetAtTime(v < 0.02 ? 0 : 0.05 + 0.16 * load * Math.min(1, v * 4), t, 0.05);
}
export function tick(strong) {
  if (!ctx) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = "bandpass"; f.frequency.value = strong ? 950 : 1900; f.Q.value = 6; g.gain.setValueAtTime(strong ? 0.8 : 0.28, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (strong ? 0.07 : 0.035)); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.8, 0.09);
}
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const notes = (tune) => { const l = tune.split(/\s+/).filter((c) => /^([A-Ga-g]|-)$/.test(c)).slice(0, 16); while (l.length < 16) l.push("-"); return l.map((c) => (c === "-" ? null : 523.25 * 2 ** ((STEP[c.toUpperCase()] + (c === c.toLowerCase() ? 12 : 0)) / 12))); };
export function pluck(f) { // one tooth of a tiny music box
  if (!ctx || !f) return; const t = ctx.currentTime; for (const [k, loud, long] of [[1, 0.2, 0.9], [2.76, 0.05, 0.25], [5.4, 0.02, 0.12]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long); }
}
