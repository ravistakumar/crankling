// Runs the finished machine through one whole turn, using only the shapes that get cut out, and compares what the
// figures do with what was asked for. Nothing here uses the formulas that designed the cams.
import { KIND, motion, range } from "./motion.js";
import { EDGE, spin } from "./shape.js";
import { BIGGEST, SMALLEST, CARD, G, GRIP, PIN, ROD, STRAP, STRAW, TURN_LIMIT, WEIGHT, camFor, design, leverLift } from "./design.js";

const RAD = Math.PI / 180;
export const STEPS = 720;          // half a degree each
export const FRICTION = 0.45;      // bamboo in a paper straw. Estimate: tables give 0.25 to 0.5 for dry wood on wood
export const CALM = 60;            // turns a minute at which nothing may hop
const JAM = 0.7, GAP = 1, n1 = (v) => (Math.round(v * 10) / 10).toString(), n0 = (v) => String(Math.round(v));

// Turns a cut-out cam by "deg" (clockwise, seen from the handle) and lays a level plate on it.
// Returns how high the plate rests above the shaft and where it touches. The plate ends at -front and back.
export function rest(points, deg, front = 1e9, back = 1e9) {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), n = points.length; let high = -1e9, at = 0;
  let [px, py] = points[n - 1], ax = px * c + py * s, ay = py * c - px * s;
  for (let i = 0; i < n; i++) {
    const p = points[i], bx = p[0] * c + p[1] * s, by = p[1] * c - p[0] * s;
    if (bx >= -front && bx <= back && by > high) { high = by; at = bx; }
    for (const edge of [-front, back]) if (ax < edge !== bx < edge) { const y = ay + ((edge - ax) / (bx - ax)) * (by - ay); if (y > high) { high = y; at = edge; } }
    ax = bx; ay = by;
  }
  return [high, at];
}
// The angle of an arm whose slot has to pass over a pin that is "up" above the pivot and "a" beside it.
export function armAngle(side, a, up) { let lo = -89, hi = 89; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, end = spin([side * 100, 0], m), over = end[0] * up - end[1] * side * a; if (over * side > 0 === side > 0) hi = m; else lo = m; } return (lo + hi) / 2; }

// Does a rod jam in its straw? The cam pushes up beside the rod's middle and rubs it sideways, and a lever pushes back at the top.
// The straw answers with a push at each end, and each push rubs. Returns the rubbing as a part of the push: at 1 it is stuck.
export function jam({ off = 0, below, long, above = 0, side = 0, rub = 0, friction = FRICTION }) {
  const low = [(off + rub * (below + long)) / long, (side * above) / long], high = [(off + rub * below) / long, (side * (above + long)) / long];
  return friction * (Math.hypot(...low) + Math.hypot(...high));
}

export function run(m) { // what every figure does, at every half degree
  return m.works.map((w) => {
    const lift = new Float64Array(STEPS), touch = new Float64Array(STEPS), angle = new Float64Array(STEPS);
    for (let i = 0; i < STEPS; i++) {
      const d = (i * 360) / STEPS;
      if (w.kind === "spin") { lift[i] = w.wheel; angle[i] = w.side * w.turns * d; continue; } // the wheel rolls on the disc without slipping
      [lift[i], touch[i]] = rest(w.cam.points, d, w.plate.front, w.plate.back);
      if (w.kind === "turn") angle[i] = w.mid + armAngle(w.side, w.a, m.shaft + lift[i] + w.pinUp - w.z);
    }
    return { lift, touch, angle };
  });
}
const second = (f, i) => { const k = 8, h = (k * 2 * Math.PI) / STEPS, at = (j) => f[(j + STEPS) % STEPS]; return (at(i + k) - 2 * at(i) + at(i - k)) / h / h; };
const swing = (list) => { let best = 0; for (let i = 1; i < list.length; i++) if (list[i] > list[best]) best = i; return best; };

