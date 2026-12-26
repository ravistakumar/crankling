// The machine as a list of flat coloured shapes, painted from back to front. The page paints it on a canvas and the
// command line paints it into a PNG. The view is oblique, as in old engineering books: the front stays true, and depth goes up to the right.
import { strokes } from "./shape.js";
import { CARD, GRIP, PIN, ROD, STRAW } from "./design.js";
import { STEPS } from "./check.js";

const RAD = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t;
export function shade(hex, f) { return `#${[1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(Math.max(0, Math.min(255, f < 1 ? v * f : v + (255 - v) * (f - 1)))).toString(16).padStart(2, "0"); }).join("")}`; }
export const KRAFT = "#c99a5f";
export const PAPER = "#fffaf0";
export const INK = "#2b1d14";
export const at = (list, turn) => { const k = ((((turn / 360) * STEPS) % STEPS) + STEPS) % STEPS, i = Math.floor(k) % STEPS, f = k - Math.floor(k); return list[i] * (1 - f) + list[(i + 1) % STEPS] * f; };
export const angleAt = (w, s, turn) => (w.kind === "spin" ? w.side * w.turns * turn : at(s.angle, turn));

export function look(report, turn, { open = 0, inside = open, tilt = open } = {}) {
  const m = report.machine, { W, D } = m, H = W / 2, kx = mix(0.36, 0.52, tilt), ky = mix(0.2, 0.3, tilt), P = (x, y, z) => [x + y * kx, -z - y * ky], out = [];
  const fill = (p, f, a = 1) => out.push({ p, f, a }), line = (pts, s, w, a = 1, closed = false) => out.push({ p: [pts], s, w, a, closed });
  const quad = (...c) => [c.map((q) => P(...q))], box = m.recipe.box, side = shade(box, 0.72), top = shade(KRAFT, 1.12), kraft = KRAFT, dark = shade(KRAFT, 0.62);
  const block = (x0, x1, y0, y1, z0, z1, c) => { fill(quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]), shade(c, 0.72)); fill(quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]), shade(c, 1.18)); fill(quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]), c); };
  const ring = (cx, cy, cz, r, n = 24) => Array.from({ length: n }, (_, i) => P(cx, cy + r * Math.cos((i * 2 * Math.PI) / n), cz + r * Math.sin((i * 2 * Math.PI) / n)));
  const flat = (cx, cy, cz, r, n = 32) => Array.from({ length: n }, (_, i) => P(cx + r * Math.cos((i * 2 * Math.PI) / n), cy + r * Math.sin((i * 2 * Math.PI) / n), cz));

  // The table's shadow, and the box: floor, back and left side.
  fill([[P(-H - 6, -D + 6, m.table), P(H + 46, -D + 6, m.table), P(H + 60, D + 10, m.table), P(-H, D + 10, m.table)]], "#000000", 0.16);
  fill(quad([-H, D, m.floor], [H, D, m.floor], [H, D, -m.lid], [-H, D, -m.lid]), shade(KRAFT, 0.8)); fill(quad([-H, -D, m.floor], [-H, D, m.floor], [-H, D, -m.lid], [-H, -D, -m.lid]), shade(KRAFT, 0.68)); fill(quad([-H, -D, m.floor], [H, -D, m.floor], [H, D, m.floor], [-H, D, m.floor]), shade(KRAFT, 0.92));
  const shaft = (from, to) => { fill(quad([from, 0, m.shaft - ROD], [to, 0, m.shaft - ROD], [to, 0, m.shaft + ROD], [from, 0, m.shaft + ROD]), "#e8c98f"); line([P(from, 0, m.shaft - ROD * 0.6), P(to, 0, m.shaft - ROD * 0.6)], "#a87b42", 0.7); };
  const rod = (x, z0, z1) => { fill(quad([x - ROD, 0, z0], [x + ROD, 0, z0], [x + ROD, 0, z1], [x - ROD, 0, z1]), "#e8c98f"); line([P(x + ROD * 0.6, 0, z0), P(x + ROD * 0.6, 0, z1)], "#a87b42", 0.7); };
  const straw = (x, z0, z1) => { fill(quad([x - STRAW, 0, z0], [x + STRAW, 0, z0], [x + STRAW, 0, z1], [x - STRAW, 0, z1]), "#fffaf0"); for (let z = z0 + 1; z < z1 - 3; z += 6) fill(quad([x - STRAW, 0, z], [x + STRAW, 0, z + 2], [x + STRAW, 0, z + 4.6], [x - STRAW, 0, z + 2.6]), "#d8432f"); line([P(x - STRAW, 0, z0), P(x - STRAW, 0, z1)], "#8a6a4a", 0.5); line([P(x + STRAW, 0, z0), P(x + STRAW, 0, z1)], "#8a6a4a", 0.5); };
  const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), wheel = (pts, x, color) => {
    const t = pts.map(([u, v]) => [u * c + v * s, m.shaft + v * c - u * s]), face = (dx) => t.map(([y, z]) => P(x + dx, y, z));
    for (let dx = -CARD; dx < CARD; dx += 1) fill([face(dx)], shade(KRAFT, dx === 0 ? 0.45 : 0.6)); fill([face(CARD)], color); line(face(CARD), dark, 0.8, 1, true); return t;
  };
  shaft(-H, H);
  const drive = m.works.map((w, i) => ({ w, s: report.sim[i], x: w.kind === "spin" ? w.wheelX : w.rod })).sort((a, b) => a.x - b.x);
  const stuck = new Set(report.details.map((p) => p.who)); // what goes wrong is drawn in red
  if (inside > 0.001) for (const { w, s: q, x } of drive) {
    const card = stuck.has(w.name) ? "#e2553f" : shade(KRAFT, 1.25);
    const z = m.shaft + at(q.lift, turn), lowest = z;
    if (w.kind === "spin") { const pts = Array.from({ length: 48 }, (_, i) => [w.wheel * Math.sin(i * 7.5 * RAD), w.wheel * Math.cos(i * 7.5 * RAD)]); wheel(pts, x, card); fill([ring(x + CARD, 0, m.shaft, 7)], shade(KRAFT, 0.85)); line([P(x + CARD, 0, m.shaft), P(x + CARD, s * w.wheel * 0.9, m.shaft + c * w.wheel * 0.9)], "#d8432f", 1.4); }
    else { wheel(w.cam.points.filter((_, i) => i % 2 === 0), x, card); fill([ring(x + CARD, 0, m.shaft, 7)], shade(KRAFT, 0.85)); line([P(x + CARD, 0, m.shaft), P(x + CARD, s * w.cam.base * 0.8, m.shaft + c * w.cam.base * 0.8)], "#d8432f", 1.4); }
    shaft(x + CARD, H);
    if (w.kind === "spin") { for (let k = 0; k <= 4; k++) fill([flat(w.rod, 0, lowest + (k * 2 * CARD) / 4, w.disc)], k === 4 ? shade(KRAFT, 1.18) : shade(KRAFT, 0.72)); const g = angleAt(w, q, turn) * RAD, r = w.disc * 0.86; line([P(w.rod, 0, lowest + 2 * CARD), P(w.rod + r * Math.cos(g), -r * Math.sin(g), lowest + 2 * CARD)], "#d8432f", 1.4); }
    else { const p = w.plate.wide / 2; block(w.rod - p, w.rod + p, -w.plate.front, w.plate.back, lowest, lowest + CARD, shade(KRAFT, 1.05)); for (let k = 0; k < w.coins; k++) for (const [dz, col] of [[0, "#8d97a0"], [1.8, "#d3dae0"]]) fill([flat(w.rod, k % 2 ? 15 : -15, lowest + CARD + dz + Math.floor(k / 2) * 2, 10.5)], col); }
    rod(w.rod, lowest + CARD, -m.lid); straw(w.rod, w.straw.low, -m.lid);
  }
  fill(quad([H, -D, m.table], [H, D, m.table], [H, D, m.floor], [H, -D, m.floor]), shade(KRAFT, 0.7));
  // Right side: see-through once the box is open. Then the front edges.
  const wall = quad([H, -D, m.table], [H, D, m.table], [H, D, 0], [H, -D, 0]); if (inside < 0.999) fill(wall, side, 1 - inside); if (inside > 0.01) { fill(wall, "#fff6e0", 0.2 * inside); line(wall[0], PAPER, 1.1, 0.9 * inside, true); }
  fill([ring(H, 0, m.shaft, STRAW + 0.6)], PAPER); fill([ring(H, 0, m.shaft, STRAW - 0.8)], INK);
  const edge = (x0, x1, z0, z1) => { fill(quad([x0, -D, z0], [x1, -D, z0], [x1, -D, z1], [x0, -D, z1]), shade(KRAFT, 1.08)); const long = x1 - x0 > z1 - z0, n = Math.floor((long ? x1 - x0 : z1 - z0) / 4), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, o = i % 2 ? 0.75 : 0.25; pts.push(long ? P(mix(x0, x1, t), -D, mix(z0, z1, o)) : P(mix(x0, x1, o), -D, mix(z0, z1, t))); } line(pts, shade(KRAFT, 0.6), 0.6); };
  edge(-H - CARD, -H, m.table, -m.lid); edge(H, H + CARD, m.table, -m.lid); edge(-H - CARD, H + CARD, m.table, m.floor);
  // The paper curtain with the title. It rolls up to show the works.
  const bottom = mix(m.table, -m.lid - 9, inside), Hh = H + CARD;
  fill(quad([-Hh, -D - 0.5, bottom], [Hh, -D - 0.5, bottom], [Hh, -D - 0.5, 0], [-Hh, -D - 0.5, 0]), box);
  if (inside < 0.97) {
    const i = 5, low = inside > 0.02 ? bottom : bottom + i, frame = [P(-Hh + i, -D, low), P(-Hh + i, -D, -i), P(Hh - i, -D, -i), P(Hh - i, -D, low)]; line(frame, PAPER, 0.9, 1, inside <= 0.02);
    out.push({ text: m.recipe.name, line: m.recipe.line, at: P(0, -D, m.table / 2), wide: 2 * Hh - 26, high: -m.table - 22, f: PAPER, a: 1, clip: P(0, -D, bottom)[1] });
  }
  if (inside > 0.02) { fill(quad([-Hh - 2, -D - 2, bottom - 5], [Hh + 2, -D - 2, bottom - 5], [Hh + 2, -D - 2, bottom + 5], [-Hh - 2, -D - 2, bottom + 5]), shade(box, 1.25), Math.min(1, inside * 4)); fill(quad([-Hh - 2, -D - 2, bottom - 5], [Hh + 2, -D - 2, bottom - 5], [Hh + 2, -D - 2, bottom - 2], [-Hh - 2, -D - 2, bottom - 2]), side, Math.min(1, inside * 4)); }
  // The lid.
  fill(quad([-Hh, -D, 0], [Hh, -D, 0], [Hh, D, 0], [-Hh, D, 0]), top); fill(quad([Hh, -D, -m.lid], [Hh, D, -m.lid], [Hh, D, 0], [Hh, -D, 0]), shade(KRAFT, 0.7)); edge(-Hh, Hh, -m.lid, 0);
  for (let y = -D + 6; y < D; y += 8) line([P(-Hh, y, 0), P(Hh, y, 0)], shade(KRAFT, 0.95), 0.4);
  // The handle: an arm on the shaft and a grip.
  const X = H + CARD + 9, tip = [s * GRIP, m.shaft + c * GRIP]; shaft(H, X); const arm = strokes([[0, m.shaft], tip], 13)[0];
  for (let dx = -CARD; dx <= CARD; dx += 1.5) fill([arm.map(([y, z]) => P(X + dx, y, z))], dx === CARD ? shade(box, 1.15) : shade(box, 0.6)); line(arm.map(([y, z]) => P(X + CARD, y, z)), shade(box, 0.6), 0.7, 1, true);
  fill([ring(X + CARD, 0, m.shaft, 2.2)], "#e8c98f"); const end = P(X + CARD, ...tip), out2 = P(X + CARD + 25, ...tip);
  out.push({ p: [[end, out2]], s: "#7a4a22", w: 10.5, a: 1 }, { p: [[end, out2]], s: "#e2a24f", w: 8.6, a: 1 }, { p: [[[end[0], end[1] - 1.8], [out2[0], out2[1] - 1.8]]], s: "#f6cd8b", w: 2, a: 1 });

  // Above the lid.
  const cutout = (art, x, y, z, turnBy = 0, round = null) => {
    const a = turnBy * RAD, ca = Math.cos(a), sa = Math.sin(a), g = (round ?? 0) * RAD, cg = Math.cos(g), sg = Math.sin(g), f = ([u, v]) => { const p = u * ca + v * sa, q = v * ca - u * sa; return P(x + p * cg, y - p * sg, z + q); }, all = art.map((l) => ({ c: l.color, p: l.polys.map((q) => q.map(f)) })), every = all.flatMap((l) => l.p);
    out.push({ p: every.map((q) => q.map(([u, v]) => [u + 1.6, v + 1.2])), f: "#000000", s: "#000000", w: 4, a: 0.13, closed: true, flat: true }, { p: every, f: "#b9a88c", s: "#b9a88c", w: 4.7, a: 1, closed: true }, { p: every, f: PAPER, s: PAPER, w: 3.7, a: 1, closed: true });
    for (const l of all) out.push({ p: l.p, f: l.c, a: 1 });
  };
  const foot = (x, y, w) => fill(quad([x - w, y, 0], [x + w, y, 0], [x + w, y + 7, 0], [x - w, y + 7, 0]), PAPER);
  let figures = 0; const tag = (make) => { const from = out.length, pop = figures++; make(); for (let i = from; i < out.length; i++) out[i].pop = pop; }; // so that the page can pop them up one by one
  const stills = (where) => { for (const f of m.still) if (f.where === where) tag(() => { fill([flat(f.x + (f.map.box[0] + f.map.box[2]) / 2 + 2, f.y + 3, 0, Math.min(60, (f.map.box[2] - f.map.box[0]) / 2))], "#000000", 0.08); cutout(f.art, f.x, f.y, f.z); }); };
  stills("backdrop"); stills("behind"); const rods = out.length;
  for (const [i, w] of m.works.entries()) {
    const z = m.shaft + at(report.sim[i].lift, turn); fill([flat(w.rod, 0, 0.1, STRAW + 1.4)], shade(KRAFT, 0.55));
    if (w.kind === "turn" && !w.held) { block(w.x - 6, w.x + 6, 0, CARD, 0, w.z + 6, shade(KRAFT, 1.1)); foot(w.x, 1, 6); }
    straw(w.rod, 0, w.straw.top); rod(w.rod, w.straw.top, z + w.rodLong);
  }
  for (const [i, w] of m.works.entries()) if (w.kind === "turn") { const g = angleAt(w, report.sim[i], turn) - w.mid, a = g * RAD, f = (u, v) => { const p = w.side * u; return P(w.x + p * Math.cos(a) + v * Math.sin(a), -2, w.z + v * Math.cos(a) - p * Math.sin(a)); }, r = w.arm.wide / 2, t = strokes([[w.arm.from + r, 0], [w.arm.to - r, 0]], w.arm.wide)[0]; fill([t.map((q) => f(...q))], shade(KRAFT, 0.9)); line(t.map((q) => f(...q)), dark, 0.5, 1, true); line([f(w.arm.slot[0], 0), f(w.arm.slot[1], 0)], INK, 2.6); const pz = m.shaft + at(report.sim[i].lift, turn) + w.pinUp; fill([Array.from({ length: 10 }, (_, k) => { const q = P(w.rod, -3, pz); return [q[0] + 1.6 * PIN * Math.cos(k * 0.63), q[1] + 1.6 * PIN * Math.sin(k * 0.63)]; })], "#f1d9a8"); }
  for (let i = rods; i < out.length; i++) out[i].pop = figures;
  for (const layer of [1, 2, 3]) for (const [i, w] of m.works.entries()) if (w.layer === layer) tag(() => { const q = report.sim[i], turnBy = w.kind === "turn" ? angleAt(w, q, turn) : 0; cutout(w.art, w.x, w.y, w.kind === "lift" ? w.z + at(q.lift, turn) - w.cam.base : w.z, turnBy, w.kind === "spin" ? angleAt(w, q, turn) : null); });
  stills("front");
  return { ops: out, figures, P, crank: { X: X + CARD, z: m.shaft, tip: [(end[0] + out2[0]) / 2, (end[1] + out2[1]) / 2], center: P(X + CARD, 0, m.shaft), kx, ky }, get bounds() { return frame(report, kx, ky); } };
}
// The space the whole machine needs in this view, at every angle of the handle.
function frame(report, kx, ky) {
  const m = report.machine, H = m.W / 2; let high = 0, l = -H - 3 - m.D * kx, r = H + 34 + GRIP * kx + 4;
  for (const [i, w] of m.works.entries()) { const b = w.map.box, reach = Math.max(...w.map.rim.map((p) => Math.hypot(...p))); if (w.kind === "turn") { for (let k = 0; k < STEPS; k += 24) for (const p of w.map.rim) { const a = report.sim[i].angle[k] * RAD, x = p[0] * Math.cos(a) + p[1] * Math.sin(a), y = p[1] * Math.cos(a) - p[0] * Math.sin(a); high = Math.max(high, w.z + y); l = Math.min(l, w.x + x - 5); r = Math.max(r, w.x + x + 5); } } else { high = Math.max(high, w.z + b[3] + (w.kind === "lift" ? w.cam.high : reach * ky)); l = Math.min(l, w.x + b[0] - 5); r = Math.max(r, w.x + b[2] + 5); } }
  for (const s of m.still) { high = Math.max(high, s.z + s.map.box[3] + s.y * ky); l = Math.min(l, s.x + s.map.box[0] + s.y * kx - 4); r = Math.max(r, s.x + s.map.box[2] + s.y * kx + 4); }
  return [l, -Math.max(high + 4, m.D * ky), r, -m.table + m.D * ky + 4];
}
