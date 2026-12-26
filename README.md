# crankling

**Make a moving cardboard machine, or ask any AI for one. Turn the handle and the scene comes alive.**

**[Open crankling](https://ravistakumar.github.io/crankling/)** on your phone or computer. Nothing to install, no account.

[![Someone types an idea into crankling, copies it for their AI, and the AI writes a small recipe. They paste the recipe back, and a cardboard machine with a whale and a boat turns, and the box opens to show how it works. Then the printed sheets slide in.](docs/film.gif)](docs/film.mp4)

<sub>25 seconds, no sound. [Sharper video](docs/film.mp4). The page is real. The chat is a mock-up, and its answer is [one of the examples](examples/whale.json).</sub>

A box, a skewer, some odd-shaped cardboard wheels, and little figures on top that jump, nod, sway or spin. These machines are called automata. The hard part is the shape of the wheels. Your AI thinks up the scene. crankling designs the works, turns them through a whole turn in small steps to see if anything jams, and prints the parts in real size.

A cat who tips over your mug, every single time. A judge who sleeps through the talent show and gives a 10. Santa, one mince pie too many.

## Make one

1. [Open crankling](https://ravistakumar.github.io/crankling/).
2. Press **Make your own**, then pick who is on the box, what they do, a color and the words. No AI needed.
3. Or say what should happen and press **ChatGPT**, **Claude** or **Gemini**. That copies your request and opens the chat. Paste it there and send it. The answer looks like code. That is right: copy all of it, come back and press **Paste the answer**. Turn the handle, both ways, as fast or slow as you like. Press **Open the box** to see how it works.
4. Press **Print the parts** and build it. Plan a weekend: the list is under [Build it](#build-it).

The whole app is one file, so you can also keep it: open [`crankling.html`](crankling.html) here on GitHub, press the download button, and open the saved file. It works offline.

crankling itself sends nothing anywhere: the only thing that sees your idea is the chatbot you paste it into. Your wish and your last 12 machines are kept in your own browser, and one button forgets them.

![A cardboard box with a handle. On top, a paper cat stretches out its paw and tips over a mug with a worried face. Then the front of the box rolls up and shows the cams, rods and levers that move them](docs/demo.gif)

## How it works

```mermaid
flowchart TD
    A[Your idea] --> B[Your AI writes<br/>a small recipe]
    B --> C[crankling<br/>turns the handle and looks for jams]
    C -->|good| D[Print the parts and build it]
    C -->|a problem| E[A message to paste<br/>back to your AI]
    E --> B
```

## Build it

You need corrugated card from a parcel box, thin card, bamboo skewers of 3 mm, narrow paper straws, toothpicks, thread, a few coins, glue, and a weekend, because glue has to dry. Each machine prints its own exact list.

- **An adult does the craft knife, the holes and the sharp tips.** Snip the tips off the skewers and toothpicks first.
- Print at 100%, not "fit to page". A line on the first page should be 5 cm long. A4 and Letter both work.
- The sheets hold every cam, lever and figure in real size, templates for the sides and the lid, a ruler that shows where each cam goes along the shaft, and the steps with drawings.

**Nobody has built one of these yet.** They only work inside a computer so far. Expect to trim, sand and wiggle. If you build one, a photo would make our day.

## Let your AI agent do all of it

You need [Node.js](https://nodejs.org) 20 or newer and a copy of this repository. There is nothing else to install.

**Apps that support MCP** (Claude Desktop, Cursor and many others): add this to the app's MCP settings, with your own path.

```json
{
  "mcpServers": {
    "crankling": { "command": "node", "args": ["/path/to/crankling/bin/crankling.mjs", "mcp"] }
  }
}
```

Then say "make a cardboard machine of our dog stealing a sausage". The AI gets a picture of the open box at four moments of one turn, so it can look at its own machine and improve it. The page lands in a `crankling` folder in your home folder.

**Coding agents** (Claude Code, Codex and others that read skills): point the agent at [`skills/crankling/SKILL.md`](skills/crankling/SKILL.md).

**Scripts:**

```bash
node bin/crankling.mjs make examples/cat.json --picture
```

It writes the page and a preview picture, and exits with 0 when the machine works and 1 when the recipe needs changes. Then it names the figure, the handle angle and what to change. `--json` prints the same as data.

## What a recipe looks like

<details>
<summary>See a complete example</summary>

The AI draws figures from simple shapes and says what each one does in one turn of the handle. This is a complete machine:

```json
{
  "name": "A very small ghost",
  "line": "Boo, if that is convenient.",
  "wall": "#8e7cc3",
  "box": "#3b2a4f",
  "movers": [
    { "name": "ghost", "at": [0, 12], "move": { "do": "jump", "by": 24, "start": 20, "end": 250 },
      "art": [
        { "shape": "box", "at": [0, 20], "size": [32, 44], "round": 16, "color": "#fffaf0" },
        { "shape": "oval", "at": [-6, 28], "size": [5, 7], "color": "#2a1a1f", "mirror": true }
      ] }
  ],
  "still": [
    { "name": "wall", "at": [0, 0], "where": "front",
      "art": [{ "shape": "box", "at": [0, 15], "size": [70, 30], "color": "#7a5230" }] }
  ]
}
```

Figures can bob, jump, sway, nod or spin, or follow your own list of heights or angles. The full format is in the [guide the AI reads](skills/crankling/SKILL.md), and there are eight machines to start from in [`examples`](examples).

</details>

## Good to know

- **How does it work?** A figure that goes up and down stands on a rod, and the rod stands on a flat plate that rests on a cam. A figure that tips has a lever with a slot, and the rod pushes that. A figure that spins stands on a disc that lies on a wheel.
- **What does it check?** It turns the outline of every cam, half a degree at a time, and lays the plate on it. Then it compares what the figures do with what was asked, and looks for cams that are too big or too sharp, rods pushed so far to the side that they stick, figures that can't fall fast enough at one turn a second, and parts that hit each other, in the box or above it. The lever limit of 30 degrees is the [usual rule for followers that slide](https://ocw.uc3m.es/pluginfile.php/2605/mod_page/content/13/unit8_cams_design2.pdf).
- **What does it not check?** Wobble of a skewer in its straw, wheels that slip under a disc, glue, soft card and crooked cutting. Weights are estimates. So is the rubbing: we use 0.45, inside the [0.25 to 0.5 listed for dry wood on wood](https://www.engineeringtoolbox.com/friction-coefficients-d_778.html).
- **Why can't a figure jump suddenly?** A plate can't drop off a cliff and climb it again if you turn the other way. For a jump of 24 mm, a cam that fits the box needs about 200 of the 360 degrees.
- **Other ways to make automata:** the Exploratorium's [Cardboard Automata guide](https://annex.exploratorium.edu/pie/downloads/Cardboard_Automata.pdf) shows how to do it by hand, with no computer at all. It is lovely, and a good first machine.

## Licence

[MIT](LICENSE). The machines you make are yours.
