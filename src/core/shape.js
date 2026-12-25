// Flat shapes: from what the recipe says to outlines, and to a map of 1 mm squares that knows how far the nearest edge is.
const RAD = Math.PI / 180;
export const spin = ([x, y], deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [x * c + y * s, y * c - x * s]; }; // plus turns to the right (clockwise)
function curve(p, closed) { // a smooth line through all points (Catmull-Rom)
  const n = p.length, out = [], at = (i) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; for (let k = 0; k < 6; k++) { const t = k / 6, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([f(0), f(1)]); } }
  if (!closed) out.push(p[n - 1]); return out;
}
function outline(s) { // closed outlines that together cover the shape
  if (s.shape === "oval" || s.shape === "box") {
    const [w, h] = [s.size[0] / 2, s.size[1] / 2], p = [];
    if (s.shape === "oval") { const n = Math.max(16, Math.min(48, Math.round(Math.max(w, h) * 2))); for (let i = 0; i < n; i++) p.push([w * Math.cos((i * 2 * Math.PI) / n), h * Math.sin((i * 2 * Math.PI) / n)]); }
    else { const r = Math.min(s.round, w, h); if (r < 0.2) p.push([w, h], [-w, h], [-w, -h], [w, -h]); else [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([i, j], q) => { for (let k = 0; k <= 5; k++) { const a = (q + k / 5) * 90 * RAD; p.push([i * (w - r) + r * Math.cos(a), j * (h - r) + r * Math.sin(a)]); } }); }
    return [p.map((q) => spin(q, s.turn)).map(([x, y]) => [x + s.at[0], y + s.at[1]])];
  }
  const pts = s.smooth ? curve(s.points, s.shape === "poly") : s.points; if (s.shape === "poly") return [pts];
  return strokes(pts, s.width);
}
export function strokes(pts, width, closed = false) { // a thick line with round ends, as one capsule for each piece
  const r = width / 2, out = [], n = r > 3 ? 8 : 5;
  for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), p = []; for (let k = 0; k <= n; k++) p.push([b[0] + r * Math.cos(t - Math.PI / 2 + (k / n) * Math.PI), b[1] + r * Math.sin(t - Math.PI / 2 + (k / n) * Math.PI)]); for (let k = 0; k <= n; k++) p.push([a[0] + r * Math.cos(t + Math.PI / 2 + (k / n) * Math.PI), a[1] + r * Math.sin(t + Math.PI / 2 + (k / n) * Math.PI)]); out.push(p); }
  return out;
}
export function paths(art) { // [{ color, polys }], painted in this order
  const out = [];
  for (const s of art) { const polys = outline(s); if (s.mirror) polys.push(...polys.map((p) => p.map(([x, y]) => [-x, y]).reverse())); out.push({ color: s.color, polys }); }
  return out;
}

export const EDGE = 2; // mm of paper left around a figure when you cut it out
export function mapOf(layers) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const { polys } of layers) for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const box = [x0, y0, x1, y1], pad = 8; x0 = Math.floor(x0) - pad; y0 = Math.floor(y0) - pad;
  const w = Math.ceil(x1) + pad - x0, h = Math.ceil(y1) + pad - y0, on = new Uint8Array(w * h);
  for (const { polys } of layers) for (const p of polys) for (let j = 0; j < h; j++) { // which squares have their middle inside
    const y = y0 + j + 0.5, cuts = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if (a[1] > y !== b[1] > y) cuts.push([a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), b[1] > a[1] ? 1 : -1]); }
    cuts.sort((a, b) => a[0] - b[0]); let turn = 0; for (let k = 0; k + 1 < cuts.length; k++) { turn += cuts[k][1]; if (turn) for (let i = Math.max(0, Math.ceil(cuts[k][0] - x0 - 0.5)); i < w && x0 + i + 0.5 <= cuts[k + 1][0]; i++) on[j * w + i] = 1; }
  }
  const out = far(on, w, h, 1), inn = far(on, w, h, 0), dist = new Float32Array(w * h); for (let k = 0; k < w * h; k++) dist[k] = on[k] ? 0.5 - inn[k] : out[k] - 0.5;
  const look = (x, y) => { const i = Math.floor(x - x0), j = Math.floor(y - y0); return i < 0 || j < 0 || i >= w || j >= h ? Math.max(5, x0 + pad - x, x - x0 - w + pad, y0 + pad - y, y - y0 - h + pad) : dist[j * w + i]; };
  // Pieces that hang together once 2 mm of paper is left around everything, weight and rim.
  const mark = new Int32Array(w * h); let pieces = 0, area = 0, mx = 0, my = 0, mm = 0; const rim = [];
  for (let k = 0; k < w * h; k++) if (dist[k] <= EDGE) {
    const x = x0 + (k % w) + 0.5, y = y0 + Math.floor(k / w) + 0.5; area++; mx += x; my += y; mm += x * x + y * y; if (dist[k] > EDGE - 1.2) rim.push([x, y]);
    if (!mark[k]) { pieces++; const todo = [k]; mark[k] = pieces; while (todo.length) { const q = todo.pop(); for (const r of [q - 1, q + 1, q - w, q + w]) if (dist[r] <= EDGE && !mark[r]) { mark[r] = pieces; todo.push(r); } } }
  }
  return { box, look, rim, pieces, area, middle: [mx / area, my / area], second: mm };
}
function far(on, w, h, want) { // distance from each square to the nearest one that is (or isn't) filled, exact
  const big = 1e6, g = new Float64Array(w * h), out = new Float32Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const line = (len, get, set) => { for (let i = 0; i < len; i++) f[i] = get(i); let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity; for (let q = 1; q < len; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = Infinity; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); } };
  for (let i = 0; i < w; i++) line(h, (j) => (on[j * w + i] === want ? 0 : big), (j, d) => { g[j * w + i] = d; });
  for (let j = 0; j < h; j++) line(w, (i) => g[j * w + i], (i, d) => { out[j * w + i] = Math.sqrt(d); });
  return out;
}
