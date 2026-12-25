// Designs the works inside the box: cams, plates, rods, levers, wheels, and where everything goes.
// Millimetres and grams. x runs along the shaft to the handle on the right, y goes to the back, and z goes up.
// z = 0 is the top of the lid, so heights in a recipe are heights above the lid. y = 0 is the plane of the rods.
import { KIND, motion, range } from "./motion.js";
import { EDGE, mapOf, paths, spin } from "./shape.js";

export const CARD = 3;              // corrugated card, one layer
export const ROD = 1.5;             // radius of a bamboo skewer
export const PIN = 1;               // radius of a toothpick
export const STRAP = 7;             // how far that strip comes down the rod
export const STRAW = 3;             // outer radius of a paper straw
export const BIGGEST = 48;          // largest cam radius, so that two fit on a sheet and the box stays small
export const SMALLEST = 11;         // smallest cam radius, so that there is card to glue to the shaft
export const BEND = 5;              // tightest curve on a cam, so that scissors can follow it
export const GRIP = 34;             // from the shaft to the handle
export const G = 9810;              // mm/s2
export const WEIGHT = { card: 0.0005, figure: 0.00043, skewer: 0.005, coin: 5 }; // g per mm2, per mm2, per mm, each. Estimates
export const TURN_LIMIT = 30;       // degrees a lever may lean from level: the usual limit for a follower that slides in a guide
const RAD = Math.PI / 180, STEEPEST = 45;

// The lift a rod needs, with slope and bend, for a figure that turns on a lever.
// The rod is "a" beside the pivot, and its pin sits in a slot in the arm: height = -side * a * tan(angle).
export function leverLift(m, side, a) {
  const go = motion(m), [lo, hi] = range(m), mid = (lo + hi) / 2, half = Math.min(STEEPEST, (hi - lo) / 2), low = -a * Math.tan(half * RAD);
  return { low, mid, lift: (deg) => {
    const [v, dv, ddv] = go(deg), p = Math.max(-STEEPEST, Math.min(STEEPEST, v - mid)), t = Math.tan(p * RAD), k = 1 + t * t, d1 = dv * RAD, d2 = ddv * RAD;
    return [-side * a * t - low, -side * a * k * d1, -side * a * k * (d2 + 2 * t * d1 * d1)];
  } };
}
// The smallest cam that lifts a flat plate this way, and its outline. The plate touches the cam where the
// edge is level, so the outline is the envelope of the plate: (radius + h) up, and -h' to the side.
export function camFor(lift, { biggest = BIGGEST } = {}) {
  let high = 0, tight = 1e9, tightAt = 0, reach = 0;
  for (let d = 0; d < 360; d++) { const [h, s, b] = lift(d); high = Math.max(high, h); reach = Math.max(reach, Math.abs(s)); if (h + b < tight) { tight = h + b; tightAt = d; } }
  const needs = Math.max(SMALLEST, BEND - tight), base = Math.round(Math.max(SMALLEST, Math.min(needs, biggest - high)) * 10) / 10, points = [];
  for (let d = 0; d < 360; d++) { const [h, s] = lift(d), c = Math.cos(d * RAD), n = Math.sin(d * RAD); points.push([-(base + h) * n - s * c, (base + h) * c - s * n].map((v) => Math.round(v * 1e4) / 1e4)); }
  return { base, high, reach, needs: needs + high, tightAt, points, radius: Math.max(...points.map((p) => Math.hypot(...p))) };
}

function options(f) { // ways to drive one figure
  const kind = KIND[f.move.do], x = f.at[0];
  if (kind === "lift") { const go = motion(f.move), [lo] = range(f.move), cam = camFor((d) => { const v = go(d); return [v[0] - lo, v[1], v[2]]; }); return [{ kind, rod: x, from: x - 15, to: x + 15, cam, cost: 0 }]; }
  if (kind === "spin") { const out = [], t = f.move.turns; for (let d = 12; d <= 28; d++) { const r = Math.round(t * d * 10) / 10; for (const side of [1, -1]) out.push({ kind, rod: x, d, side, from: x - d - 7, to: x + d + 7, wheel: Math.min(BIGGEST, Math.max(SMALLEST, r)), cost: (r > BIGGEST || r < SMALLEST ? 40 : 0) + Math.abs(d - 18) / 6 + r / 20 }); } return out; }
  const out = []; for (const a of [16, 19, 22, 26, 30]) for (const side of [1, -1]) { const l = leverLift(f.move, side, a), cam = camFor(l.lift); out.push({ kind, rod: x + side * a, a, side, from: x + side * a - 15, to: x + side * a + 15, cam, ...l, cost: Math.abs(a - 22) / 5 + cam.needs / 20 + Math.max(0, cam.needs - BIGGEST) }); }
  return out;
}
function clash(p, q, fp, fq) { // how many mm two figures' works are too close
  let c = Math.max(0, Math.min(p.to, q.to) + 2 - Math.max(p.from, q.from));
  const post = (a, b, x) => { if (a.kind === "turn" && !a.held) c = Math.max(c, 9.5 - Math.abs(b.rod - x)); }; post(p, q, fp.at[0]); post(q, p, fq.at[0]);
  if (p.kind === "turn" && q.kind === "turn" && !p.held && !q.held) c = Math.max(c, 13 - Math.abs(fp.at[0] - fq.at[0])); return Math.max(0, c);
}
function arrange(movers, held) { // try every way to drive every figure, and take the roomiest and smallest
  const all = movers.map((f, i) => options(f).map((o) => ({ ...o, held: held[i] }))); let best = null; const pick = [];
  const go = (i, cost) => { if (best && cost >= best.cost) return; if (i === all.length) { best = { cost, pick: [...pick] }; return; } for (const o of all[i]) { let c = cost + o.cost; const out = Math.max(Math.abs(o.from), Math.abs(o.to)); c += Math.max(0, out - 86) * 30 + out / 200; for (let k = 0; k < i; k++) { const x = clash(o, pick[k], movers[i], movers[k]); if (x) c += 60 + x * 10; } pick[i] = o; go(i + 1, c); } };
  for (const l of all) l.sort((a, b) => a.cost - b.cost); go(0, 0); return best.pick;
}

