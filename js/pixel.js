'use strict';
/* 像素画布：把骨骼部件直接光栅化成硬边像素，自带三到四阶明暗、部件间勾线和外轮廓。 */
const PX = 3, OV = 14, LW = 428 + OV * 2, LH = 241 + OV; // 一个游戏像素 = 屏幕 3 像素。左、右、上三边各多画 OV 格，镜头抖动时边上不露底
const LX = .42, LY = -.91;         // 光从前上方来

class Buf {
  constructor(w, h, ox, oy) { this.w = w; this.h = h; this.ox = ox; this.oy = oy; const n = w * h; this.col = new Uint32Array(n); this.id = new Uint8Array(n); this.tm = new Uint8Array(n); [this.cv, this.cx] = mkCv(w, h); this.im = this.cx.createImageData(w, h); this.u = new Uint32Array(this.im.data.buffer); this.edge = []; }
  begin(edge) { this.col.fill(0); this.id.fill(0); this.edge = edge; this.late = []; }
  _commit(x0, y0, x1, y1, rp, o) {
    const { w, col, id, tm } = this, pid = o.id || 1, m = rp.length - 1; x0 = Math.max(1, x0 - 1); y0 = Math.max(1, y0 - 1); x1 = Math.min(w - 2, x1 + 1); y1 = Math.min(this.h - 2, y1 + 1);
    if (o.sep !== 0) for (let y = y0; y <= y1; y++) for (let i = y * w + x0, e = y * w + x1; i <= e; i++) if (!tm[i] && col[i] && (tm[i - 1] || tm[i + 1] || tm[i - w] || tm[i + w])) col[i] = rp[0];
    for (let y = y0; y <= y1; y++) for (let i = y * w + x0, e = y * w + x1; i <= e; i++) if (tm[i]) { if (!o.over || col[i]) { col[i] = rp[Math.min(m, tm[i])]; id[i] = pid; } }
    for (let y = y0; y <= y1; y++) tm.fill(0, y * w + x0, y * w + x1 + 1);
  }
  limb(a, r0, b, r1, rp, o = {}) { // 锥形胶囊
    const { w, h, tm, ox, oy } = this, ax = a[0] + ox, ay = a[1] + oy, bx = b[0] + ox, by = b[1] + oy, R = Math.max(r0, r1) + 1, x0 = Math.max(0, Math.floor(Math.min(ax, bx) - R)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + R)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - R)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + R)), dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, li = o.li || 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5 - ax, py = y + .5 - ay, t = clamp((px * dx + py * dy) / L, 0, 1), qx = px - dx * t, qy = py - dy * t, r = r0 + (r1 - r0) * t, d = qx * qx + qy * qy; if (d > r * r) continue; const s = (qx * LX + qy * LY) / r + li; tm[y * w + x] = o.s || (s > .52 ? (o.hi && s > .8 ? 4 : 3) : s > -.3 ? 2 : 1); }
    this._commit(x0, y0, x1, y1, rp, o);
  }
  poly(p, rp, o = {}) { // 多边形；o.s 固定色阶，否则按受光方向分带
    const { w, h, tm, ox, oy } = this; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, gx = o.g ? o.g[0] : LX, gy = o.g ? o.g[1] : LY, ext = Math.abs(gx) * (x1 - x0) / 2 + Math.abs(gy) * (y1 - y0) / 2 || 1, a = o.th ? o.th[0] : .4, b = o.th ? o.th[1] : -.35; x0 = Math.max(0, Math.floor(x0 + ox)); x1 = Math.min(w - 1, Math.ceil(x1 + ox)); y0 = Math.max(0, Math.floor(y0 + oy)); y1 = Math.min(h - 1, Math.ceil(y1 + oy)); const n = p.length, xs = [];
    for (let y = y0; y <= y1; y++) { const Y = y + .5 - oy; xs.length = 0; for (let i = 0, j = n - 1; i < n; j = i++) { const A = p[i], B = p[j]; if ((A[1] > Y) !== (B[1] > Y)) xs.push(A[0] + (Y - A[1]) / (B[1] - A[1]) * (B[0] - A[0])); } xs.sort((m, q) => m - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(x0, Math.ceil(xs[k] + ox - .5)); x <= x1 && x + .5 - ox < xs[k + 1]; x++) { const u = ((x + .5 - ox - cx) * gx + (Y - cy) * gy) / ext; tm[y * w + x] = o.s || (u > a ? 3 : u > b ? 2 : 1); } }
    this._commit(x0, y0, x1, y1, rp, o);
  }
  line(a, b, c, o = {}) { let x = Math.floor(a[0] + this.ox), y = Math.floor(a[1] + this.oy); const X = Math.floor(b[0] + this.ox), Y = Math.floor(b[1] + this.oy), dx = Math.abs(X - x), dy = -Math.abs(Y - y), sx = x < X ? 1 : -1, sy = y < Y ? 1 : -1; let e = dx + dy, g = 90; while (g--) { this.dot(x, y, c, o); if (x === X && y === Y) break; const q = 2 * e; if (q >= dy) { e += dy; x += sx; } if (q <= dx) { e += dx; y += sy; } } }
  dot(x, y, c, o = {}) { if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) return; const i = y * this.w + x; if (o.over !== 0 && !this.col[i]) return; this.col[i] = c; if (o.id) this.id[i] = o.id; }
  at(p, c, o) { this.dot(Math.floor(p[0] + this.ox), Math.floor(p[1] + this.oy), c, o); }
  flush(flat, rim) { // 外轮廓 + 输出；flat 整只染成单色（受击闪白），rim 指定轮廓色（霸体、满能量）
    const { w, h, col, id, u, edge } = this; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let c = col[i]; if (c) { u[i] = flat || c; continue; } let k = 0; if (x && col[i - 1]) k = id[i - 1]; else if (x < w - 1 && col[i + 1]) k = id[i + 1]; else if (y && col[i - w]) k = id[i - w]; else if (y < h - 1 && col[i + w]) k = id[i + w]; u[i] = k ? rim || (edge[k] ?? edge[0]) : 0; }
    this.cx.putImageData(this.im, 0, 0); return this.cv;
  }
}
/* 局部坐标系：rot 度，s 缩放 */
const fr = (o, rot, s = 1) => { const a = rot * Math.PI / 180, c = Math.cos(a) * s, d = Math.sin(a) * s; return (x, y) => [o[0] + x * c - y * d, o[1] + x * d + y * c]; };
const mapF = (f, pts) => pts.map(p => f(p[0], p[1]));
