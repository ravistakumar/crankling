// Joins the source modules into one HTML file that works offline, and refreshes the agent skill.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDE, EXAMPLE } from "../src/core/prompt.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const ORDER = ["cat", "toast", "santa", "whale", "moles", "judge", "hippo", "vampire"];
const virtual = { "src/web/examples.js": `export const EXAMPLES = {${ORDER.filter((k) => fs.existsSync(path.join(root, `examples/${k}.json`))).map((k) => `${JSON.stringify(k)}: ${JSON.stringify(JSON.parse(read(`examples/${k}.json`)))}`).join(",\n")}};` };

// Every module becomes a function that returns its exports, so names never clash.
function bundle(entry) {
  const ids = new Map(), out = [];
  const visit = (file) => {
    if (ids.has(file)) return ids.get(file);
    const id = `m${ids.size}`; ids.set(file, id);
    const names = [];
    let code = (virtual[file] ?? read(file)).replace(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";?[ \t]*$/gm, (_, list, from) =>
      `const {${list.replace(/\s+as\s+/g, ": ")}} = ${visit(path.posix.join(path.posix.dirname(file), from))};`);
    if (/^import /m.test(code)) throw new Error(`unsupported import in ${file}`);
    code = code.replace(/^export\s+(const|let|class|async function|function\*?)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
    if (/^export\s+let /m.test(virtual[file] ?? read(file))) throw new Error(`"export let" would be frozen at its first value in ${file}`);
    if (/^export /m.test(code) || /^(const|let) [\w$]+ = [^;{(\n]*, [\w$]+ = /m.test(code.split("\n").filter((l) => names.some((n) => l.startsWith(`const ${n} =`))).join("\n"))) throw new Error(`unsupported export in ${file}`);
    out.push(`// ${file}\nconst ${id} = await (async () => {\n${code}\nreturn { ${names.join(", ")} };\n})();`);
    return id;
  };
  visit(entry);
  return out.join("\n");
}

const script = bundle("src/web/app.js").replace(/<\/script/gi, "<\\/script");
const html = read("src/web/index.html").replace("/*STYLE*/", () => read("src/web/style.css")).replace("/*SCRIPT*/", () => script);
const skill = `---
name: crankling
description: Design a printable cardboard automaton, a box with a handle where little paper figures jump, nod, sway or spin when you turn it. The program designs and checks the cams and levers. Use when someone asks for a moving cardboard machine, a crank toy, an automaton, cams, a rainy day or school project with a parcel box.
license: MIT
---

# crankling

You describe a funny little scene and what each figure does, in a JSON recipe. The crankling program designs the cams, levers and wheels, turns the machine through 360 degrees to check it, and makes a page to play with and print. Don't try to work out cam shapes yourself.

## Steps

1. Write the recipe to a file such as \`machine.json\`, following the guide below.
2. Run \`node <crankling folder>/bin/crankling.mjs make machine.json --picture\`. The crankling folder is two levels above this file.
3. If it lists problems, fix the recipe and run it again. It names the figure, the handle angle and what to change.
4. With \`--picture\` it also saves a PNG of the open box at four moments of one turn. Look at it if you can. Fix anything that looks wrong or unclear.
5. Give the user the HTML page. Tell them to print it at 100%, and that an adult should cut the thick card and snip the sharp skewer tips. Nobody has built one of these yet, so don't promise that it works at the first try.

## Recipe guide

${GUIDE}

## Example

\`\`\`json
${EXAMPLE}
\`\`\`
`;
const front = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>crankling: moving cardboard machines</title>
<meta property="og:title" content="Turn the handle">
<meta property="og:description" content="A cardboard box, a skewer and a cat who does it every single time. Print one, or ask your AI for your own.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://ravistakumar.github.io/crankling/docs/page.png">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("crankling.html" + location.hash)</script>
<a href="crankling.html">Open crankling</a>
</html>
`;
const files = { "crankling.html": html, "index.html": front, "skills/crankling/SKILL.md": skill };
let stale = 0;
for (const [f, body] of Object.entries(files)) {
  const old = fs.existsSync(path.join(root, f)) ? read(f) : null;
  if (process.argv.includes("--check")) { if (old !== body) { console.error(`${f} is out of date. Run: npm run build`); stale = 1; } }
  else { fs.writeFileSync(path.join(root, f), body); console.log(`${f}  ${(body.length / 1024).toFixed(0)} KB`); }
}
process.exitCode = stale;
