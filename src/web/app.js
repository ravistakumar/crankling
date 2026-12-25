import { parseRecipe, RecipeError } from "../core/recipe.js";
import { check } from "../core/check.js";
import { brief } from "../core/report.js";
import { GRIP } from "../core/design.js";
import { look, at } from "../core/view.js";
import { chatPrompt, changePrompt, fixPrompt } from "../core/prompt.js";
import { sheets, shopping } from "./sheet.js";
import { wake, mute, isMuted, turning, tick, pluck, notes } from "./sound.js";
import { EXAMPLES } from "./examples.js";

// Without a graphics card, a canvas is only smooth when it is drawn on the processor. With one, it is the other way round.
const gl = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true }), card = gl?.getExtension("WEBGL_debug_renderer_info");
const slow = !gl || (card && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(card.UNMASKED_RENDERER_WEBGL)));
const $ = (id) => document.getElementById(id), stage = $("stage"), pen = stage.getContext("2d", { willReadFrequently: Boolean(slow) }), online = location.protocol.startsWith("http"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, BIG = getComputedStyle(document.documentElement).getPropertyValue("--big");
let report = null, failed = null, problems = [], link = "", turn = 0, speed = 0, auto = !calm, open = 0, want = 0, view = null, scale = 1, grab = null, tune = [], loads = [];

function toast(message) { $("toast").textContent = message; $("toast").classList.add("on"); clearTimeout(toast.timer); toast.timer = setTimeout(() => $("toast").classList.remove("on"), 3200); }
async function copy(value, done) {
  try { await navigator.clipboard.writeText(value); } catch {
    const t = document.createElement("textarea"); t.value = value; t.style.position = "fixed"; t.style.opacity = "0"; document.body.append(t); t.select(); const ok = document.execCommand("copy"); t.remove();
    if (!ok) { toast("Your browser didn't allow copying."); return; }
  }
  toast(done);
}
const items = (ul, list) => ul.replaceChildren(...list.map((p) => Object.assign(document.createElement("li"), { textContent: p })));
function trouble(title, list, fixable = true) { problems = list; $("trouble").hidden = !list.length; $("fix").hidden = !fixable; $("trouble").querySelector("h3").textContent = title; $("trouble").querySelector("p").textContent = fixable ? "That happens a lot. Copy this, and paste it into the same chat." : ""; $("trouble").querySelector("details").open = !fixable; items($("trouble").querySelector("ul"), list.slice(0, 5)); }

// Painting. One list of shapes, from back to front.
function paint(ctx, ops, X, Y, k) {
  ctx.lineJoin = ctx.lineCap = "round";
  for (const o of ops) {
    ctx.globalAlpha = o.a ?? 1;
    if (o.text) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1e5, Y + o.clip * k); ctx.clip(); title(ctx, o, X, Y, k); ctx.restore(); continue; }
    ctx.beginPath(); for (const p of o.p) { for (let i = 0; i < p.length; i++) { const x = X + p[i][0] * k, y = Y + p[i][1] * k; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } if (o.f || o.closed) ctx.closePath(); }
    if (o.flat) { ctx.fillStyle = o.f; ctx.fill(); continue; }
    if (o.s) { ctx.strokeStyle = o.s; ctx.lineWidth = o.w * k; ctx.stroke(); } if (o.f) { ctx.fillStyle = o.f; ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function wrap(ctx, text, wide) { const l = [""]; for (const w of text.split(" ")) { const t = `${l.at(-1)} ${w}`.trim(); if (ctx.measureText(t).width > wide && l.at(-1)) l.push(w); else l[l.length - 1] = t; } return l; }
function title(ctx, o, X, Y, k) {
  const x = X + o.at[0] * k, y = Y + o.at[1] * k, name = o.text.toUpperCase(); let size = 44 * k, l; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = o.f;
  for (; size > 6; size *= 0.93) { ctx.font = `900 ${size}px ${BIG}`; l = wrap(ctx, name, o.wide * k); if (l.length <= 3 && l.every((t) => ctx.measureText(t).width <= o.wide * k) && l.length * size * 0.92 < (o.high - 16) * k) break; }
  if (!l) return;
  const small = 6.6 * k, all = l.length * size * 0.92; l.forEach((t, i) => ctx.fillText(t, x, y - (o.line ? small * 1.5 : 0) - all / 2 + (i + 0.55) * size * 0.92));
  if (o.line) { let s = small; do { ctx.font = `600 ${s}px "Avenir Next", "Segoe UI", system-ui, sans-serif`; s *= 0.95; } while (ctx.measureText(o.line).width > o.wide * k && s > 4); ctx.fillText(o.line, x, y + all / 2 + small * 0.6); }
}
const ease = (t) => t * t * (3 - 2 * t), blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function draw() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = stage.clientWidth, h = stage.clientHeight; if (stage.width !== Math.round(w * dpr) || stage.height !== Math.round(h * dpr)) { stage.width = Math.round(w * dpr); stage.height = Math.round(h * dpr); }
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, stage.width, stage.height); if (!report || w < 120 || h < 260) return;
  const e = ease(open), v = look(report, turn, { open: e }), small = w < 700, area = [small ? 8 : 30, small ? 74 + 22 * e : 26 + 42 * e, w - (small ? 8 : 30), h - (small ? 146 : 170)], b = blend(frames[0], frames[1], e);
  scale = Math.min((area[2] - area[0]) / (b[2] - b[0]), (area[3] - area[1]) / (b[3] - b[1]), 4); const X = (area[0] + area[2]) / 2 - ((b[0] + b[2]) / 2) * scale, Y = area[3] - b[3] * scale; view = { crank: v.crank, X, Y };
  paint(pen, v.ops, X * dpr, Y * dpr, scale * dpr);
  const c = v.crank.center, g = $("grip"), r = Math.max(120, 100 * scale); g.style.left = `${X + (c[0] + 13) * scale}px`; g.style.top = `${Y + c[1] * scale}px`; g.style.width = g.style.height = `${r}px`; g.style.margin = `${-r / 2}px 0 0 ${-r / 2}px`;
  const hint = $("hint"); hint.style.left = `${Math.min(w - 58, X + (c[0] + 34) * scale)}px`; hint.style.top = `${Y + (c[1] + GRIP + 9) * scale}px`;
}
let frames = null;

