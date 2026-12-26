// Reads what a chatbot wrote and turns it into a clean scene, or a list of things to fix.
import { paths } from "./shape.js";
export class RecipeError extends Error { constructor(problems) { super(problems.join("\n")); this.problems = problems; } }
export const SHAPES = ["oval", "box", "poly", "line"];
export const MOVES = ["bob", "jump", "sway", "nod", "spin", "lift", "turn"];
export const PLACES = ["backdrop", "behind", "front"];
export const DETAIL = 12000; // corners in all the finished outlines together. A rich machine has about 3000.

// Every whole { ... } in the text, newest first: a copied chat starts with the request, and the example in it is not the answer.
// Small ones are left out, because an AI may quote a piece of its recipe afterwards. An object that never ends means the answer was cut off.
function objects(text) {
  const all = []; let start = -1, depth = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; continue; }
    if (depth && c === '"') quoted = true;
    else if (c === "{") { if (depth || /^\{\s*["\u201c\u201d]/.test(text.slice(i, i + 80))) { if (!depth++) start = i; } }
    else if (c === "}" && depth && !--depth) all.push(text.slice(start, i + 1));
  }
  const keys = (t) => { try { return Object.keys(JSON.parse(t)); } catch { return []; } }, most = all.reduce((a, t) => (t.length > a.length ? t : a), ""), like = keys(most);
  // An answer that was cut off hides the ones after it, so look for a later recipe that is whole.
  if (depth && like.length) for (let at = text.lastIndexOf("{"), tries = 0; at > start && tries < 400; at = text.lastIndexOf("{", at - 1), tries++) {
    for (let end = text.lastIndexOf("}"), k = 0; end > at && k < 6; end = text.lastIndexOf("}", end - 1), k++) { const t = text.slice(at, end + 1); if (keys(t).filter((k) => like.includes(k)).length > 2) return { whole: [t], cut: false }; }
  }
  return { whole: all.filter((t) => t.length > most.length * 0.3 || keys(t).filter((k) => like.includes(k)).length > 2).reverse(), cut: depth > 0 && all.length > 0 && text.length - start > 40 };
}
function readJson(input) {
  if (input && typeof input === "object") return input;
  const text = String(input ?? "");
  if (text.length > 200000) throw new RecipeError(["That is far too long to be a machine."]);
  const { whole, cut } = objects(text), tries = [text, ...(cut ? [] : [...whole, ...[...text.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)].map((m) => m[1]).reverse(), text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)])];
  for (const t of tries) for (const fix of [(x) => x, (x) => x.replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, "$1")]) {
    try { const v = JSON.parse(fix(t.trim())); if (v && typeof v === "object") return v; } catch { /* try the next one */ }
  }
  throw new RecipeError([/\{\s*["\u201c\u201d]/.test(text) ? "The answer is cut off or has a typing mistake in it. Ask your AI to send the whole recipe again as one JSON code block." : "There is no machine in this text. Copy your AI's whole answer, with the part between { and }."]);
}
const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, max) : "");

export function parseRecipe(input) {
  const raw = readJson(input), problems = [], obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  const say = (p) => { if (problems.length < 12) problems.push(p); };
  const num = (v, what, min, max, usual) => { if (v === undefined || v === null) return usual; const n = typeof v === "object" ? NaN : Number(v); if (!Number.isFinite(n)) { say(`${what} should be a number.`); return usual; } if (n < min || n > max) { say(`${what} is ${text(v, 12)}. It should be from ${min} to ${max}.`); return usual; } return Math.round(n * 100) / 100; };
  const pair = (v, what, min, max, usual) => { if (v === undefined || v === null) return [...usual]; if (!Array.isArray(v) || v.length !== 2) { say(`${what} should be a list of 2 numbers.`); return [...usual]; } return v.map((x, i) => num(x, what, min, max, usual[i])); };
  const color = (v, what, usual) => { if (v === undefined || v === null) return usual; if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase(); say(`${what} should look like "#e09f3e".`); return usual; };
  const one = (v, what, all, usual) => { if (v === undefined || v === null) return usual; const t = text(v, 20).toLowerCase(); if (all.includes(t)) return t; say(`${what} should be one of: ${all.join(", ")}.`); return usual; };
  const many = (v, what, most) => { if (v === undefined || v === null) return []; if (!Array.isArray(v)) { say(`${what} should be a list.`); return []; } if (v.length > most) say(`${what} can hold at most ${most}, and there are ${v.length}.`); return v.slice(0, most); };

  const drawing = (list, who) => {
    const art = [];
    for (const [i, l] of many(list, `${who}: "art"`, 40).entries()) {
      const o = obj(l), w = `${who}, shape ${i + 1}`; if (!o) { say(`${w} should look like { "shape": "oval", "at": [0, 20], "size": [30, 40], "color": "#e4572e" }.`); continue; }
      const s = { shape: one(o.shape, `${w}: "shape"`, SHAPES, "oval"), color: color(o.color, `${w}: "color"`, "#e09f3e") };
      if (s.shape === "oval" || s.shape === "box") Object.assign(s, { at: pair(o.at, `${w}: "at"`, -150, 150, [0, 0]), size: pair(o.size, `${w}: "size"`, 0.5, 200, [10, 10]), turn: num(o.turn, `${w}: "turn"`, -360, 360, 0) }, s.shape === "box" ? { round: num(o.round, `${w}: "round"`, 0, 100, 0) } : {});
      else {
        const least = s.shape === "poly" ? 3 : 2, pts = many(o.points, `${w}: "points"`, 40);
        if (pts.length < least) { say(`${w}: "points" needs at least ${least} points, such as [[0, 0], [10, 0], [5, 12]].`); continue; }
        s.points = pts.map((p) => pair(p, `${w}: a point`, -150, 150, [0, 0])); s.smooth = o.smooth === true; if (s.shape === "line") s.width = num(o.width, `${w}: "width"`, 0.4, 40, 2);
      }
      if (o.mirror === true) s.mirror = true;
      art.push(s);
    }
    if (!art.length) say(`${who} needs "art": a list of shapes.`);
    return art;
  };
  const moving = (v, who) => {
    const o = obj(v), w = `${who}: "move"`; if (!o) { say(`${w} should look like { "do": "bob", "by": 15, "times": 2 }.`); return { do: "bob", by: 10, times: 1, start: 0 }; }
    const d = one(o.do, `${w}, "do"`, MOVES, "bob"), n = (k, min, max, usual) => num(o[k], `${w}, "${k}"`, min, max, usual), whole = (k, max) => Math.round(n(k, 1, max, 1));
    if (d === "bob") return { do: d, by: n("by", 2, 60, 15), times: whole("times", 8), start: n("start", 0, 360, 0) };
    if (d === "sway") return { do: d, by: n("by", 2, 90, 15), times: whole("times", 8), start: n("start", 0, 360, 0) };
    if (d === "spin") return { do: d, turns: n("turns", 0.25, 8, 1) };
    if (d === "jump" || d === "nod") {
      const m = { do: d, by: d === "jump" ? n("by", 2, 80, 20) : n("by", -120, 120, 25), start: n("start", 0, 360, 0), end: n("end", 0, 720, 360), hold: n("hold", 0, 300, 0), times: whole("times", 8) }; if (m.end <= m.start) m.end += 360;
      if (d === "nod" && Math.abs(m.by) < 2) say(`${w}, "by" is too small to see. Use at least 2 degrees.`);
      if (m.end - m.start > 360.01) say(`${w}: from "start" to "end" is more than one whole turn of the handle (360).`);
      else if ((m.end - m.start) / m.times - m.hold < 20) say(`${w}: there is no time left to move. Make "hold" shorter, or "start" to "end" longer.`);
      return m;
    }
    const max = d === "lift" ? 80 : 120, steps = many(o.steps, `${w}, "steps"`, 24).map((p) => { const q = pair(p, `${w}, a step`, -720, 720, [0, 0]); return [num(q[0], `${w}, a step's handle angle`, 0, 360, 0), num(q[1], `${w}, a step's value`, -max, max, 0)]; });
    for (let i = 1; i < steps.length; i++) if (steps[i][0] - steps[i - 1][0] < 5) { say(`${w}: the steps should go round the handle in order, at least 5 degrees apart, such as [[0, 0], [90, 20], [200, 0]].`); break; }
    if (steps.length > 1 && steps.at(-1)[0] >= 355 + steps[0][0]) { if (Math.abs(steps.at(-1)[1] - steps[0][1]) > 0.01) say(`${w}: after 360 degrees it has to be back where it started.`); steps.pop(); }
    if (steps.length < 2 || steps.every((s) => Math.abs(s[1] - steps[0]?.[1]) < 2)) say(`${w}: "steps" needs at least two different places, such as [[0, 0], [90, 20], [200, 0]].`);
    return { do: d, steps };
  };

  const recipe = { name: text(raw.name, 32) || "A small machine", line: text(raw.line, 110), wall: color(raw.wall, '"wall"', "#7fb7a6"), box: color(raw.box, '"box"', "#c23b22"), tune: text(raw.tune, 90) || "C - E G - E D - F A - G E D C -", movers: [], still: [] };
  many(raw.movers, '"movers"', 4).forEach((l, i) => {
    const o = obj(l); if (!o) { say(`Mover ${i + 1} should look like { "name": "whale", "at": [0, 10], "move": {...}, "art": [...] }.`); return; }
    const name = text(o.name, 24) || `mover ${i + 1}`;
    recipe.movers.push({ name, at: pair(o.at, `"${name}": "at"`, -90, 150, [0, 10]), layer: Math.round(num(o.layer, `"${name}": "layer"`, 1, 3, 1)), move: moving(o.move, `"${name}"`), art: drawing(o.art, `"${name}"`) });
  });
  many(raw.still, '"still"', 6).forEach((l, i) => {
    const o = obj(l); if (!o) { say(`Still thing ${i + 1} should look like { "name": "table", "at": [0, 0], "where": "behind", "art": [...] }.`); return; }
    const name = text(o.name, 24) || `still ${i + 1}`;
    recipe.still.push({ name, at: pair(o.at, `"${name}": "at"`, -90, 150, [0, 0]), where: one(o.where, `"${name}": "where"`, PLACES, "behind"), art: drawing(o.art, `"${name}"`) });
  });
  const names = [...recipe.movers, ...recipe.still].map((f) => f.name.toLowerCase()); if (new Set(names).size < names.length) say("Two things have the same name. Give every figure its own name, so that you can tell the parts apart.");
  if (!recipe.movers.length && !problems.length) say('The recipe needs "movers": 1 to 4 figures that move.');
  if (!problems.length) {
    const corners = (f) => paths(f.art).reduce((sum, l) => sum + l.polys.reduce((n, p) => n + p.length, 0), 0), figures = [...recipe.movers, ...recipe.still].map((f) => [f.name, corners(f)]).sort((a, b) => b[1] - a[1]), all = figures.reduce((n, f) => n + f[1], 0);
    if (all > DETAIL) say(`The drawings have about ${Math.ceil(all / DETAIL)} times as much detail as a page can move, most of it in "${figures[0][0]}". Use fewer shapes and fewer points, above all in "line" shapes with "smooth" and "mirror".`);
  }
  if (problems.length) throw new RecipeError(problems);
  return recipe;
}
