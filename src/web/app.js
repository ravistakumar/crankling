import { parseRecipe, RecipeError } from "../core/recipe.js";
import { check } from "../core/check.js";
import { brief } from "../core/report.js";
import { GRIP } from "../core/design.js";
import { look, at, PAPER } from "../core/view.js";
import { notes, passed, tooth } from "../core/tune.js";
import { paths } from "../core/shape.js";
import { WHO, DOES, COLORS, TEXTS, START, cast, head, recall, score, wording } from "../core/cast.js";
import { chatPrompt, changePrompt, fixPrompt } from "../core/prompt.js";
import { sheets, shopping } from "./sheet.js";
import { wake, mute, isMuted, isHeard, turning, tick, pluck, thump } from "./sound.js";
import { send, shelfOf, chatTrip } from "./trip.js";
import { EXAMPLES } from "./examples.js";

// Without a graphics card, a canvas is only smooth when it is drawn on the processor. With one, it is the other way round.
const gl = document.createElement("canvas").getContext("webgl", { failIfMajorPerformanceCaveat: true }), card = gl?.getExtension("WEBGL_debug_renderer_info");
const slow = !gl || (card && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(card.UNMASKED_RENDERER_WEBGL)));
const $ = (id) => document.getElementById(id), stage = $("stage"), pen = stage.getContext("2d", { willReadFrequently: Boolean(slow) }), online = location.protocol.startsWith("http"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, BIG = getComputedStyle(document.documentElement).getPropertyValue("--big");
let report = null, failed = null, problems = [], link = "", turn = 0, speed = 0, auto = !calm, open = 0, want = 0, view = null, scale = 1, grab = null, tune = [], loads = [], enter = null, floats = [], making = false, pick = null, shown = null;
const mine = shelfOf("crankling");

function toast(message) { $("toast").textContent = message; $("toast").classList.add("on"); clearTimeout(toast.timer); toast.timer = setTimeout(() => $("toast").classList.remove("on"), 3200); }
const items = (ul, list) => ul.replaceChildren(...list.map((p) => Object.assign(document.createElement("li"), { textContent: p })));
const chatter = () => typeof failed === "string" && !/\{\s*["\u201c\u201d]/.test(failed); // ordinary chat text, not a recipe
function trouble(title, list, fixable = true) {
  problems = list; const box = $("trouble"); box.hidden = !list.length; $("fix").hidden = !fixable; $("fix").textContent = chatter() ? "Copy my request again" : "Copy a fix request"; box.querySelector("h3").textContent = title;
  box.querySelector("p").textContent = !fixable ? "" : chatter() ? list[0] : "That happens a lot. Copy this, and paste it into the same chat."; box.querySelector("details").hidden = chatter(); box.querySelector("details").open = !fixable; items(box.querySelector("ul"), list.slice(0, 5));
}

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
// The entrance: the empty box drops onto the table, and then everybody pops up, one after the other.
const LAND = 0.5, POP = 0.72, EACH = 0.14, SPRING = 0.5;
const drop = (t) => (t < LAND ? (t / LAND) ** 2 - 1 : t < LAND + 0.22 ? -0.035 * Math.sin(((t - LAND) / 0.22) * Math.PI) : 0);
const spring = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
const popped = (ops, t) => ops.flatMap((o) => { if (o.pop === undefined) return [o]; const s = spring((t - POP - o.pop * EACH) / SPRING); return s < 0.02 ? [] : [{ ...o, p: o.p.map((q) => q.map(([x, y]) => [x, y * s])) }]; });
function appear(late = false) { enter = calm ? null : { t: late ? POP : 0, heard: late ? 1 : 0 }; if (enter) speed = 0; }
function arrive(dt) {
  if (!enter) return; enter.t += dt; if (!enter.heard && enter.t >= LAND) { enter.heard = 1; thump(); }
  const up = Math.floor((enter.t - POP) / EACH) + 2, all = enter.figures ?? 1; while (enter.heard < Math.min(up, all + 1)) { pluck([523, 659, 784, 1047, 1319, 1568, 2093][Math.min(6, enter.heard - 1)], { loud: 0.7, long: 0.4 }); enter.heard++; }
  if (enter.t > POP + all * EACH + SPRING) enter = null;
}
// Every note that sounds flies off the handle.
function fly(ctx, X, Y, dpr) {
  const now = performance.now(); floats = floats.filter((f) => now - f.born < 1500);
  for (const f of floats) {
    const t = (now - f.born) / 1500, x = (X + f.x * scale + f.side * (8 + 22 * Math.sin(t * 4)) - 12 * t) * dpr, y = (Y + f.y * scale - 20 - 210 * t) * dpr, r = (small() ? 6 : 8) * dpr; ctx.globalAlpha = Math.min(1, 3 * (1 - t)); ctx.lineCap = ctx.lineJoin = "round";
    for (const [c, w] of [[PAPER, 5 * dpr], [f.color, 0]]) { ctx.strokeStyle = ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.75, -0.35, 0, 7); ctx.fill(); if (w) { ctx.lineWidth = w; ctx.stroke(); } ctx.lineWidth = 2.6 * dpr + w; ctx.beginPath(); ctx.moveTo(x + r * 0.9, y - r * 0.2); ctx.lineTo(x + r * 0.9, y - r * 3.4); ctx.quadraticCurveTo(x + r * 1.2, y - r * 2.4, x + r * 2.1, y - r * 2); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
}
const small = () => innerWidth <= 900;
function draw() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = stage.clientWidth, h = stage.clientHeight; if (stage.width !== Math.round(w * dpr) || stage.height !== Math.round(h * dpr)) { stage.width = Math.round(w * dpr); stage.height = Math.round(h * dpr); }
  pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, stage.width, stage.height); if (!report || w < 120 || h < 150) return;
  const e = ease(open), v = look(report, turn, { open: e }), phone = small(), away = document.body.classList.contains("away") && !making, sheet = making && phone;
  const area = [phone ? 8 : 30, sheet ? 14 : phone ? 78 + 18 * e : away ? 100 : 26 + 42 * e, w - (phone ? 8 : 30), h - (sheet ? 12 : phone ? 158 : 170)], b = blend(frames[0], frames[1], e);
  scale = Math.min((area[2] - area[0]) / (b[2] - b[0]), (area[3] - area[1]) / (b[3] - b[1]), 4); const X = (area[0] + area[2]) / 2 - ((b[0] + b[2]) / 2) * scale, Y = area[3] - b[3] * scale; view = { crank: v.crank, X, Y };
  if (enter) { enter.figures = v.figures; const fall = drop(enter.t) * h; paint(pen, v.ops.slice(0, 1), X * dpr, Y * dpr, scale * dpr); paint(pen, popped(v.ops.slice(1), enter.t), X * dpr, (Y + fall) * dpr, scale * dpr); }
  else paint(pen, v.ops, X * dpr, Y * dpr, scale * dpr);
  fly(pen, X, Y, dpr);
  const c = v.crank.center, g = $("grip"), r = Math.max(120, 100 * scale); g.style.left = `${X + (c[0] + 13) * scale}px`; g.style.top = `${Y + c[1] * scale}px`; g.style.width = g.style.height = `${r}px`; g.style.margin = `${-r / 2}px 0 0 ${-r / 2}px`;
  const hint = $("hint"); hint.style.left = `${Math.min(w - 58, X + (c[0] + 34) * scale)}px`; hint.style.top = `${Math.min(Y + (c[1] + GRIP + 9) * scale, $("controls").offsetTop - 50)}px`; // never on the buttons
}
let frames = null;

// The handle. It follows your hand both ways, and runs on a little when you let go.
function turnTo(next) {
  const from = turn; turn = next; if (Math.floor(from / 15) !== Math.floor(turn / 15)) tick(false);
  passed(from, turn).forEach((k, i) => {
    if (k % 8 === 0) tick(true); const { high, low } = tooth(tune, k); if (!high) return; const loud = 0.65 + Math.min(0.35, Math.abs(speed) / 500), wait = i * 0.03; pluck(high, { loud, wait }); pluck(low, { loud: loud * 0.5, wait });
    if (isHeard() && !calm && view) floats.push({ x: view.crank.tip[0], y: view.crank.tip[1], born: performance.now(), side: k % 2 ? 1 : -1, color: report.machine.recipe.box });
  });
}
const angle = (e) => { const r = stage.getBoundingClientRect(), c = view.crank, x = (e.clientX - r.left - view.X) / scale - c.center[0] - 12, y = (e.clientY - r.top - view.Y) / scale - c.center[1]; return (Math.atan2(x / 0.8, -y) * 180) / Math.PI; };
const turned = () => document.body.classList.add("turned");
$("grip").addEventListener("pointerdown", (e) => { e.preventDefault(); wake(); enter = null; setAuto(false); $("grip").focus({ preventScroll: true }); grab = { round: true, last: angle(e), to: turn }; $("grip").setPointerCapture(e.pointerId); });
$("grip").addEventListener("pointermove", (e) => { if (!grab?.round) return; const a = angle(e); let d = a - grab.last; d -= 360 * Math.round(d / 360); grab.last = a; grab.to += d; if (Math.abs(grab.to - turn) > 4) turned(); });
stage.addEventListener("pointerdown", (e) => { const auto0 = auto; wake(); enter = null; setAuto(false); grab = { x: e.clientX, to: turn, from: turn, auto: auto0 }; stage.setPointerCapture(e.pointerId); });
stage.addEventListener("pointermove", (e) => { if (!grab || grab.round) return; grab.to = grab.from + (e.clientX - grab.x) * 1.1; if (Math.abs(e.clientX - grab.x) > 6) turned(); });
stage.addEventListener("pointercancel", () => { if (grab?.auto) setAuto(true); }); // it was the page that got scrolled, not the handle
for (const el of [stage, $("grip")]) for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, () => { grab = null; });
const held = new Set();
$("grip").addEventListener("keydown", (e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!s) return; e.preventDefault(); wake(); enter = null; setAuto(false); turned(); held.add(s); });
$("grip").addEventListener("keyup", (e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) held.delete(s); }); $("grip").addEventListener("blur", () => held.clear());
let before = 0, spoken = 0;
function frame(now) {
  const real = (now - before) / 1000 || 0, dt = Math.min(0.05, real); before = now; const start = turn; arrive(Math.min(0.12, real));
  if (enter) speed = 0;
  else if (grab) { const go = grab.to - turn; if (Math.abs(go) > 0.01) turnTo(turn + go * Math.min(1, dt * 22)); if (dt) speed += ((turn - start) / dt - speed) * 0.35; }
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

function load(input, { key = null, shared = false, live = false } = {}) {
  let r; try { r = check(parseRecipe(input)); } catch (e) {
    if (!(e instanceof RecipeError)) console.error(e); failed = shared ? null : input; trouble(chatter() ? "That isn't a machine yet" : "Almost! Your AI needs one more go", e instanceof RecipeError ? e.problems : ["crankling couldn't build this. Ask your AI for a simpler scene."], !shared); return false;
  }
  report = r; failed = null; link = ""; const recipe = r.machine.recipe, b = brief(r); trouble("Almost! This would get stuck", r.problems); tune = notes(recipe.tune); shown = key; if (!live) { turn = calm ? 60 : 0; if (r.works) appear(); else enter = null; }
  frames = [look(r, 0, { open: 0 }).bounds, look(r, 0, { open: 1 }).bounds];
  loads = Array.from({ length: 720 }, (_, i) => Math.min(1, r.machine.works.reduce((a, w, j) => a + (w.kind === "spin" ? 0.15 : Math.max(0, r.sim[j].lift[(i + 6) % 720] - r.sim[j].lift[i]) / 1.4), 0.12)));
  mark();
  document.documentElement.style.setProperty("--wall", recipe.wall); const [R, G, B] = [1, 3, 5].map((i) => parseInt(recipe.wall.slice(i, i + 2), 16)); document.body.classList.toggle("night", R * 0.3 + G * 0.59 + B * 0.11 < 130);
  $("title").textContent = recipe.name; document.title = `${recipe.name}, a crankling machine`; stage.setAttribute("aria-label", `A cardboard box with a handle. On top: ${[...recipe.movers, ...recipe.still].map((f) => f.name).join(", ")}. ${recipe.line}`);
  $("facts").textContent = r.works ? `The box is ${b.box.wide / 10} cm wide, ${b.box.deep / 10} cm deep and ${Math.round(b.box.high) / 10} cm high.` : "This one would get stuck. Fix it before you print it.";
  items($("checks"), [`Turned through 360 degrees in 720 steps, using the real outline of every cam.`, ...b.figures.map((f, i) => `${f.name}: ${f.turns ? `turns round ${f.turns} times for each turn of the handle` : `at most ${f.largest_error} from where it should be`}. ${f.jam_risk_percent}% of the side push that would jam it.`), `${b.hops_at_turns_a_minute ? `Nothing hops below ${b.hops_at_turns_a_minute} turns a minute.` : "Nothing hops at any speed a hand can do."}`, "Not checked: wobbly rods, slipping wheels, sloppy glue. Weights and rubbing are estimates."]);
  items($("needs"), shopping(r)); $("print").textContent = r.works ? "Print the parts" : "Fix it first"; $("print").classList.toggle("go", r.works);
  $("make").textContent = recall(recipe) ? "Change it" : "Make your own";
  if (online) pack(recipe).then((z) => { if (report === r) link = `${location.origin}${location.pathname}#machine=${z}`; }, () => {});
  return true;
}
const mode = () => document.querySelector("[name=mode]:checked").value, hints = { new: "Grandma chasing a goose that stole her hat", change: "Give the cat a tiny crown" };
document.querySelectorAll("[name=mode]").forEach((r) => (r.onchange = () => { $("wish").placeholder = hints[mode()]; })); $("wish").placeholder = hints.new;
const top = () => { if (small()) scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); }, clean = () => history.replaceState(null, "", location.pathname + location.search);
const request = () => mode() === "change" && report ? changePrompt($("wish").value, report.machine.recipe) : chatPrompt($("wish").value);
const travel = chatTrip({ shelf: mine, say: toast, request, answer: (t) => { wake(); $("answer").value = t; readAnswer(); if (problems.length) $("trouble").scrollIntoView({ block: "center" }); } });
$("fix").onclick = () => travel.leave(chatter() ? request() : fixPrompt(problems, failed ?? report?.machine.recipe));
let typing;
function readAnswer() {
  if (!$("answer").value.trim()) { failed = null; trouble("", []); return; } if (travel.own($("answer").value)) return; if (!load($("answer").value)) return;
  if (making) making = showMaker(false); clean(); travel.home(!problems.length);
  if (problems.length) { setAuto(false); setOpen(true); speed = 0; turn = report.details[0].at ?? 0; toast("Almost. Copy the fix request for your AI."); } else { top(); setOpen(false); setAuto(!calm); keepIt(); }
}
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
$("share").onclick = () => { if (report) send({ title: `${report.machine.recipe.name}, a crankling machine`, url: link, text: JSON.stringify(report.machine.recipe), say: toast, copied: link ? "Link copied. They get to turn the handle." : "Copied. Your friend can paste it into step 2." }); };
const broken = () => trouble("This link is broken", ["Part of the link is missing. Ask for it again, or start a new machine."], false);
async function fromLink() { if (!location.hash.startsWith("#machine=")) return false; if (making) making = showMaker(false); const z = location.hash.match(/^#machine=([\w-]{1,24000})$/)?.[1]; try { if (!z) throw new Error("bad"); return load(JSON.parse(await unpack(z)), { shared: true }); } catch { broken(); return false; } }
addEventListener("hashchange", fromLink);

// The row of machines: yours first, then the examples. Each button shows its own little machine.
const chips = new Map(); let queue = calm ? 200 : 2300; // after the first entrance
function chip(key, r, own) {
  const id = JSON.stringify(r); let b = chips.get(id); if (!b) {
    b = document.createElement("button"); const c = document.createElement("canvas"); c.width = c.height = 132; b.append(c); chips.set(id, b); const now = own && report?.machine.recipe.name === r.name && JSON.stringify(report.machine.recipe) === id ? report : null;
    const show = () => { let v; try { v = look(now ?? check(parseRecipe(r)), 80, { open: 0 }); } catch { b.remove(); return; } const q = v.bounds, k = 124 / Math.max(q[2] - q[0], q[3] - q[1]); paint(c.getContext("2d"), v.ops.filter((o) => !o.text), 66 - ((q[0] + q[2]) / 2) * k, 128 - q[3] * k, k); };
    if (now) show(); else setTimeout(show, own ? 1200 : (queue += 160));
  }
  b.dataset.key = key; b.classList.toggle("own", own); b.title = String(r.name); b.setAttribute("aria-label", own ? `${r.name}, yours` : r.name);
  b.onclick = () => { wake(); if (making) finish(false); clean(); $("answer").value = ""; load(r, { key: b.dataset.key }); if (own) setAuto(!calm); }; return b;
}
function mark() { for (const el of $("shelf").children) el.setAttribute("aria-current", String(el.dataset.key === shown)); }
function fill() { const own = mine.list(); $("forget").hidden = !own.length && !mine.wish; $("shelf").replaceChildren(...own.map((r, i) => chip(`mine${i}`, r, true)), ...Object.entries(EXAMPLES).map(([k, r]) => chip(k, r, false))); mark(); }
function keepIt() { mine.keep(report.machine.recipe); shown = "mine0"; fill(); $("shelf").scrollLeft = 0; }
$("forget").onclick = () => { mine.clear(); $("wish").value = ""; travel.home(); if (shown?.startsWith("mine")) shown = null; fill(); toast("Forgotten. Nothing of yours is kept here now."); };

// ---- Your own in a few taps, with no AI. ----
function group(id, list, choose, make) { for (const k of Object.keys(list)) { const b = document.createElement("button"); b.dataset.pick = k; make(b, k); b.onclick = () => { wake(); choose(k); }; $(id).append(b); } }
const change = (part) => { const moved = part.who || part.does; pick = { ...pick, ...part }; show(); if (moved) appear(true); };
group("who", WHO, (who) => change({ who }), (b, k) => { const c = document.createElement("canvas"); c.width = c.height = 112; b.append(c); b.setAttribute("aria-label", WHO[k].label); });
group("does", DOES, (does) => change({ does }), (b, k) => { b.textContent = DOES[k].label; });
group("color", COLORS, (color) => change({ color }), (b, k) => { b.style.setProperty("--dot", COLORS[k][0]); b.setAttribute("aria-label", k); });
function show() { // the machine and the buttons, after every tap
  load(cast(pick), { live: true }); for (const id of ["who", "does", "color"]) for (const b of $(id).children) b.setAttribute("aria-pressed", String(b.dataset.pick === pick[id]));
  for (const b of $("who").children) { const c = b.firstChild, x = c.getContext("2d"), all = paths(head({ who: b.dataset.pick, color: pick.color })).map((l) => ({ p: l.polys, f: l.color })), every = all.flatMap((l) => l.p); x.clearRect(0, 0, 112, 112); x.save(); x.translate(0, 112); x.scale(1, -1); paint(x, [{ p: every, f: PAPER, s: PAPER, w: 4, closed: true }, ...all], 56, 14, 1.92); x.restore(); }
  if (document.activeElement !== $("words")) $("words").value = wording(pick).name; const n = score(pick); $("verdict").textContent = n === 10 ? "The snail says 10! It has never said that before." : `The snail says ${n}. Everybody has one trick worth 10.`;
}
let writing; $("words").addEventListener("input", () => { clearTimeout(writing); writing = setTimeout(() => change({ words: $("words").value.trim() || 0 }), 220); }); $("words").addEventListener("keydown", (e) => { if (e.key === "Enter") $("words").blur(); });
$("other").onclick = () => change({ words: typeof pick.words === "number" ? (pick.words + 1) % TEXTS : 0 });
$("surprise").onclick = () => { wake(); const any = (o, not) => { const l = Object.keys(o).filter((k) => k !== not); return l[Math.floor(Math.random() * l.length)]; }; change({ who: any(WHO, pick.who), does: any(DOES, pick.does), color: any(COLORS, pick.color), words: Math.floor(Math.random() * TEXTS) }); };
const size = () => { if (making) document.documentElement.style.setProperty("--sheet", `${$("maker").offsetHeight}px`); }; addEventListener("resize", size);
function showMaker(on) { $("maker").hidden = !on; $("label").hidden = on; document.body.classList.toggle("making", on); return on; }
$("other").innerHTML = icon('<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4h-4"/>'); $("make").onclick = () => { wake(); pick = recall(report.machine.recipe) ?? pick ?? { ...START }; clean(); making = showMaker(true); setOpen(false); setAuto(!calm); show(); size(); appear(true); scrollTo({ top: 0 }); $("who").querySelector("[aria-pressed=true]").focus({ preventScroll: true }); };
function finish(play = true) { clearTimeout(writing); if ($("words").value.trim() !== wording(pick).name) { pick = { ...pick, words: $("words").value.trim() || 0 }; show(); } making = showMaker(false); keepIt(); if (!play) return; setAuto(!calm); appear(); scrollTo({ top: 0 }); $("make").focus({ preventScroll: true }); }
$("done").onclick = () => { wake(); finish(); }; $("maker").addEventListener("keydown", (e) => { if (e.key === "Escape") finish(); }); addEventListener("pagehide", () => { if (making) mine.keep(report.machine.recipe); });

fill(); setAuto(auto); speaker();
const given = $("machine-recipe"); // set when an AI agent saved this page with a machine inside
if (!(await fromLink())) {
  const bad = location.hash.startsWith("#machine="), last = mine.list()[0]; // a refresh brings back what you made last
  if (!(given && load(given.textContent, { shared: true })) && !(last && !bad && load(last, { key: "mine0", shared: true }))) { const [key, r] = Object.entries(EXAMPLES)[0]; load(r, { key }); } if (bad) broken();
}
requestAnimationFrame(frame);
window.crankling = { get turn() { return turn; }, set turn(v) { enter = null; turn = v; }, get report() { return report; }, set open(v) { enter = null; open = want = v; document.body.classList.toggle("opened", v > 0.5); draw(); }, layout, still: () => { enter = null; setAuto(false); } };