export function check(recipe) {
  const m = design(recipe), sim = run(m), problems = [], deg = (i) => Math.round((i * 360) / STEPS);
  const bad = (w, at, what, fix) => problems.push({ who: w?.name ?? null, at, text: `${w ? `"${w.name}"` : "The machine"}${at === null ? "" : `, with the handle at ${at} degrees`}: ${what} ${fix}` });
  const facts = [];
  m.works.forEach((w, i) => {
    const f = recipe.movers[i], round = w.kind === "spin", go = round ? null : motion(f.move), [lo, hi] = round ? [0, 0] : range(f.move), s = sim[i], fact = { name: w.name, kind: w.kind };
    let tight = false;
    if (w.kind === "spin") {
      fact.turns = w.turns; fact.error = 0;
      if (Math.abs(w.turns - f.move.turns) > 0.06) bad(w, null, `${n1(f.move.turns)} turns can't be done with one wheel.`, `Use between 0.5 and 3.5 turns.`);
    } else {
      const got = w.kind === "lift" ? (k) => s.lift[k] - w.cam.base + lo : (k) => s.angle[k], err = Array.from({ length: STEPS }, (_, k) => Math.abs(got(k) - go(deg2(k))[0])), worst = swing(err); fact.error = err[worst];
      if (w.kind === "turn" && hi - lo > 2 * TURN_LIMIT + 0.1) { tight = true; bad(w, deg(swing(Array.from({ length: STEPS }, (_, k) => Math.abs(go(deg2(k))[0] - w.mid)))), `it turns ${n0(hi - lo)} degrees altogether. A lever here can do ${2 * TURN_LIMIT}, which is ${TURN_LIMIT} each way from the middle. Further out the rod pushes sideways and jams.`, f.move.do === "sway" ? `Set "by" to ${TURN_LIMIT} or less.` : `Keep the difference between its lowest and highest angle at ${2 * TURN_LIMIT} or less.`); }
      const needs = w.cam.needs, limit = w.kind === "lift" ? 0.4 : 1.5;
      if (needs > BIGGEST + 0.05 || (fact.error > limit && !tight)) {
        const k = shrink(f.move, w), what = needs > BIGGEST ? `it has to move so suddenly that the cam would be ${n0(needs * 2)} mm wide. There is room for ${BIGGEST * 2}.` : `it would be ${n1(fact.error)} ${w.kind === "lift" ? "mm" : "degrees"} away from where you want it.`;
        bad(w, deg(needs > BIGGEST ? Math.round(w.cam.tightAt * STEPS / 360) : worst), what, `${advice(f.move, k)}`); tight = true;
      }
      if (!tight) { // is every curve on the cut-out cam one that scissors can follow and a plate can roll over?
        const p = w.cam.points, N = p.length; let r = 1e9, where = 0;
        for (let k = 0; k < N; k++) { const a = p[(k + N - 5) % N], b = p[k], c = p[(k + 5) % N], ab = Math.hypot(b[0] - a[0], b[1] - a[1]), bc = Math.hypot(c[0] - b[0], c[1] - b[1]), ca = Math.hypot(c[0] - a[0], c[1] - a[1]), x = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), R = Math.abs(x) < 1e-9 ? 1e9 : (ab * bc * ca) / (2 * x); if (R < 0 ? true : R < r) { r = R < 0 ? 0 : R; where = k; } }
        fact.tightest = r; if (r < 3) bad(w, Math.round((where * 360) / N), `its cam has a corner that is too sharp for the plate to roll over.`, advice(f.move, 0.8));
        const near = Math.min(...p.map((q) => Math.hypot(...q))); if (near < SMALLEST - 0.5) bad(w, null, "its cam is too small to glue to the shaft.", advice(f.move, 0.8));
        const wide = swing(Array.from(s.touch, (t) => (t < 0 ? -t - w.plate.front : t - w.plate.back))); const spare = s.touch[wide] < 0 ? w.plate.front + s.touch[wide] : w.plate.back - s.touch[wide]; fact.spare = spare;
        if (spare < 2) bad(w, deg(wide), "the cam touches the very edge of its plate and could slip off.", advice(f.move, 0.8));
      }
    }
    // Forces, at a slow turn and at one turn a second. Everything that moves has to be held down by its own weight.
    const omega = (CALM / 60) * 2 * Math.PI, rod = w.rodWeight + (w.kind === "turn" ? 0 : w.figureWeight), inertia = w.map.second * WEIGHT.figure; let least = 1e9, leastAt = 0, soft = 1e9, softAt = 0, stuck = 0, stuckAt = 0, lean = 0, fastest = 1e9;
    for (let k = 0; k < STEPS; k += 2) {
      const up = w.kind === "spin" ? 0 : second(s.lift, k); let slow = rod * G, extra = rod * up, side = 0;
      if (w.kind === "turn") { const a = (s.angle[k] - w.mid) * RAD, x = spin(w.map.middle, s.angle[k])[0], c = Math.cos(a) ** 2 / w.a, down = w.side * c * w.figureWeight * G * x; slow += down; extra -= w.side * c * inertia * second(s.angle, k) * RAD; side = Math.abs(Math.tan(a)); lean = Math.max(lean, Math.abs(a) / RAD); }
      if (slow < soft) { soft = slow; softAt = k; }
      const press = slow + extra * omega * omega; if (press < least) { least = press; leastAt = k; } if (extra < 0) fastest = Math.min(fastest, Math.sqrt(Math.max(0, slow) / -extra) * (30 / Math.PI));
      const off = w.kind === "spin" ? w.d : Math.abs(s.touch[k]), below = w.straw.low - (m.shaft + s.lift[k]), above = w.kind === "turn" ? m.shaft + s.lift[k] + w.pinUp - w.straw.top : 0;
      const j = jam({ off, below, long: w.straw.top - w.straw.low, above, side: w.kind === "turn" ? side * share(w, rod, slow) : 0, rub: FRICTION }); if (j > stuck) { stuck = j; stuckAt = k; }
    }
    const low = w.kind === "turn" ? m.shaft + Math.min(...s.lift) + w.pinUp - PIN - STRAP - w.straw.top - 0.5 : 0; if (low < 0) bad(w, deg(s.lift.indexOf(Math.min(...s.lift))), "the top of its rod comes down into its straw.", `Raise its "at" by ${Math.ceil(-low)} mm or more.`);
    fact.jam = stuck; fact.lean = lean; fact.rpm = Math.min(999, fastest); fact.press = soft / (rod * G);
    if (!tight) {
      if (soft < 0.25 * rod * G) bad(w, deg(softAt), "the figure is so heavy on one side that it lifts its own rod off the cam.", `Draw it closer to its pivot, or put the pivot, which is [0, 0] in its art, nearer its middle.`);
      else if (least <= 0) bad(w, deg(leastAt), `it can't fall fast enough and would hop off its cam at ${n0(fastest)} turns a minute. It should stay on at ${CALM}.`, advice(f.move, (fastest / CALM) ** 2 * 0.95));
      if (stuck > JAM) bad(w, deg(stuckAt), "its rod is pushed so hard to the side that it would jam in its straw.", w.kind === "spin" ? "Use a different number of turns." : advice(f.move, 0.75));
    }
    facts.push(fact);
  });

  // Inside the box: does anything of one figure touch anything of another, or the walls?
  const parts = m.works.map((w, i) => insides(m, w, sim[i]));
  for (let i = 0; i < parts.length; i++) {
    const w = m.works[i];
    for (const p of parts[i]) if (Math.max(Math.abs(p.x[0]), Math.abs(p.x[1])) > m.W / 2 - 1) { bad(w, null, "its works don't fit in the box. The box can be 184 mm wide inside.", `Move it ${n0(Math.max(1, Math.max(Math.abs(p.x[0]), Math.abs(p.x[1])) + 1 - m.W / 2))} mm closer to the middle.`); break; }
    for (const p of parts[i]) { let hit = -1; for (let k = 0; k < STEPS && hit < 0; k += 2) { const b = p.at(k); if (b[0] < -m.D + 0.5 || b[1] > m.D || b[2] < m.floor + 1 || b[3] > -m.lid - 1) hit = k; } if (hit >= 0 && !problems.some((q) => q.who === w.name)) { bad(w, deg(hit), `its ${p.name} hits the box.`, "Make its move smaller."); break; } }
    for (let j = 0; j < i; j++) { let done = false; for (const p of parts[i]) for (const q of parts[j]) { if (done) continue; const near = Math.min(p.x[1], q.x[1]) - Math.max(p.x[0], q.x[0]) + GAP; if (near <= 0) continue; for (let k = 0; k < STEPS && !done; k += 2) { const a = p.at(k), b = q.at(k); if (Math.min(a[1], b[1]) + GAP > Math.max(a[0], b[0]) && Math.min(a[3], b[3]) + GAP > Math.max(a[2], b[2])) { done = true; bad(w, deg(k), `its ${p.name} hits the ${q.name} of "${m.works[j].name}" inside the box.`, `Move the two figures about ${n0(Math.ceil(near) + 1)} mm further apart, to the left or right.`); } } } }
  }
  above(m, sim, bad, deg);
  // The handle goes all the way round above the table.
  const low = m.shaft - GRIP - 7; if (low < m.table + 4) bad(null, 180, "the handle hits the table.", "Make the moves smaller.");
  const speed = Math.min(...facts.map((f) => f.rpm));
  return { name: recipe.name, works: !problems.length, problems: problems.map((p) => p.text), details: problems, facts, speed: Math.round(speed / 5) * 5, machine: m, sim };
}
const deg2 = (k) => (k * 360) / STEPS;
const share = (w, rod, slow) => Math.min(3, Math.abs(slow - rod * G) / Math.max(1, slow)); // how much of the cam's push goes on to the lever

