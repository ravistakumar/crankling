// A machine from a few taps, with no AI: who stands on the box, what they do, a colour, and the words on the front.
// It only writes a recipe. That goes through the same reading and the same whole turn as any other.
import { shade } from "./view.js";
import { parseRecipe } from "./recipe.js";

const CREAM = "#ffe7c7", WHITE = "#fffaf0", DARK = "#2a1a1f", RED = "#c8322b", WOOD = "#a5613f";
const oval = (x, y, w, h, color, more) => ({ shape: "oval", at: [x, y], size: [w, h], turn: 0, color, ...more }), box = (x, y, w, h, color, round = 0, more) => ({ shape: "box", at: [x, y], size: [w, h], turn: 0, color, round, ...more });
const poly = (points, color, more) => ({ shape: "poly", points, color, ...more }), line = (points, width, color, more) => ({ shape: "line", points, width, color, smooth: true, ...more }), both = { mirror: true }, soft = { smooth: true };
const eyes = (x, y, white, black, look = 1.5) => [oval(-x, y, white, white, WHITE, both), oval(-x + look, y, black, black * 1.2, DARK), oval(x + look, y, black, black * 1.2, DARK)];

// Everybody is 38 mm tall up to the neck. A body stands on 0, and a head is drawn around the neck, so that it can nod.
const NECK = 38, BELLY = 22;
const torso = (c) => poly([[-16, 1], [-19, 18], [-10, 38], [10, 38], [19, 18], [16, 1], [0, 0.5]], c, soft), neck = (c) => box(0, 40, 15, 14, c, 4), chin = (c) => box(0, 1, 14, 14, c, 4);
export const WHO = {
  cat: { label: "Cat", ten: "falls", body: (c, d) => [line([[13, 6], [25, 9], [25, 25]], 6, d), torso(c), oval(0, 16, 20, 26, CREAM), oval(-9, 4.5, 14, 8, CREAM, both), neck(c)],
    head: (c, d) => [poly([[-21, 24], [-20, 45], [-6, 36]], c, both), poly([[-18, 32], [-17, 40], [-11, 36]], "#ffb7a0", both), chin(c), oval(0, 21, 46, 38, c), line([[0, 39], [0, 32]], 3, d), line([[-6, 38], [-5, 32]], 3, d, both), oval(0, 12, 24, 15, CREAM), ...eyes(9, 23, 12, 5.5), poly([[-3, 17], [3, 17], [0, 13.5]], "#c8443a"), line([[-5, 10], [-2, 9], [0, 12], [2, 9], [5, 10]], 1.3, DARK), line([[-12, 13], [-27, 15]], 0.9, DARK, both), line([[-12, 10.5], [-27, 9]], 0.9, DARK, both)] },
  dog: { label: "Dog", ten: "jumps", body: (c, d) => [line([[13, 7], [23, 14], [24, 24]], 6, c), torso(c), oval(0, 15, 20, 24, CREAM), oval(-9, 4.5, 14, 8, d, both), neck(c), box(0, 35, 23, 5, RED, 2), oval(0, 31, 6, 6, "#ffd45c")],
    head: (c, d) => [chin(c), oval(0, 21, 42, 38, c), oval(9, 24, 17, 19, d), oval(-21, 19, 13, 30, d, { turn: 10, mirror: true }), oval(0, 3.5, 8, 11, "#ef7f8c"), oval(0, 11, 26, 16, CREAM), ...eyes(8.500, 25, 10, 5.5), oval(0, 16, 10, 7, DARK), line([[-7, 9], [-3, 7], [0, 10], [3, 7], [7, 9]], 1.4, DARK)] },
  frog: { label: "Frog", ten: "peeks", body: (c, d) => [oval(-14, 4, 20, 8, d, both), torso(c), oval(0, 17, 23, 27, "#f4f0b8"), line([[-15, 27], [-22, 17], [-17, 9]], 5, d, both), neck(c)],
    head: (c, d) => [oval(-12, 36, 19, 19, c, both), chin(c), oval(0, 19, 50, 33, c), oval(-12, 37, 13, 13, WHITE, both), oval(-10, 37, 6, 7.5, DARK), oval(14, 37, 6, 7.5, DARK), line([[-18, 17], [-9, 11], [0, 9.5], [9, 11], [18, 17]], 2, DARK), oval(-3, 24, 2, 2, d, both), oval(-18, 21, 7, 5, "#f29a9a", both)] },
  chicken: { label: "Chicken", ten: "dances", body: (c, d) => [line([[-6, 11], [-6, 2]], 3, "#e8892b", both), line([[-11, 1.6], [-2, 1.6]], 3, "#e8892b", both), oval(0, 22, 40, 34, c), oval(-18, 22, 12, 23, d, { turn: 12, mirror: true }), line([[-6, 21], [-3, 18], [0, 21], [3, 18], [6, 21]], 1.8, d), neck(c)],
    head: (c, d) => [oval(-7, 38, 11, 12, RED, both), oval(0, 41, 12, 14, RED), chin(c), oval(0, 21, 36, 38, c), oval(0, 8, 8, 12, RED), ...eyes(8, 25, 12, 5, 0.5), poly([[-8, 18], [8, 18], [0, 9]], "#f2a02b"), line([[-6, 16], [6, 16]], 1.2, "#b5661a")] },
  granny: { label: "Granny", ten: "spins", body: (c, d) => [oval(-8, 4, 14, 8, DARK, both), poly([[-22, 4], [-10, 38], [10, 38], [22, 4]], c), poly([[-11, 5], [-7, 27], [7, 27], [11, 5]], WHITE), line([[-11, 34], [-19, 24], [-9, 19]], 6, d, both), oval(0, 19, 12, 8, "#f0c09a"), neck("#f0c09a"), box(0, 37, 21, 5, WHITE, 2)],
    head: (c) => [oval(0, 43, 19, 17, "#c9c9d2"), chin("#f0c09a"), oval(0, 23, 45, 39, "#d9d9e0"), oval(0, 18, 36, 33, "#f0c09a"), poly([[-18, 24], [-8, 34], [0, 30], [8, 34], [18, 24], [10, 41], [-10, 41]], "#d9d9e0", soft), line([[-16, 21], [16, 21]], 1.6, c), oval(-8, 20, 15, 14, c, both), oval(-8, 20, 11.5, 10.5, WHITE, both), oval(-7, 20, 4.5, 5.5, DARK), oval(9, 20, 4.5, 5.5, DARK), oval(-12, 10, 7, 4.5, "#ee9a8a", both), line([[-6, 8], [0, 5.5], [6, 8]], 1.8, "#9c3b34")] },
  robot: { label: "Robot", ten: "nods", body: (c, d) => [box(-9, 6, 9, 12, d, 0, both), box(-10, 2.5, 14, 5, DARK, 1, both), box(0, 24, 38, 28, c, 4), line([[-20, 31], [-25, 22], [-21, 13]], 5, d, both), box(0, 23, 24, 15, WHITE, 2), oval(-6, 24, 6, 6, RED), oval(2, 24, 6, 6, "#ffd45c"), line([[7, 20], [7, 27]], 2, DARK), neck(d)],
    head: (c, d) => [line([[0, 34], [0, 43]], 3, d), oval(0, 44, 9, 9, RED), chin(d), box(-22, 21, 8, 12, d, 2, both), box(0, 20, 42, 32, c, 5), box(-9, 25, 14, 12, "#fff0a8", 2, both), box(-7.5, 25, 5, 7, DARK, 1), box(10.5, 25, 5, 7, DARK, 1), box(0, 11, 24, 7, DARK, 2), line([[-6, 9], [-6, 13]], 1.5, WHITE, both), line([[0, 9], [0, 13]], 1.5, WHITE)] },
};
// [the figure, the wall behind, the front of the box]
export const COLORS = { orange: ["#e07a2f", "#8fd0d8", "#2f5d62"], yellow: ["#f2c230", "#6fb8b4", "#7a3b22"], green: ["#5cab58", "#f6bba6", "#2c5a45"], blue: ["#4f93d6", "#f0b84f", "#25406e"], purple: ["#9a74c9", "#f5d08a", "#4f3479"], pink: ["#ee7fa6", "#a9d8ee", "#8c2f5a"] };

