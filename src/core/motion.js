// What a figure should do over one turn of the handle. Every move becomes a few key places [handle angle, value],
// joined by half cosine waves (harmonic motion). Lifts are in mm, and turns are in degrees, plus is to the right.
const RAD = Math.PI / 180, wrap = (d) => ((d % 360) + 360) % 360;
export const KIND = { bob: "lift", jump: "lift", lift: "lift", sway: "turn", nod: "turn", turn: "turn", spin: "spin" };

export function keys(m) {
  const out = [];
  if (m.do === "bob") for (let i = 0; i < m.times; i++) out.push([m.start + (i * 360) / m.times, 0], [m.start + ((i + 0.5) * 360) / m.times, m.by]);
  else if (m.do === "sway") for (let i = 0; i < m.times; i++) out.push([m.start + (i * 360) / m.times, -m.by], [m.start + ((i + 0.5) * 360) / m.times, m.by]);
  else if (m.do === "jump" || m.do === "nod") {
    const each = (m.end - m.start) / m.times, rise = (each - m.hold) / 2;
    for (let i = 0; i < m.times; i++) { const s = m.start + i * each; out.push([s, 0], [s + rise, m.by]); if (m.hold > 0) out.push([s + rise + m.hold, m.by]); }
    if (m.end - m.start < 359.99) out.push([m.end, 0]);
  } else out.push(...m.steps);
  return out.map(([a, v]) => [wrap(a), v]).sort((p, q) => p[0] - q[0]);
}
// Returns angle -> [value, slope, bend], all per radian of the handle.
export function motion(m) {
  const k = keys(m), n = k.length;
  return (deg) => {
    const a = wrap(deg); let i = n - 1; while (i >= 0 && k[i][0] > a) i--; if (i < 0) i = n - 1;
    const [a0, v0] = k[i], [a1, v1] = k[(i + 1) % n], span = wrap(a1 - a0) || 360, t = wrap(a - a0) / span, w = Math.PI / (span * RAD), h = (v1 - v0) / 2;
    return [v0 + h * (1 - Math.cos(Math.PI * t)), h * w * Math.sin(Math.PI * t), h * w * w * Math.cos(Math.PI * t)];
  };
}
export function range(m) { const v = keys(m).map((k) => k[1]); return [Math.min(...v), Math.max(...v)]; }
