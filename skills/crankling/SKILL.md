---
name: crankling
description: Design a printable cardboard automaton, a box with a handle where little paper figures jump, nod, sway or spin when you turn it. The program designs and checks the cams and levers. Use when someone asks for a moving cardboard machine, a crank toy, an automaton, cams, a rainy day or school project with a parcel box.
license: MIT
---

# crankling

You describe a funny little scene and what each figure does, in a JSON recipe. The crankling program designs the cams, levers and wheels, turns the machine through 360 degrees to check it, and makes a page to play with and print. Don't try to work out cam shapes yourself.

## Steps

1. Write the recipe to a file such as `machine.json`, following the guide below.
2. Run `node <crankling folder>/bin/crankling.mjs make machine.json --picture`. The crankling folder is two levels above this file.
3. If it lists problems, fix the recipe and run it again. It names the figure, the handle angle and what to change.
4. With `--picture` it also saves a PNG of the open box at four moments of one turn. Look at it if you can. Fix anything that looks wrong or unclear.
5. Give the user the HTML page. Tell them to print it at 100%, and that an adult should cut the thick card and snip the sharp skewer tips. Nobody has built one of these yet, so don't promise that it works at the first try.

## Recipe guide

crankling makes automata: a cardboard box with a handle on the right side. Inside, cams on a skewer lift rods, and on top of the box little paper figures move. You design the scene and say what each figure does in one turn of the handle. crankling designs the cams, levers and wheels, turns the whole machine through 360 degrees to check it, and prints the parts.

THE SPACE
- Numbers are millimetres, seen from the front. x goes to the right, and 0 is the middle of the lid. y goes UP, and 0 is the top of the lid.
- Keep the scene between x = -85 and 85, and lower than about 120. Good figures are 35 to 60 high. The box is at most 184 wide.
- Angles are degrees. Plus tips to the RIGHT (clockwise), minus to the left. The handle goes from 0 to 360.

THE RECIPE is one JSON object:
- "name": up to 32 characters, printed large on the box. "line": one short, dry, funny caption, up to 110 characters.
- "wall": background color, "box": color of the box front, dark enough for white letters. Both like "#e09f3e".
- "tune": 16 notes that play as the handle turns, one turn long: C D E F G A B, lower case for the next octave, and - for a rest, separated by spaces. 32 notes last two turns.
- "movers": 1 to 4 figures that move. "still": up to 6 things that don't.

EACH MOVER: { "name", "at": [x, y], "layer", "move", "art" }
- "art" is drawn around its own [0, 0], and "at" says where that point goes on the box.
- "layer": 1, 2 or 3. 3 is the closest to the viewer. Movers in the same layer must never touch, at any angle. In different layers they may overlap.
- "move" is one of these:
  { "do": "bob", "by": 12, "times": 2, "start": 0 }  goes up and down smoothly, "by" in mm.
  { "do": "jump", "by": 24, "start": 20, "end": 250, "hold": 0, "times": 1 }  goes up, stays for "hold" degrees of the handle, comes down by "end", then rests. "end" may be up to 720 to go past the start of the turn.
  { "do": "sway", "by": 15, "times": 2, "start": 0 }  leans left and right, 15 degrees each way.
  { "do": "nod", "by": -25, "start": 40, "end": 300, "hold": 40, "times": 1 }  tips by 25 degrees to the left and comes back. For arms, heads, lids, flaps, hammers, things that fall over.
  { "do": "spin", "turns": 2 }  turns round and round on its rod, 0.5 to 3.5 times.
  { "do": "lift", "steps": [[0, 0], [90, 20], [200, 5]] }  your own list of [handle angle, height in mm].
  { "do": "turn", "steps": [[0, -20], [120, 20], [240, 0]] }  the same with angles.
- bob, jump and lift: a rod runs up the back of the figure at x = 0 of its art, so a shape at least 10 mm high has to be there.
- spin: the figure needs free room all around, as wide as itself.
- sway, nod and turn: [0, 0] in the art is the pivot, where a toothpick goes through. It must be well inside a shape. The lever needs the pivot to be 20 mm or more above the lid. If a still figure "behind" covers the pivot, that figure holds it. Otherwise it gets a cardboard post.

EACH STILL THING: { "name", "at": [x, 0], "where", "art" }. "where" is "backdrop" (back edge of the lid), "behind" (just behind the movers) or "front" (in front of everything). They are glued to the lid, so the lowest point has to be at height 0. Things in "front" are good for hiding where figures come from: a toaster, a chimney, waves.

