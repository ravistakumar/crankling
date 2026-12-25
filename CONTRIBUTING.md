# Contributing

Photos of real machines, and what went wrong with them, are the most welcome contributions. So are new examples.

- No dependencies. You need Node.js 20 or newer and nothing else.
- `src/core/motion.js` turns "jump by 24" into a curve. `src/core/design.js` designs the cams, levers and wheels and finds a place for them. All sizes of card, skewers and straws are at the top of that file.
- `src/core/check.js` runs the machine from the cut-out shapes. Keep it independent: it must not use the formulas in `design.js`.
- `src/core/shape.js` knows what a drawing covers. `src/core/view.js` draws the machine for the page, the preview picture and the instructions.
- `src/core/recipe.js` reads what an AI wrote and explains mistakes. `src/core/prompt.js` is what every AI reads. If you add a move, explain it there.
- `src/web` is the page, and `src/web/sheet.js` is what comes out of the printer. `npm run build` joins everything into `crankling.html` and refreshes `skills/crankling/SKILL.md`. Commit both.
- `npm test` runs all the checks.

If a real machine jams where crankling said it wouldn't, please open an issue with the recipe and a photo. The estimates for weight and rubbing can only get better that way.