const up = (art, by) => art.map((s) => (s.points ? { ...s, points: s.points.map(([x, y]) => [x, y + by]) } : { ...s, at: [s.at[0], s.at[1] + by] })), X = -28;
const whole = (w, c, d, low = 0) => up([...w.body(c, d), ...up(w.head(c, d), NECK)], -low), prop = (name, art, x = X) => ({ name, at: [x, 0], where: "front", art });
const mover = (name, y, move, art, layer = 2) => ({ name, at: [X, y], layer, move, art });
export const DOES = {
  jumps: { label: "Jumps", card: 190, words: [["The {W} Has Landed", "And again. And again."], ["Look, No Floor", "The floor would like a word."], ["Almost Touched the Ceiling", "It was only two metres off."]],
    set: (n, w, c, d) => [[mover(n, 13, { do: "jump", by: 26, start: 20, end: 280 }, whole(w, c, d))], [prop("trampoline", [line([[-24, 8], [-27, 1.6]], 3, DARK, both), box(0, 8, 58, 6, "#3b3f58", 3), box(0, 9, 46, 2, "#8fd0d8", 1)])]] },
  dances: { label: "Dances", card: 200, words: [["Nobody Is Watching", "The snail is watching."], ["{W} on the Dance Floor", "A doctor has advised against it."], ["One Good Song", "It has been on since March."]],
    set: (n, w, c, d) => [[mover(n, 33, { do: "sway", by: 14, times: 2, start: 0 }, whole(w, c, d, BELLY))], [prop("dance floor", [box(0, 3.5, 66, 7, "#4a3566", 2), ...[-24, -12, 0, 12, 24].map((x, i) => oval(x, 4, 5, 4, ["#ffd45c", "#ef7f8c", "#8fd0d8"][i % 3]))])]] },
  spins: { label: "Spins", card: 170, words: [["Slightly Too Much Coffee", "Six cups. It was a small spoon."], ["{W} Goes Round", "So does everything else now."], ["Looking for the Exit", "It was behind you. Now it isn't."]],
    set: (n, w, c, d) => [[mover(n, 13, { do: "spin", turns: 2 }, whole(w, c, d))], [prop("little stage", [box(0, 4, 60, 8, RED, 2), box(0, 6, 60, 2, "#ffd45c")])]] },
  peeks: { label: "Peeks out", card: 210, words: [["There Is No {W} Here", "Please look at another box."], ["Is It Gone Yet?", "The snail has not gone."], ["Best Hiding Place Ever", "Day nine. Nobody is looking."]],
    set: (n, w, c, d) => [[mover(n, 16, { do: "jump", by: 26, start: 10, end: 340, hold: 40 }, [box(0, -4, 24, 16, n === "granny" ? c : n === "robot" ? d : c, 4), ...w.head(c, d)])], [prop("crate", [box(0, 25, 66, 50, WOOD), ...[8.5, 25, 41.5].map((y) => box(0, y, 58, 13, "#c98a5e", 1)), line([[-26, 7], [26, 43]], 5, WOOD, { smooth: false }), ...[-30, 30].flatMap((x) => [5, 45].map((y) => oval(x, y, 2.4, 2.4, DARK)))])]] },
  falls: { label: "Falls over", card: 190, words: [["I Meant to Do That", "The banana says otherwise."], ["{W} Versus Banana", "The banana leads, 412 to 0."], ["Gravity Still Works", "Checked again this morning."]],
    set: (n, w, c, d) => [[mover(n, 34, { do: "nod", by: -48, start: 40, end: 340, hold: 60 }, whole(w, c, d, BELLY))], [prop("banana skin", [poly([[-3, 14], [3, 14], [5, 7], [17, 1], [6, 2], [0, 1], [-6, 2], [-17, 1], [-5, 7]], "#ffd23f"), line([[0, 13], [0, 4]], 1.3, "#c4921a"), box(0, 15, 4, 5, "#6b4a1c", 1)], X + 24)]] },
  nods: { label: "Nods off", card: 215, words: [["{W} at Work", "This meeting could have been a nap."], ["Just Resting My Eyes", "Since lunch. Tuesday's lunch."], ["Employee of the Month", "The other one is a snail."]],
    set: (n, w, c, d) => [[mover(`${n} head`, NECK, { do: "turn", steps: [[0, 0], [150, 30], [260, -6], [320, 0]] }, w.head(c, d))], [{ name: `${n} body`, at: [X, 0], where: "behind", art: w.body(c, d) }, prop("desk", [box(0, 10, 62, 20, "#8c4a32", 1), box(0, 20, 68, 5, "#5f2f20", 2), box(-20, 26, 9, 9, WHITE, 1), box(0, 10, 14, 4, "#ffd45c", 1)])]] },
};

