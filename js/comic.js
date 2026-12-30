'use strict';
/* 动态漫画工具：墨迹、文字、分镜。标题、大招、变身、结算、血条共用。时间单位都是帧。线条工具在 line.js */

/* ---- 墨迹：贴图是白色加透明度，按需要染色，每种颜色只染一次 ---- */
const TINT = new Map();
function tint(key, col) {
  const id = key + col; if (TINT.has(id)) return TINT.get(id);
  const im = IMG[key], [v, c] = mkCv(im.width, im.height); c.drawImage(im, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, v.width, v.height); TINT.set(id, v); return v;
}
/* 一笔扫过。k 是运笔进度 0→1，dir = -1 时从右往左 */
function ink(c, key, x, y, w, h, col, k = 1, o = {}) {
  if (k <= 0) return; const { dir = 1, rot = 0, a = 1 } = o; c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(rot); c.scale(dir, 1); c.drawImage(tint(key, col), -w / 2, -h / 2, w * Math.min(1, k), h); c.restore();
}
function splat(c, x, y, r, col, rot = 0, a = 1) { if (r <= 0 || a <= 0) return; c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(rot); c.drawImage(tint('splat', col), -r, -r, r * 2, r * 2); c.restore(); }
const DARK = new Map();
function vignette(c, a = .7, r0 = 260) { // 四周压暗：小图放大，只算一次
  const id = a + '/' + r0; let v = DARK.get(id); if (!v) { let x; [v, x] = mkCv(160, 90); x.scale(.125, .125); const g = x.createRadialGradient(W / 2, H / 2, r0, W / 2, H / 2, 800); g.addColorStop(0, 'rgba(11,10,16,0)'); g.addColorStop(1, `rgba(11,10,16,${a})`); x.fillStyle = g; x.fillRect(0, 0, W, H); DARK.set(id, v); } c.drawImage(v, -40, -40, W + 80, H + 80);
}
/* 静态的整屏背景只画一次，之后直接贴。四周留 60 像素给镜头抖动 */
const STILL = new Map();
function still(c, id, draw) { let v = STILL.get(id); if (!v || v.rs !== RS) { let x; [v, x] = mkCv(Math.round((W + 120) * RS), Math.round((H + 120) * RS)); x.scale(RS, RS); x.translate(60, 60); draw(x); v.rs = RS; STILL.set(id, v); } c.drawImage(v, -60, -60, W + 120, H + 120); }

/* 飘散的微粒：只由时间决定，不用存状态。vy < 0 上升 */
function motes(c, n, seed, t, o = {}) {
  const { cols = ['#ffffff'], vx = 0, vy = -1.4, s = [2, 7], a = 1, sway = 14, x0 = 0, x1 = W } = o, w = x1 - x0; c.save(); c.globalAlpha *= a;
  for (let i = 0; i < n; i++) { const h = hash(seed + i * 1.31), q = hash(seed + i * 2.77), k = .4 + q; let x = (h * w + t * vx * k) % w, y = (q * 977 % (H + 60) + t * vy * k) % (H + 60); if (x < 0) x += w; if (y < 0) y += H + 60; const z = lerp(s[0], s[1], hash(seed + i * 4.1) ** 2); c.save(); c.translate(x0 + x + Math.sin(t * .03 + i) * sway, y - 30); c.rotate(i + t * .03 * k); c.fillStyle = cols[i % cols.length]; c.fillRect(-z / 2, -z / 2, z, z * .7); c.restore(); }
  c.restore();
}

