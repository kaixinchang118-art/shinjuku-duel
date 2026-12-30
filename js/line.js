'use strict';
/* 线条工具：封面、招式、过场共用。只有墨和纸两种颜色，每招最多再添几根细色线；不发光、不铺色块、不闪白。
   宿傩是斩，用直线，白线带墨边；五条悟是无下限，用弧线，黑线带纸边。 */
const TINGE = { blue: '#1f86f0', red: '#e0252c', fire: '#e8501c' }; // 苍 / 赫 / 灶，只给细线用

/* 攒一批两头收尖的笔画，再一次画完。先铺一层稍宽的边，再画芯，压在多乱的街景上都看得清。
   k 是最粗处在这一笔的什么位置：0 从根部开始收尖，.5 在正中；-1 从根到梢匀着变细，给闪电用 */
class Pen {
  constructor() { this.q = []; }
  line(x0, y0, x1, y1, w, k = .35) { if (w > .05) this.q.push([[[x0, y0], [x1, y1]], w, k]); return this; }
  path(pts, w, k = .5) { if (w > .05 && pts.length > 1) this.q.push([pts, w, k]); return this; }
  /* 一段弧，角度用弧度；sq 是上下压扁的比例，rot 是整个椭圆的倾角 */
  arc(x, y, r, a0, a1, w, o = {}) { const { sq = 1, rot = 0, k = .5, dr = 0 } = o, n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * Math.sqrt(Math.abs(r)) * .62)), C = Math.cos(rot), S = Math.sin(rot), p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, q = r + dr * i / n, u = Math.cos(a) * q, v = Math.sin(a) * q * sq; p.push([x + u * C - v * S, y + u * S + v * C]); } return this.path(p, w, k); }
  /* 从中心往外（或往里）的一圈放射线 */
  rays(x, y, r0, r1, n, w, seed, o = {}) { const { a0 = 0, a1 = TAU, sq = 1, k = .3 } = o; for (let i = 0; i < n; i++) { const h = hash(seed + i * 3.7), g = hash(seed + i * 7.1), a = a0 + (a1 - a0) * (i + .15 + h * .7) / n, C = Math.cos(a), S = Math.sin(a) * sq, p = r0 * (.8 + g * .5), q = p + (r1 - r0) * (.35 + h * .65); this.line(x + C * p, y + S * p, x + C * q, y + S * q, w * (.4 + g * .8), k); } return this; }
  trace(c, e, m = 1) { // e 是每边加宽多少，m 是粗细的倍率
    c.beginPath(); for (const [p, w, k] of this.q) {
      const n = p.length - 1; if (n === 1) { const [[x0, y0], [x1, y1]] = p, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, h = w / 2 * m + e, X = x0 + dx * k, Y = y0 + dy * k, q = e * 1.8; if (k) c.moveTo(x0 - ux * q, y0 - uy * q); else c.moveTo(x0 - uy * h - ux * e, y0 + ux * h - uy * e); if (k) c.lineTo(X - uy * h, Y + ux * h); c.lineTo(x1 + ux * q, y1 + uy * q); c.lineTo((k ? X : x0) + uy * h - (k ? 0 : ux * e), (k ? Y : y0) - ux * h - (k ? 0 : uy * e)); c.closePath(); continue; }
      const f = k < 0 ? u => (1 - u) ** .85 + .04 : k === 0 ? u => Math.cos(u * Math.PI / 2) ** .8 : (m => u => Math.sin(Math.PI * u ** m) ** .8)(Math.log(.5) / Math.log(k)), R = []; for (let i = 0; i <= n; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, pressure = f(i / n), h = w / 2 * pressure * m + e * Math.min(1, pressure * 3), X = -dy / L * h, Y = dx / L * h; i ? c.lineTo(p[i][0] + X, p[i][1] + Y) : c.moveTo(p[i][0] + X, p[i][1] + Y); R.push(p[i][0] - X, p[i][1] - Y); } for (let i = R.length - 2; i >= 0; i -= 2) c.lineTo(R[i], R[i + 1]); c.closePath();
    }
  }
  draw(c, core, edge = 0, e = 1.5) { if (!this.q.length) return this; if (edge) { this.trace(c, e); c.fillStyle = edge; c.fill(); } this.trace(c, 0); c.fillStyle = core; c.fill(); return this; }
  ink(c, e) { return this.draw(c, INK, PAPER, e); }  // 黑线纸边
  cut(c, e = 2) { return this.draw(c, PAPER, INK, e); }  // 白线墨边
  tinge(c, col) { return this.draw(c, TINGE[col] || col, PAPER, 1.2); }
}
/* 一圈炸开的短线：打中、落地、碎裂都用它。u 是进度 0→1，笔尖先冲出去，笔尾再追上 */
function sparks(p, x, y, r, n, w, seed, u, o = {}) {
  const { a0 = 0, a1 = TAU, sq = 1, r0 = .2 } = o, k = lerp(r0, 1, eOut(seg(u, 0, .55))), e = lerp(r0, .97, eIO(seg(u, .18, 1))); if (u >= 1) return p;
  for (let i = 0; i < n; i++) { const h = hash(seed + i * 3.1), g = hash(seed + i * 7.3), a = a0 + (a1 - a0) * (i + .15 + h * .7) / n, L = r * (.42 + g * .72), C = Math.cos(a), S = Math.sin(a) * sq; p.line(x + C * L * e, y + S * L * e, x + C * L * k, y + S * L * k, w * (.45 + g * .75) * (1 - u * .55), .3); } return p;
}
/* 一刀：笔尖先冲到头，笔尾再追上去，两旁各带一根细线。len 是半长，u 是进度 0→1 */
function slit(p, x, y, a, len, w, u) {
  if (u <= 0 || u >= 1) return p; const C = Math.cos(a), S = Math.sin(a), l1 = lerp(-len, len, eOut(seg(u, 0, .24))), l0 = lerp(-len, len * .92, eIO(seg(u, .3, 1))), at = (l, o) => [x + C * l - S * o, y + S * l + C * o]; p.line(...at(l0, 0), ...at(l1, 0), w * (1 - seg(u, .3, 1) * .75), .5);
  for (const [o, m] of [[-w * 1.3 - 5, .3], [w * 1.1 + 5, .42]]) p.line(...at(lerp(l0, l1, m * .6), o), ...at(lerp(l0, l1, 1 - m * .5), o), Math.max(1.1, w * .15), .5); return p;
}
/* 碎石：三四个角的黑块，带纸边 */
function chip(c, x, y, s, r, seed) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = r + i * TAU / 4 + hash(seed + i) * .9, q = s * (.45 + hash(seed + i * 2.7) * .6); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = INK; c.fill(); c.strokeStyle = PAPER; c.lineWidth = 1.6; c.stroke(); }
/* 闪电的走向：反复取中点往旁边错开，折角又尖又碎 */
function zigzag(x0, y0, x1, y1, amp, seed, depth = 4) { let p = [[x0, y0], [x1, y1]]; for (let d = 0; d < depth; d++, amp *= .52) { const q = [p[0]]; for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, e] = p[i], L = Math.hypot(c - a, e - b) || 1, h = (hash(seed + d * 13.7 + i * 3.1) - .5) * amp * 2, u = .36 + hash(seed + d * 5.3 + i * 7.9) * .28; q.push([lerp(a, c, u) - (e - b) / L * h, lerp(b, e, u) + (c - a) / L * h], p[i]); } p = q; } return p; }
/* 电弧先定几处大转折，再在长边上刻回钩。回钩和枝杈沿同一条主干发力。 */
function discharge(x, y, X, Y, amp, seed, deep) {
  const way = zigzag(x, y, X, Y, amp, seed, deep), points = [way[0]];
  for (let i = 1; i < way.length; i++) {
    const [a, b] = way[i - 1], [u, v] = way[i], dx = u - a, dy = v - b;
    const h = hash(seed + i * 2.7), g = hash(seed + i * 6.2), side = g < .5 ? -1 : 1;
    if (dx * dx + dy * dy > 1200 && h > .24) {
      const point = (t, d) => [a + dx * t - dy * d, b + dy * t + dx * d];
      const k = .21 + h * .52, rise = side * (.06 + .19 * g);
      points.push(point(k, rise), point(k - .19 * h, -rise * .22));
    }
    points.push(way[i]);
  }
  return points;
}
/* 黑闪的主干。按笔程取一段，笔锋甩出去后从根部开始收。 */
function thunder(x, y, a, L, w, seed, k0, k1) {
  const S = discharge(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, L * .12, seed, 4);
  const D = [0]; for (let i = 1; i < S.length; i++) D.push(D[i - 1] + Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1])); const T = D[D.length - 1], at = d => { let i = 1; while (i < S.length - 1 && D[i] < d) i++; const u = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return [lerp(S[i - 1][0], S[i][0], u), lerp(S[i - 1][1], S[i][1], u), d]; };
  const a0 = T * k0, a1 = T * k1, P = [at(a0)]; S.forEach((p, i) => { if (D[i] > a0 + 3 && D[i] < a1 - 3) P.push([...p, D[i]]); }); P.push(at(a1)); const wide = d => w * .5 * (1 - d / T) ** .8 * Math.min(1, (a1 - d) / (T * .2)) * Math.min(1, k0 ? (d - a0) / (T * .2) : 1), A = [], B = [], N = P.length;
  for (let i = 0; i < N; i++) { const q = P[i], u = P[Math.max(0, i - 1)], v = P[Math.min(N - 1, i + 1)], m = (p, r) => { const l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1; return [-(r[1] - p[1]) / l, (r[0] - p[0]) / l]; }, n1 = i ? m(u, q) : m(q, v), n2 = i < N - 1 ? m(q, v) : n1; let nx = n1[0] + n2[0], ny = n1[1] + n2[1]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const pressure = .24 + .84 * hash(seed + i * 3.3);
    const c = Math.min(1.6, 1 / Math.max(.3, nx * n1[0] + ny * n1[1])) * wide(q[2]) * pressure; A.push([q[0] + nx * c, q[1] + ny * c]); B.push([q[0] - nx * c, q[1] - ny * c]); }
  return { out: A.concat(B.reverse()), at: k => at(T * k) };
}
/* 炸点：长短不一的尖角 */
function star(x, y, r, n, seed) { const P = []; for (let i = 0; i < n * 2; i++) { const a = (i + (hash(seed + i * 1.7) - .5) * .7) * Math.PI / n, q = i % 2 ? r * (.15 + hash(seed + i) * .07) : r * (.42 + hash(seed + i * 3.1) ** 2 * .75); P.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } return P; }
/* 黑底白边的形状，白边一侧厚一侧薄，像笔描的 */
function hollowShape(c, shapes, e = 2.6, dx = 1.3, dy = -1.7) { c.save(); c.lineJoin = 'miter'; c.miterLimit = 5; c.beginPath(); for (const P of shapes) { P.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); } c.strokeStyle = c.fillStyle = PAPER; c.lineWidth = e * 2; c.stroke(); c.fill(); c.translate(dx, dy); c.fillStyle = INK; c.fill(); c.restore(); }
/* 不停流动的放射线：v > 0 往外冲，v < 0 往里收 */
function stream(p, x, y, r0, r1, n, w, t, seed, o = {}) {
  const { v = .03, sq = 1, a0 = 0, a1 = TAU } = o; for (let i = 0; i < n; i++) { const h = hash(seed + i * 1.7), g = hash(seed + i * 5.3), T = t * Math.abs(v) * (.6 + g * .8) + h, u = T % 1, d = (v > 0 ? u : 1 - u) ** 1.5, a = a0 + (a1 - a0) * hash(seed + i * 3.9 + Math.floor(T) * .37), C = Math.cos(a), S = Math.sin(a) * sq, r = lerp(r0, r1, d), L = (r1 - r0) * (.04 + d * .26); p.line(x + C * r, y + S * r, x + C * (r + L), y + S * (r + L), w * (.25 + d) * Math.sin(Math.PI * u) ** .6, .35); } return p;
}