// The parts of one figure inside the box: x from and to, and at each step y from, y to, z from, z to.
function insides(m, w, s) {
  const z = (k) => m.shaft + s.lift[k], rod = { name: "rod", x: [w.rod - ROD, w.rod + ROD], at: (k) => [-ROD, ROD, z(k), 0 - m.lid - 2] }, straw = { name: "straw", x: [w.rod - STRAW, w.rod + STRAW], at: () => [-STRAW, STRAW, w.straw.low, -m.lid - 2] };
  if (w.kind === "spin") return [{ name: "wheel", x: [w.wheelX - CARD, w.wheelX + CARD], at: () => [-w.wheel, w.wheel, m.shaft - w.wheel, m.shaft + w.wheel] }, { name: "disc", x: [w.rod - w.disc, w.rod + w.disc], at: () => [-w.disc, w.disc, m.shaft + w.wheel, m.shaft + w.wheel + 2 * CARD] }, rod, straw];
  const boxes = Array.from({ length: STEPS / 2 }, (_, i) => { const c = Math.cos(i * RAD), t = Math.sin(i * RAD); let b = [1e9, -1e9, 1e9, -1e9]; for (const [x, y] of w.cam.points) { const u = x * c + y * t, v = y * c - x * t; b = [Math.min(b[0], u), Math.max(b[1], u), Math.min(b[2], v), Math.max(b[3], v)]; } return [b[0], b[1], b[2] + m.shaft, b[3] + m.shaft]; });
  return [{ name: "cam", x: [w.rod - CARD, w.rod + CARD], at: (k) => boxes[k >> 1] }, { name: "plate", x: [w.rod - w.plate.wide / 2, w.rod + w.plate.wide / 2], at: (k) => [-w.plate.front, w.plate.back, z(k), z(k) + CARD + 2 * Math.ceil(w.coins / 2)] }, rod, straw];
}

