// The machines you make with a few taps have to work every time, because nobody can fix them with an AI.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { WHO, DOES, COLORS, START, TEXTS, cast, head, recall, score, wording } from "../src/core/cast.js";
import { parseRecipe } from "../src/core/recipe.js";
import { check } from "../src/core/check.js";
import { look } from "../src/core/view.js";
import { mapOf, paths } from "../src/core/shape.js";
import { notes, passed, tooth } from "../src/core/tune.js";
import { sheets } from "../src/web/sheet.js";

const all = Object.keys(WHO).flatMap((who) => Object.keys(DOES).map((does) => ({ who, does, color: "blue", words: 0 })));
test("everybody can do every trick through a whole turn, and it can be printed", () => {
  for (const p of all) { const r = check(cast(p)); assert.deepEqual(r.problems, [], `${p.who} ${p.does}`); assert.ok(r.speed >= 60); const pages = sheets(r).join(""); assert.doesNotMatch(pages, /NaN|undefined/); assert.ok(pages.length > 5000); }
});
test("colours and words change only the looks", () => {
  const bare = (r) => JSON.stringify([r.movers, r.still]).replace(/#[0-9a-f]{6}/g, ""), first = bare(cast(START));
  for (const color of Object.keys(COLORS)) for (const words of [0, 1, 2, "Uncle Bob"]) assert.equal(bare(cast({ ...START, color, words })), first);
});
test("white letters can be read on every box", () => {
  const light = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  for (const [name, [, , front]] of Object.entries(COLORS)) assert.ok((light("#fffaf0") + 0.05) / (light(front) + 0.05) > 4.5, name);
});
test("the words fit on the box, and your own are used as they are", () => {
  for (const p of all) for (let words = 0; words < TEXTS; words++) { const w = wording({ ...p, words }); assert.ok(w.name.length <= 32 && !w.name.includes("{") && w.line, w.name); assert.equal(cast({ ...p, words }).name, w.name); }
  assert.equal(cast({ ...START, words: "  Uncle Bob  " }).name, "Uncle Bob"); assert.equal(cast({ ...START, words: "x".repeat(99) }).name.length, 32); assert.ok(cast({ ...START, words: "   " }).name);
});
test("everybody has exactly one trick worth a 10", () => {
  for (const who of Object.keys(WHO)) { const s = Object.keys(DOES).map((does) => score({ who, does })); assert.equal(s.filter((n) => n === 10).length, 1); assert.ok(s.every((n) => Number.isInteger(n) && n >= 1 && n <= 10)); }
});
test("a saved machine remembers which taps made it, and others don't pretend to", () => {
  for (const [i, p] of all.entries()) if (i % 5 === 0) for (const words of [2, "Uncle Bob"]) { const q = { ...p, color: Object.keys(COLORS)[i % 6], words }; assert.deepEqual(recall(JSON.parse(JSON.stringify(cast(q)))), q); }
  for (const f of fs.readdirSync(new URL("../examples/", import.meta.url))) assert.equal(recall(parseRecipe(fs.readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8"))), null, f);
});
test("every face is one piece of finite numbers", () => { for (const who of Object.keys(WHO)) { const p = paths(head({ who, color: "pink" })); assert.ok(p.every((l) => l.polys.flat(2).every(Number.isFinite)), who); assert.equal(mapOf(p).pieces, 1, who); } });
test("the page can pop the figures up one by one", () => { const r = check(cast(START)), v = look(r, 0), seen = new Set(v.ops.map((o) => o.pop)); assert.equal(v.ops[0].pop, undefined); for (let i = 0; i < v.figures; i++) assert.ok(seen.has(i), `figure ${i}`); assert.equal(v.figures, r.machine.works.length + r.machine.still.length); });

test("a tune is 16 notes for one turn or 32 for two", () => {
  assert.equal(notes("C D").length, 16); assert.equal(notes("C ".repeat(20)).length, 16); assert.equal(notes("C ".repeat(45)).length, 32);
  assert.deepEqual(notes("A a - H").slice(0, 3).map((f) => f && Math.round(f)), [880, 1760, null]);
  for (const who of Object.keys(WHO)) { const n = notes(cast({ ...START, who }).tune); assert.equal(n.length, 32); assert.ok(n.filter(Boolean).length > 12); }
});
test("turning passes every tooth once, forwards and backwards", () => {
  let turn = 0; const heard = []; for (let i = 0; i < 100; i++) { heard.push(...passed(turn, turn + 7.2)); turn += 7.2; } assert.deepEqual(heard, Array.from({ length: 32 }, (_, i) => i + 1));
  const back = []; for (let i = 0; i < 100; i++) { back.push(...passed(turn, turn - 7.2)); turn -= 7.2; } assert.deepEqual(back.slice(0, 32), heard.toReversed());
  assert.deepEqual(passed(5, 5.1), []); assert.deepEqual(passed(0, 3600), [157, 158, 159, 160]);
});
test("the low notes are an octave below, on every fourth tooth, also when turned below zero", () => { const t = notes("C D E F G"); assert.deepEqual(tooth(t, 0), { high: t[0], low: t[0] / 2 }); assert.equal(tooth(t, 1).low, null); assert.equal(tooth(t, -12).high, t[4]); assert.equal(tooth(t, 16).high, t[0]); });