/* ---- 文字 ---- */
/* 毛笔大字，一个一个砸下来。t 当前帧，at 起始帧，step 每个字的间隔 */
function brushText(c, s, x, y, size, o = {}) {
  const { t = 1e9, at = 0, step = 5, vert = 0, gap = 1, col = PAPER, edge = INK, lw = size * .13, halo = 0, rot = 0, tilt = .05, align = 'center', from = 2.3 } = o, cs = [...s], n = cs.length;
  if (t < at) return; c.font = `${size}px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  cs.forEach((ch, i) => {
    const q = t - at - i * step; if (q < 0) return; const off = (align === 'center' ? i - (n - 1) / 2 : align === 'left' ? i + .5 : i - n + .5) * size * gap, j = q < 10 ? (10 - q) * .5 : 0;
    c.save(); c.translate(x + (vert ? 0 : off) + rnd(-j, j), y + (vert ? off : 0) + rnd(-j, j)); c.rotate(rot + (hash(i * 3.7 + n) - .5) * tilt * 2); const z = lerp(from, 1, eOut(seg(q, 0, 7))); c.scale(z, z); c.globalAlpha *= seg(q, 0, 3);
    if (halo) { c.strokeStyle = halo; c.lineWidth = lw * 1.95; c.strokeText(ch, 0, 0); } if (edge) { c.strokeStyle = edge; c.lineWidth = lw; c.strokeText(ch, 0, 0); } c.fillStyle = col; c.fillText(ch, 0, 0); c.restore();
  });
}
/* 宋体小字，支持字距、竖排。返回占用的长度 */
function song(c, s, x, y, size, o = {}) {
  const { ls = 0, vert = 0, col = PAPER, align = 'left', a = 1, out = 0, lw = 5 } = o; if (a <= 0 || s == null || s === '') return 0; const cs = [...String(s)];
  c.save(); c.globalAlpha *= a; c.font = `700 ${size}px ${SONG}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const adv = cs.map(ch => (vert || ch > '\u2e80' ? size : c.measureText(ch).width) + ls), len = adv.reduce((p, q) => p + q, 0) - ls; let p = align === 'center' ? -len / 2 : align === 'right' ? -len : 0;
  cs.forEach((ch, i) => { const m = p + (adv[i] - ls) / 2; p += adv[i]; if (ch === ' ' || ch === '　') return; c.save(); c.translate(vert ? x : x + m, vert ? y + m : y); if (vert) { if ('，。、'.includes(ch)) c.translate(size * .58, -size * .56); else if ('…—～'.includes(ch)) c.rotate(Math.PI / 2); } if (out) { c.strokeStyle = out; c.lineWidth = lw; c.strokeText(ch, 0, 0); } c.fillStyle = col; c.fillText(ch, 0, 0); c.restore(); });
  c.restore(); return len;
}
/* 旁白框：纸条先展开，再逐字出现。竖排时 (x, y) 是上边中点，横排时是左边中点 */
function narr(c, s, x, y, size, o = {}) {
  const { t = 1e9, vert = 0, rate = 4, dark = 0, pad = size * .62 } = o; if (t < 0) return; const n = [...s].length, L = n * size * 1.12 + pad * 1.6, D = size + pad * 1.5, k = eOut(seg(t, 0, 12)); c.save(); c.translate(x, y);
  c.fillStyle = dark ? 'rgba(244,240,228,.16)' : 'rgba(11,10,16,.55)'; vert ? c.fillRect(-D / 2 + 7, 8, D, L * k) : c.fillRect(7, -D / 2 + 8, L * k, D); c.fillStyle = dark ? INK : PAPER; c.strokeStyle = dark ? PAPER : INK; c.lineWidth = 3; vert ? (c.fillRect(-D / 2, 0, D, L * k), c.strokeRect(-D / 2 + 5, 5, D - 10, L * k - 10)) : (c.fillRect(0, -D / 2, L * k, D), c.strokeRect(5, -D / 2 + 5, L * k - 10, D - 10));
  if (k > .9) song(c, [...s].slice(0, Math.floor((t - 10) / rate) + 1).join(''), vert ? 0 : pad * .8, vert ? pad * .8 : 1, size, { vert, ls: size * .12, col: dark ? PAPER : INK }); c.restore();
}

/* ---- 分镜 ---- */
function panel(c, pts, draw, o = {}) { const { lw = 5, col = PAPER, gut = 12 } = o; c.save(); poly(c, pts); c.save(); c.clip(); draw(); c.restore(); c.lineJoin = 'miter'; poly(c, pts); if (gut) { c.strokeStyle = INK; c.lineWidth = gut * 2; c.stroke(); } c.strokeStyle = col; c.lineWidth = lw; c.stroke(); c.restore(); }
/* 把图上 (u, v) 这一点放到屏幕 (x, y)，图宽 w 像素。镜头推拉摇移都靠它 */
function shot(c, key, u, v, x, y, w, r = 0) { const im = key.width ? key : IMG[key]; c.save(); c.translate(x, y); if (r) c.rotate(r); c.drawImage(im, -u * w, -v * im.height * w / im.width, w, im.height * w / im.width); c.restore(); }
/* 印成双色：暗部染成 dark，亮部染成 light，top 是从上往下淡出的罩色，neg 为 1 时先像底片一样反过来，再压一层纸纹。每张图只处理一次 */
const GRADED = new Map();
function duo(key, dark, light, top, neg) {
  const id = [key, dark, light, top || 0, neg || 0].join(); if (GRADED.has(id)) return GRADED.get(id); const im = IMG[key], [v, x] = mkCv(im.width, im.height), F = (op, col) => { x.globalCompositeOperation = op; x.fillStyle = col; x.fillRect(0, 0, v.width, v.height); };
  x.drawImage(im, 0, 0); F('saturation', '#808080'); if (neg) F('difference', '#ffffff'); F('multiply', light); F('lighten', dark); if (top) { const g = x.createLinearGradient(0, 0, 0, v.height); g.addColorStop(0, top); g.addColorStop(.85, top + '18'); F('multiply', g); } F('source-over', x.createPattern(IMG.grain, 'repeat')); x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); GRADED.set(id, v); return v;
}
const SNAP = [];
function snap(c) { if (!SNAP[0] || SNAP[0].width !== c.canvas.width) SNAP.splice(0, 2, ...mkCv(c.canvas.width, c.canvas.height)); const [v, x] = SNAP; SNAP.of = 0; x.globalCompositeOperation = 'copy'; x.drawImage(c.canvas, 0, 0); return v; }
/* 沿平行的斜线把画面切开、错位。cuts 是每一刀到画面中心的距离 */
function slices(c, ang, cuts, amt) {
  if (Math.abs(amt) < .5) return; const v = snap(c), C = Math.cos(ang), S = Math.sin(ang), R = 1600, e = [-R, ...cuts, R]; wash(c, INK);
  for (let i = 0; i + 1 < e.length; i++) { const m = (i % 2 ? 1 : -1) * amt * (1 + i * .2), P = (u, d) => [W / 2 + C * u - S * d, H / 2 + S * u + C * d]; c.save(); c.translate(C * m, S * m); poly(c, [P(-R, e[i] + 1.5), P(R, e[i] + 1.5), P(R, e[i + 1] - 1.5), P(-R, e[i + 1] - 1.5)]); c.clip(); c.drawImage(v, 0, 0, W, H); c.restore(); }
}