// The snail is the jury. Everybody has exactly one trick that it gives a 10.
const DIGITS = ["1,1 -1,1 -1,-1 1,-1 1,1", "-.6,.6 0,1 0,-1", "-1,1 1,1 1,0 -1,0 -1,-1 1,-1", "-1,1 1,1 1,-1 -1,-1/-.4,0 1,0", "-1,1 -1,0 1,0/1,1 1,-1", "1,1 -1,1 -1,0 1,0 1,-1 -1,-1", "1,1 -1,1 -1,-1 1,-1 1,0 -1,0", "-1,1 1,1 -.2,-1", "1,1 -1,1 -1,-1 1,-1 1,1/-1,0 1,0", "1,0 -1,0 -1,1 1,1 1,-1 -1,-1"].map((s) => s.split("/").map((l) => l.split(" ").map((p) => p.split(",").map(Number))));
export function score({ who, does }) { if (WHO[who].ten === does) return 10; return 1 + ((Object.keys(WHO).indexOf(who) * 5 + Object.keys(DOES).indexOf(does) * 7 + 2) % 9); }
const jury = (n, start) => {
  const digits = String(n).split("").map(Number), wide = digits.length > 1 ? 3 : 4.2;
  const ink = digits.flatMap((g, i) => DIGITS[g].map((l) => line(l.map(([x, y]) => [x * wide + (digits.length > 1 ? (i ? 4.5 : -5) : 0), 22 + y * 6.500]), 2.6, n === 10 ? "#2c7a45" : RED, { smooth: false })));
  return [{ name: "score", at: [62, 4], layer: 1, move: { do: "jump", by: 30, start, end: start + 260, hold: 20 }, art: [box(0, 6, 5, 12, "#b9824e"), oval(0, 22, 28, 28, WHITE), ...ink] },
    prop("snail", [poly([[-24, 1], [-25, 8], [-10, 9], [22, 7], [27, 1]], "#d9b98a", soft), line([[-21, 6], [-23, 17]], 7, "#d9b98a"), line([[-25, 18], [-28, 27]], 1.8, "#d9b98a"), line([[-21, 18], [-19, 27]], 1.8, "#d9b98a"), oval(-28, 28, 5, 5, WHITE), oval(-19, 28, 5, 5, WHITE), oval(-27.5, 28, 2.4, 2.4, DARK), oval(-18.5, 28, 2.4, 2.4, DARK), oval(4, 19, 34, 32, "#8a5a83"), oval(5, 18, 24, 22, "#b98ab0"), oval(6, 17, 14, 12, "#8a5a83"), oval(7, 16.5, 5, 4.5, "#e3c3dc"), line([[-26, 12], [-22, 12.5]], 1.2, DARK)], 62)];
};