export function design(recipe) {
  // A still figure right behind a pivot can hold its toothpick. Otherwise the lever gets a post of its own.
  const back = recipe.still.filter((f) => f.where === "behind").map((f) => ({ f, map: mapOf(paths(f.art)) }));
  const held = recipe.movers.map((f) => (KIND[f.move.do] === "turn" && back.find((b) => b.map.look(f.at[0] - b.f.at[0], f.at[1] - b.f.at[1]) <= -3.5)?.f.name) || null);
  const pick = arrange(recipe.movers, held), round = (v) => Math.round(v * 2) / 2;
  const works = recipe.movers.map((f, i) => {
    const o = pick[i], art = paths(f.art), map = mapOf(art), w = { ...o, name: f.name, letter: "ABCD"[i], x: f.at[0], z: f.at[1], layer: f.layer, move: f.move, art, map };
    w.top = w.kind === "spin" ? w.wheel : w.cam.base + w.cam.high; w.radius = w.kind === "spin" ? w.wheel : w.cam.radius; w.hang = 0; return w;
  });
  const D = Math.ceil(Math.max(34, ...works.map((w) => (w.kind === "spin" ? Math.max(w.d + 10, w.wheel + 5) : Math.max(w.cam.radius + 4, w.cam.reach + 8)))));
  const top = Math.max(...works.map((w) => w.top)), hub = Math.max(40, ...works.map((w) => w.radius)), shaft = -Math.ceil(CARD + 56 + 4 + CARD + top), floor = shaft - Math.ceil(hub) - 5;
  const still = recipe.still.map((f) => { const art = paths(f.art), map = mapOf(art); return { name: f.name, x: f.at[0], z: f.at[1], where: f.where, y: { backdrop: D - 4, behind: 4.5, front: -18 }[f.where], art, map }; });
  let half = 45; for (const w of works) half = Math.max(half, Math.abs(w.from) + 4, Math.abs(w.to) + 4, w.kind === "turn" && !w.held ? Math.abs(w.x) + 10 : 0);
  for (const s of still) for (const [x, y] of s.map.rim) if (y + s.z < 4) half = Math.max(half, Math.abs(x + s.x) + 1);
  const W = Math.min(184, Math.ceil(half) * 2);
  for (const w of works) {
    w.y = -(ROD + CARD * w.layer); w.straw = { top: 2, low: round(shaft + w.top + CARD + 4) };
    if (w.kind === "spin") { w.disc = w.d + 6; w.turns = (w.wheel / w.d); w.wheelX = w.x - w.side * w.d; }
    else w.plate = { front: Math.ceil(Math.max(27, w.cam.reach + 6)), back: D - 1.5, wide: 26 };
    if (w.kind === "turn") {
      const reach = Math.min(STEEPEST, (range(w.move)[1] - range(w.move)[0]) / 2), end = w.a / Math.cos(reach * RAD);
      w.arm = { from: -6, to: end + 6, slot: [w.a - 1.5, end + 1.5], wide: 9 }; // along the arm, from the pivot
      w.pinUp = round(w.z + w.low - shaft - w.cam.base); w.rodLong = w.pinUp - PIN; // the toothpick lies across the top end of the rod, under a glued strip
    } else {
      // A skewer is glued up the middle of the back of the figure, as far as there is paper behind it, up to 40 mm.
      const run = glueRun(w.map); w.run = run; w.rest = w.z - shaft - w.top + (w.kind === "lift" ? w.cam.high : 0); w.rodLong = round(w.rest + (run ? run[1] : w.map.box[3]));
    }
    const plate = w.kind === "spin" ? 2 * Math.PI * w.disc ** 2 : (w.plate.front + w.plate.back) * w.plate.wide; w.rodWeight = plate * WEIGHT.card + w.rodLong * WEIGHT.skewer; w.figureWeight = w.map.area * WEIGHT.figure; w.coins = 0;
    if (w.kind === "lift") w.coins = 1;
    if (w.kind === "turn") { for (w.coins = 1; w.coins < 4 && holding(w) < 0.4; w.coins++); }
    w.rodWeight += w.coins * WEIGHT.coin;
  }
  return { recipe, works, still, W, D, shaft, floor, table: floor - CARD, lid: CARD, grip: GRIP, wall: CARD, shaftLong: W + 29 };
}
export function glueRun(map) { let from = null, best = null; for (let y = Math.floor(map.box[1]) - 2; y <= map.box[3] + 3; y++) { const ok = map.look(0, y + 0.5) <= 0.5; if (ok && from === null) from = y; if (!ok && from !== null) { if (y - from >= 10) { best = [from, Math.min(y, from + 40)]; break; } from = null; } } return best; }
// How hard the rod still presses on its cam when the handle turns slowly, compared with the rod's own weight.
// A figure that is heavy on the far side of its pivot tries to lift the rod.
export function holding(w) {
  const rod = w.rodWeight + w.coins * WEIGHT.coin, go = motion(w.move); let least = 1e9;
  for (let d = 0; d < 360; d += 5) { const v = go(d)[0], x = spin(w.map.middle, v)[0], c = Math.cos(Math.max(-STEEPEST, Math.min(STEEPEST, v - w.mid)) * RAD) ** 2; least = Math.min(least, 1 + (w.side * c * w.figureWeight * x) / w.a / rod); }
  return least;
}
