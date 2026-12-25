import test from "node:test";
import assert from "node:assert/strict";
import { parseRecipe, RecipeError, MOVES } from "../src/core/recipe.js";
import { chatPrompt, changePrompt, fixPrompt, EXAMPLE } from "../src/core/prompt.js";
import { check } from "../src/core/check.js";

const shape = { shape: "oval", at: [0, 15], size: [30, 30], color: "#c23b22" }, mover = { name: "a", at: [0, 8], move: { do: "bob" }, art: [shape] };
test("finds the recipe inside a chatty answer", () => {
  assert.equal(parseRecipe(`Sure! Here it is:\n\`\`\`json\n${EXAMPLE}\n\`\`\`\nEnjoy!`).name, "Fish on Friday");
});
test("the example in the guide works", () => assert.deepEqual(check(parseRecipe(EXAMPLE)).problems, []));
test("reading a recipe twice changes nothing", () => { const r = parseRecipe(EXAMPLE); assert.deepEqual(parseRecipe(JSON.parse(JSON.stringify(r))), r); });
test("every move in the guide can be read", () => { for (const d of MOVES) assert.ok(parseRecipe({ movers: [{ ...mover, move: { do: d, steps: [[0, 0], [90, 20]] } }] })); });
test("mistakes are explained, never crash", () => {
  const deep = JSON.parse("[".repeat(3000) + "]".repeat(3000));
  for (const bad of ["", "hello", "{", '{"movers":', null, undefined, 7, [], {}, { movers: [] }, { movers: "x" }, { movers: [null] }, { movers: [{ ...mover, art: [] }] }, { movers: [{ ...mover, art: deep }] }, { movers: [{ ...mover, move: { do: "fly" } }] }, { movers: Array(5).fill(mover) }, { movers: [mover, mover] }, { movers: [{ ...mover, art: Array(1e5).fill(shape) }] }, { movers: [{ ...mover, move: { do: "lift", steps: [[90, 0], [10, 5]] } }] }, { movers: [{ ...mover, move: { do: "jump", start: 0, end: 30, hold: 29 } }] }, { movers: [{ ...mover, art: [{ shape: "poly", points: [[0, 0]] }] }] }]) {
    assert.throws(() => parseRecipe(bad), (e) => e instanceof RecipeError && e.problems.length > 0 && e.problems.length <= 12 && e.problems.every((p) => typeof p === "string" && p), JSON.stringify(bad)?.slice(0, 60));
  }
});
test("wild numbers either get an explanation or a finite machine", () => {
  for (const v of [1e9, -1e9, 0, 0.001, "7", NaN, null, {}, [], 360, 90]) for (const make of [(x) => ({ ...mover, at: [x, x] }), (x) => ({ ...mover, art: [{ ...shape, size: [x, x] }] }), ...MOVES.map((d) => (x) => ({ ...mover, move: { do: d, by: x, times: x, start: x, end: x, hold: x, turns: x, steps: [[0, 0], [x, x]] } }))]) {
    let r; try { r = parseRecipe({ movers: [make(v)] }); } catch (e) { assert.ok(e instanceof RecipeError, e.stack); continue; }
    const c = check(r); assert.ok(c.problems.every((p) => !/NaN|undefined|Infinity/.test(p)), c.problems.join()); if (c.works) assert.ok(c.sim.every((s) => s.lift.every(Number.isFinite) && s.angle.every(Number.isFinite)));
  }
});
test("a drawing with far too much detail is refused, and the heaviest allowed one is checked in reasonable time", () => {
  const pts = Array.from({ length: 40 }, (_, i) => [75 * Math.cos(i * 2.4), 75 + 74 * Math.sin(i * 2.4)]), shape = { shape: "poly", smooth: true, points: pts, color: "#112233" }, art = Array(5).fill(shape), wild = Array(40).fill({ ...shape, shape: "line", mirror: true });
  assert.throws(() => parseRecipe({ movers: [{ name: "hairball", at: [0, 20], move: { do: "bob", by: 10 }, art: wild }] }), /times as much detail[^]*hairball/);
  const r = parseRecipe({ movers: [1, 2, 3, 3].map((layer, i) => ({ name: `m${i}`, layer, at: [i * 10, 20], move: { do: "sway", by: 20, times: 2 }, art })), still: Array.from({ length: 6 }, (_, i) => ({ name: `s${i}`, at: [0, 0], art })) }), t = performance.now();
  assert.equal(check(r).works, false); assert.ok(performance.now() - t < 8000);
});
test("the prompts carry the wish, the guide and the machine", () => {
  assert.match(chatPrompt("a llama"), /a llama[^]*THE SPACE[^]*Fish on Friday/);
  assert.match(changePrompt("add a hat", parseRecipe(EXAMPLE)), /add a hat[^]*Fish on Friday/);
  assert.match(fixPrompt(["the hat hangs"], "{ broken"), /the hat hangs[^]*\{ broken/);
});
