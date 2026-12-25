// The pages for the printer, in real millimetres. Every page stays inside 190 x 257 mm, so A4 and Letter both work.
import { look } from "../core/view.js";
import { CARD, GRIP, STRAP } from "../core/design.js";
import { spin } from "../core/shape.js";
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), n = (v) => (Math.round(v * 100) / 100).toString(), n1 = (v) => (Math.round(v * 2) / 2).toString();
const d = (polys, close = true) => polys.map((p) => `M${p.map(([x, y]) => `${n(x)} ${n(-y)}`).join("L")}${close ? "Z" : ""}`).join("");
const text = (x, y, t, { size = 3.4, bold = false, anchor = "middle", turn = 0, color = "#222" } = {}) => `<text x="${n(x)}" y="${n(y)}" font-size="${size}" text-anchor="${anchor}" fill="${color}"${bold ? ' font-weight="800"' : ""}${turn ? ` transform="rotate(${turn} ${n(x)} ${n(y)})"` : ""}>${esc(t)}</text>`;
const cut = 'fill="#fff" stroke="#222" stroke-width=".35"', fold = 'fill="none" stroke="#222" stroke-width=".3" stroke-dasharray="2 1.200"', hole = (x, y, r) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="#fff" stroke="#222" stroke-width=".3"/><path d="M${n(x - r - 1)} ${n(y)}h${n(2 * r + 2)}M${n(x)} ${n(y - r - 1)}v${n(2 * r + 2)}" stroke="#222" stroke-width=".2"/>`;

// Places items on as few pages as a simple method can: the highest free corner that fits.
export function pack(items, W = 190, H = 246) {
  const pages = [], sorted = [...items].sort((a, b) => b.h - a.h);
  for (const it of sorted) {
    let done = false;
    for (let p = 0; !done; p++) {
      if (!pages[p]) pages[p] = []; const page = pages[p], xs = [0, ...page.map((q) => q.x + q.w + 4)], ys = [0, ...page.map((q) => q.y + q.h + 4)].sort((a, b) => a - b); xs.sort((a, b) => a - b);
      for (const y of ys) { for (const x of xs) if (x + it.w <= W + 0.01 && y + it.h <= H + 0.01 && !page.some((q) => x < q.x + q.w + 3.9 && q.x < x + it.w + 3.9 && y < q.y + q.h + 3.9 && q.y < y + it.h + 3.9)) { page.push({ ...it, x, y }); done = true; break; } if (done) break; }
      if (!done && !page.length) { page.push({ ...it, x: 0, y: 0 }); done = true; }
    }
  }
  return pages;
}
function cutout(art, map, inner = "", foot = "", flip = false) { // a figure with 2 mm of paper left around it
  const [x0, y0, x1, y1] = map.box, all = d(art.flatMap((l) => l.polys)), g = `<path d="${all}" fill="#222" stroke="#222" stroke-width="4.500" stroke-linejoin="round"/><path d="${all}" fill="#fff" stroke="#fff" stroke-width="3.900" stroke-linejoin="round"/>${art.map((l) => `<path d="${d(l.polys)}" fill="${l.color}"/>`).join("")}${inner}`;
  return { x0: flip ? -x1 : x0, y0, x1: flip ? -x0 : x1, y1, g: `${foot}<g${flip ? ' transform="scale(-1 1)"' : ""}>${g}</g>` };
}
const item = (x0, y0, x1, y1, g, label) => ({ w: x1 - x0 + 1, h: y1 - y0 + (label ? 6 : 1), g: `<g transform="translate(${n(-x0 + 0.5)} ${n(y1 + 0.5)})">${g}</g>${label ? text((x1 - x0) / 2 + 0.5, y1 - y0 + 5, label, { size: Math.min(3.2, ((x1 - x0) / label.length) * 1.9) }) : ""}` });

function parts(m) {
  const thick = [], thin = [];
  for (const w of m.works) {
    if (w.kind === "spin") {
      const r = w.wheel, R = w.disc; thick.push(item(-r, -r, r, r, `<circle r="${r}" ${cut}/>${hole(0, 0, 1.5)}${text(0, -5, w.letter, { size: 8, bold: true })}`, "wheel, 2 layers"));
      thick.push(item(-R, -R, R, R, `<circle r="${R}" ${cut}/>${hole(0, 0, 1.5)}${text(0, -5, w.letter, { size: 8, bold: true })}`, "disc, 2 layers"));
    } else {
      const p = w.cam.points, xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), top = p.filter((q) => Math.abs(q[0]) < 1.2 && q[1] > 0).reduce((a, q) => Math.max(a, q[1]), 9);
      thick.push(item(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), `<path d="${d([p])}" ${cut}/><path d="M0 -3V${n(-top)}" stroke="#222" stroke-width=".7"/><path d="M0 ${n(-top)}l-1.600 3.200h3.200z" fill="#222"/>${hole(0, 0, 1.5)}${text(-5.500, 1.5, w.letter, { size: 6.5, bold: true })}`, "cam, 2 layers"));
      const h = w.plate.front + w.plate.back, q = w.plate.wide / 2; thick.push(item(-q, -w.plate.front, q, w.plate.back, `<path d="M${-q} ${n(-w.plate.back)}h${2 * q}v${n(h)}h${-2 * q}z" ${cut}/>${hole(0, 0, 1.5)}<circle cy="15" r="11.200" fill="none" stroke="#222" stroke-width=".25" stroke-dasharray="1 1"/>${text(0, 16, "coin")}${text(0, -8, w.letter, { size: 7, bold: true })}${text(0, -w.plate.back + 4, "back wall side", { size: 3 })}`, "plate"));
    }
    if (w.kind === "turn") {
      const a = w.arm, r = a.wide / 2, s = a.slot; thin.push(item(a.from, -r, a.to, r, `<rect x="${n(a.from)}" y="${-r}" width="${n(a.to - a.from)}" height="${a.wide}" rx="${r}" ${cut}/>${hole(0, 0, 1)}<rect x="${n(s[0] - 1.3)}" y="-1.300" width="${n(s[1] - s[0] + 2.6)}" height="2.600" rx="1.300" ${cut}/>`, `lever ${w.letter}`));
      if (!w.held) thick.push(item(-6, -10, 6, w.z + 6, `<path d="M-6 ${n(-w.z - 6)}h12v${n(w.z + 16)}h-12z" ${cut}/><path d="M-6 0h12" ${fold}/>${hole(0, -w.z, 1)}${text(0, 6, "foot", { size: 3 })}${text(0, -w.z / 2 + 2, w.letter, { size: 6, bold: true })}`, "post"));
    }
  }
  const pins = m.works.filter((w) => w.kind === "turn").length, long = 2 * STRAP + 5; if (pins) thin.push(item(0, 0, Math.max(16, pins * 6 - 3), long, m.works.filter((w) => w.kind === "turn").map((_, i) => `<rect x="${i * 6}" y="${-long}" width="3" height="${long}" ${cut}/>`).join(""), pins > 1 ? "rod strips" : "rod strip"));
  thick.push(item(-7, -7, 7, GRIP + 7, `<rect x="-7" y="${-GRIP - 7}" width="14" height="${GRIP + 14}" rx="7" ${cut}/>${hole(0, 0, 1.5)}${hole(0, -GRIP, 1.5)}${text(0, -GRIP / 2 + 1, "handle", { turn: -90 })}`, "2 layers"));
  for (let i = 0; i < m.works.length * 2 + 1; i++) thick.push(item(-7, -7, 7, 7, `<circle r="7" ${cut}/>${hole(0, 0, 1.5)}`));
  // A ruler for the shaft in real size, from the left end to the handle.
  const L = m.shaftLong, at = (x) => x + m.W / 2 + CARD + 10, mark = (x, t, wide = CARD * 2) => `<rect x="${n(at(x) - wide / 2)}" y="-9" width="${n(wide)}" height="9" fill="#ddd" stroke="#222" stroke-width=".3"/>${text(Math.max(at(x), t.length * 1.2), -10.5, t, { size: 4, bold: true })}`;
  const strip = `<rect x="0" y="-9" width="${L}" height="9" fill="none" stroke="#222" stroke-width=".35"/><path d="M0 -4.500h${L}" stroke="#222" stroke-width=".2"/>${mark(-m.W / 2 - CARD - 7, "stop", CARD)}${mark(-m.W / 2 - CARD / 2, "", CARD)}${mark(m.W / 2 + CARD / 2, "", CARD)}${mark(m.W / 2 + CARD + 9, "handle")}${m.works.map((w) => mark(w.kind === "spin" ? w.wheelX : w.rod, w.letter)).join("")}${text(L / 2, 4, `Lay the shaft here. It is ${L} mm long. The handle end is on the right.`, { size: 3.4 })}`;
  thick.push({ w: 27, h: L + 1, g: `<g transform="translate(5.500 .5) scale(1 1) rotate(90) translate(0 0)">${strip}</g>` });
  return { thick, thin };
}
function figures(m) {
  const out = [], tri = (y, up) => `<path d="M0 ${n(-y)}l-1.600 ${up ? -3 : 3}h3.200z" fill="#222"/>`;
  for (const w of m.works) {
    const turn = w.kind === "turn", way = turn ? spin([w.side, 0], -w.mid) : null, inner = turn ? `<path d="M0 0L${n(way[0] * 6)} ${n(-way[1] * 6)}" stroke="#222" stroke-width="1"/><circle r="1.100" fill="#fff" stroke="#222" stroke-width=".3"/><path d="M-2 0h4M0 -2v4" stroke="#222" stroke-width=".25"/>` : "", c = cutout(w.art, w.map, inner);
    out.push(item(c.x0 - 2.5, c.y0 - (turn ? 2.5 : 6), c.x1 + 2.5, c.y1 + (turn ? 2.5 : 6), c.g + (turn ? "" : tri(c.y0 - 2.6, false) + tri(c.y1 + 2.6, true)), `${w.letter}: ${w.name}`));
    if (w.kind === "spin") { const b = cutout(w.art, w.map, "", "", true); out.push(item(b.x0 - 2.5, b.y0 - 6, b.x1 + 2.5, b.y1 + 6, b.g + tri(b.y0 - 2.6, false) + tri(b.y1 + 2.6, true), `${w.letter}: back of the ${w.name}`)); }
  }
  for (const s of m.still) {
    const base = s.map.rim.filter((p) => p[1] < s.map.box[1] + 3), l = Math.min(...base.map((p) => p[0])), r = Math.max(...base.map((p) => p[0])), mid = (l + r) / 2, half = Math.max(5, Math.min(40, (r - l) / 2 - 2)), y = -s.map.box[1] + 0.5;
    const holes = m.works.filter((w) => w.held === s.name).map((w) => `<circle cx="${n(w.x - s.x)}" cy="${n(-(w.z - s.z))}" r="1.100" fill="#fff" stroke="#222" stroke-width=".3"/>`).join("");
    const c = cutout(s.art, s.map, `<path d="M${n(mid - half)} ${n(y)}h${n(2 * half)}" ${fold}/>${holes}`, `<rect x="${n(mid - half)}" y="${n(y - 1)}" width="${n(2 * half)}" height="10" ${cut}/>${text(mid, y + 7, "fold back and glue", { size: Math.min(3, half / 6) })}`);
    out.push(item(c.x0 - 2.5, c.y0 - 10, c.x1 + 2.5, c.y1 + 2.5, c.g, s.name));
  }
  return out;
}
function lid(m) {
  const H = m.W / 2, w = m.W + 2 * CARD, deep = 2 * m.D + CARD, X = (x) => x + w / 2, Y = (y) => m.D + CARD - y; let g = `<rect x="0" y="0" width="${w}" height="${deep}" ${cut}/>${text(w / 2, 5, "back edge", { size: 3 })}${text(w / 2, deep - 2.5, "front edge", { size: 3 })}`;
  for (const s of m.still) { const base = s.map.rim.filter((p) => p[1] < s.map.box[1] + 3).map((p) => p[0]), l = Math.max(1, X(s.x + Math.min(...base))), r = Math.min(w - 1, X(s.x + Math.max(...base))), y = Y(s.y); g += `<path d="M${n(l)} ${n(y)}H${n(r)}" stroke="#222" stroke-width=".35" stroke-dasharray="3 1.500"/>${text((l + r) / 2, s.where === "behind" ? y - 2 : y + 4, s.name, { size: 3.2 })}`; }
  for (const v of m.works) { g += hole(X(v.rod), Y(0), 3) + text(X(v.rod) + 5, Y(0) + 5.500, v.letter, { size: 5, bold: true, anchor: "start" }); if (v.kind === "turn" && !v.held) g += `<rect x="${n(X(v.x) - 6)}" y="${n(Y(CARD))}" width="12" height="${CARD}" fill="#ddd" stroke="#222" stroke-width=".3"/><rect x="${n(X(v.x) - 6)}" y="${n(Y(CARD) - 10)}" width="12" height="10" fill="none" stroke="#222" stroke-width=".3" stroke-dasharray=".6 1"/>${text(X(v.x), Y(CARD) - 4, `post ${v.letter}`, { size: 3 })}`; }
  return { w, h: deep, g };
}
const side = (m) => { const h = -m.table - CARD, w = 2 * m.D + CARD, x = m.D, y = -m.shaft - CARD; return { w, h, g: `<rect width="${w}" height="${n(h)}" ${cut}/>${hole(x, y, 3)}${text(x, y + 12, "shaft, in a piece of straw")}${text(5, h / 2, "front edge", { turn: -90 })}${text(w - 3, h / 2, "back edge", { turn: -90 })}${text(w / 2, 6, "top")}` }; };
function curtain(m) {
  const w = m.W + 2 * CARD, h = -m.table, name = m.recipe.name.toUpperCase(), words = name.split(" "), lines = [""]; for (const t of words) { const q = `${lines.at(-1)} ${t}`.trim(); if (q.length > 13 && lines.at(-1)) lines.push(t); else lines[lines.length - 1] = q; }
  const size = Math.min(30, ((w - 24) / Math.max(...lines.map((l) => l.length))) * 1.55, 80 / lines.length), top = h / 2 - ((lines.length - 1) * size) / 2, c = m.recipe.box;
  return { w, h, g: `<rect x=".3" y=".3" width="${w - 0.6}" height="${n(h - 0.6)}" ${cut}/><rect x="5" y="5" width="${w - 10}" height="${n(h - 10)}" fill="none" stroke="${c}" stroke-width="4"/><g class="big">${lines.map((l, i) => text(w / 2, top + i * size, l, { size, color: c })).join("")}</g>${text(w / 2, h - 16, m.recipe.line, { size: Math.min(5, ((w - 24) / Math.max(1, m.recipe.line.length)) * 2) })}` };
}
export function drawing(report, turn, open, { letters = false, wide = 100, crop = null } = {}) { // the machine itself as a picture
  const v = look(report, turn, { open }), b = crop ? crop(v) : v.bounds, m = report.machine;
  const body = v.ops.map((o) => (o.p ? `<path d="${o.p.map((q) => `M${q.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}${o.f || o.closed ? "Z" : ""}`).join("")}" fill="${o.f ?? "none"}"${o.s ? ` stroke="${o.s}" stroke-width="${o.w}" stroke-linejoin="round" stroke-linecap="round"` : ""}${o.a < 1 ? ` opacity="${n(o.a)}"` : ""}/>` : "")).join("");
  const tags = letters ? m.works.map((w) => { const [x, y] = v.P(w.rod - 9, 0, w.straw.low + 6); return `<circle cx="${n(x)}" cy="${n(y)}" r="5.500" fill="#fff" stroke="#222" stroke-width=".7"/><text x="${n(x)}" y="${n(y + 2.7)}" font-size="7.500" font-weight="800" text-anchor="middle">${w.letter}</text>`; }).join("") : "";
  return `<svg viewBox="${n(b[0] - 2)} ${n(b[1] - 2)} ${n(b[2] - b[0] + 16)} ${n(b[3] - b[1] + 4)}" style="width:${wide}mm">${body}${tags}</svg>`;
}
const K = 'stroke="#222" stroke-width=".7" stroke-linejoin="round"', fig = (v, h) => `<svg viewBox="${v}" style="height:${h}mm">`;
const PIC = {
  shaft: `${fig("0 0 100 46", 27)}<path d="M2 24h96" stroke="#222" stroke-width="2.200"/><g fill="#e6e6e6" ${K}><ellipse cx="30" cy="24" rx="3" ry="6"/><ellipse cx="38" cy="26" rx="6" ry="16"/><ellipse cx="42" cy="26" rx="6" ry="16" fill="#fff"/><ellipse cx="50" cy="24" rx="3" ry="6"/><ellipse cx="72" cy="22" rx="6" ry="16"/><ellipse cx="76" cy="22" rx="6" ry="16" fill="#fff"/></g><path d="M42 24V11M76 24V7" stroke="#222" stroke-width="1.300"/><path d="M40.500 14 42 10l1.500 4zM74.500 10 76 6l1.500 4z" fill="#222"/><path d="M42 5h34" ${K} stroke-dasharray="2 1.500"/></svg>`,
  rod: `${fig("0 0 60 74", 42)}<path d="M30 8v54" stroke="#222" stroke-width="2.200"/><rect x="27" y="22" width="6" height="24" fill="#fff" ${K}/><path d="M27 30l6-4M27 37l6-4M27 44l6-4" ${K}/><path d="M8 20h44v3H8z" fill="#ddd" ${K}/><path d="M12 62l10-7h30l-10 7z" fill="#fff" ${K}/><path d="M12 62h30v3H12z" fill="#ddd" ${K}/><ellipse cx="22" cy="60" rx="6.500" ry="2" fill="#bbb" ${K}/></svg>`,
  pivot: `<svg viewBox="0 0 84 92" style="height:42mm"><g font-size="6.500" fill="#222"><path d="M12 44h56" stroke="#222" stroke-width="1.800"/><path d="M20 22v42" stroke="#222" stroke-width="2"/><path d="M27 38h6v12h-6z" fill="#ddd" ${K}/><path d="M41 38v12" stroke="#222" stroke-width="2"/><path d="M56 34h6v50h-6z" fill="#ddd" ${K}/><path d="M8 84h74" ${K}/><path d="M30 51v17M41 37V15M59 33V24" stroke="#222" stroke-width=".4"/><text x="6" y="18" text-anchor="start">figure</text><text x="26" y="75" text-anchor="start">squares</text><text x="41" y="12" text-anchor="middle">lever</text><text x="60" y="21" text-anchor="start">holder</text><text x="44" y="91.5" text-anchor="middle">from the side</text></g></svg>`,
  cap: `<svg viewBox="0 0 84 58" style="height:27mm"><g font-size="6.500" fill="#222"><path d="M48 22v32" stroke="#222" stroke-width="3.400"/><path d="M44 38V18a4 4 0 0 1 8 0v20" fill="none" stroke="#222" stroke-width="1.100"/><circle cx="48" cy="18.500" r="2.500" fill="#fff" ${K}/><path d="M43 29h10M43 32h10M43 35h10" stroke="#222" stroke-width=".8"/><path d="M52.500 16l5-6M54 32l5 3M45 17l-7-7" stroke="#222" stroke-width=".4"/><text x="59" y="11" text-anchor="start">strip</text><text x="60" y="38" text-anchor="start">thread</text><text x="38" y="9" text-anchor="end">toothpick</text></g></svg>`,
  join: `<svg viewBox="0 0 100 66" style="height:32mm"><g font-size="6.500" fill="#222"><path d="M24 46C2 44 2 8 24 5s22 39 0 41z" fill="#fff" stroke="#222" stroke-width=".7" stroke-dasharray="2 1.500"/><path d="M17 26a6 6 0 0 1 6-6h42a6 6 0 0 1 0 12H23a6 6 0 0 1-6-6z" fill="#eee" ${K}/><path d="M53 23.500h9a2.500 2.500 0 0 1 0 5h-9a2.500 2.500 0 0 1 0-5z" fill="#fff" ${K}/><circle cx="24" cy="26" r="2" fill="#222"/><path d="M57 30v34" stroke="#222" stroke-width="3.400"/><circle cx="57" cy="26" r="2.200" fill="#222"/><path d="M82 54V36m-3 4 3-5 3 5" fill="none" ${K}/><path d="M62 25l12-10" stroke="#222" stroke-width=".4"/><text x="75" y="14" text-anchor="start">slot</text><text x="22" y="56" text-anchor="middle">figure</text><text x="53" y="60" text-anchor="end">rod</text><text x="82" y="61" text-anchor="middle">up</text></g></svg>`,
};
export function shopping(report) { // one list, for the page and for the sheet
  const m = report.machine, bins = [], turn = m.works.some((w) => w.kind === "turn"), coins = m.works.reduce((a, w) => a + w.coins, 0);
  for (const l of [...m.works.map((w) => w.straw.top - w.straw.low), 8, 8].sort((a, b) => b - a)) { const k = bins.findIndex((b) => b + l + 1 <= 190); if (k < 0) bins.push(l + 1); else bins[k] += l + 1; }
  return ["Corrugated card, about 3 mm thick: two big parcel boxes", "Thin card, such as a cereal box", `${m.works.length + 1} bamboo skewers, 3 mm thick and at least ${Math.ceil((Math.max(m.shaftLong, ...m.works.map((w) => w.rodLong)) + 12) / 10)} cm long`, `${bins.length} paper ${bins.length > 1 ? "straws" : "straw"}, 6 mm wide outside or a little less, and 19 cm long. A skewer must slide through freely, with as little play as possible`, ...(turn ? ["Wooden toothpicks and some thread"] : []), ...(coins ? [`${coins} ${coins > 1 ? "coins" : "coin"} of 5 to 6 grams (US nickel, 20 euro cents, UK 20p)`] : []), `White glue, tape, scissors, a ruler, a craft knife, ${m.works.length} clothes ${m.works.length > 1 ? "pegs" : "peg"}`];
}
export function sheets(report) {
  const m = report.machine, p = parts(m), out = [], w0 = m.W + 2 * CARD, hSide = -m.table - CARD, page = (title, body) => out.push(`<section class="page"><h2>${title}</h2>${body}</section>`), svg = (w, h, g) => `<svg viewBox="0 0 ${n(w)} ${n(h)}" style="width:${n(w)}mm;height:${n(h)}mm">${g}</svg>`, packed = (items, title) => pack(items, 190, 243).forEach((l) => page(title, svg(190, 243, l.map((i) => `<g transform="translate(${n(i.x)} ${n(i.y)})">${i.g}</g>`).join(""))));
  const kinds = new Set(m.works.map((w) => w.kind)), posts = m.works.filter((w) => w.kind === "turn" && !w.held), low = (w, i) => Math.min(...report.sim[i].lift) - w.cam.base;
  const rows = m.works.map((w, i) => `<tr><th>${w.letter}</th><td>${esc(w.name)}</td><td>${n1(w.rodLong)} mm</td><td>${n1(w.straw.top - w.straw.low)} mm</td><td>${w.coins || "none"}</td><td>${w.kind === "lift" ? `At its lowest, the cut edge at the bottom is ${n1(w.z + low(w, i) + w.map.box[1] - 2)} mm above the lid. ${w.layer} card ${w.layer > 1 ? "squares" : "square"} between rod and figure.` : w.kind === "spin" ? `Its cut edge is ${n1(w.z + w.map.box[1] - 2)} mm above the lid. Glue front and back together around the rod.` : `Its toothpick lies across the top of the rod. ${w.layer} card ${w.layer > 1 ? "squares" : "square"} on the pivot, between lever and figure. ${w.held ? `The ${esc(w.held)} holds the pivot.` : ""}`}</td></tr>`).join("");
  
  const held = [...new Set(m.works.map((w) => w.held).filter(Boolean))].map((t) => `the ${esc(t)}`).join(" and "), list = shopping(report).map((t) => `<li>${esc(t)}</li>`).join("");
  out.push(`<section class="page first"><h1>${esc(m.recipe.name)}</h1><div class="top">${drawing(report, 60, 1, { letters: true, wide: 98 })}<div><h3>You need</h3><ul>${list}</ul><p class="care"><b>For an adult:</b> cut thick card with a craft knife, make the holes, and snip the sharp tips off the skewers and toothpicks before you start.</p></div></div>
  <p class="ruler"><i></i> This line must be 5 cm long. If not, print again at 100%.</p>
  <table><tr><th></th><th>Figure</th><th>Rod</th><th>Straw</th><th>Coins</th><th>When you fit it</th></tr>${rows}</table>
  <h3>The box, from corrugated card</h3><p>Lid ${w0} x ${2 * m.D + CARD} mm and two sides ${2 * m.D + CARD} x ${n1(hSide)} mm (templates follow). Back ${m.W} x ${n1(hSide)} mm and floor ${m.W} x ${2 * m.D} mm: plain pieces, use a ruler. The front stays open. Shaft: ${m.shaftLong} mm of skewer.</p>
  <p class="honest">Nobody has built this one yet. It was checked by turning it inside a computer. How much card rubs is an estimate, and wobble is not checked, so expect to sand and trim a little.</p></section>`);
  out.push(`<section class="page steps"><h2>Put it together: the box</h2><ol>
  <li><div><b>Cut the parts.</b> Glue the sheets marked THICK onto corrugated card and the figures onto thin card. Let them dry, then cut. Where it says 2 layers, trace the piece, cut a second one and glue the two together. Leave holes smaller than your fingertip uncut. Smooth the edges of the ${kinds.has("spin") ? "cams and wheels" : "cams"}.</div></li>
  <li><div><b>Make the lid.</b> Glue the lid sheet on its card and make the holes. Push a piece of straw into each hole until 2 mm stands out on top. It has to be straight up. Glue it.</div>${PIC.rod}</li>
  <li><div><b>Hang in the rods.</b> Glue ${kinds.has("spin") ? "each plate or disc" : "each plate"} to its rod, square to it, with the end of the rod level with the underside. Glue the coins on top of the plate. Push the rod up through its straw from below. It must fall back by itself. If not, sand the rod or try another straw.</div></li>
  <li><div><b>Load the shaft.</b> Lay the skewer on the shaft ruler. Slide on ${m.works.map((w) => w.letter).length > 1 ? "the cams in order" : "the cam"} (${[...m.works].sort((a, b) => (a.wheelX ?? a.rod) - (b.wheelX ?? b.rod)).map((w) => w.letter).join(", ")} from the left), with the printed side towards the handle. <b>All arrows point the same way.</b> Glue a small disc on each side of every ${kinds.has("spin") ? "cam and wheel" : "cam"}, <b>to the card and to the skewer</b>, so that nothing can slip.</div>${PIC.shaft}</li>
  <li><div><b>Build the box.</b> Glue 8 mm of straw into the hole in each side: level on the inside, 5 mm out on the outside. Put the shaft through both sides, and glue the sides to the floor and the back. Glue the last small disc on the left end of the shaft, at "stop", and the handle on the right end, pointing the same way as the arrows. The shaft must turn easily. Its grip is 28 mm of skewer.</div></li>
  <li><div><b>Close the lid.</b> Pull each rod up and clip a clothes peg on it above the lid, so that it can't drop out. Put the lid on, take the pegs off and let every plate rest on its own cam, and the straight back edge of each plate close to the back wall. That stops it from turning. Tape first, glue later.</div></li></ol></section>`);
  out.push(`<section class="page steps"><h2>Put it together: the figures</h2><ol start="7">
  ${posts.length ? `<li><div><b>Put up the ${posts.length > 1 ? "posts" : "post"}.</b> Cut halfway through the card along the dashed line, on the printed side, and fold the foot back. Glue ${posts.length > 1 ? "each post" : `post ${posts[0].letter}`} upright on its grey box on the lid, with the foot behind it on the dotted box. Prop it from behind with a card triangle.</div></li>` : ""}
  <li><div><b>Add the still things.</b> Fold their feet and glue them on the dashed lines. ${held ? `Rods will push on ${held}: glue a strip of thick card, 1 cm wide, upright behind each hole, from the lid to just above the hole, and prop it from behind with a card triangle.` : ""}</div></li>
  ${kinds.has("turn") ? `<li><div><b>Hang the figures that tip.</b> Glue each lever to the back of its figure, hole on hole, with its card squares in between (1 cm scraps of thick card). The short line at the hole shows which way the lever points. Push a toothpick through all of them and through the hole in what holds it: ${[held, posts.length ? `${posts.length > 1 ? "posts" : "post"} ${posts.map((w) => w.letter).join(" and ")}` : ""].filter(Boolean).join(", or ")}. Glue only the tips of the toothpick, so that the lever can turn.</div>${PIC.pivot}</li>
  <li><div><b>Cap their rods.</b> Lay a toothpick across the flat top of the rod, pointing to the front. Fold a paper strip over it, glue the strip down both sides of the rod, and wind thread round it.</div>${PIC.cap}</li>
  <li><div><b>Join them.</b> Slide the front end of that toothpick through the slot in the lever. When the rod goes up, the figure has to tip. Put a dot of glue on the tip, so that it can't slide out.</div>${PIC.join}</li>` : ""}
  ${kinds.has("lift") || kinds.has("spin") ? "<li><div><b>Add the other movers.</b> Glue each rod to the back of its figure, between the two small triangles, using the heights on page 1.</div></li>" : ""}
  <li><div><b>Turn the handle.</b> Push the top of it away from you. Up to one turn a second, nothing should hop.</div></li></ol>
  <h3>If it gets stuck</h3><p>Hold each rod between two fingers and find the one that doesn't fall. Straighten its straw, sand its cam, or add a coin. A bit of candle wax on the cam edge helps.</p></section>`);
  packed(p.thick, "THICK: glue this sheet onto corrugated card");
  const s = side(m), l = lid(m); page("THICK: one side of the box. Cut 2", svg(s.w, s.h, s.g)); page("THICK: the lid, seen from above", svg(l.w, l.h, l.g));
  packed([...figures(m), ...p.thin], "THIN: glue this sheet onto thin card");
  const c = curtain(m); page("PAPER: a curtain for the front. Tape only its top edge", svg(c.w, c.h, c.g));
  const tag = m.recipe.name.length > 26 ? `${m.recipe.name.slice(0, 25)}…` : m.recipe.name;
  return out.map((t, i) => t.replace(">", () => `><span class="no">${esc(tag)}, page ${i + 1} of ${out.length}</span>`));
}