// Where a figure's drawing is at a step: a shift, a turn, and for a spinner the whole circle it needs.
export const place = (w, s, k) => (w.kind === "lift" ? { x: w.x, z: w.z + s.lift[k] - w.cam.base, turn: 0 } : w.kind === "turn" ? { x: w.x, z: w.z, turn: s.angle[k] } : { x: w.x, z: w.z, turn: 0, spin: s.angle[k] });

function above(m, sim, bad, deg) {
  const all = [...m.works.map((w, i) => ({ w, name: w.name, map: w.map, depth: [w.y - 1, w.y + 1], at: (k) => place(w, sim[i], k), moves: true })), ...m.still.map((s) => ({ w: s, name: s.name, map: s.map, depth: [s.y - 1, s.y + 1], at: () => ({ x: s.x, z: s.z, turn: 0 }), moves: false }))];
  for (const f of all) {
    const { map, w } = f, [x0, y0, x1, y1] = map.box;
    if (map.pieces > 1) bad(w, null, `its drawing falls apart into ${map.pieces} pieces when you cut it out.`, "Make every shape touch or overlap another one.");
    if (x1 - x0 > 184 || y1 - y0 > 236) bad(w, null, `its drawing is ${n0(x1 - x0)} by ${n0(y1 - y0)} mm and doesn't fit on a sheet.`, "Keep it under 184 by 236 mm.");
    if (!f.moves) {
      if (y0 + w.z > 2 || y0 + w.z < -2) bad(w, null, `it ${y0 + w.z > 2 ? "hangs in the air" : "goes down through the lid"}. Its lowest point is ${n0(y0 + w.z)} mm above the lid.`, "Still things are glued to the lid, so their lowest point should be at height 0.");
      if (Math.max(-(x0 + w.x), x1 + w.x) > 112) bad(w, null, "it sticks out too far beside the box.", "Keep everything between -110 and 110 mm from the middle."); continue;
    }
    if (w.kind === "spin") f.half = Math.max(-x0, x1) + EDGE;
    else if (w.kind === "lift" ? false : map.look(0, 0) > -2) bad(w, null, "there is nothing at its pivot. The toothpick goes through [0, 0] in its art.", "Draw the figure so that [0, 0] is well inside a shape, at least 3 mm from its edge.");
    if (w.kind !== "turn" && !w.run) bad(w, null, "there is no place to glue the rod. It runs up the middle of the figure's back, at x = 0 in its art.", "Draw the figure so that a shape at least 10 mm high covers x = 0.");
    let low = 1e9, lowAt = 0, wide = 0; for (let k = 0; k < STEPS; k += w.kind === "spin" ? STEPS : 4) { const p = f.at(k); for (const q of map.rim) { const [x, y] = spin(q, p.turn), z = y + p.z; if (z < low) { low = z; lowAt = k; } wide = Math.max(wide, Math.abs(x + p.x)); } }
    if (low < 0.5) bad(w, deg(lowAt), `it goes ${n0(1 - low)} mm into the lid.`, `Raise the second number of its "at" by ${n0(Math.ceil(1.5 - low))}.`);
    if (wide > 112) bad(w, null, "it sticks out too far beside the box.", "Keep everything between -110 and 110 mm from the middle.");
    if (w.kind === "turn") { let pin = 1e9, at = 0; const s = sim[m.works.indexOf(w)]; for (let k = 0; k < STEPS; k += 4) { const z = m.shaft + s.lift[k] + w.pinUp; if (z < pin) { pin = z; at = k; } } if (pin < 6 || w.z < 8) bad(w, deg(at), "its lever dips into the lid.", `Raise its pivot: make the second number of its "at" at least ${n0(Math.ceil(Math.max(8, w.z + 6 - pin)))}.`); }
  }
  for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
    const a = all[i], b = all[j]; if (!a.moves && !b.moves) continue; const s = a.half ? a : b.half ? b : null;
    if (s) { // a spinning figure sweeps a whole round pillar
      const o = s === a ? b : a, reach = Math.hypot(...[0, 1].map((e) => (e ? Math.max(0, Math.max(o.depth[0], -o.depth[1])) : 0))); let hit = -1; const p = s.at(0);
      const wide = Math.sqrt(Math.max(0, s.half ** 2 - reach ** 2)) + GAP; if (s.half + GAP <= reach) continue;
      for (let k = 0; k < (o.moves ? STEPS : 1) && hit < 0; k += 4) { const q = o.at(k); if (o.half ? Math.abs(p.x - q.x) < s.half + o.half + GAP && p.z + s.map.box[1] < q.z + o.map.box[3] && q.z + o.map.box[1] < p.z + s.map.box[3] : o.map.rim.some((r) => { const [x, y] = spin(r, q.turn), z = y + q.z; return Math.abs(x + q.x - p.x) < wide && z > p.z + s.map.box[1] - EDGE && z < p.z + s.map.box[3] + EDGE; })) hit = k; }
      if (hit >= 0) bad(s.w, null, `it hits "${o.name}" as it spins round. It needs ${n0(s.half * 2)} mm of free room, in front and behind as well.`, "Move them apart, or make the spinning figure narrower."); continue;
    }
    if (Math.min(a.depth[1], b.depth[1]) <= Math.max(a.depth[0], b.depth[0])) continue; let hit = -1;
    for (let k = 0; k < STEPS && hit < 0; k += 2) if (meets(a, b, k, EDGE + GAP) || meets(b, a, k, EDGE + GAP)) hit = k;
    if (hit >= 0) bad(a.moves ? a.w : b.w, deg(hit), `it bumps into "${a.moves ? b.name : a.name}".`, `Move them apart, or put one of them in another "layer".`);
  }
  // Rods, posts and pins between the layers.
  for (let i = 0; i < m.works.length; i++) {
    const w = m.works[i], pins = w.kind === "turn" ? (k) => [[w.x, w.z], [w.rod, m.shaft + sim[i].lift[k] + w.pinUp]] : (k) => { const z = place(w, sim[i], k).z, r = w.run ?? [0, 10], o = []; for (let y = r[0]; y <= r[1]; y += 3) o.push([w.x, y + z]); return o; };
    all.forEach((o) => { if (o.w === w || !o.moves || o.half || o.w.layer >= w.layer) return; for (let k = 0; k < STEPS; k += 4) { const p = o.at(k); if (pins(k).some(([x, z]) => o.map.look(...spin([x - p.x, z - p.z], -p.turn)) < EDGE + PIN + 1)) { bad(w, deg(k), `${w.kind === "turn" ? "a toothpick of its lever" : "the spacer behind it"} pokes through "${o.name}".`, `Give "${w.name}" a lower "layer" than "${o.name}", or move them apart.`); return; } } });
    for (let j = 0; j < i; j++) { const v = m.works[j], p = w.kind === "turn" && !w.held, q = v.kind === "turn" && !v.held, near = Math.min(p ? Math.abs(w.x - v.rod) - 7 : 9, q ? Math.abs(v.x - w.rod) - 7 : 9, p && q ? Math.abs(w.x - v.x) - 11 : 9); if (near < 1) bad(w, null, `its rod or post is in the way of "${v.name}".`, `Move the two about ${n0(Math.ceil(2 - near))} mm further apart, to the left or right.`); }
  }
}
function meets(a, b, k, gap) { const p = a.at(k), q = b.at(k), dx = p.x - q.x, dz = p.z - q.z, r = Math.hypot(Math.max(-a.map.box[0], a.map.box[2]), Math.max(-a.map.box[1], a.map.box[3])) + Math.hypot(Math.max(-b.map.box[0], b.map.box[2]), Math.max(-b.map.box[1], b.map.box[3])) + 8; if (Math.hypot(dx, dz) > r) return false; for (const c of a.map.rim) { const [x, y] = spin(c, p.turn), u = spin([x + dx, y + dz], -q.turn); if (b.map.look(u[0], u[1]) < gap) return true; } return false; }