ART is a list of up to 40 shapes, painted in order, later ones on top: oval, box, poly, line.
- { "shape": "oval" or "box", "at": [middle x, middle y], "size": [width, height], "turn": 0, "color": "#c23b22" }. A box can have "round": corner radius.
- { "shape": "poly", "points": [[x, y], ...], "smooth": true, "color" }. "smooth" makes a soft, organic outline.
- { "shape": "line", "points": [[x, y], ...], "width": 2, "smooth": true, "color" }. For mouths, whiskers, arms, tails.
- Add "mirror": true to any shape to draw it again on the other side of x = 0. Good for eyes, ears and legs.
- All shapes of one figure must touch or overlap, because it is cut out in one piece, 2 mm outside the drawing.
- Give figures big heads, clear outlines, eyes with a white and a dark pupil that look at something, and an expression.

WHAT THE CARDBOARD CAN DO
- A cam can't make sudden moves. For a jump of 24 mm use at least 220 degrees of the handle. 15 mm can be done in 160 degrees. For bob, 15 mm works 1 or 2 times, and 8 mm 3 times.
- A lever can do 60 degrees altogether at most, and 20 to 40 looks good. Give a nod of 40 degrees at least 200 degrees of the handle.
- Every figure's works need about 32 mm along the shaft, so rods of different figures must be 32 mm or more apart in x. A lever's rod stands 16 to 30 mm beside its pivot, on the side that crankling finds best.

WHAT MAKES IT FUNNY
- Cause and effect that go round forever: one figure does something, another reacts a little later. Use "start" to put the reaction after the cause.
- Something ordinary, taken seriously. Two or three movers with one clear joke are better than four without.

## Example

```json
{
  "name": "Fish on Friday",
  "line": "The cat has been here since Tuesday.",
  "wall": "#8fd0d8",
  "box": "#a5282c",
  "tune": "C - E - G - E - A - G - E D C -",
  "movers": [
    { "name": "fish", "at": [-42, 16], "layer": 1, "move": { "do": "jump", "by": 24, "start": 20, "end": 250 },
      "art": [
        { "shape": "poly", "points": [[13, 16], [26, 26], [26, 6]], "color": "#c8561f" },
        { "shape": "oval", "at": [0, 16], "size": [36, 24], "color": "#f0803c" },
        { "shape": "oval", "at": [-9, 19], "size": [8, 9], "color": "#fffaf0" },
        { "shape": "oval", "at": [-10, 19], "size": [4, 5], "color": "#2a1a1f" },
        { "shape": "line", "points": [[-15, 11], [-11, 9], [-8, 11]], "width": 1.6, "smooth": true, "color": "#2a1a1f" }
      ] },
    { "name": "cat head", "at": [40, 44], "layer": 1, "move": { "do": "nod", "by": -20, "start": 40, "end": 340, "hold": 60 },
      "art": [
        { "shape": "poly", "points": [[-20, 26], [-19, 45], [-6, 36]], "color": "#4a4458", "mirror": true },
        { "shape": "oval", "at": [0, 18], "size": [46, 40], "color": "#4a4458" },
        { "shape": "oval", "at": [-10, 21], "size": [12, 12], "color": "#ffd45c", "mirror": true },
        { "shape": "oval", "at": [-12, 21], "size": [5, 9], "color": "#2a1a1f" },
        { "shape": "oval", "at": [8, 21], "size": [5, 9], "color": "#2a1a1f" },
        { "shape": "poly", "points": [[-3, 13], [3, 13], [0, 10]], "color": "#f2a3ac" },
        { "shape": "box", "at": [0, 0], "size": [16, 14], "round": 4, "color": "#4a4458" }
      ] }
  ],
  "still": [
    { "name": "cat body", "at": [40, 0], "where": "behind",
      "art": [
        { "shape": "poly", "smooth": true, "points": [[-20, 1], [-22, 22], [-10, 50], [10, 50], [22, 22], [20, 1]], "color": "#4a4458" },
        { "shape": "oval", "at": [0, 18], "size": [20, 28], "color": "#d9d5e6" }
      ] },
    { "name": "fishbowl", "at": [-42, 0], "where": "front",
      "art": [
        { "shape": "box", "at": [0, 14], "size": [62, 28], "round": 8, "color": "#2a78a8" },
        { "shape": "line", "points": [[-22, 20], [-12, 23], [0, 20], [12, 23], [22, 20]], "width": 2.4, "smooth": true, "color": "#bfe6f5" }
      ] }
  ]
}
```
