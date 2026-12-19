// Outlines of the filled parts of a raster: pixel-edge loops, simplified (Douglas-Peucker, eps in pixels).
// Returns loops of [x, y] pixel corners; outer loops have negative area (y runs down), holes positive.
exports.contours = (m, W, H, eps = 1.2) => {
  const f = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x], key = (x, y) => y * (W + 1) + x, E = [], next = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!f(x, y)) continue;
    if (!f(x, y - 1)) E.push([x + 1, y, x, y]); if (!f(x, y + 1)) E.push([x, y + 1, x + 1, y + 1]);
    if (!f(x - 1, y)) E.push([x, y, x, y + 1]); if (!f(x + 1, y)) E.push([x + 1, y + 1, x + 1, y]); }
  for (const e of E) { const k = key(e[0], e[1]); if (!next.has(k)) next.set(k, []); next.get(k).push(e); }
  const used = new Set(), loops = [];
  for (const e0 of E) { if (used.has(e0)) continue; const loop = []; let e = e0;
    while (e && !used.has(e)) { used.add(e); loop.push([e[0], e[1]]); const c = (next.get(key(e[2], e[3])) || []).filter(q => !used.has(q)); e = c.length > 1 ? c.find(q => (q[2] - q[0]) * (e[3] - e[1]) - (q[3] - q[1]) * (e[2] - e[0]) > 0) || c[0] : c[0]; }
    if (loop.length > 3) loops.push(dp(loop, eps)); }
  return loops.filter(l => l.length > 2);
};
function dp(pts, eps) {
  const far = (P, a, b) => { let best = -1, bi = -1; const [ax, ay] = P[a], [bx, by] = P[b], L = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (ay - P[i][1]) - (ax - P[i][0]) * (by - ay)) / L; if (d > best) { best = d; bi = i; } } return [best, bi]; };
  const rec = (P, a, b, out) => { const [d, i] = far(P, a, b); if (d > eps) { rec(P, a, i, out); rec(P, i, b, out); } else out.push(P[a]); };
  let i2 = 0, best = 0; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > best) { best = d; i2 = i; } }
  const P = pts.concat([pts[0]]), out = []; rec(P, 0, i2, out); rec(P, i2, P.length - 1, out); return out;
}
exports.area2 = P => { let a = 0; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; a += x0 * y1 - x1 * y0; } return a / 2; };