// How much of the wanted move would still fit on the biggest cam.
function scaled(m, k) { const o = { ...m }; if (o.steps) o.steps = o.steps.map(([a, v]) => [a, v * k]); else o.by = o.by * k; return o; }
function shrink(move, w) { let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const k = (lo + hi) / 2, m = scaled(move, k), c = KIND[move.do] === "turn" ? camFor(leverLift(m, w.side, w.a).lift) : (() => { const go = motion(m), [l] = range(m); return camFor((d) => { const v = go(d); return [v[0] - l, v[1], v[2]]; }); })(); if (c.needs <= BIGGEST) lo = k; else hi = k; } return lo; }
function advice(move, k) {
  const unit = KIND[move.do] === "turn" ? "degrees" : "mm", most = Math.floor(Math.abs(move.by ?? 0) * k), slower = move.do === "jump" || move.do === "nod" ? `, or give it more of the turn between "start" and "end"${move.hold > 0 ? ', or a shorter "hold"' : ""}` : "";
  if (move.steps) return `Make its steps about ${Math.max(5, Math.ceil((1 - k) * 20) * 5)}% smaller, or put more degrees of the handle between them.`;
  return `${most >= 2 ? `Set "by" to ${move.by < 0 ? -most : most} ${unit} or less` : "Use fewer times"}${move.times > 1 && most >= 2 ? `, or use fewer than ${move.times} times` : ""}${slower}.`;
}