// The handle. It follows your hand both ways, and runs on a little when you let go.
const STEP = 360 / 16;
function turnTo(next) {
  const from = turn; turn = next; const a = Math.floor(from / 15), b = Math.floor(turn / 15); if (a !== b) tick(false);
  const p = Math.floor(from / STEP), q = Math.floor(turn / STEP); if (p !== q) { const k = q > p ? q : p; pluck(tune[((k % 16) + 16) % 16]); if (q > p ? q % 8 === 0 : p % 8 === 0) tick(true); }
}
const angle = (e) => { const r = stage.getBoundingClientRect(), c = view.crank, x = (e.clientX - r.left - view.X) / scale - c.center[0] - 12, y = (e.clientY - r.top - view.Y) / scale - c.center[1]; return (Math.atan2(x / 0.8, -y) * 180) / Math.PI; };
const turned = () => document.body.classList.add("turned");
$("grip").addEventListener("pointerdown", (e) => { e.preventDefault(); wake(); setAuto(false); $("grip").focus({ preventScroll: true }); grab = { round: true, last: angle(e), to: turn }; $("grip").setPointerCapture(e.pointerId); });
$("grip").addEventListener("pointermove", (e) => { if (!grab?.round) return; const a = angle(e); let d = a - grab.last; d -= 360 * Math.round(d / 360); grab.last = a; grab.to += d; if (Math.abs(grab.to - turn) > 4) turned(); });
stage.addEventListener("pointerdown", (e) => { wake(); setAuto(false); grab = { x: e.clientX, to: turn, from: turn }; stage.setPointerCapture(e.pointerId); });
stage.addEventListener("pointermove", (e) => { if (!grab || grab.round) return; grab.to = grab.from + (e.clientX - grab.x) * 1.1; if (Math.abs(e.clientX - grab.x) > 6) turned(); });
for (const el of [stage, $("grip")]) for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, () => { grab = null; });
const held = new Set();
$("grip").addEventListener("keydown", (e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!s) return; e.preventDefault(); wake(); setAuto(false); turned(); held.add(s); });
$("grip").addEventListener("keyup", (e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) held.delete(s); }); $("grip").addEventListener("blur", () => held.clear());
let before = 0, spoken = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - before) / 1000 || 0); before = now; const start = turn;
  if (grab) { const go = grab.to - turn; if (Math.abs(go) > 0.01) turnTo(turn + go * Math.min(1, dt * 22)); if (dt) speed += ((turn - start) / dt - speed) * 0.35; }
  else { const goal = held.size ? [...held].at(-1) * 200 : auto ? 105 : 0; speed += (goal - speed) * Math.min(1, dt * (goal ? 5 : 3.2)); if (Math.abs(speed) < 1.5 && !goal) speed = 0; if (speed) turnTo(turn + speed * dt); }
  if (open !== want) { open = calm ? want : want > open ? Math.min(want, open + dt * 1.5) : Math.max(want, open - dt * 1.5); }
  if (report) turning(speed, Math.min(1, loads.length ? at(loads, turn) : 0));
  if (now - spoken > 400) { spoken = now; $("grip").setAttribute("aria-valuenow", String(Math.round(((turn % 360) + 360) % 360))); }
  draw(); requestAnimationFrame(frame);
}
const icon = (d, solid) => `<svg viewBox="0 0 24 24" fill="${solid ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`, SPEAK = '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>';
function setAuto(v) { auto = v; $("auto").innerHTML = v ? icon('<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>', true) : icon('<path d="M7 4.500v15l12-7.500z"/>', true); $("auto").setAttribute("aria-label", v ? "Stop turning" : "Turn by itself"); }
$("auto").onclick = () => { wake(); setAuto(!auto); };
function setOpen(v) { want = v ? 1 : 0; $("open").textContent = v ? "Close the box" : "Open the box"; document.body.classList.toggle("opened", v); }
$("open").onclick = () => { wake(); setOpen(!want); };
const speaker = () => { const m = isMuted(); $("sound").innerHTML = icon(SPEAK + (m ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/>')); $("sound").setAttribute("aria-label", m ? "Turn the sound on" : "Turn the sound off"); };
$("sound").onclick = () => { mute(!isMuted()); wake(); speaker(); };

function load(input, { key = null, shared = false } = {}) {
  let r; try { r = check(parseRecipe(input)); } catch (e) {
    if (!(e instanceof RecipeError)) console.error(e); failed = shared ? null : input; trouble("Almost! Your AI needs one more go", e instanceof RecipeError ? e.problems : ["crankling couldn't build this. Ask your AI for a simpler scene."], !shared); return false;
  }
  report = r; failed = null; link = ""; const recipe = r.machine.recipe, b = brief(r); trouble("Almost! This would get stuck", r.problems); tune = notes(recipe.tune); turn = calm ? 60 : 0;
  frames = [look(r, 0, { open: 0 }).bounds, look(r, 0, { open: 1 }).bounds];
  loads = Array.from({ length: 720 }, (_, i) => Math.min(1, r.machine.works.reduce((a, w, j) => a + (w.kind === "spin" ? 0.15 : Math.max(0, r.sim[j].lift[(i + 6) % 720] - r.sim[j].lift[i]) / 1.4), 0.12)));
  for (const el of $("shelf").children) el.setAttribute("aria-current", String(el.dataset.key === key));
  document.documentElement.style.setProperty("--wall", recipe.wall); const [R, G, B] = [1, 3, 5].map((i) => parseInt(recipe.wall.slice(i, i + 2), 16)); document.body.classList.toggle("night", R * 0.3 + G * 0.59 + B * 0.11 < 130);
  $("title").textContent = recipe.name; document.title = `${recipe.name}, a crankling machine`; stage.setAttribute("aria-label", `A cardboard box with a handle. On top: ${[...recipe.movers, ...recipe.still].map((f) => f.name).join(", ")}. ${recipe.line}`);
  $("facts").textContent = r.works ? `The box is ${b.box.wide / 10} cm wide, ${b.box.deep / 10} cm deep and ${Math.round(b.box.high) / 10} cm high.` : "This one would get stuck. Fix it before you print it.";
  items($("checks"), [`Turned through 360 degrees in 720 steps, using the real outline of every cam.`, ...b.figures.map((f, i) => `${f.name}: ${f.turns ? `turns round ${f.turns} times for each turn of the handle` : `at most ${f.largest_error} from where it should be`}. ${f.jam_risk_percent}% of the side push that would jam it.`), `${b.hops_at_turns_a_minute ? `Nothing hops below ${b.hops_at_turns_a_minute} turns a minute.` : "Nothing hops at any speed a hand can do."}`, "Not checked: wobbly rods, slipping wheels, sloppy glue. Weights and rubbing are estimates."]);
  items($("needs"), shopping(r)); $("print").textContent = r.works ? "Print the parts" : "Fix it first"; $("print").classList.toggle("go", r.works);
  if (online) pack(recipe).then((z) => { if (report === r) link = `${location.origin}${location.pathname}#machine=${z}`; }, () => {});
  return true;
}
const mode = () => document.querySelector("[name=mode]:checked").value, hints = { new: "Grandma chasing a goose that stole her hat", change: "Give the cat a tiny crown" };
document.querySelectorAll("[name=mode]").forEach((r) => (r.onchange = () => { $("wish").placeholder = hints[mode()]; })); $("wish").placeholder = hints.new;
$("copy").onclick = () => copy(mode() === "change" && report ? changePrompt($("wish").value, report.machine.recipe) : chatPrompt($("wish").value), "Copied. Now paste it into your AI.");
$("fix").onclick = () => copy(fixPrompt(problems, failed ?? report?.machine.recipe), "Copied. Paste it into the same chat.");
let typing; const top = () => { if (innerWidth <= 900) scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); };
function readAnswer() { if (!$("answer").value.trim()) { trouble("", []); return; } if (load($("answer").value)) { history.replaceState(null, "", location.pathname + location.search); if (!problems.length) top(); if (problems.length) { setAuto(false); setOpen(true); speed = 0; turn = report.details[0].at ?? 0; } else setAuto(!calm); toast(problems.length ? "Almost. Copy the fix request for your AI." : "It works. Turn the handle."); } }
$("answer").addEventListener("paste", () => setTimeout(readAnswer)); $("answer").addEventListener("input", (e) => { clearTimeout(typing); if (e.inputType !== "insertFromPaste") typing = setTimeout(readAnswer, 700); });

function layout() { $("paper").innerHTML = report ? sheets(report).join("") : ""; }
$("print").onclick = () => { if (!report) return; if (problems.length) { toast("Fix it first. These parts would get stuck."); return; } layout(); print(); };
addEventListener("beforeprint", () => { if (!$("paper").firstChild) layout(); }); addEventListener("afterprint", () => $("paper").replaceChildren());

// A link holds the whole recipe after the #, which browsers never send to a server.
const squeeze = async (stream, bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function pack(data) { const z = await squeeze(new CompressionStream("deflate-raw"), new TextEncoder().encode(JSON.stringify(data))); return btoa(String.fromCharCode(...z)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function unpack(s) {
  const bytes = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), decoder = new TextDecoder(); let out = "";
  for (let part; !(part = await reader.read()).done;) { out += decoder.decode(part.value, { stream: true }); if (out.length > 90000) { reader.cancel(); throw new Error("too long"); } }
  return out + decoder.decode();
}
if (!online) $("share").textContent = "Copy the recipe to share";
$("share").onclick = () => { if (link) copy(link, "Link copied."); else if (report) copy(JSON.stringify(report.machine.recipe), "Copied. Your friend can paste it into step 2."); };
const broken = () => trouble("This link is broken", ["Part of the link is missing. Ask for it again, or start a new machine."], false);
async function fromLink() { if (!location.hash.startsWith("#machine=")) return false; const z = location.hash.match(/^#machine=([\w-]{1,24000})$/)?.[1]; try { if (!z) throw new Error("bad"); return load(JSON.parse(await unpack(z)), { shared: true }); } catch { broken(); return false; } }
addEventListener("hashchange", fromLink);

for (const [key, r] of Object.entries(EXAMPLES)) { // each button shows its own little machine
  const b = document.createElement("button"), c = document.createElement("canvas"); b.dataset.key = key; b.title = r.name; b.setAttribute("aria-label", r.name); c.width = c.height = 132; b.append(c); $("shelf").append(b);
  setTimeout(() => { const v = look(check(parseRecipe(r)), 80, { open: 0 }), q = v.bounds, k = 124 / Math.max(q[2] - q[0], q[3] - q[1]); paint(c.getContext("2d"), v.ops.filter((o) => !o.text), 66 - ((q[0] + q[2]) / 2) * k, 128 - q[3] * k, k); }, 200 + 160 * $("shelf").children.length);
  b.onclick = () => { history.replaceState(null, "", location.pathname + location.search); $("answer").value = ""; load(r, { key }); };
}
setAuto(auto); speaker();
const given = $("machine-recipe"); // set when an AI agent saved this page with a machine inside
if (!(await fromLink())) { const bad = location.hash.startsWith("#machine="); if (!(given && load(given.textContent, { shared: true }))) { const [key, r] = Object.entries(EXAMPLES)[0]; load(r, { key }); } if (bad) broken(); }
requestAnimationFrame(frame);
window.crankling = { get turn() { return turn; }, set turn(v) { turn = v; }, get report() { return report; }, set open(v) { open = want = v; document.body.classList.toggle("opened", v > 0.5); draw(); }, layout, still: () => setAuto(false) };
