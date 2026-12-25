// Paints the view into a PNG without a browser, so that an AI can look at its own machine.
import { strokes } from "./shape.js";
import { look } from "./view.js";
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function cover(im, polys, color, alpha) { // fills what any of the shapes cover, once, 4 lines to a dot
  const { w, h, data } = im, [r, g, b] = hex(color); let y0 = h, y1 = 0; for (const p of polys) for (const q of p) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(h - 1, Math.ceil(y1)); const row = new Float32Array(w);
  for (let y = y0; y <= y1; y++) {
    row.fill(0); let any = false;
    for (let k = 0; k < 4; k++) {
      const v = y + (k + 0.5) / 4, cuts = [];
      for (const p of polys) for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; if (a[1] > v !== c[1] > v) cuts.push([a[0] + ((v - a[1]) / (c[1] - a[1])) * (c[0] - a[0]), c[1] > a[1] ? 1 : -1]); }
      cuts.sort((a, c) => a[0] - c[0]); let turn = 0;
      for (let i = 0; i + 1 < cuts.length; i++) { turn += cuts[i][1]; if (!turn) continue; const a = Math.max(0, cuts[i][0]), c = Math.min(w, cuts[i + 1][0]); if (c <= a) continue; any = true; const i0 = Math.floor(a), i1 = Math.min(w - 1, Math.floor(c)); if (i0 === i1) row[i0] += (c - a) / 4; else { row[i0] += (i0 + 1 - a) / 4; for (let x = i0 + 1; x < i1; x++) row[x] += 0.25; row[i1] += (c - i1) / 4; } }
    }
    if (any) for (let x = 0; x < w; x++) if (row[x] > 0) { const a = Math.min(1, row[x]) * alpha, o = (y * w + x) * 3; data[o] += (r - data[o]) * a; data[o + 1] += (g - data[o + 1]) * a; data[o + 2] += (b - data[o + 2]) * a; }
  }
}
// Four moments of one turn: the works are visible, because that is what has to be right.
export function picture(report, size = 480) {
  const data = new Uint8ClampedArray(size * size * 4 * 3), im = { w: size * 2, h: size * 2, data }, wall = hex(report.machine.recipe.wall); for (let i = 0; i < data.length; i++) data[i] = wall[i % 3];
  [0, 80, 170, 260].forEach((turn, n) => {
    const tile = { w: size, h: size, data: new Uint8ClampedArray(size * size * 3) }; for (let i = 0; i < tile.data.length; i++) tile.data[i] = wall[i % 3];
    const v = look(report, turn, { open: 1 }), [l, t, r, b] = v.bounds, k = Math.min((size - 16) / (r - l), (size - 16) / (b - t)), f = ([x, y]) => [(x - (l + r) / 2) * k + size / 2, (y - (t + b) / 2) * k + size / 2];
    for (const o of v.ops) { if (!o.p) continue; const p = o.p.map((q) => q.map(f)); if (o.s) { const wide = p.flatMap((q) => strokes(q, Math.max(1, o.w * k), o.closed)); cover(tile, o.f ? [...p.map(oriented), ...wide] : wide, o.s, o.a); } else cover(tile, p, o.f, o.a); }
    const ox = (n % 2) * size, oy = Math.floor(n / 2) * size; for (let y = 0; y < size; y++) data.set(tile.data.subarray(y * size * 3, (y + 1) * size * 3), ((y + oy) * size * 2 + ox) * 3);
  });
  return im;
}
function oriented(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a < 0 ? [...p].reverse() : p; }
