// The machine is checked against answers from textbooks and from pencil and paper, not against its own output.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseRecipe } from "../src/core/recipe.js";
import { motion } from "../src/core/motion.js";
import { mapOf, paths } from "../src/core/shape.js";
import { camFor, design } from "../src/core/design.js";
import { armAngle, check, jam, rest, run, STEPS, FRICTION } from "../src/core/check.js";
import { sheets } from "../src/web/sheet.js";

const RAD = Math.PI / 180, near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m ?? ""} got ${a}, expected ${b}`);
const ball = (r = 15) => [{ shape: "oval", at: [0, r], size: [2 * r, 2 * r], color: "#c23b22" }], one = (move, more = {}) => ({ movers: [{ name: "it", at: [0, 8], move, art: ball(), ...more }] });
const circle = (r, x, y, n = 3600) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n)]);

test("a round cam with its hole off centre lifts a flat plate by e(1 - cos)", () => {
  const e = 9, r = 25, cam = circle(r, 0, -e); // the centre hangs below the shaft at 0
  for (let d = 0; d < 360; d += 7) { const [h, at] = rest(cam, d); near(h - (r - e), e * (1 - Math.cos(d * RAD)), 0.001); near(at, -e * Math.sin(d * RAD), 0.06); }
});
test("one smooth bob a turn is designed as exactly that round cam", () => {
  const go = motion({ do: "bob", by: 18, times: 1, start: 0 }), cam = camFor(go); // e = 9, so a circle of radius base + 9 around (0, -9)
  for (const [x, y] of cam.points) near(Math.hypot(x, y + 9), cam.base + 9, 0.02);
});
test("harmonic lifts, written out again here, come back from the cut-out cam", () => {
  const H = 22, up = 120, cam = design(parseRecipe(one({ do: "jump", by: H, start: 30, end: 270 }))).works[0].cam;
  for (let d = 0; d < 360; d += 1.5) { const t = d - 30, want = t <= 0 || t >= 240 ? 0 : t <= up ? (H / 2) * (1 - Math.cos((Math.PI * t) / up)) : (H / 2) * (1 - Math.cos((Math.PI * (240 - t)) / up)); near(rest(cam.points, d)[0] - cam.base, want, 0.03, `at ${d}`); }
});
test("a cam outline curves with radius r + h + h'', and one that would be negative lifts the plate wrongly", () => {
  const H = 14, n = 2, cam = camFor(motion({ do: "bob", by: H, times: n, start: 0 })), p = cam.points; // h = H/2 (1 - cos 2t), h'' = 2H cos 2t
  for (let i = 0; i < 360; i += 9) { const a = p[(i + 352) % 360], b = p[i], c = p[(i + 8) % 360], ab = Math.hypot(a[0] - b[0], a[1] - b[1]), bc = Math.hypot(b[0] - c[0], b[1] - c[1]), ca = Math.hypot(a[0] - c[0], a[1] - c[1]), area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), t = 2 * i * RAD, want = cam.base + (H / 2) * (1 - Math.cos(t)) + 2 * H * Math.cos(t); near((ab * bc * ca) / (2 * area) / want, 1, 0.1, `at ${i}`); }
  const go = motion({ do: "jump", by: 25, start: 0, end: 80, hold: 0, times: 1 }), bad = camFor(go); let worst = 0; for (let d = 0; d < 360; d++) worst = Math.max(worst, Math.abs(rest(bad.points, d)[0] - bad.base - go(d)[0])); assert.ok(bad.needs > 48 && worst > 2, `${worst}`);
});
test("the plate is only as long as it is", () => {
  const cam = [[-40, 10], [40, 10], [40, -10], [-40, -10]]; // a lath. Turned 45 degrees, its corner would lift an endless plate by 35.4
  near(rest(cam, -45)[0], 50 * Math.SQRT1_2, 0.001); near(rest(cam, -45, 20, 20)[0], 10 * Math.SQRT2 + 20, 0.001);
});
test("slope and bend of a move match small differences", () => {
  for (const m of [{ do: "bob", by: 13, times: 3, start: 25 }, { do: "sway", by: 12, times: 2, start: 0 }, { do: "turn", steps: [[10, -5], [100, 20], [250, 3]] }]) { const go = motion(m), e = 0.01; for (let d = 3.3; d < 360; d += 11) { near(go(d)[1], (go(d + e)[0] - go(d - e)[0]) / (2 * e * RAD), 0.01); near(go(d)[2], (go(d + e)[1] - go(d - e)[1]) / (2 * e * RAD), 0.05); } }
});
test("a pin in a slotted arm: 20 beside the pivot and 20 up is 45 degrees", () => { near(armAngle(1, 20, 20), -45, 1e-6); near(armAngle(-1, 20, 20), 45, 1e-6); near(armAngle(1, 30, 30 / Math.sqrt(3)), -30, 1e-6); near(armAngle(-1, 25, 0), 0, 1e-6); });
test("a lever turns its figure as asked", () => {
  const r = check(parseRecipe(one({ do: "sway", by: 20, times: 1, start: 0 }, { at: [0, 40], art: [{ shape: "oval", at: [0, 10], size: [30, 40], color: "#000000" }] }))); assert.deepEqual(r.problems, []);
  for (let k = 0; k < STEPS; k += 10) near(r.sim[0].angle[k], -20 * Math.cos(k * 0.5 * RAD), 0.8); // 0.25 mm of rounding on a lever of 16 mm is 0.9 degrees
});
test("jamming: a push beside a rod sticks when it is further out than length / (2 x friction)", () => {
  for (const [mu, long] of [[0.3, 40], [0.5, 60]]) near(jam({ off: long / (2 * mu), below: 10, long, friction: mu }), 1, 1e-9);
  // The same rod as two equations, solved by hand: push 1 up at 12 beside and 20 below the straw, rubbing 0.45 sideways, straw 50.
  const top = (12 + 0.45 * 20) / 50, low = top + 0.45; near(jam({ off: 12, below: 20, long: 50, rub: 0.45 }), FRICTION * (top + low), 1e-9);
});
test("a plate on an off-centre round cam hops when e x speed squared passes gravity", () => {
  const e = 9, r = check(parseRecipe(one({ do: "bob", by: 2 * e, times: 1, start: 0 }))); near(r.facts[0].rpm, Math.sqrt(9810 / e) * (30 / Math.PI), 4);
});
test("a wheel of 40 under a disc at 20 turns it twice", () => { const w = design(parseRecipe(one({ do: "spin", turns: 2 }))).works[0], s = run({ works: [w] })[0]; near(w.wheel, 2 * w.d, 0.01); near(Math.abs(s.angle[STEPS / 2]), 360, 0.01); });
test("the map of a drawing knows area, middle and distance", () => {
  const m = mapOf(paths([{ shape: "oval", at: [7, 30], size: [40, 40], turn: 0, color: "#000000" }])), R = 22; // 20 and 2 mm of paper around it
  near(m.area, Math.PI * R * R, 25); near(m.middle[0], 7, 0.1); near(m.middle[1], 30, 0.1); near(m.second, Math.PI * R ** 4 / 2 + Math.PI * R * R * (49 + 900), 45000);
  near(m.look(7 + 25, 30), 5, 0.9); near(m.look(7, 30), -20, 1.3); assert.equal(m.pieces, 1);
  assert.equal(mapOf(paths([...ball(5), { shape: "oval", at: [30, 5], size: [6, 6], turn: 0, color: "#000000" }].map((s) => ({ turn: 0, ...s })))).pieces, 2);
});
test("finds the first angle at which two figures bump", () => {
  // A ball of radius 10 rises under a ceiling: a bar whose lower edge is 60 above the lid. They need 5 mm between the drawings.
  const r = check(parseRecipe({ movers: [{ name: "ball", at: [0, 10], layer: 1, move: { do: "bob", by: 40 / 2, times: 1, start: 0 }, art: ball(10) }, { name: "bar", at: [40, 55], layer: 1, move: { do: "sway", by: 2, times: 1, start: 90 }, art: [{ shape: "box", at: [-20, 0], size: [60, 10], color: "#112233" }] }] }));
  const p = r.details.find((d) => /bumps/.test(d.text)); assert.ok(p, r.problems.join("\n")); // top of ball: 30 + 10(1 - cos), bar's edge: 50. Reaches 45 at cos = -0.5, so 120 degrees, give or take the bar's own 2 degrees
  assert.ok(p.at > 95 && p.at < 135, `${p.at}`);
});
test("says who, where in the turn, and what to change", () => {
  const says = (recipe, ...res) => { const p = check(parseRecipe(recipe)).problems.join("\n"); for (const re of res) assert.match(p, re); };
  says(one({ do: "jump", by: 30, start: 0, end: 100 }), /"it", with the handle at 50 degrees.*so suddenly.*Set "by" to \d+ mm or less/);
  says(one({ do: "nod", by: 90 }, { at: [0, 40] }), /turns 90 degrees altogether.*60/);
  says(one({ do: "bob", by: 10 }, { at: [0, -20] }), /mm into the lid.*Raise/);
  says(one({ do: "spin", turns: 7 }), /7 turns can't be done/);
  says({ movers: [one({ do: "bob", by: 10 }).movers[0], { ...one({ do: "bob", by: 10 }).movers[0], name: "other", at: [12, 8], layer: 2 }] }, /inside the box.*further apart/);
  says({ ...one({ do: "bob", by: 10 }), still: [{ name: "cloud", at: [0, 60], art: ball() }] }, /"cloud": it hangs in the air/);
  says(one({ do: "sway", by: 10 }, { at: [0, 40], art: [{ shape: "oval", at: [60, 0], size: [10, 10], color: "#000000" }] }), /nothing at its pivot/);
  says({ movers: [{ ...one({ do: "spin", turns: 1 }).movers[0], at: [-10, 8] }, { ...one({ do: "bob", by: 10 }).movers[0], name: "other", at: [18, 8], layer: 3 }] }, /hits "other" as it spins/);
});
test("following the advice gets there", () => {
  for (const start of [{ do: "jump", by: 45, start: 0, end: 150 }, { do: "bob", by: 40, times: 3 }, { do: "jump", by: 26, start: 0, end: 200, hold: 30 }]) {
    const move = { ...start }; let r; for (let i = 0; i < 4; i++) { r = check(parseRecipe(one(move))); if (r.works) break; move.by = Number(r.problems[0].match(/"by" to (\d+)/)?.[1]); assert.ok(move.by >= 2, r.problems[0]); } assert.ok(r.works, r.problems.join());
  }
});
const examples = fs.readdirSync(new URL("../examples/", import.meta.url)).map((f) => [f, check(parseRecipe(fs.readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8")))]);
test("every example works with something to spare", () => { assert.ok(examples.length >= 6); for (const [f, r] of examples) { assert.deepEqual(r.problems, [], f); assert.ok(r.facts.every((x) => x.jam < 0.7 && x.rpm > 60), f); } });
test("printed parts have their true size and stay inside A4 and Letter", () => {
  for (const [f, r] of examples) {
    const pages = sheets(r); assert.ok(pages.length <= 9, `${f} ${pages.length}`);
    for (const p of pages) for (const [, vw, vh, w, h] of p.matchAll(/viewBox="0 0 ([\d.]+) ([\d.]+)" style="width:([\d.]+)mm;height:([\d.]+)mm"/g)) { assert.equal(vw, w); assert.equal(vh, h); assert.ok(+w <= 190 && +h <= 246, `${f} ${w} x ${h}`); }
    const all = pages.join(""); for (const w of r.machine.works) if (w.cam) assert.ok(all.includes(`M${w.cam.points.slice(0, 40).map((q) => q.map((v, i) => Math.round((i ? -v : v) * 100) / 100).join(" ")).join("L")}`), `${f} ${w.name}`);
  }
});
test("text in a recipe never becomes HTML", () => { const r = check(parseRecipe({ ...one({ do: "bob" }), name: "<img src=x>", line: '"><script>' })); r.machine.works[0].name = "<b>x"; assert.doesNotMatch(sheets(r).join(""), /<img|<script|<b>x/); });
test("dollar signs in a name stay dollar signs on the sheet", () => {
  for (const [name, seen] of [["Pay $` now", "Pay $` now"], ["Pay $' now", "Pay $' now"], ["Pay $& now", "Pay $&amp; now"], ["Pay $$ now", "Pay $$ now"]]) {
    const pages = sheets(check(parseRecipe({ ...one({ do: "bob" }), name }))); assert.ok(pages.length > 1);
    pages.forEach((p, i) => assert.ok(p.includes(`><span class="no">${seen}, page ${i + 1} of ${pages.length}</span>`), `${name}: ${p.slice(0, 160)}`));
  }
});
test("a lever's rod ends just under its toothpick and never sinks into its straw", () => {
  for (const [f, r] of examples) r.machine.works.forEach((w, i) => { if (w.kind !== "turn") return; near(w.rodLong + 1, w.pinUp, 1e-9); assert.ok(r.machine.shaft + Math.min(...r.sim[i].lift) + w.rodLong - 7 > w.straw.top, `${f} ${w.name}`); });
  const low = check(parseRecipe(one({ do: "sway", by: 28, times: 1, start: 0 }, { at: [0, 20], art: [{ shape: "oval", at: [0, 0], size: [24, 24], color: "#000000" }] }))); assert.match(low.problems.join("\n"), /comes down into its straw.*Raise its "at" by \d+ mm/);
});
