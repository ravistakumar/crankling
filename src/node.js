// Shared by the command line and the MCP server: check a machine and save it as a page and a preview picture.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { parseRecipe } from "./core/recipe.js";
import { check } from "./core/check.js";
import { picture } from "./core/paint.js";
import { brief } from "./core/report.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
export const fileName = (name) => name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "machine";

export function machinePage(recipe) {
  const page = fs.readFileSync(path.join(root, "crankling.html"), "utf8");
  const data = `<script type="application/json" id="machine-recipe">${JSON.stringify(recipe).replace(/</g, "\\u003c")}</script>\n`;
  const at = page.lastIndexOf('<script type="module">');
  return page.slice(0, at) + data + page.slice(at);
}

// The open box at four moments of one turn, as a PNG file. This is how an AI can look at its own machine.
export function snapshot(report) {
  const { w, h, data } = picture(report), rows = Buffer.alloc((w * 3 + 1) * h);
  for (let j = 0; j < h; j++) rows.set(data.subarray(j * w * 3, (j + 1) * w * 3), j * (w * 3 + 1) + 1);
  const chunk = (type, body) => { const b = Buffer.concat([Buffer.from(type), body]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(body.length); b.copy(out, 4); let crc = 0xffffffff; for (const v of b) { crc ^= v; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1; } out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, b.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}

// Writes <name>.html, and <name>.png if a picture is wanted, once the machine works. Existing files are
// never replaced: the next machine with the same name gets a number.
export function saveMachine(input, folder, { withPicture = false, look = false } = {}) {
  const recipe = parseRecipe(input), report = check(recipe), out = brief(report), png = look || withPicture ? snapshot(report) : null, done = (o) => Object.defineProperty(o, "png", { value: png, enumerable: false });
  if (!report.works) return done(out);
  fs.mkdirSync(folder, { recursive: true });
  let base = path.join(folder, fileName(recipe.name));
  for (let i = 2, first = base; fs.existsSync(`${base}.html`) || fs.existsSync(`${base}.png`); i++) base = `${first}-${i}`;
  fs.writeFileSync(`${base}.html`, machinePage(recipe), { flag: "wx" });
  if (withPicture) fs.writeFileSync(`${base}.png`, png, { flag: "wx" });
  return done({ ...out, html: `${base}.html`, ...(withPicture && { picture: `${base}.png` }) });
}