export const TEXTS = 3;
export const START = { who: "chicken", does: "falls", color: "yellow", words: 0 };
export const head = ({ who, color }) => WHO[who].head(COLORS[color][0], shade(COLORS[color][0], 0.72));
export function wording({ who, does, words }) { const own = typeof words === "string" && words.trim(), [name, tail] = DOES[does].words[own || typeof words === "string" ? 0 : words % TEXTS]; return { name: own ? words.trim().slice(0, 32) : name.replace("{W}", WHO[who].label), line: tail }; }
export function cast(pick) {
  const { who, does, color } = pick, [c, wall, front] = COLORS[color], d = shade(c, 0.72), act = DOES[does], [movers, still] = act.set(who, WHO[who], c, d), [card, snail] = jury(score(pick), act.card);
  return parseRecipe({ ...wording(pick), wall, box: front, tune: TUNES[who], movers: [...movers, card], still: [...still, snail] });
}
// Old songs that belong to everybody, two turns of the handle long.
const TUNES = {
  cat: "E - D - C - - - E - D - C - - - G - F F E - - - G - F F E - - -",
  dog: "G G D D E E D D G G A A B - G - B - c c c - - - A - B B B - - -",
  frog: "G A G F E F G - D E F - E F G - G A G F E F G - D - G - E C - -",
  chicken: "G G G D E E D - B B A A G - - - G G G D E E D - B B A A G - - -",
  granny: "C C G G A A G - F F E E D D C - G G F F E E D - G G F F E E D -",
  robot: "G A B G G A B G B c d - B c d - d d B G d d B G G D G - G D G -",
};
// Which taps made this machine? So that you can go on with one you made before.
export function recall(recipe) {
  const who = Object.keys(WHO).find((k) => recipe.movers?.[0]?.name.split(" ")[0] === k), color = Object.keys(COLORS).find((k) => COLORS[k][2] === recipe.box); if (!who || !color) return null;
  const body = JSON.stringify([recipe.movers, recipe.still]);
  for (const does of Object.keys(DOES)) { const p = { who, does, color, words: 0 }, r = cast(p); if (JSON.stringify([r.movers, r.still]) !== body) continue; for (let i = 0; i < TEXTS; i++) if (wording({ ...p, words: i }).name === recipe.name) return { ...p, words: i }; return { ...p, words: recipe.name }; }
  return null;
}
